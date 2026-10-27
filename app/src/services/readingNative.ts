import { readonly, ref } from 'vue'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { readingAdsConfig } from '../../config'
import { adsQaEnabled, initializeAdProvider } from './advertising'
import type { NativeAdBounds, NativeAdLoadInfo } from './nativeAdView'

interface ReadingNativeBridge {
  load(options: { provider: 'admob'; adUnitId: string; theme: 'profile'; timeoutMs: number }): Promise<NativeAdLoadInfo>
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
      const units = adsQaEnabled
        ? [{ provider: 'admob' as const, adUnitId: 'ca-app-pub-3940256099942544/1044960115' }]
        : readingAdsConfig.nativeUnits
      for (const unit of units) {
        if (controller.signal.aborted) break
        try {
          await bounded(async current => {
            const initialized = await initializeAdProvider('admob')
            if (!initialized || !current()) throw new Error('Reading native provider unavailable.')
            const metadata = await native.load({ ...unit, theme: 'profile', timeoutMs: readingAdsConfig.nativeTimeoutMs })
            if (!current()) throw new Error('Reading native request expired.')
            console.info('Reading native ready.', metadata)
          }, readingAdsConfig.nativeTimeoutMs)
          if (controller.signal.aborted) break
          ready.value = true
          return true
        } catch {
          await native.destroy().catch(() => {})
        }
      }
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
  return { ready: readonly(ready), start, show, updateBounds, setVisible, dispose }
}
