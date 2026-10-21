import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import 'vue'

const mocks = vi.hoisted(() => ({
  platform: 'android', qa: false,
  initialize: vi.fn(), closed: vi.fn(), warmNext: vi.fn(),
  native: { preload: vi.fn(), showIfReady: vi.fn(), destroy: vi.fn() }
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => mocks.platform }, registerPlugin: () => mocks.native
}))
vi.mock('./advertising', () => ({
  get adsQaEnabled() { return mocks.qa },
  initializeAdProvider: mocks.initialize,
  recordStartupInterstitialClosed: mocks.closed,
  warmInterstitialAd: mocks.warmNext
}))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.useFakeTimers()
  vi.stubGlobal('document', { visibilityState: 'visible' })
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  mocks.platform = 'android'
  mocks.qa = false
  mocks.initialize.mockResolvedValue(true)
  mocks.native.preload.mockResolvedValue(undefined)
  mocks.native.showIfReady.mockResolvedValue({ shown: false })
  mocks.native.destroy.mockResolvedValue(undefined)
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('interstitial immediately after startup loading', () => {
  it('preloads the configured MAX ID once without showing during loading', async () => {
    const ads = await import('./startupInterstitial')
    ads.preloadStartupInterstitial()
    ads.preloadStartupInterstitial()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.initialize).toHaveBeenCalledWith('appLovin')
    expect(mocks.native.preload).toHaveBeenCalledExactlyOnceWith({ provider: 'appLovin', adUnitId: 'ce264f1335f42a81' })
    expect(mocks.native.showIfReady).not.toHaveBeenCalled()
    expect(ads.startupInterstitialFinished.value).toBe(false)
  })

  it('shows immediately, waits for close, and consumes the launch slot only once', async () => {
    const closed = deferred<{ shown: boolean }>()
    mocks.native.showIfReady.mockReturnValueOnce(closed.promise)
    const ads = await import('./startupInterstitial')
    const flow = ads.showStartupInterstitialAfterLoading()
    expect(mocks.native.showIfReady).toHaveBeenCalledTimes(1)
    expect(ads.showStartupInterstitialAfterLoading()).toBe(flow)
    expect(ads.startupInterstitialFinished.value).toBe(false)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(ads.startupInterstitialFinished.value).toBe(false)
    expect(mocks.warmNext).not.toHaveBeenCalled()
    closed.resolve({ shown: true })
    expect(await flow).toBe(true)
    expect(ads.startupInterstitialFinished.value).toBe(true)
    expect(mocks.closed).toHaveBeenCalledOnce()
    expect(mocks.warmNext).toHaveBeenCalledOnce()
    await ads.showStartupInterstitialAfterLoading()
    expect(mocks.native.showIfReady).toHaveBeenCalledTimes(1)
  })

  it('skips an unready ad immediately and never replays it after its late load', async () => {
    const ready = deferred<void>()
    mocks.native.preload.mockReturnValueOnce(ready.promise)
    const ads = await import('./startupInterstitial')
    ads.preloadStartupInterstitial()
    await vi.advanceTimersByTimeAsync(0)
    expect(await ads.showStartupInterstitialAfterLoading()).toBe(false)
    expect(ads.startupInterstitialFinished.value).toBe(true)
    ready.resolve()
    await vi.advanceTimersByTimeAsync(60_000)
    ads.preloadStartupInterstitial()
    expect(mocks.native.showIfReady).toHaveBeenCalledTimes(1)
    expect(mocks.native.preload).toHaveBeenCalledTimes(1)
    expect(mocks.closed).not.toHaveBeenCalled()
  })

  it('does not start a late request when MAX initializes after loading has finished', async () => {
    const sdk = deferred<boolean>()
    mocks.initialize.mockReturnValueOnce(sdk.promise)
    const ads = await import('./startupInterstitial')
    ads.preloadStartupInterstitial()
    expect(await ads.showStartupInterstitialAfterLoading()).toBe(false)
    sdk.resolve(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.preload).not.toHaveBeenCalled()
  })

  it('enters the app when preload gets no fill, with no startup retry loop', async () => {
    mocks.native.preload.mockRejectedValueOnce(new Error('MAX no fill'))
    const ads = await import('./startupInterstitial')
    ads.preloadStartupInterstitial()
    await vi.advanceTimersByTimeAsync(0)
    expect(await ads.showStartupInterstitialAfterLoading()).toBe(false)
    expect(ads.startupInterstitialFinished.value).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(mocks.native.preload).toHaveBeenCalledTimes(1)
  })

  it('skips the startup slot in the background and never shows it on resume', async () => {
    vi.stubGlobal('document', { visibilityState: 'hidden' })
    const ads = await import('./startupInterstitial')
    expect(await ads.showStartupInterstitialAfterLoading()).toBe(false)
    expect(mocks.native.destroy).toHaveBeenCalledOnce()
    vi.stubGlobal('document', { visibilityState: 'visible' })
    await ads.showStartupInterstitialAfterLoading()
    expect(mocks.native.showIfReady).not.toHaveBeenCalled()
  })

  it('releases startup and cleans up when native show fails', async () => {
    mocks.native.showIfReady.mockRejectedValueOnce(new Error('Display failed'))
    const ads = await import('./startupInterstitial')
    expect(await ads.showStartupInterstitialAfterLoading()).toBe(false)
    expect(ads.startupInterstitialFinished.value).toBe(true)
    expect(mocks.native.destroy).toHaveBeenCalledOnce()
    expect(mocks.closed).not.toHaveBeenCalled()
  })

  it('uses sample Google interstitial inventory for QA', async () => {
    mocks.qa = true
    const ads = await import('./startupInterstitial')
    ads.preloadStartupInterstitial()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.initialize).toHaveBeenCalledWith('admob')
    expect(mocks.native.preload).toHaveBeenCalledWith({ provider: 'admob', adUnitId: 'ca-app-pub-3940256099942544/1033173712' })
  })

  it('does not block or request native interstitials on the web', async () => {
    mocks.platform = 'web'
    const ads = await import('./startupInterstitial')
    ads.preloadStartupInterstitial()
    expect(await ads.showStartupInterstitialAfterLoading()).toBe(false)
    expect(ads.startupInterstitialFinished.value).toBe(true)
    expect(mocks.native.showIfReady).not.toHaveBeenCalled()
    expect(mocks.initialize).not.toHaveBeenCalled()
  })
})
