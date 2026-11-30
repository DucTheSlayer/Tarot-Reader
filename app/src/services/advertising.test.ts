import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import 'vue'

const mocks = vi.hoisted(() => ({
  config: {
    settings: {
      dev: false,
      testAds: undefined as boolean | undefined,
      adsPerformance: { legacy: false, startupAnchor: 'admob', maxConcurrentLoads: 2 }
    },
    keys: {
      admob: { android: { banner: 'ca-app-pub-8467610367562059/1817413428' } },
      applovin: { android: { banner: 'a9dd9b0347f7faa4', interstitial: 'ce264f1335f42a81', rewarded: 'd5b8923b3904d789' } }
    }
  },
  companyInit: vi.fn(),
  native: {
    createBanner: vi.fn(), showBanner: vi.fn(), hideBanner: vi.fn(), destroyBanner: vi.fn(),
    getBannerHeight: vi.fn(), getBannerState: vi.fn(), createMaxBanner: vi.fn(), showMaxBanner: vi.fn(),
    hideMaxBanner: vi.fn(), destroyMaxBanner: vi.fn(),
    loadNativeAd: vi.fn(), showNativeAd: vi.fn(), destroyNativeAd: vi.fn(), updateNativeAdRect: vi.fn()
  },
  sdk: {
    initControllers: vi.fn(),
    Config: { set: vi.fn(), get: vi.fn() },
    Analytics: { init: vi.fn() },
    Ads: {
      SetPerformanceOptions: vi.fn(), NotifyScreenChange: vi.fn(), WhenStartupStage: vi.fn(), WhenAdMobReady: vi.fn(),
      init: vi.fn(), initAdMob: vi.fn(), LoadBannerAd: vi.fn(), ShowBannerAd: vi.fn(),
      LoadInterstitial: vi.fn(), ShowInterstitial: vi.fn(),
      LoadRewardedVideo: vi.fn(), ShowRewardedVideo: vi.fn()
    }
  },
  max: { isInterstitialReady: vi.fn(), isRewardedAdReady: vi.fn() }
}))

vi.mock('../../config', () => ({
  config: mocks.config,
  startupAdsSchedule: { bannerMs: 2_500, interstitialMs: 5_000, rewardedMs: 5_000 }
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android' } }))
vi.mock('@alf/app-sdk', () => ({ ALF: { Instance: mocks.sdk }, ALFAdMob: {}, ALFAppLovinMAX: mocks.max }))
vi.mock('./companySdk', () => ({
  prepareCompanySdk: mocks.sdk.initControllers,
  initializeCompanySdk: mocks.companyInit
}))
vi.mock('./tarotAdMobUiProxy', () => ({ TarotAdMobUiProxy: mocks.native }))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((complete) => { resolve = complete })
  return { promise, resolve }
}

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  mocks.config.settings.dev = false
  mocks.config.settings.testAds = undefined
  vi.useFakeTimers()
  vi.stubGlobal('document', { visibilityState: 'visible' })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
  mocks.sdk.initControllers.mockResolvedValue(undefined)
  mocks.sdk.Ads.init.mockResolvedValue(undefined)
  mocks.sdk.Ads.initAdMob.mockResolvedValue(undefined)
  mocks.sdk.Ads.WhenAdMobReady.mockResolvedValue(true)
  mocks.companyInit.mockImplementation(async () => {
    await Promise.all([mocks.sdk.Ads.initAdMob(), mocks.sdk.Ads.init()])
    return { admob: 'ok', applovin: 'ok', appsflyer: 'pending', timings: {} }
  })
  mocks.sdk.Ads.WhenStartupStage.mockResolvedValue(undefined)
  mocks.sdk.Analytics.init.mockResolvedValue(undefined)
  mocks.sdk.Ads.LoadInterstitial.mockResolvedValue(undefined)
  mocks.sdk.Ads.ShowInterstitial.mockResolvedValue(undefined)
  mocks.sdk.Ads.LoadRewardedVideo.mockResolvedValue(undefined)
  mocks.sdk.Ads.ShowRewardedVideo.mockResolvedValue(undefined)
  mocks.sdk.Config.get.mockImplementation((path: string) => {
    return path.split('.').reduce<unknown>((value, key) => (value as Record<string, unknown>)[key], mocks.config)
  })
  mocks.native.createBanner.mockResolvedValue({ width: 360, height: 60 })
  mocks.native.getBannerHeight.mockResolvedValue({ height: 60 })
  mocks.native.getBannerState.mockResolvedValue({ exists: true, visible: true, height: 60 })
  for (const method of ['showBanner', 'hideBanner', 'destroyBanner', 'createMaxBanner', 'showMaxBanner', 'hideMaxBanner', 'destroyMaxBanner'] as const) {
    mocks.native[method].mockResolvedValue(undefined)
  }
  mocks.max.isInterstitialReady.mockResolvedValue({ ready: true })
  mocks.max.isRewardedAdReady.mockResolvedValue({ ready: true })
})

describe('SDK test-ads flag and app QA flag', () => {
  it('waits for the SDK banner stage and shares one request across preload/show', async () => {
    const stage = deferred<void>()
    mocks.sdk.Ads.WhenStartupStage.mockReturnValue(stage.promise)
    const ads = await import('./advertising')
    const preload = ads.preloadBannerAd()
    const show = ads.showBannerAd()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.sdk.Ads.WhenStartupStage).toHaveBeenCalledExactlyOnceWith(2_500)
    expect(mocks.native.createBanner).not.toHaveBeenCalled()
    stage.resolve()
    await Promise.all([preload, show])
    expect(mocks.native.createBanner).toHaveBeenCalledOnce()
    expect(mocks.sdk.Ads.WhenStartupStage).toHaveBeenCalledOnce()
  })

  it('waits for the SDK background interstitial stage without queuing duplicate loads', async () => {
    const stage = deferred<void>()
    mocks.sdk.Ads.WhenStartupStage.mockReturnValue(stage.promise)
    const ads = await import('./advertising')
    ads.warmInterstitialAd()
    ads.warmInterstitialAd()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.sdk.Ads.WhenStartupStage).toHaveBeenCalledExactlyOnceWith(5_000)
    expect(mocks.sdk.Ads.LoadInterstitial).not.toHaveBeenCalled()
    stage.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalledOnce()
  })

  it('waits for the SDK rewarded stage without queuing duplicate loads', async () => {
    const stage = deferred<void>()
    mocks.sdk.Ads.WhenStartupStage.mockReturnValue(stage.promise)
    const ads = await import('./advertising')
    ads.warmRewardedAd()
    ads.warmRewardedAd()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.sdk.Ads.WhenStartupStage).toHaveBeenCalledExactlyOnceWith(5_000)
    expect(mocks.sdk.Ads.LoadRewardedVideo).not.toHaveBeenCalled()
    stage.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.sdk.Ads.LoadRewardedVideo).toHaveBeenCalledOnce()
  })

  it('shares unified SDK initialization between concurrent ad providers', async () => {
    const ads = await import('./advertising')
    await Promise.all([ads.initializeAdvertising(), ads.initializeAdProvider('admob'), ads.initializeAdProvider('appLovin')])
    expect(mocks.companyInit).toHaveBeenCalledOnce()
    expect(mocks.sdk.initControllers).toHaveBeenCalledOnce()
    expect(mocks.sdk.Ads.SetPerformanceOptions).not.toHaveBeenCalled()
    expect(mocks.sdk.Config.set).not.toHaveBeenCalled()
    expect(mocks.sdk.Analytics.init).not.toHaveBeenCalled()
  })

  it('reports Vue route rendering to the SDK scheduler without starting or duplicating initialization', async () => {
    const ads = await import('./advertising')
    const render = Promise.resolve()
    ads.notifyAdvertisingScreenChange(render)
    expect(mocks.sdk.initControllers).not.toHaveBeenCalled()
    expect(mocks.sdk.Ads.NotifyScreenChange).not.toHaveBeenCalled()
    await ads.initializeAdvertising()
    ads.notifyAdvertisingScreenChange(render)
    expect(mocks.sdk.Ads.NotifyScreenChange).toHaveBeenCalledExactlyOnceWith(render)
    expect(mocks.sdk.initControllers).toHaveBeenCalledOnce()
  })
  it.each([
    { dev: false, testAds: true, expected: true },
    { dev: true, testAds: false, expected: false },
    { dev: true, testAds: undefined, expected: true },
    { dev: false, testAds: undefined, expected: false }
  ])('uses testAds=$testAds with dev=$dev for inventory only', async ({ dev, testAds, expected }) => {
    mocks.config.settings.dev = dev
    mocks.config.settings.testAds = testAds
    const ads = await import('./advertising')
    expect(ads.adsQaEnabled).toBe(dev)
    expect(ads.testAdsEnabled).toBe(expected)
    await ads.showBannerAd()
    expect(mocks.native.createBanner).toHaveBeenCalledWith(expect.objectContaining({
      adUnitId: expected ? 'ca-app-pub-3940256099942544/9214589741' : mocks.config.keys.admob.android.banner
    }))
    expect(mocks.companyInit).toHaveBeenCalledOnce()
    expect(mocks.sdk.Ads.initAdMob).toHaveBeenCalledOnce()
    expect(mocks.sdk.Ads.init).toHaveBeenCalledOnce()
  })

  it('does not unlock the app QA tools when only SDK test ads are enabled', async () => {
    mocks.config.settings.testAds = true
    const ads = await import('./advertising')
    await expect(ads.loadQaNativeAd({ x: 0, y: 0, width: 300, height: 250 })).rejects.toThrow('Advertising QA is disabled')
    expect(mocks.native.loadNativeAd).not.toHaveBeenCalled()
  })
})

describe('interstitial cache recovery', () => {
  it('does not open SDK interstitial or rewarded over an app-owned fullscreen placement', async () => {
    const ads = await import('./advertising')
    const { fullscreenSessionBusy } = await import('./adActivity')
    fullscreenSessionBusy.value = true
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(false)
    expect(await ads.showRewardedAd(vi.fn())).toBe(false)
    expect(mocks.sdk.Ads.ShowInterstitial).not.toHaveBeenCalled()
    expect(mocks.sdk.Ads.ShowRewardedVideo).not.toHaveBeenCalled()
  })

  it('claims a rewarded tap before asynchronous readiness checks and releases a missed request', async () => {
    const ads = await import('./advertising')
    const activity = await import('./adActivity')
    const version = activity.getAdRequestVersion()
    mocks.max.isRewardedAdReady.mockResolvedValue({ ready: false })
    const flow = ads.showRewardedAd(vi.fn())
    expect(activity.getAdRequestVersion()).toBeGreaterThan(version)
    expect(activity.legacyFullscreenBusy.value).toBe(true)
    await vi.advanceTimersByTimeAsync(2_500)
    expect(await flow).toBe(false)
    expect(activity.legacyFullscreenBusy.value).toBe(false)
  })

  it('retries a load the SDK resolves without a ready ad, independently of rewarded', async () => {
    mocks.max.isInterstitialReady.mockResolvedValue({ ready: false })
    const ads = await import('./advertising')
    ads.warmInterstitialAd()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalledOnce()
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(false)
    expect(mocks.sdk.Ads.ShowInterstitial).not.toHaveBeenCalled()
    mocks.max.isInterstitialReady.mockResolvedValueOnce({ ready: false }).mockResolvedValue({ ready: true })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalledTimes(2)
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(true)
    expect(mocks.sdk.Ads.ShowRewardedVideo).not.toHaveBeenCalled()
  })

  it('invalidates an expired cached ad and loads a replacement', async () => {
    const ads = await import('./advertising')
    ads.warmInterstitialAd()
    await vi.advanceTimersByTimeAsync(0)
    mocks.max.isInterstitialReady.mockResolvedValueOnce({ ready: false })
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(false)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalledTimes(2)
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(true)
  })

  it('recovers from a load that never settles', async () => {
    mocks.sdk.Ads.LoadInterstitial.mockReturnValueOnce(new Promise(() => {}))
    mocks.max.isInterstitialReady.mockResolvedValueOnce({ ready: false })
    const ads = await import('./advertising')
    ads.warmInterstitialAd()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalledTimes(2)
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(true)
  })

  it('preserves the 60-second cooldown after startup without requiring rewarded', async () => {
    const ads = await import('./advertising')
    ads.recordStartupInterstitialClosed()
    ads.warmInterstitialAd()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(59_999)
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(true)
  })

  it('reuses an ad that finishes loading after timeout instead of replacing it', async () => {
    mocks.sdk.Ads.LoadInterstitial.mockReturnValueOnce(new Promise(() => {}))
    const ads = await import('./advertising')
    ads.warmInterstitialAd()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalledOnce()
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(true)
  })

  it('does not send retry requests while the app is in the background', async () => {
    mocks.max.isInterstitialReady.mockResolvedValue({ ready: false })
    const ads = await import('./advertising')
    ads.warmInterstitialAd()
    await vi.advanceTimersByTimeAsync(0)
    vi.stubGlobal('document', { visibilityState: 'hidden' })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalledOnce()
    vi.stubGlobal('document', { visibilityState: 'visible' })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalledTimes(2)
  })
})

describe('SDK 1.6 native QA migration', () => {
  const rect = { x: 20, y: 400, width: 300, height: 250 }

  it('renders test inventory in an isolated SDK native view with the MREC template', async () => {
    mocks.config.settings.dev = true
    const ad = { headline: 'Test ad', hasVideoContent: false }
    mocks.native.loadNativeAd.mockResolvedValue(ad)
    const ads = await import('./advertising')
    expect(await ads.loadQaNativeAd(rect)).toBe(ad)
    expect(mocks.native.showNativeAd).toHaveBeenCalledWith({
      adUnitId: 'ca-app-pub-3940256099942544/2247696110',
      slot: 'tarot-advertising-qa', template: 'mrec', rect
    })
    await ads.cleanupQaAds()
    expect(mocks.native.destroyNativeAd).toHaveBeenCalledWith({ slot: 'tarot-advertising-qa' })
  })

  it('does not show a native ad that finishes loading after the QA screen closes', async () => {
    mocks.config.settings.dev = true
    const load = deferred<unknown>()
    mocks.native.loadNativeAd.mockReturnValue(load.promise)
    const ads = await import('./advertising')
    const pending = ads.loadQaNativeAd(rect)
    await vi.waitFor(() => expect(mocks.native.loadNativeAd).toHaveBeenCalledOnce())
    await ads.cleanupQaAds()
    load.resolve({ headline: 'Late ad' })
    expect(await pending).toBeNull()
    expect(mocks.native.showNativeAd).not.toHaveBeenCalled()
  })

  it('skips a native ad when the reserved area cannot fit the template', async () => {
    mocks.config.settings.dev = true
    const ads = await import('./advertising')
    expect(await ads.loadQaNativeAd({ ...rect, height: 200 })).toBeNull()
    expect(mocks.native.loadNativeAd).not.toHaveBeenCalled()
  })

  it('keeps native QA unavailable in production', async () => {
    const ads = await import('./advertising')
    await expect(ads.loadQaNativeAd(rect)).rejects.toThrow('Advertising QA is disabled')
    expect(mocks.native.loadNativeAd).not.toHaveBeenCalled()
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('native banner lifecycle', () => {
  it('recovers a detached native banner without requiring navigation or rewarded', async () => {
    const ads = await import('./advertising')
    await ads.showBannerAd()
    mocks.native.getBannerState.mockResolvedValue({ exists: false, visible: false, height: 0 })
    await ads.checkBannerHealth()
    expect(mocks.native.destroyBanner).toHaveBeenCalledOnce()
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(2)
    expect(ads.bannerVisible.value).toBe(true)
  })

  it('restores a hidden cached banner without making another ad request', async () => {
    const ads = await import('./advertising')
    await ads.showBannerAd()
    mocks.native.getBannerState.mockResolvedValue({ exists: true, visible: false, height: 60 })
    await ads.checkBannerHealth()
    expect(mocks.native.createBanner).toHaveBeenCalledOnce()
    expect(mocks.native.showBanner).toHaveBeenCalledTimes(2)
  })

  it('does not let health polling bypass no-fill backoff or background visibility', async () => {
    mocks.native.createBanner.mockRejectedValue(new Error('No fill'))
    mocks.native.createMaxBanner.mockRejectedValue(new Error('No fill'))
    const ads = await import('./advertising')
    await ads.showBannerAd()
    await ads.checkBannerHealth()
    expect(mocks.native.createBanner).toHaveBeenCalledOnce()
    await ads.hideBannerAd()
    await ads.checkBannerHealth()
    expect(mocks.native.getBannerState).not.toHaveBeenCalled()
  })

  it('falls back from a hung banner load and ignores its late completion', async () => {
    const pending = deferred<{ width: number; height: number }>()
    mocks.native.createBanner.mockReturnValueOnce(pending.promise)
    const ads = await import('./advertising')
    const showing = ads.showBannerAd()
    await vi.advanceTimersByTimeAsync(20_000)
    expect(await showing).toBe(true)
    expect(mocks.native.destroyBanner).toHaveBeenCalledOnce()
    expect(mocks.native.createMaxBanner).toHaveBeenCalledOnce()
    pending.resolve({ width: 360, height: 60 })
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.showBanner).not.toHaveBeenCalled()
    expect(mocks.native.showMaxBanner).toHaveBeenCalledOnce()
  })

  it('loads a hidden banner before it is requested and reuses it across routes', async () => {
    const ads = await import('./advertising')
    await ads.preloadBannerAd()
    expect(mocks.native.createBanner).toHaveBeenCalledWith(expect.objectContaining({
      adUnitId: mocks.config.keys.admob.android.banner, hidden: true
    }))
    expect(mocks.native.showBanner).not.toHaveBeenCalled()
    expect(ads.bannerVisible.value).toBe(false)
    await ads.showBannerAd()
    await ads.hideBannerAd()
    await ads.showBannerAd()
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(1)
    expect(ads.bannerVisible.value).toBe(true)
    expect(mocks.sdk.Ads.LoadBannerAd).not.toHaveBeenCalled()
    expect(mocks.sdk.Ads.ShowBannerAd).not.toHaveBeenCalled()
  })

  it('does not wait for MAX initialization before showing an AdMob banner', async () => {
    const maxReady = deferred<void>()
    mocks.sdk.Ads.init.mockReturnValue(maxReady.promise)
    const ads = await import('./advertising')
    try {
      expect(await ads.showBannerAd()).toBe(true)
      expect(ads.adProviderStatus.value.appLovin).toBe(false)
    } finally {
      maxReady.resolve(undefined)
      await ads.initializeAdvertising()
    }
  })

  it('shares a pending preload with concurrent route changes', async () => {
    const loading = deferred<{ width: number; height: number }>()
    mocks.native.createBanner.mockReturnValueOnce(loading.promise)
    const ads = await import('./advertising')
    const preload = ads.preloadBannerAd()
    const first = ads.showBannerAd()
    const second = ads.showBannerAd()
    await vi.waitFor(() => expect(mocks.native.createBanner).toHaveBeenCalledTimes(1))
    loading.resolve({ width: 360, height: 60 })
    await Promise.all([preload, first, second])
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(1)
    expect(ads.bannerVisible.value).toBe(true)
  })

  it('keeps a late load hidden when navigation no longer wants a banner', async () => {
    const loading = deferred<{ width: number; height: number }>()
    mocks.native.createBanner.mockReturnValueOnce(loading.promise)
    const ads = await import('./advertising')
    const showing = ads.showBannerAd()
    await vi.waitFor(() => expect(mocks.native.createBanner).toHaveBeenCalledTimes(1))
    const hiding = ads.hideBannerAd()
    loading.resolve({ width: 360, height: 60 })
    expect(await showing).toBe(false)
    await hiding
    expect(mocks.native.showBanner).not.toHaveBeenCalled()
    expect(ads.bannerVisible.value).toBe(false)
  })

  it('cleans up a pending load before a remounted banner host creates another', async () => {
    const loading = deferred<{ width: number; height: number }>()
    mocks.native.createBanner.mockReturnValueOnce(loading.promise)
    const ads = await import('./advertising')
    const preload = ads.preloadBannerAd()
    await vi.waitFor(() => expect(mocks.native.createBanner).toHaveBeenCalledTimes(1))
    const destroying = ads.destroyBannerAd()
    const showing = ads.showBannerAd()
    loading.resolve({ width: 360, height: 60 })
    await Promise.all([preload, destroying, showing])
    expect(mocks.native.destroyBanner).toHaveBeenCalledTimes(1)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(2)
    expect(mocks.native.destroyBanner.mock.invocationCallOrder[0]).toBeLessThan(mocks.native.createBanner.mock.invocationCallOrder[1]!)
    expect(ads.bannerVisible.value).toBe(true)
  })

  it('falls back only to the configured MAX unit when AdMob has no fill', async () => {
    mocks.native.createBanner.mockRejectedValue(new Error('No fill'))
    const ads = await import('./advertising')
    expect(await ads.showBannerAd()).toBe(true)
    expect(mocks.native.createMaxBanner).toHaveBeenCalledWith(expect.objectContaining({
      adUnitId: mocks.config.keys.applovin.android.banner, hidden: true
    }))
    await ads.hideBannerAd()
    await ads.showBannerAd()
    expect(mocks.native.createMaxBanner).toHaveBeenCalledTimes(1)
    expect(mocks.sdk.Ads.ShowBannerAd).not.toHaveBeenCalled()
  })

  it('leaves the slot hidden when both real providers fail instead of requesting a demo ad', async () => {
    mocks.native.createBanner.mockRejectedValue(new Error('No fill'))
    mocks.native.createMaxBanner.mockRejectedValue(new Error('No fill'))
    const ads = await import('./advertising')
    expect(await ads.showBannerAd()).toBe(false)
    expect(ads.bannerVisible.value).toBe(false)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(1)
    expect(mocks.native.createBanner.mock.calls[0]![0].adUnitId).toBe(mocks.config.keys.admob.android.banner)
    expect(mocks.sdk.Ads.ShowBannerAd).not.toHaveBeenCalled()
  })

  it('recovers a missing native view with the real unit and clears the slot if recovery fails', async () => {
    const ads = await import('./advertising')
    await ads.showBannerAd()
    mocks.native.showBanner.mockRejectedValue(new Error('Banner not found'))
    mocks.native.createBanner.mockRejectedValue(new Error('No fill'))
    mocks.native.createMaxBanner.mockRejectedValue(new Error('No fill'))
    expect(await ads.showBannerAd()).toBe(false)
    expect(ads.bannerVisible.value).toBe(false)
    expect(mocks.sdk.Ads.ShowBannerAd).not.toHaveBeenCalled()
  })

  it('reserves demo inventory for explicit QA builds', async () => {
    mocks.config.settings.dev = true
    const ads = await import('./advertising')
    await ads.showBannerAd()
    expect(mocks.native.createBanner).toHaveBeenCalledWith(expect.objectContaining({
      adUnitId: 'ca-app-pub-3940256099942544/9214589741'
    }))
    expect(mocks.native.createMaxBanner).not.toHaveBeenCalled()
  })

  it('automatically shows a real banner when inventory recovers without navigation', async () => {
    mocks.native.createBanner.mockRejectedValueOnce(new Error('No fill'))
    mocks.native.createMaxBanner.mockRejectedValueOnce(new Error('No eligible ads'))
    const ads = await import('./advertising')
    expect(await ads.showBannerAd()).toBe(false)
    await vi.advanceTimersByTimeAsync(29_999)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(2)
    expect(ads.bannerVisible.value).toBe(true)
    expect(mocks.native.showBanner).toHaveBeenCalledWith({ adUnitId: mocks.config.keys.admob.android.banner })
  })

  it('backs off repeated no-fill errors rather than continuously requesting ads', async () => {
    mocks.native.createBanner.mockRejectedValue(new Error('No fill'))
    mocks.native.createMaxBanner.mockRejectedValue(new Error('No eligible ads'))
    const ads = await import('./advertising')
    await ads.showBannerAd()
    await vi.advanceTimersByTimeAsync(30_000)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(59_999)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(120_000)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(4)
    expect(ads.bannerVisible.value).toBe(false)
    expect(mocks.sdk.Ads.ShowBannerAd).not.toHaveBeenCalled()
  })

  it('cancels no-fill retries when the route no longer wants a banner', async () => {
    mocks.native.createBanner.mockRejectedValue(new Error('No fill'))
    mocks.native.createMaxBanner.mockRejectedValue(new Error('No eligible ads'))
    const ads = await import('./advertising')
    await ads.showBannerAd()
    await ads.hideBannerAd()
    await vi.advanceTimersByTimeAsync(180_000)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(1)
    expect(ads.bannerVisible.value).toBe(false)
  })

  it('does not repeat a no-fill preload immediately for a queued show request', async () => {
    mocks.native.createBanner.mockRejectedValue(new Error('No fill'))
    mocks.native.createMaxBanner.mockRejectedValue(new Error('No eligible ads'))
    const ads = await import('./advertising')
    const preload = ads.preloadBannerAd()
    const showing = ads.showBannerAd()
    await Promise.all([preload, showing])
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(1)
    expect(mocks.native.createMaxBanner).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(2)
  })

  it('restores the cached real banner after an interstitial closes', async () => {
    vi.useFakeTimers()
    const ads = await import('./advertising')
    await ads.showBannerAd()
    ads.warmInterstitialAd()
    await vi.waitFor(() => expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalled())
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(true)
    const close = mocks.sdk.Ads.ShowInterstitial.mock.calls[0]![0] as () => void
    close()
    await vi.waitFor(() => expect(mocks.native.showBanner).toHaveBeenCalledTimes(2))
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(1)
    expect(mocks.sdk.Ads.ShowBannerAd).not.toHaveBeenCalled()
  })

  it('restores the cached banner after rewarded without changing reward delivery', async () => {
    vi.useFakeTimers()
    const ads = await import('./advertising')
    await ads.showBannerAd()
    const reward = vi.fn()
    expect(await ads.showRewardedAd(reward)).toBe(true)
    const close = mocks.sdk.Ads.ShowRewardedVideo.mock.calls[0]![0] as (result: 'rewarded') => void
    close('rewarded')
    await vi.waitFor(() => expect(mocks.native.showBanner).toHaveBeenCalledTimes(2))
    expect(reward).toHaveBeenCalledOnce()
    expect(reward).toHaveBeenCalledWith('rewarded')
    expect(mocks.native.createBanner).toHaveBeenCalledTimes(1)
    expect(mocks.sdk.Ads.ShowBannerAd).not.toHaveBeenCalled()
  })

  it('respects the fullscreen cooldown after the startup interstitial closes', async () => {
    const ads = await import('./advertising')
    ads.warmInterstitialAd()
    await vi.waitFor(() => expect(mocks.sdk.Ads.LoadInterstitial).toHaveBeenCalled())
    ads.recordStartupInterstitialClosed()
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(false)
    await vi.advanceTimersByTimeAsync(59_999)
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await ads.showInterstitialAtNaturalBreak()).toBe(true)
  })
})
