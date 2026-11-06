import { readonly, ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { ALF, ALFAdMob, ALFAppLovinMAX, type NativeAdData } from '@alf/app-sdk'
import { config, startupAdsSchedule } from '../../config'
import {
  MIN_BANNER_HEIGHT_PX,
  isInterstitialCooldownComplete,
  normalizeBannerHeight
} from './adPolicy'
import { TarotAdMobUiProxy } from './tarotAdMobUiProxy'
import { claimAdInteraction, fullscreenSessionBusy, legacyFullscreenBusy } from './adActivity'
import { initializeCompanySdk, prepareCompanySdk } from './companySdk'

const ADMOB_ANDROID_TEST_IDS = {
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
  native: 'ca-app-pub-3940256099942544/2247696110'
} as const

const READY_TIMEOUT_MS = 10_000
const READY_POLL_MS = 250
const REWARDED_ON_DEMAND_TIMEOUT_MS = 2_000
const BANNER_RETRY_MIN_MS = 30_000
const BANNER_RETRY_MAX_MS = 120_000
const AD_LOAD_TIMEOUT_MS = 20_000

export interface AdProviderStatus {
  appLovin: boolean
  adMob: boolean
}

export type RewardedQaResult = 'rewarded' | 'skipped'

export const adsQaEnabled = config.settings?.dev === true
// Match the SDK fallback; do not create a second independent test-ads flag.
export const testAdsEnabled = config.settings?.testAds ?? adsQaEnabled
export const adPlatform = Capacitor.getPlatform()

const providerStatusState = ref<AdProviderStatus>({ appLovin: false, adMob: false })
const bannerVisibleState = ref(false)
const bannerHeightState = ref(MIN_BANNER_HEIGHT_PX)

export const adProviderStatus = readonly(providerStatusState)
export const bannerVisible = readonly(bannerVisibleState)
export const bannerHeight = readonly(bannerHeightState)

let initializationPromise: Promise<AdProviderStatus> | null = null
let controllerInitializationPromise: Promise<void> | null = null
let sdkControllersReady = false
let adMobInitializationPromise: Promise<boolean> | null = null
let appLovinInitializationPromise: Promise<boolean> | null = null
let bannerWanted = false
let bannerOperations: Promise<unknown> = Promise.resolve()
let bannerRetryTimer: ReturnType<typeof setTimeout> | null = null
let bannerRetryAttempt = 0
let bannerLastLoadFailedAt: number | null = null
interface LoadedBanner {
  provider: 'admob' | 'appLovin'
  adUnitId: string
}
let loadedBanner: LoadedBanner | null = null
let interstitialWarm = false
let interstitialLoadPromise: Promise<void> | null = null
let interstitialRetryTimer: ReturnType<typeof setTimeout> | null = null
let interstitialRetryAttempt = 0
let interstitialShowing = false
let rewardedWarm = false
let rewardedLoadPromise: Promise<void> | null = null
let lastFullscreenAdAt = 0
let removeRewardListeners: (() => void) | null = null

export function recordStartupInterstitialClosed(): void {
  lastFullscreenAdAt = Date.now()
}

/**
 * Frequency placements (every 2 taps, feature select, back to Home) skip their
 * ad until `cooldownMs` has passed since ANY fullscreen ad closed: startup,
 * Profile completion, detail, rewarded, legacy breaks or a previous placement.
 */
export function isFrequencyAdCooldownComplete(cooldownMs: number, now = Date.now()): boolean {
  return isInterstitialCooldownComplete(lastFullscreenAdAt, now, cooldownMs)
}

function isAndroid(): boolean {
  return Capacitor.getPlatform() === 'android'
}

function isWeb(): boolean {
  return Capacitor.getPlatform() === 'web'
}

function requireQaMode(): void {
  if (!adsQaEnabled) throw new Error('Advertising QA is disabled outside development builds.')
}

function requireAndroidQa(): void {
  requireQaMode()
  if (!isAndroid()) throw new Error('Native test ads require an Android build.')
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function withAdLoadTimeout<T>(work: Promise<T>, timeoutMs = AD_LOAD_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Ad load timed out after ${timeoutMs / 1000}s.`)), timeoutMs)
    })])
  } finally {
    clearTimeout(timer)
  }
}

async function waitForReady(check: () => Promise<boolean>, timeoutMs = READY_TIMEOUT_MS): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      if (await check()) return true
    } catch {
      // A transient provider error is treated as not-ready until timeout.
    }
    await delay(READY_POLL_MS)
  }
  return false
}

function initializeAdControllers(): Promise<void> {
  if (controllerInitializationPromise) return controllerInitializationPromise

  controllerInitializationPromise = (async () => {
    if (isWeb()) return

    try {
      const sdk = ALF.Instance
      await prepareCompanySdk()
      sdkControllersReady = true
      const initialized = initializeCompanySdk()

      // Native startup can use AdMob as soon as the unified SDK's Ads group
      // is ready, without waiting for Firebase/RemoteConfig/Storage to finish.
      adMobInitializationPromise = Promise.race([
        sdk.Ads.WhenAdMobReady(),
        initialized.then(status => status.admob === 'ok')
      ]).then(ready => {
        providerStatusState.value.adMob = ready
        return ready
      }).catch((error) => {
        console.warn('AdMob initialization failed.', error)
        return false
      })
      appLovinInitializationPromise = initialized.then(status => {
        const ready = status.applovin === 'ok'
        providerStatusState.value.appLovin = ready
        return ready
      }).catch((error) => {
        console.warn('AppLovin initialization failed.', error)
        return false
      })
    } catch (error) {
      console.warn('Advertising initialization failed.', error)
    }
  })()

  return controllerInitializationPromise
}

export async function initializeAdProvider(provider: LoadedBanner['provider']): Promise<boolean> {
  await initializeAdControllers()
  return (provider === 'admob' ? adMobInitializationPromise : appLovinInitializationPromise) ?? false
}

export function notifyAdvertisingScreenChange(done: Promise<unknown>): void {
  // Vue Router owns navigation here; SDK Screen.NavigateTo is not involved.
  // Do not initialize SDK controllers early just to report the first route.
  if (sdkControllersReady) ALF.Instance.Ads.NotifyScreenChange(done)
}

async function waitForStartupStage(ms: number): Promise<void> {
  if (isWeb() || config.settings.adsPerformance?.legacy === true) return
  await initializeAdControllers()
  if (sdkControllersReady) await ALF.Instance.Ads.WhenStartupStage(ms)
}

export function initializeAdvertising(): Promise<AdProviderStatus> {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      await initializeAdControllers()
      await Promise.all([adMobInitializationPromise, appLovinInitializationPromise])
      return providerStatusState.value
    })()
  }
  return initializationPromise
}

function queueBannerOperation<T>(operation: () => Promise<T>): Promise<T> {
  const result = bannerOperations.then(operation)
  bannerOperations = result.catch(() => undefined)
  return result
}

function cancelBannerRetry(): void {
  if (bannerRetryTimer === null) return
  clearTimeout(bannerRetryTimer)
  bannerRetryTimer = null
}

function scheduleBannerRetry(): void {
  if (!bannerWanted || bannerRetryTimer !== null || isWeb()) return
  const retryDelay = Math.min(BANNER_RETRY_MIN_MS * 2 ** Math.min(bannerRetryAttempt, 2), BANNER_RETRY_MAX_MS)
  bannerRetryAttempt++
  console.info(`Banner unavailable; retrying configured ad units in ${retryDelay / 1000}s.`)
  bannerRetryTimer = setTimeout(() => {
    bannerRetryTimer = null
    if (bannerWanted) void showBannerAd()
  }, retryDelay)
}

function bannerClient(banner: LoadedBanner) {
  if (banner.provider === 'appLovin') {
    return isAndroid()
      ? {
          showBanner: TarotAdMobUiProxy.showMaxBanner,
          hideBanner: TarotAdMobUiProxy.hideMaxBanner,
          destroyBanner: TarotAdMobUiProxy.destroyMaxBanner
        }
      : ALFAppLovinMAX
  }
  return isAndroid() ? TarotAdMobUiProxy : ALFAdMob
}

async function disposeBanner(banner: LoadedBanner): Promise<void> {
  try {
    await bannerClient(banner).destroyBanner({ adUnitId: banner.adUnitId })
  } catch {
    // A failed load may already have removed the native SDK's cache entry.
  }
}

async function loadBanner(): Promise<LoadedBanner | null> {
  if (loadedBanner) return loadedBanner
  // A queued show must not immediately repeat a preload that just got no fill.
  if (bannerLastLoadFailedAt !== null && Date.now() - bannerLastLoadFailedAt < BANNER_RETRY_MIN_MS) return null
  // Give startup native inventory the first opportunity. The SDK clock only
  // delays early calls; route changes and retries do not start a new 2.5s timer.
  await waitForStartupStage(startupAdsSchedule.bannerMs)
  const platform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android'
  const candidates: LoadedBanner[] = testAdsEnabled
    ? [{ provider: 'admob', adUnitId: ADMOB_ANDROID_TEST_IDS.banner }]
    : [
        { provider: 'admob', adUnitId: config.keys.admob?.[platform].banner ?? '' },
        { provider: 'appLovin', adUnitId: config.keys.applovin?.[platform].banner ?? '' }
      ]

  // Use sample IDs only when settings.testAds (or its dev fallback) enables them.
  for (const banner of candidates) {
    if (!banner.adUnitId || !(await initializeAdProvider(banner.provider))) continue
    try {
      if (banner.provider === 'admob') {
        const client = isAndroid() ? TarotAdMobUiProxy : ALFAdMob
        const size = await withAdLoadTimeout(client.createBanner({
          adUnitId: banner.adUnitId, position: 'BOTTOM_CENTER', size: 'ADAPTIVE', hidden: true
        }))
        bannerHeightState.value = normalizeBannerHeight(size.height)
      } else if (isAndroid()) {
        await withAdLoadTimeout(TarotAdMobUiProxy.createMaxBanner({
          adUnitId: banner.adUnitId, position: 'BOTTOM_CENTER', size: 'ADAPTIVE', hidden: true
        }))
      } else {
        await withAdLoadTimeout(ALFAppLovinMAX.createBanner({ adUnitId: banner.adUnitId, position: 'BOTTOM_CENTER' }))
      }
      await bannerClient(banner).hideBanner({ adUnitId: banner.adUnitId })
      loadedBanner = banner
      bannerLastLoadFailedAt = null
      bannerHeightState.value = Math.max(bannerHeightState.value, 64)
      if (isAndroid()) {
        try {
          const measured = await TarotAdMobUiProxy.getBannerHeight()
          if (measured.height > 0) bannerHeightState.value = normalizeBannerHeight(measured.height)
        } catch {
          // Keep the reserved fallback height when native measurement is unavailable.
        }
      }
      return banner
    } catch (error) {
      console.warn(`Banner load failed (${banner.provider}).`, error)
      await disposeBanner(banner)
    }
  }
  bannerLastLoadFailedAt = Date.now()
  return null
}

export function preloadBannerAd(): Promise<void> {
  if (isWeb()) return Promise.resolve()
  return queueBannerOperation(async () => { await loadBanner() })
}

export function showBannerAd(): Promise<boolean> {
  bannerWanted = true
  cancelBannerRetry()
  if (isWeb()) return Promise.resolve(false)
  return queueBannerOperation(async () => {
    if (!bannerWanted) return false
    // A missing native view can be recreated once, always using configured IDs.
    for (let attempt = 0; attempt < 2; attempt++) {
      const banner = await loadBanner()
      if (!banner || !bannerWanted) {
        bannerVisibleState.value = false
        scheduleBannerRetry()
        return false
      }
      try {
        await bannerClient(banner).showBanner({ adUnitId: banner.adUnitId })
        if (!bannerWanted) {
          await bannerClient(banner).hideBanner({ adUnitId: banner.adUnitId })
          return false
        }
        bannerVisibleState.value = true
        cancelBannerRetry()
        bannerRetryAttempt = 0
        return true
      } catch (error) {
        console.warn('Banner view could not be restored.', error)
        bannerVisibleState.value = false
        loadedBanner = null
        await disposeBanner(banner)
      }
    }
    bannerVisibleState.value = false
    scheduleBannerRetry()
    return false
  })
}

export function hideBannerAd(): Promise<void> {
  bannerWanted = false
  cancelBannerRetry()
  bannerRetryAttempt = 0
  bannerVisibleState.value = false
  return queueBannerOperation(async () => {
    if (!loadedBanner || bannerWanted) return
    try { await bannerClient(loadedBanner).hideBanner({ adUnitId: loadedBanner.adUnitId }) } catch {
      // Hiding is best-effort; route changes must never be blocked by an ad.
    }
  })
}

export function destroyBannerAd(): Promise<void> {
  bannerWanted = false
  cancelBannerRetry()
  bannerRetryAttempt = 0
  bannerVisibleState.value = false
  return queueBannerOperation(async () => {
    const banner = loadedBanner
    loadedBanner = null
    if (banner) await disposeBanner(banner)
  })
}

// Inspect only the cached view. Failed loads retain their existing retry delay;
// polling must not bypass backoff or request a fresh ad every 15 seconds.
export async function checkBannerHealth(): Promise<void> {
  if (!isAndroid() || !bannerWanted || !loadedBanner || document.visibilityState === 'hidden') return
  const restore = await queueBannerOperation(async () => {
    if (!bannerWanted || !loadedBanner) return false
    const state = await TarotAdMobUiProxy.getBannerState({ adUnitId: loadedBanner.adUnitId })
    if (state.exists && state.visible && state.height > 0) return false
    if (!state.exists || state.height <= 0) {
      await disposeBanner(loadedBanner)
      loadedBanner = null
      bannerVisibleState.value = false
    }
    console.info('Restoring missing or hidden banner view.')
    return true
  })
  if (restore && bannerWanted) await showBannerAd()
}

async function loadInterstitial(): Promise<void> {
  if (isWeb()) return
  const status = await initializeAdvertising()
  // A native load may complete after the app's timeout. Reuse that ad rather
  // than replacing it when the retry timer fires.
  if (interstitialRetryAttempt > 0 && await isInterstitialReady()) {
    interstitialWarm = true
    interstitialRetryAttempt = 0
    return
  }

  await waitForStartupStage(startupAdsSchedule.interstitialMs)

  if (testAdsEnabled) {
    if (!status.adMob) throw new Error('Interstitial provider unavailable.')
    await withAdLoadTimeout(TarotAdMobUiProxy.loadInterstitial({ adUnitId: ADMOB_ANDROID_TEST_IDS.interstitial }), 90_000)
  } else {
    if (!status.appLovin) throw new Error('Interstitial provider unavailable.')
    await withAdLoadTimeout(ALF.Instance.Ads.LoadInterstitial(), 90_000)
  }
  // AdController catches native load errors internally. A resolved promise is
  // not proof that an ad exists, so check the native cache before marking warm.
  if (!(await isInterstitialReady())) throw new Error('Interstitial load completed without a ready ad.')
  interstitialWarm = true
  interstitialRetryAttempt = 0
}

function scheduleInterstitialRetry(): void {
  if (interstitialRetryTimer !== null || isWeb()) return
  const delayMs = Math.min(30_000 * 2 ** Math.min(interstitialRetryAttempt++, 2), 120_000)
  console.info(`Interstitial unavailable; retrying in ${delayMs / 1000}s.`)
  interstitialRetryTimer = setTimeout(() => {
    interstitialRetryTimer = null
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      scheduleInterstitialRetry()
    } else warmInterstitialAd()
  }, delayMs)
}

export function warmInterstitialAd(): void {
  if (interstitialWarm || interstitialLoadPromise || interstitialRetryTimer !== null || isWeb()) return

  interstitialLoadPromise = loadInterstitial()
    .catch((error) => {
      interstitialWarm = false
      console.warn('Interstitial preload failed.', error)
      scheduleInterstitialRetry()
    })
    .finally(() => {
      interstitialLoadPromise = null
    })
}

async function isInterstitialReady(): Promise<boolean> {
  if (testAdsEnabled) {
    const result = await TarotAdMobUiProxy.isInterstitialReady({
      adUnitId: ADMOB_ANDROID_TEST_IDS.interstitial
    })
    return result.ready
  }

  const platform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android'
  const adUnitId = ALF.Instance.Config.get(
    `keys.applovin.${platform}.interstitial`
  ) as string | undefined
  if (!adUnitId) return false
  const result = await ALFAppLovinMAX.isInterstitialReady({ adUnitId })
  return result.ready
}

async function showPreparedInterstitial(): Promise<boolean> {
  if (!interstitialWarm) return false
  if (!(await isInterstitialReady())) {
    interstitialWarm = false
    console.info('Interstitial cache is no longer ready; preloading again.')
    warmInterstitialAd()
    return false
  }

  if (testAdsEnabled) {
    await TarotAdMobUiProxy.showInterstitial({ adUnitId: ADMOB_ANDROID_TEST_IDS.interstitial })
  } else {
    await ALF.Instance.Ads.ShowInterstitial(() => {
      lastFullscreenAdAt = Date.now()
      if (bannerWanted) void showBannerAd()
    })
  }

  interstitialWarm = false
  lastFullscreenAdAt = Date.now()
  setTimeout(warmInterstitialAd, 1_000)
  return true
}

export async function showInterstitialAtNaturalBreak(): Promise<boolean> {
  if (isWeb() || fullscreenSessionBusy.value || legacyFullscreenBusy.value || interstitialShowing || !isInterstitialCooldownComplete(lastFullscreenAdAt)) return false
  claimAdInteraction()
  legacyFullscreenBusy.value = true
  interstitialShowing = true
  try {
    await initializeAdvertising()
    if (!interstitialWarm) {
      warmInterstitialAd()
      return false
    }
    return await showPreparedInterstitial()
  } catch (error) {
    console.warn('Interstitial ad failed to show.', error)
    interstitialWarm = false
    warmInterstitialAd()
    return false
  } finally {
    interstitialShowing = false
    legacyFullscreenBusy.value = false
  }
}

async function loadRewardedAd(): Promise<void> {
  if (isWeb()) return
  const status = await initializeAdvertising()
  await waitForStartupStage(startupAdsSchedule.rewardedMs)

  if (testAdsEnabled) {
    if (!status.adMob) return
    await TarotAdMobUiProxy.loadRewardedAd({ adUnitId: ADMOB_ANDROID_TEST_IDS.rewarded })
  } else {
    if (!status.appLovin) return
    await ALF.Instance.Ads.LoadRewardedVideo()
  }
  rewardedWarm = true
}

export function warmRewardedAd(): void {
  if (rewardedWarm || rewardedLoadPromise || isWeb()) return

  rewardedLoadPromise = loadRewardedAd()
    .catch((error) => console.warn('Rewarded preload failed.', error))
    .finally(() => {
      rewardedLoadPromise = null
    })
}

async function isRewardedReady(): Promise<boolean> {
  if (testAdsEnabled) {
    const result = await TarotAdMobUiProxy.isRewardedAdReady({
      adUnitId: ADMOB_ANDROID_TEST_IDS.rewarded
    })
    return result.ready
  }

  const platform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android'
  const adUnitId = ALF.Instance.Config.get(
    `keys.applovin.${platform}.rewarded`
  ) as string | undefined
  if (!adUnitId) return false
  const result = await ALFAppLovinMAX.isRewardedAdReady({ adUnitId })
  return result.ready
}

function warmNextRewardedAd(): void {
  rewardedWarm = false
  setTimeout(warmRewardedAd, 3_000)
}

export async function preloadAppOpenAd(): Promise<void> {
  if (isWeb()) return
  const status = await initializeAdvertising()
  if (!status.adMob) return

  try {
    if (testAdsEnabled) {
      await TarotAdMobUiProxy.loadOpenAppAd({ adUnitId: ADMOB_ANDROID_TEST_IDS.appOpen })
    } else {
      await ALF.Instance.Ads.LoadAdMobAppOpenAd()
    }
  } catch (error) {
    console.warn('App Open ad preload failed.', error)
  }
}

async function isAppOpenReady(): Promise<boolean> {
  if (testAdsEnabled) {
    const result = await TarotAdMobUiProxy.isOpenAppAdReady({ adUnitId: ADMOB_ANDROID_TEST_IDS.appOpen })
    return result.ready
  }
  return ALF.Instance.Ads.IsAdMobAppOpenAdReady()
}

export async function showAppOpenAdAtStartup(): Promise<boolean> {
  if (isWeb()) return false
  const status = await initializeAdvertising()
  if (!status.adMob) return false

  try {
    if (!(await waitForReady(isAppOpenReady, 5_000))) return false
    if (testAdsEnabled) {
      await TarotAdMobUiProxy.showOpenAppAd({ adUnitId: ADMOB_ANDROID_TEST_IDS.appOpen })
    } else {
      await ALF.Instance.Ads.ShowAdMobAppOpenAd()
    }
    lastFullscreenAdAt = Date.now()
    return true
  } catch (error) {
    console.warn('App Open ad failed to show.', error)
    return false
  }
}

export async function showQaBanner(): Promise<boolean> {
  requireAndroidQa()
  return showBannerAd()
}

export async function showQaInterstitial(): Promise<boolean> {
  requireAndroidQa()
  const status = await initializeAdvertising()
  if (!status.adMob) return false

  await TarotAdMobUiProxy.loadInterstitial({ adUnitId: ADMOB_ANDROID_TEST_IDS.interstitial })
  const ready = await waitForReady(async () => {
    const result = await TarotAdMobUiProxy.isInterstitialReady({
      adUnitId: ADMOB_ANDROID_TEST_IDS.interstitial
    })
    return result.ready
  })
  if (!ready) return false
  await TarotAdMobUiProxy.showInterstitial({ adUnitId: ADMOB_ANDROID_TEST_IDS.interstitial })
  return true
}

export async function showRewardedAd(
  onResult: (result: RewardedQaResult) => void
): Promise<boolean> {
  if (isWeb() || fullscreenSessionBusy.value || legacyFullscreenBusy.value) return false
  claimAdInteraction()
  legacyFullscreenBusy.value = true
  try { return await performRewardedAd(onResult) }
  finally { legacyFullscreenBusy.value = false }
}

async function performRewardedAd(
  onResult: (result: RewardedQaResult) => void
): Promise<boolean> {
  if (isWeb()) return false
  const status = await initializeAdvertising()

  if (testAdsEnabled ? !status.adMob : !status.appLovin) return false

  if (!rewardedWarm) warmRewardedAd()

  const ready = await waitForReady(isRewardedReady, REWARDED_ON_DEMAND_TIMEOUT_MS)
  if (!ready) {
    rewardedWarm = false
    warmRewardedAd()
    return false
  }

  if (testAdsEnabled) {
    removeRewardListeners?.()
    let completed = false
    const complete = (result: RewardedQaResult) => {
      if (completed) return
      completed = true
      onResult(result)
      removeRewardListeners?.()
      warmNextRewardedAd()
    }
    const rewardListener = await ALFAdMob.addListener(
      'OnRewardedAdReceivedRewardEvent',
      () => complete('rewarded')
    )
    const skipListener = await ALFAdMob.addListener(
      'OnRewardedAdSkippedEvent',
      () => complete('skipped')
    )
    removeRewardListeners = () => {
      rewardListener.remove()
      skipListener.remove()
      removeRewardListeners = null
    }

    rewardedWarm = false
    await TarotAdMobUiProxy.showRewardedAd({ adUnitId: ADMOB_ANDROID_TEST_IDS.rewarded })
    lastFullscreenAdAt = Date.now()
    return true
  }

  if (!status.appLovin) return false
  const platform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android'
  const adUnitId = ALF.Instance.Config.get(
    `keys.applovin.${platform}.rewarded`
  ) as string | undefined
  if (!adUnitId) return false

  rewardedWarm = false
  await ALF.Instance.Ads.ShowRewardedVideo((result) => {
    if (bannerWanted) void showBannerAd()
    onResult(result)
    warmRewardedAd()
  })
  lastFullscreenAdAt = Date.now()
  return true
}

export async function showQaRewarded(
  onResult: (result: RewardedQaResult) => void
): Promise<boolean> {
  requireAndroidQa()
  return showRewardedAd(onResult)
}

export async function showQaAppOpen(): Promise<boolean> {
  requireAndroidQa()
  await preloadAppOpenAd()
  return showAppOpenAdAtStartup()
}

const WEB_NATIVE_PREVIEW: NativeAdData = {
  adUnitId: 'web-preview',
  headline: 'Test Ad · Discover Your Daily Card',
  body: 'This preview checks the native ad layout. Android loads Google test inventory.',
  callToAction: 'Explore',
  iconUrl: '',
  imageUrl: '',
  hasVideoContent: false,
  mediaAspectRatio: 0,
  videoDuration: 0,
  videoCustomControlsEnabled: false,
  price: '',
  store: '',
  starRating: 0,
  advertiser: 'Tarot QA'
}

const QA_NATIVE_SLOT = 'tarot-advertising-qa'
let qaNativeGeneration = 0
export interface QaNativeRect {
  x: number
  y: number
  width: number
  height: number
}

export async function loadQaNativeAd(rect?: QaNativeRect): Promise<NativeAdData | null> {
  requireQaMode()
  if (isWeb()) return WEB_NATIVE_PREVIEW
  requireAndroidQa()
  if (!rect || rect.width < 300 || rect.height < 250) return null
  const generation = ++qaNativeGeneration

  const status = await initializeAdvertising()
  if (!status.adMob || generation !== qaNativeGeneration) return null
  try {
    const options = { adUnitId: ADMOB_ANDROID_TEST_IDS.native, slot: QA_NATIVE_SLOT }
    const ad = await TarotAdMobUiProxy.loadNativeAd(options)
    if (generation !== qaNativeGeneration) return null
    await TarotAdMobUiProxy.showNativeAd({ ...options, template: 'mrec', rect })
    if (generation !== qaNativeGeneration) return null
    return ad
  } catch (error) {
    console.warn('Native test ad failed to load.', error)
    return null
  }
}

export async function updateQaNativeAdRect(rect: QaNativeRect): Promise<void> {
  if (!adsQaEnabled || !isAndroid()) return
  await TarotAdMobUiProxy.updateNativeAdRect({ slot: QA_NATIVE_SLOT, rect })
}

export async function cleanupQaAds(): Promise<void> {
  ++qaNativeGeneration
  removeRewardListeners?.()
  if (!adsQaEnabled || !isAndroid()) return
  try {
    await TarotAdMobUiProxy.destroyNativeAd({ slot: QA_NATIVE_SLOT })
  } catch {
    // Cleanup is best-effort.
  }
}
