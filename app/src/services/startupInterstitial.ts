import { readonly, ref } from 'vue'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { config, startupInterstitialConfig } from '../../config'
import {
  testAdsEnabled,
  initializeAdProvider,
  recordStartupInterstitialClosed,
  warmInterstitialAd
} from './advertising'

interface StartupInterstitialPlugin {
  preload(options: { provider: 'admob' | 'appLovin'; adUnitId: string }): Promise<void>
  // Resolves when the ad closes or fails; an unready ad is skipped immediately.
  showIfReady(): Promise<{ shown: boolean }>
  destroy(): Promise<void>
}

const native = registerPlugin<StartupInterstitialPlugin>('TarotStartupInterstitial')
const finished = ref(Capacitor.getPlatform() !== 'android')
export const startupInterstitialFinished = readonly(finished)
let preloadStarted = false
let preloadStartedAt = 0
let preloadState: 'pending' | 'ready' | 'failed' = 'failed'
let preloadSettled: (() => void) | null = null
// Once the wait is over the slot is consumed: a late load is never replayed.
let waitOver = false
let showing: Promise<boolean> | null = null

function settlePreload(state: 'ready' | 'failed') {
  preloadState = state
  preloadSettled?.()
  preloadSettled = null
}

// Waits for an in-flight preload, at most until the launch budget (counted
// from app open) ends, or until the app leaves the foreground.
function waitForPreload(): Promise<void> {
  if (preloadState !== 'pending') return Promise.resolve()
  const remaining = preloadStartedAt + startupInterstitialConfig.waitMs - Date.now()
  if (remaining <= 0) return Promise.resolve()
  return new Promise<void>((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = () => {
      clearTimeout(timer)
      document.removeEventListener?.('visibilitychange', hidden)
      preloadSettled = null
      resolve()
    }
    const hidden = () => { if (document.visibilityState === 'hidden') finish() }
    timer = setTimeout(finish, remaining)
    document.addEventListener?.('visibilitychange', hidden)
    preloadSettled = finish
  })
}

export function preloadStartupInterstitial(): void {
  if (Capacitor.getPlatform() !== 'android' || preloadStarted || waitOver || showing) return
  preloadStarted = true
  preloadStartedAt = Date.now()
  preloadState = 'pending'
  const provider = testAdsEnabled ? 'admob' : 'appLovin'
  void (async () => {
    const ready = await initializeAdProvider(provider)
    if (!ready || waitOver) return settlePreload('failed')
    const adUnitId = testAdsEnabled
      ? 'ca-app-pub-3940256099942544/1033173712'
      : config.keys.applovin?.android.interstitial
    if (!adUnitId) return settlePreload('failed')
    await native.preload({ provider, adUnitId })
    settlePreload('ready')
  })().catch((error) => {
    settlePreload('failed')
    console.info('Startup interstitial preload unavailable.', error)
  })
}

export function showStartupInterstitialAfterLoading(): Promise<boolean> {
  if (showing) return showing
  showing = (async () => {
    try {
      if (Capacitor.getPlatform() !== 'android') return false
      // Loading is over. A preload still in flight gets the rest of the launch
      // budget (15 s from app open); a failed/no-fill preload enters at once.
      if (document.visibilityState !== 'hidden') await waitForPreload()
      waitOver = true
      if (document.visibilityState === 'hidden') {
        await native.destroy()
        return false
      }
      const result = await native.showIfReady()
      if (result.shown) recordStartupInterstitialClosed()
      return result.shown
    } catch (error) {
      console.warn('Startup interstitial could not be shown.', error)
      try { await native.destroy() } catch { /* The bridge may be unavailable. */ }
      return false
    } finally {
      waitOver = true
      finished.value = true
      // Other placements can preload their next ad once this slot is consumed.
      warmInterstitialAd()
    }
  })()
  return showing
}
