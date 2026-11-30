import { readonly, ref } from 'vue'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { readingAdsConfig } from '../../config'
import { testAdsEnabled, initializeAdProvider } from './advertising'
import type { NativeAdBounds, NativeAdLoadInfo } from './nativeAdView'

interface ReadingNativeBridge {
  load(options: { provider: 'admob' | 'appLovin'; adUnitId: string; theme: 'profile'; timeoutMs: number }): Promise<NativeAdLoadInfo>
  show(bounds: NativeAdBounds): Promise<void>
  updateBounds(bounds: NativeAdBounds): Promise<void>
  setVisible(options: { visible: boolean }): Promise<void>
  destroy(): Promise<void>
}
const native = registerPlugin<ReadingNativeBridge>('TarotReadingNative')
// A new route waits until its predecessor has cancelled and cleaned the slot.
let tail: Promise<void> = Promise.resolve()

export function createReadingNativeAd() {
  const controller = new AbortController()
  const ready = ref(false)
  // AdMob native renders compact (300×200); the MAX MREC fallback is 300×250.
  const slotHeight = ref(200)
  let loading: Promise<boolean> | null = null
  let disposal: Promise<void> | null = null
  let release: (() => void) | undefined
  let owned = false

  async function bounded<T>(work: (current: () => boolean) => Promise<T>, ms: number): Promise<T> {
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let abort = () => {}
    const stopped = new Promise<never>((_resolve, reject) => {
      abort = () => reject(new Error('Reading native cancelled.'))
      timer = setTimeout(() => reject(new Error('Reading native timed out.')), ms)
      controller.signal.addEventListener('abort', abort, { once: true })
      if (controller.signal.aborted) abort()
    })
    try { return await Promise.race([work(() => active && !controller.signal.aborted), stopped]) }
    finally { active = false; clearTimeout(timer); controller.signal.removeEventListener('abort', abort) }
  }

  function start(): Promise<boolean> {
    if (loading) return loading
    if (controller.signal.aborted || Capacitor.getPlatform() !== 'android') return Promise.resolve(false)
    const previous = tail
    const released = new Promise<void>(resolve => { release = resolve })
    tail = previous.then(() => released)
    loading = (async () => {
      await previous
      if (controller.signal.aborted) { release?.(); return false }
      owned = true
      const units = testAdsEnabled
        ? [{ provider: 'admob' as const, adUnitId: 'ca-app-pub-3940256099942544/1044960115' }]
        : readingAdsConfig.nativeUnits as readonly { provider: 'admob' | 'appLovin'; adUnitId: string }[]
      for (const unit of units) {
        if (controller.signal.aborted) break
        const timeoutMs = unit.provider === 'appLovin' ? readingAdsConfig.mrecTimeoutMs : readingAdsConfig.nativeTimeoutMs
        try {
          await bounded(async current => {
            const initialized = await initializeAdProvider(unit.provider)
            if (!initialized || !current()) throw new Error('Reading native provider unavailable.')
            const metadata = await native.load({ ...unit, theme: 'profile', timeoutMs })
            if (!current()) throw new Error('Reading native request expired.')
            console.info(`Reading native ready (${unit.provider} ${unit.adUnitId}).`, metadata)
          }, timeoutMs)
          if (controller.signal.aborted) break
          slotHeight.value = unit.provider === 'appLovin' ? 250 : 200
          ready.value = true
          return true
        } catch (error) {
          console.info(`Reading native miss (${unit.adUnitId}).`, error instanceof Error ? error.message : error)
          await native.destroy().catch(() => {})
        }
      }
      console.info('Reading native: every unit missed; banner stays.')
      return false
    })()
    return loading
  }

  async function show(bounds: NativeAdBounds): Promise<boolean> {
    if (!ready.value || controller.signal.aborted) return false
    try {
      await bounded(async current => {
        if (!current()) throw new Error('Reading native cancelled.')
        await native.show(bounds)
        if (!current()) throw new Error('Reading native display expired.')
      }, readingAdsConfig.showTimeoutMs)
      return !controller.signal.aborted
    } catch { await dispose(); return false }
  }
  async function updateBounds(bounds: NativeAdBounds): Promise<boolean> {
    if (!ready.value || controller.signal.aborted) return false
    try { await native.updateBounds(bounds); return true }
    catch { await setVisible(false); return false }
  }
  async function setVisible(visible: boolean): Promise<void> {
    if (!owned || controller.signal.aborted) return
    await native.setVisible({ visible }).catch(() => {})
  }
  function dispose(): Promise<void> {
    if (disposal) return disposal
    controller.abort()
    ready.value = false
    disposal = (async () => {
      await loading
      if (owned) await native.destroy().catch(() => {})
      owned = false
      release?.()
    })()
    return disposal
  }
  return { ready: readonly(ready), slotHeight: readonly(slotHeight), start, show, updateBounds, setVisible, dispose }
}
