import { readonly, ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { loadingAdsConfig } from '../../config'
import { adsQaEnabled, initializeAdProvider } from './advertising'
import { NativeAdBridge as native, type NativeAdBounds as LoadingAdBounds } from './nativeAdView'
export type { NativeAdBounds as LoadingAdBounds } from './nativeAdView'
const finished = ref(Capacitor.getPlatform() !== 'android')
const visible = ref(false)
const reserved = ref(false)
export const loadingAdFinished = readonly(finished)
export const loadingAdVisible = readonly(visible)
export const loadingAdReserved = readonly(reserved)

let flow: Promise<void> | null = null
let controller: AbortController | null = null
let bounds: LoadingAdBounds | null = null

// Each attempt includes initialization as well as the ad request. Expired
// initialization callbacks must never begin a late request after fallback.
async function attempt<T>(
  work: (isCurrent: () => boolean) => Promise<T>,
  signal: AbortSignal,
  timeoutMs: number
): Promise<T> {
  let active = true
  let timer: ReturnType<typeof setTimeout> | undefined
  let abort = () => {}
  const stopped = new Promise<never>((_, reject) => {
    abort = () => reject(new Error('Loading advertising cancelled.'))
    signal.addEventListener('abort', abort, { once: true })
    timer = setTimeout(() => reject(new Error('Loading advertising timed out.')), timeoutMs)
    if (signal.aborted) abort()
  })
  try {
    return await Promise.race([work(() => active && !signal.aborted), stopped])
  } finally {
    active = false
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}

async function destroyNative(): Promise<void> {
  visible.value = false
  reserved.value = false
  try {
    await native.destroy()
  } catch (error) {
    console.warn('Could not clear the loading ad.', error)
  }
}

export function updateLoadingAdBounds(value: LoadingAdBounds): void {
  bounds = value
  if (visible.value) void native.updateBounds(value).catch(() => cancelLoadingAdvertising())
}

export function setLoadingAdVisible(value: boolean): void {
  if (visible.value) void native.setVisible({ visible: value }).catch(() => cancelLoadingAdvertising())
  // Do not hold startup or replay its native ad after returning from background.
  if (!value) cancelLoadingAdvertising()
}

export function finishLoadingAdvertisingForContent(): void {
  // Only an acknowledged first frame commits the five-second display hold.
  // Data readiness wins while initializing, loading, or attaching the view.
  if (!visible.value) cancelLoadingAdvertising()
}

export function cancelLoadingAdvertising(): void {
  // The flow clears the native view before releasing the loading screen.
  // Before a flow starts there is no native ad to clean up.
  if (controller) controller.abort()
  else finished.value = true
}

function holdAd(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', done)
      resolve()
    }
    const timer = setTimeout(done, loadingAdsConfig.displayMs)
    signal.addEventListener('abort', done, { once: true })
    if (signal.aborted) done()
  })
}

type PrepareLoadingBounds = (signal: AbortSignal) => Promise<LoadingAdBounds | null>

export function startLoadingAdvertising(value: LoadingAdBounds | PrepareLoadingBounds): Promise<void> {
  if (finished.value) return Promise.resolve()
  if (flow) return flow
  bounds = typeof value === 'function' ? null : value
  controller = new AbortController()
  const signal = controller.signal
  flow = (async () => {
    // QA uses only Google's sample native inventory; production uses exactly
    // the three units from the sheet and never falls back to sample inventory.
    const units = adsQaEnabled
      ? [{ name: 'QA Native', provider: 'admob' as const, adUnitId: 'ca-app-pub-3940256099942544/2247696110' }]
      : loadingAdsConfig.units
    try {
      for (const unit of units) {
        if (signal.aborted) break
        let loaded = false
        try {
          await attempt(async (isCurrent) => {
            const ready = await initializeAdProvider(unit.provider)
            if (!isCurrent()) throw new Error('Loading advertising attempt expired.')
            if (!ready) throw new Error(`${unit.provider} is unavailable.`)
            await native.load({ provider: unit.provider, adUnitId: unit.adUnitId })
            if (!isCurrent()) throw new Error('Loading advertising attempt expired.')
            if (document.visibilityState === 'hidden') throw new Error('Loading screen is hidden.')
          }, signal, loadingAdsConfig.attemptTimeoutMs)
          loaded = true
          // Loading near the request deadline must still leave a separate
          // budget for the first visible frame, followed by the full hold.
          await attempt(async (isCurrent) => {
            reserved.value = true
            if (typeof value === 'function') bounds = await value(signal)
            if (!isCurrent() || !bounds) throw new Error('Loading screen is unavailable.')
            await native.show(bounds)
          }, signal, loadingAdsConfig.showTimeoutMs)
          if (signal.aborted) break
          if (document.visibilityState === 'hidden') break
          visible.value = true
          // Bound the additional launch delay; database loading continues in
          // parallel. The slot is removed before the Home banner is mounted.
          await holdAd(signal)
          break
        } catch (error) {
          if (!signal.aborted) console.info(`Loading ad ${unit.name} ${loaded ? 'could not be displayed' : 'missed'}.`, error)
        } finally {
          // Cancels the pending native request and invalidates late callbacks
          // before the next provider can start.
          await destroyNative()
        }
        // Inventory success ends the waterfall, even if layout/show failed.
        if (loaded) break
        if (document.visibilityState === 'hidden') break
      }
    } finally {
      controller = null
      finished.value = true
    }
  })()
  return flow
}
