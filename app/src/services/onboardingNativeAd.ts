import { readonly, ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { loadingAdsConfig, onboardingAdsConfig } from '../../config'
import { adsQaEnabled, initializeAdProvider } from './advertising'
import { NativeAdBridge as native, type NativeAdBounds as LoadingAdBounds } from './nativeAdView'

// A separate session from startup loading: no five-second hold and no auto
// refresh. The same cached view survives all three introduction slides.
export function createOnboardingNativeAd() {
  const status = ref<'loading' | 'shown' | 'unavailable' | 'disposed'>('loading')
  const controller = new AbortController()
  let bounds: LoadingAdBounds | null = null
  let loading: Promise<boolean> | null = null
  let disposal: Promise<void> | null = null
  let disposed = false

  async function clearNative(): Promise<void> {
    try { await native.destroy() } catch { /* A failed load may already be cleared. */ }
  }

  async function bounded<T>(work: (current: () => boolean) => Promise<T>, ms: number): Promise<T> {
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let abort = () => {}
    const interrupted = new Promise<never>((_, reject) => {
      abort = () => reject(new Error('Introduction ad cancelled.'))
      controller.signal.addEventListener('abort', abort, { once: true })
      timer = setTimeout(() => reject(new Error('Introduction ad timed out.')), ms)
      if (controller.signal.aborted) abort()
    })
    try {
      return await Promise.race([work(() => active && !disposed), interrupted])
    } finally {
      active = false
      clearTimeout(timer)
      controller.signal.removeEventListener('abort', abort)
    }
  }

  function start(value: LoadingAdBounds): Promise<boolean> {
    bounds = value
    if (disposed) return Promise.resolve(false)
    if (loading) return loading
    if (Capacitor.getPlatform() !== 'android') {
      status.value = 'unavailable'
      return Promise.resolve(false)
    }
    loading = (async () => {
      const units = adsQaEnabled
        ? [{ name: 'QA Native Video', provider: 'admob' as const, adUnitId: onboardingAdsConfig.qaVideoAdUnitId }]
        : loadingAdsConfig.units
      for (const unit of units) {
        if (disposed) break
        const timeoutMs = unit.provider === 'appLovin' ? onboardingAdsConfig.mrecTimeoutMs : onboardingAdsConfig.nativeTimeoutMs
        try {
          await bounded(async (current) => {
            const ready = await initializeAdProvider(unit.provider)
            if (!ready || !current()) throw new Error('Introduction ad provider unavailable.')
            const info = await native.load({ provider: unit.provider, adUnitId: unit.adUnitId, theme: 'onboarding', timeoutMs })
            if (!current()) throw new Error('Introduction ad request expired.')
            if (info) console.info(`Introduction ad ${unit.name} loaded.`, info)
          }, timeoutMs)
          await bounded(async (current) => {
            if (!current() || !bounds || document.visibilityState === 'hidden') throw new Error('Introduction is hidden.')
            await native.show(bounds)
          }, loadingAdsConfig.showTimeoutMs)
          if (disposed) break
          if (document.visibilityState === 'hidden') throw new Error('Introduction is hidden.')
          status.value = 'shown'
          return true
        } catch (error) {
          await clearNative()
          if (disposed) break
          console.info(`Introduction ad ${unit.name} unavailable.`, error)
          if (document.visibilityState === 'hidden') break
        }
      }
      if (!disposed) status.value = 'unavailable'
      return false
    })()
    return loading
  }

  async function dispose(): Promise<void> {
    if (disposal) return disposal
    disposed = true
    status.value = 'disposed'
    controller.abort()
    disposal = (async () => {
      // Wait for cancelled work to finish its cleanup before another screen
      // can request a native view through this shared bridge.
      await loading
      if (Capacitor.getPlatform() === 'android') await clearNative()
    })()
    return disposal
  }

  function updateBounds(value: LoadingAdBounds): void {
    bounds = value
    if (status.value === 'shown') void native.updateBounds(value).catch(() => dispose())
  }

  function setVisible(value: boolean): void {
    if (status.value === 'shown') void native.setVisible({ visible: value }).catch(() => dispose())
  }

  return { status: readonly(status), start, updateBounds, setVisible, dispose }
}
