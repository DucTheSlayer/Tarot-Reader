import { readonly, ref } from 'vue'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { config } from '../../config'
import {
  adsQaEnabled,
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
let attempted = false
let showing: Promise<boolean> | null = null

export function preloadStartupInterstitial(): void {
  if (Capacitor.getPlatform() !== 'android' || preloadStarted || attempted) return
  preloadStarted = true
  const provider = adsQaEnabled ? 'admob' : 'appLovin'
  void (async () => {
    const ready = await initializeAdProvider(provider)
    if (!ready || attempted) return
    const adUnitId = adsQaEnabled
      ? 'ca-app-pub-3940256099942544/1033173712'
      : config.keys.applovin?.android.interstitial
    if (!adUnitId) return
    await native.preload({ provider, adUnitId })
  })().catch((error) => console.info('Startup interstitial preload unavailable.', error))
}

export function showStartupInterstitialAfterLoading(): Promise<boolean> {
  if (showing) return showing
  attempted = true
  showing = (async () => {
    try {
      if (Capacitor.getPlatform() !== 'android') return false
      if (document.visibilityState === 'hidden') {
        await native.destroy()
        return false
      }
      // No SDK initialization wait, readiness polling, or delayed replay here.
      // Loading is over: either show a cached ad now, or enter the app.
      const result = await native.showIfReady()
      if (result.shown) recordStartupInterstitialClosed()
      return result.shown
    } catch (error) {
      console.warn('Startup interstitial could not be shown.', error)
      try { await native.destroy() } catch { /* The bridge may be unavailable. */ }
      return false
    } finally {
      finished.value = true
      // Other placements can preload their next ad once this slot is consumed.
      warmInterstitialAd()
    }
  })()
  return showing
}
