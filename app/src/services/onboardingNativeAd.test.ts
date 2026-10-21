import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import 'vue'
import { loadingAdsConfig, onboardingAdsConfig } from '../../config'

const mocks = vi.hoisted(() => ({
  platform: 'android', qa: false, initialize: vi.fn(),
  native: { load: vi.fn(), show: vi.fn(), updateBounds: vi.fn(), setVisible: vi.fn(), destroy: vi.fn() }
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => mocks.platform }, registerPlugin: () => mocks.native
}))
vi.mock('./advertising', () => ({
  get adsQaEnabled() { return mocks.qa }, initializeAdProvider: mocks.initialize
}))
const bounds = { x: 30, y: 350, width: 300, height: 250, viewportWidth: 360 }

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
  mocks.platform = 'android'
  mocks.qa = false
  mocks.initialize.mockResolvedValue(true)
  Object.values(mocks.native).forEach((method) => method.mockResolvedValue(undefined))
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('onboarding native placement', () => {
  it('keeps one themed ad across slides without a timer, refresh, or forced navigation', async () => {
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    expect(await ad.start(bounds)).toBe(true)
    expect(mocks.native.load).toHaveBeenCalledWith({ provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/6983290797', theme: 'onboarding', timeoutMs: 8_000 })
    expect(await ad.start(bounds)).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    expect(mocks.native.destroy).not.toHaveBeenCalled()
    expect(ad.status.value).toBe('shown')
    await ad.dispose()
  })

  it('falls back in the same order as loading, clearing each miss before the next request', async () => {
    mocks.native.load.mockRejectedValueOnce(new Error('No fill')).mockRejectedValueOnce(new Error('No fill'))
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    expect(await ad.start(bounds)).toBe(true)
    expect(mocks.native.load.mock.calls.map(([value]) => value.adUnitId)).toEqual([
      'ca-app-pub-8467610367562059/6983290797', 'ca-app-pub-8467610367562059/5438364124', '34f6c522d7ed927a'
    ])
    expect(mocks.native.destroy.mock.invocationCallOrder[0]).toBeLessThan(mocks.native.load.mock.invocationCallOrder[1]!)
    await ad.dispose()
  })

  it('marks the slot unavailable after all misses and does not automatically retry', async () => {
    mocks.native.load.mockRejectedValue(new Error('No fill'))
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    expect(await ad.start(bounds)).toBe(false)
    expect(ad.status.value).toBe('unavailable')
    await vi.advanceTimersByTimeAsync(120_000)
    expect(await ad.start(bounds)).toBe(false)
    expect(mocks.native.load).toHaveBeenCalledTimes(3)
    await ad.dispose()
  })

  it('cancels pending work and ignores a late load when the user leaves the introduction', async () => {
    const loaded = deferred<void>()
    mocks.native.load.mockReturnValueOnce(loaded.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    const flow = ad.start(bounds)
    await vi.advanceTimersByTimeAsync(0)
    await ad.dispose()
    loaded.resolve()
    expect(await flow).toBe(false)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.show).not.toHaveBeenCalled()
    expect(ad.status.value).toBe('disposed')
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
  })

  it('does not start a late request after cancellation during SDK initialization', async () => {
    const ready = deferred<boolean>()
    mocks.initialize.mockReturnValue(ready.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    void ad.start(bounds)
    await ad.dispose()
    ready.resolve(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load).not.toHaveBeenCalled()
  })

  it('allows the first frame to finish in its own budget when loading completes near timeout', async () => {
    const loaded = deferred<void>()
    const drawn = deferred<void>()
    mocks.native.load.mockReturnValueOnce(loaded.promise)
    mocks.native.show.mockReturnValueOnce(drawn.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    const flow = ad.start(bounds)
    await vi.advanceTimersByTimeAsync(onboardingAdsConfig.nativeTimeoutMs - 10)
    loaded.resolve()
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.showTimeoutMs - 10)
    drawn.resolve()
    expect(await flow).toBe(true)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    await ad.dispose()
  })

  it('updates native bounds and visibility without reloading the ad', async () => {
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    await ad.start(bounds)
    ad.updateBounds({ ...bounds, y: 400 })
    ad.setVisible(false)
    ad.setVisible(true)
    expect(mocks.native.updateBounds).toHaveBeenCalledWith({ ...bounds, y: 400 })
    expect(mocks.native.setVisible).toHaveBeenNthCalledWith(1, { visible: false })
    expect(mocks.native.setVisible).toHaveBeenNthCalledWith(2, { visible: true })
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    await ad.dispose()
  })

  it('uses only sample native inventory in QA', async () => {
    mocks.qa = true
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    await ad.start(bounds)
    expect(mocks.native.load).toHaveBeenCalledWith({ provider: 'admob', adUnitId: 'ca-app-pub-3940256099942544/1044960115', theme: 'onboarding', timeoutMs: 8_000 })
    await ad.dispose()
  })

  it('leaves web introduction screens at full height without calling native plugins', async () => {
    mocks.platform = 'web'
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    expect(await ad.start(bounds)).toBe(false)
    expect(ad.status.value).toBe('unavailable')
    await ad.dispose()
    expect(mocks.native.load).not.toHaveBeenCalled()
    expect(mocks.native.destroy).not.toHaveBeenCalled()
  })

  it('allows MAX to finish beyond the old four-second deadline and passes that budget to native', async () => {
    const loaded = deferred<void>()
    mocks.native.load.mockRejectedValueOnce(new Error('No fill')).mockRejectedValueOnce(new Error('No fill')).mockReturnValueOnce(loaded.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd()
    const flow = ad.start(bounds)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(ad.status.value).toBe('loading')
    expect(mocks.native.load).toHaveBeenLastCalledWith({ provider: 'appLovin', adUnitId: '34f6c522d7ed927a', theme: 'onboarding', timeoutMs: 12_000 })
    loaded.resolve()
    expect(await flow).toBe(true)
    await ad.dispose()
  })
})
