import { readonly, ref } from 'vue'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { initializeAdProvider } from './advertising'
import type { NativeAdBounds, NativeAdLoadInfo } from './nativeAdView'
import { claimAdInteraction, fullscreenSessionBusy, legacyFullscreenBusy } from './adActivity'

export type FullscreenNativeTemplate = 'video' | 'image'
export type FullscreenAdUnit = { name: string; adUnitId: string } & (
  { format: 'native'; provider: 'admob'; template: FullscreenNativeTemplate } |
  { format: 'interstitial'; provider: 'admob' | 'appLovin' }
)
interface FullscreenNativePlugin {
  load(options: { provider: 'admob'; adUnitId: string; theme: 'fullscreen-video' | 'fullscreen-image'; timeoutMs: number }): Promise<NativeAdLoadInfo>
  show(bounds: NativeAdBounds): Promise<void>
  updateBounds(bounds: NativeAdBounds): Promise<void>
  destroy(): Promise<void>
}
interface FullscreenInterstitialPlugin {
  reset(): Promise<void>
  preload(options: { provider: 'admob' | 'appLovin'; adUnitId: string }): Promise<void>
  showIfReady(): Promise<{ shown: boolean }>
  destroy(): Promise<void>
}
const native = registerPlugin<FullscreenNativePlugin>('TarotFullscreenNative')
const interstitial = registerPlugin<FullscreenInterstitialPlugin>('TarotFullscreenInterstitial')
// The shared renderer has one owner; another placement cannot destroy its ad.
let owner: object | null = null
const fullscreenActive = ref(false)
export const fullscreenAdActive = readonly(fullscreenActive)

export function createFullscreenAdSession(options: {
  units: readonly FullscreenAdUnit[]
  qa: boolean
  attemptTimeoutMs: number
  maxLoadingMs: number
  showTimeoutMs: number
  onClosed?: () => void
}) {
  claimAdInteraction()
  const token = {}
  const controller = new AbortController()
  const phase = ref<'loading' | 'ready' | 'native' | 'interstitial' | 'finished'>('loading')
  const presentation = ref<{ template: FullscreenNativeTemplate; info: NativeAdLoadInfo } | null>(null)
  let startedAt = 0
  let loading: Promise<FullscreenAdUnit | null> | null = null
  let showing: Promise<boolean> | null = null
  let disposal: Promise<void> | null = null
  let info: NativeAdLoadInfo | null = null
  let drawn = false
  let nativeShowStarted = false
  let finishNative: ((shown: boolean) => void) | undefined
  let attachTimer: ReturnType<typeof setTimeout> | undefined

  async function bounded<T>(work: (current: () => boolean) => Promise<T>, ms: number): Promise<T> {
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let abort = () => {}
    const stopped = new Promise<never>((_resolve, reject) => {
      abort = () => reject(new Error('Fullscreen ad session cancelled.'))
      timer = setTimeout(() => reject(new Error('Fullscreen ad attempt timed out.')), Math.max(1, ms))
      controller.signal.addEventListener('abort', abort, { once: true })
      if (controller.signal.aborted) abort()
    })
    try { return await Promise.race([work(() => active && !controller.signal.aborted), stopped]) }
    finally { active = false; clearTimeout(timer); controller.signal.removeEventListener('abort', abort) }
  }

  function preload(): Promise<FullscreenAdUnit | null> {
    if (loading) return loading
    if (controller.signal.aborted || Capacitor.getPlatform() !== 'android' || legacyFullscreenBusy.value || (owner && owner !== token)) return Promise.resolve(null)
    owner = token
    fullscreenSessionBusy.value = true
    startedAt = Date.now()
    loading = (async () => {
      let interstitialReset = false
      for (const configured of options.units) {
        if (controller.signal.aborted || Date.now() - startedAt >= options.maxLoadingMs) break
        const unit: FullscreenAdUnit = !options.qa ? configured : configured.format === 'native'
          ? { ...configured, adUnitId: configured.template === 'video' ? 'ca-app-pub-3940256099942544/1044960115' : 'ca-app-pub-3940256099942544/2247696110' }
          : { ...configured, provider: 'admob', adUnitId: 'ca-app-pub-3940256099942544/1033173712' }
        try {
          await bounded(async current => {
            const ready = await initializeAdProvider(unit.provider)
            if (!ready || !current()) throw new Error('Fullscreen ad provider unavailable.')
            if (unit.format === 'native') {
              const metadata = await native.load({ provider: 'admob', adUnitId: unit.adUnitId, theme: `fullscreen-${unit.template}`, timeoutMs: options.attemptTimeoutMs })
              if (current()) info = metadata
            } else {
              if (!interstitialReset) {
                await interstitial.reset()
                interstitialReset = true
              }
              if (!current()) throw new Error('Fullscreen interstitial attempt expired.')
              await interstitial.preload({ provider: unit.provider, adUnitId: unit.adUnitId })
            }
            if (!current()) throw new Error('Fullscreen ad attempt expired.')
          }, Math.min(options.attemptTimeoutMs, options.maxLoadingMs - (Date.now() - startedAt)))
          if (controller.signal.aborted) break
          phase.value = 'ready'
          console.info(`Fullscreen ad ${unit.name} ready.`, unit.format === 'native' ? info : { format: 'interstitial' })
          return unit
        } catch (error) {
          // Cleanup must complete before another ID can use this renderer.
          try { await (unit.format === 'native' ? native.destroy() : interstitial.destroy()) } catch { /* Best effort after a failed load. */ }
          if (!controller.signal.aborted) console.info(`Fullscreen ad ${unit.name} missed.`, error)
          if (unit.format === 'interstitial') interstitialReset = false
        }
      }
      return null
    })()
    return loading
  }

  function dismissNative() { finishNative?.(drawn) }

  function dispose(): Promise<void> {
    if (disposal) return disposal
    controller.abort()
    clearTimeout(attachTimer)
    finishNative?.(false)
    presentation.value = null
    phase.value = 'finished'
    disposal = (async () => {
      await loading
      if (owner !== token) return
      await Promise.allSettled([native.destroy(), interstitial.destroy()])
      if (owner === token) { fullscreenActive.value = false; fullscreenSessionBusy.value = false; owner = null }
    })()
    return disposal
  }

  async function showNative(bounds: NativeAdBounds): Promise<boolean> {
    if (!presentation.value || nativeShowStarted || controller.signal.aborted) return false
    nativeShowStarted = true
    try {
      await bounded(async current => {
        if (!current()) throw new Error('Native fullscreen is no longer current.')
        await native.show(bounds)
        if (!current()) throw new Error('Native fullscreen display expired.')
      }, options.showTimeoutMs)
      if (controller.signal.aborted || !finishNative) return false
      drawn = true
      clearTimeout(attachTimer)
      return true
    } catch (error) {
      console.info('Fullscreen native could not be attached.', error)
      finishNative?.(false)
      return false
    }
  }

  async function updateNativeBounds(bounds: NativeAdBounds): Promise<void> {
    if (!drawn || controller.signal.aborted) return
    try { await native.updateBounds(bounds) }
    catch { finishNative?.(false) }
  }

  function show(): Promise<boolean> {
    if (showing) return showing
    showing = (async () => {
      let shown = false
      try {
        const inventory = preload()
        const unit = await bounded(() => inventory, options.maxLoadingMs - (Date.now() - startedAt))
        if (!unit || controller.signal.aborted || document.visibilityState === 'hidden') return false
        fullscreenActive.value = true
        if (unit.format === 'native') {
          phase.value = 'native'
          shown = await new Promise<boolean>(resolve => {
            finishNative = result => { finishNative = undefined; clearTimeout(attachTimer); resolve(result) }
            attachTimer = setTimeout(() => finishNative?.(false), options.showTimeoutMs)
            presentation.value = { template: unit.template, info: info ?? { format: 'native' } }
          })
        } else {
          phase.value = 'interstitial'
          shown = (await interstitial.showIfReady()).shown
        }
        if (shown && !controller.signal.aborted) options.onClosed?.()
        return shown
      } catch (error) {
        if (!controller.signal.aborted) console.info('Fullscreen placement unavailable.', error)
        return false
      } finally { await dispose() }
    })()
    return showing
  }

  function skipInBackground() {
    if (phase.value !== 'interstitial') void dispose()
  }
  return { phase: readonly(phase), presentation: readonly(presentation), signal: controller.signal, preload, show, showNative, updateNativeBounds, dismissNative, skipInBackground, dispose }
}
export type FullscreenAdSession = ReturnType<typeof createFullscreenAdSession>
