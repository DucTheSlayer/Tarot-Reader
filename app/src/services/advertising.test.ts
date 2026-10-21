import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  config: {
    settings: { dev: false },
    keys: {
      admob: { android: { banner: 'ca-app-pub-8467610367562059/1817413428' } },
      applovin: { android: { banner: 'a9dd9b0347f7faa4', interstitial: 'ce264f1335f42a81', rewarded: 'd5b8923b3904d789' } }
    }
  },
  native: {
    createBanner: vi.fn(), showBanner: vi.fn(), hideBanner: vi.fn(), destroyBanner: vi.fn(),
    getBannerHeight: vi.fn(), createMaxBanner: vi.fn(), showMaxBanner: vi.fn(),
    hideMaxBanner: vi.fn(), destroyMaxBanner: vi.fn()
  },
  sdk: {
    initControllers: vi.fn(),
    Config: { set: vi.fn(), get: vi.fn() },
    Analytics: { init: vi.fn() },
    Ads: {
      init: vi.fn(), initAdMob: vi.fn(), LoadBannerAd: vi.fn(), ShowBannerAd: vi.fn(),
      LoadInterstitial: vi.fn(), ShowInterstitial: vi.fn(),
      LoadRewardedVideo: vi.fn(), ShowRewardedVideo: vi.fn()
    }
  },
  max: { isInterstitialReady: vi.fn(), isRewardedAdReady: vi.fn() }
}))

vi.mock('../../config', () => ({ config: mocks.config }))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android' } }))
vi.mock('@alf/app-sdk', () => ({ ALF: { Instance: mocks.sdk }, ALFAdMob: {}, ALFAppLovinMAX: mocks.max }))
vi.mock('./tarotAdMobUiProxy', () => ({ TarotAdMobUiProxy: mocks.native }))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((complete) => { resolve = complete })
  return { promise, resolve }
}

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
  mocks.config.settings.dev = false
  mocks.sdk.initControllers.mockResolvedValue(undefined)
  mocks.sdk.Ads.init.mockResolvedValue(undefined)
  mocks.sdk.Ads.initAdMob.mockResolvedValue(undefined)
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
  for (const method of ['showBanner', 'hideBanner', 'destroyBanner', 'createMaxBanner', 'showMaxBanner', 'hideMaxBanner', 'destroyMaxBanner'] as const) {
    mocks.native[method].mockResolvedValue(undefined)
  }
  mocks.max.isInterstitialReady.mockResolvedValue({ ready: true })
  mocks.max.isRewardedAdReady.mockResolvedValue({ ready: true })
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('native banner lifecycle', () => {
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
