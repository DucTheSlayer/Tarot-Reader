import { readonly, ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { loadingAdsConfig, onboardingAdsConfig } from '../../config'
import { testAdsEnabled, initializeAdProvider } from './advertising'
import { NativeAdBridge as native, type NativeAdBounds as LoadingAdBounds } from './nativeAdView'

// Each language/introduction placement owns a session separate from startup
// loading: no five-second hold or refresh. Introduction slides share one view.
export function createOnboardingNativeAd(
  theme: 'onboarding' | 'profile' = 'onboarding',
  prepareMrecBounds?: () => Promise<LoadingAdBounds | null>,
  prepareLoadedBounds?: (format: 'native' | 'mrec', signal: AbortSignal) => Promise<LoadingAdBounds | null>
) {
  const placement = theme === 'profile' ? 'Profile' : 'Introduction'
  const status = ref<'loading' | 'ready' | 'attaching' | 'shown' | 'unavailable' | 'disposed'>('loading')
  const controller = new AbortController()
  let bounds: LoadingAdBounds | null = null
  let loading: Promise<boolean> | null = null
  let disposal: Promise<void> | null = null
  let disposed = false
  let wantsVisible = true
  let resumeDisplay: (() => void) | undefined

  async function waitUntilVisible(): Promise<void> {
    if (wantsVisible || disposed) return
    await new Promise<void>((resolve, reject) => {
      const abort = () => { cleanup(); reject(new Error(`${placement} ad cancelled.`)) }
      const resume = () => { cleanup(); resolve() }
      function cleanup() {
        controller.signal.removeEventListener('abort', abort)
        if (resumeDisplay === resume) resumeDisplay = undefined
      }
      resumeDisplay = resume
      controller.signal.addEventListener('abort', abort, { once: true })
      if (controller.signal.aborted) abort()
    })
  }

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

  function start(value: LoadingAdBounds | null): Promise<boolean> {
    bounds = value
    if (disposed) return Promise.resolve(false)
    if (loading) return loading
    if (Capacitor.getPlatform() !== 'android') {
      status.value = 'unavailable'
      return Promise.resolve(false)
    }
    loading = (async () => {
      const units = testAdsEnabled
        ? [{ name: 'QA Native Video', provider: 'admob' as const, adUnitId: onboardingAdsConfig.qaVideoAdUnitId }]
        : loadingAdsConfig.units
      for (const unit of units) {
        if (disposed) break
        // The compact native slot can expand for MAX only after the screen
        // measures a real 300 × 250 area clear of its navigation controls.
        if (theme === 'profile' && unit.provider === 'appLovin' && !prepareMrecBounds && !prepareLoadedBounds) continue
        const timeoutMs = unit.provider === 'appLovin' ? onboardingAdsConfig.mrecTimeoutMs : onboardingAdsConfig.nativeTimeoutMs
        try {
          if (theme === 'profile' && unit.provider === 'appLovin' && !prepareLoadedBounds) {
            await waitUntilVisible()
            if (disposed) break
            await bounded(async (current) => {
              const value = await prepareMrecBounds!()
              if (!current() || !value || value.width < 300 || value.height < 250) throw new Error('Profile MREC does not fit.')
              bounds = value
            }, loadingAdsConfig.showTimeoutMs)
          }
          let format: 'native' | 'mrec' = unit.provider === 'appLovin' ? 'mrec' : 'native'
          await bounded(async (current) => {
            const ready = await initializeAdProvider(unit.provider)
            if (!ready || !current()) throw new Error('Introduction ad provider unavailable.')
            const info = await native.load({ provider: unit.provider, adUnitId: unit.adUnitId, theme, timeoutMs })
            if (!current()) throw new Error('Introduction ad request expired.')
            if (info) format = info.format
            if (info) console.info(`${placement} ad ${unit.name} loaded.`, info)
          }, timeoutMs)
          if (prepareLoadedBounds) {
            status.value = 'ready'
            bounds = await prepareLoadedBounds(format, controller.signal)
            if (disposed) break
            if (!bounds) {
              await clearNative()
              status.value = 'unavailable'
              return false
            }
            status.value = 'attaching'
          }
          // A keyboard or transient viewport change hides the view without
          // discarding a loaded ad or starting a new network request.
          await waitUntilVisible()
          await bounded(async (current) => {
            if (!current() || !bounds || document.visibilityState === 'hidden') throw new Error('Introduction is hidden.')
            await native.show(bounds)
          }, loadingAdsConfig.showTimeoutMs)
          if (disposed) break
          if (!wantsVisible || document.visibilityState === 'hidden') await native.setVisible({ visible: false })
          status.value = 'shown'
          return true
        } catch (error) {
          await clearNative()
          if (disposed) break
          console.info(`${placement} ad ${unit.name} unavailable.`, error)
          // Once inventory is loaded, a presentation failure must not restart the waterfall.
          if (prepareLoadedBounds && status.value !== 'loading') break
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

  async function updateBounds(value: LoadingAdBounds): Promise<boolean> {
    bounds = value
    if (status.value === 'shown') {
      try { await native.updateBounds(value) }
      catch (error) {
        wantsVisible = false
        try { await native.setVisible({ visible: false }) } catch { /* The screen will retry measuring. */ }
        console.info(`${placement} ad hidden while viewport changes.`, error)
        return false
      }
    }
    return !disposed
  }

  function setVisible(value: boolean): void {
    if (disposed) return
    wantsVisible = value
    if (value) resumeDisplay?.()
    if (status.value === 'shown') void native.setVisible({ visible: value }).catch(() => dispose())
    else if (!value && loading) void native.setVisible({ visible: false }).catch(() => {})
  }

  return { status: readonly(status), start, updateBounds, setVisible, dispose }
}
