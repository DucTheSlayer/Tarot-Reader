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
  get testAdsEnabled() { return mocks.qa }, initializeAdProvider: mocks.initialize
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
  it('loads profile inventory before asking for any screen space, including MAX', async () => {
    mocks.native.load.mockRejectedValueOnce(new Error('No fill')).mockRejectedValueOnce(new Error('No fill'))
    const loaded = deferred<{ format: 'mrec' }>()
    mocks.native.load.mockReturnValueOnce(loaded.promise)
    const resized = deferred<typeof bounds | null>()
    const prepare = vi.fn(() => resized.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile', undefined, prepare)
    const result = ad.start(null)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load).toHaveBeenCalledTimes(3)
    expect(prepare).not.toHaveBeenCalled()
    expect(mocks.native.show).not.toHaveBeenCalled()
    loaded.resolve({ format: 'mrec' })
    await vi.advanceTimersByTimeAsync(0)
    expect(ad.status.value).toBe('ready')
    expect(prepare.mock.calls[0]).toEqual(['mrec', expect.any(AbortSignal)])
    await vi.advanceTimersByTimeAsync(60000)
    expect(mocks.native.destroy).toHaveBeenCalledTimes(2)
    resized.resolve(bounds)
    expect(await result).toBe(true)
    expect(mocks.native.show).toHaveBeenCalledWith(bounds)
    await ad.dispose()
  })

  it('never reserves profile space when all inventory misses', async () => {
    mocks.native.load.mockRejectedValue(new Error('No fill'))
    const prepare = vi.fn()
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile', undefined, prepare)
    expect(await ad.start(null)).toBe(false)
    expect(prepare).not.toHaveBeenCalled()
    expect(mocks.native.load).toHaveBeenCalledTimes(3)
    expect(ad.status.value).toBe('unavailable')
    await ad.dispose()
  })

  it('aborts a ready profile ad waiting for safe layout when leaving the route', async () => {
    const prepare = vi.fn((_format, signal: AbortSignal) => new Promise<null>(resolve => {
      signal.addEventListener('abort', () => resolve(null), { once: true })
    }))
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile', undefined, prepare)
    const result = ad.start(null)
    await vi.advanceTimersByTimeAsync(0)
    expect(ad.status.value).toBe('ready')
    await ad.dispose()
    expect(await result).toBe(false)
    expect(mocks.native.show).not.toHaveBeenCalled()
    expect(ad.status.value).toBe('disposed')
  })

  it('collapses after the attach deadline without requesting another profile ad', async () => {
    mocks.native.show.mockReturnValue(new Promise(() => {}))
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile', undefined, async () => bounds)
    const result = ad.start(null)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.showTimeoutMs)
    expect(await result).toBe(false)
    expect(ad.status.value).toBe('unavailable')
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    await ad.dispose()
  })

  it('retains a loaded ad while typing and shows it again without requesting inventory', async () => {
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile')
    await ad.start({ ...bounds, height: 200 })
    ad.setVisible(false)
    await ad.updateBounds({ ...bounds, height: 200, y: 300 })
    ad.setVisible(true)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    expect(mocks.native.destroy).not.toHaveBeenCalled()
    expect(mocks.native.setVisible).toHaveBeenLastCalledWith({visible:true})
    expect(ad.status.value).toBe('shown')
    await ad.dispose()
  })

  it('holds a completed load until the keyboard closes without expiring the ad', async () => {
    const loaded = deferred<void>()
    mocks.native.load.mockReturnValueOnce(loaded.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile')
    const result = ad.start({ ...bounds, height: 200 })
    await vi.advanceTimersByTimeAsync(0)
    ad.setVisible(false)
    loaded.resolve()
    await vi.advanceTimersByTimeAsync(60000)
    expect(mocks.native.show).not.toHaveBeenCalled()
    expect(mocks.native.destroy).not.toHaveBeenCalled()
    ad.setVisible(true)
    expect(await result).toBe(true)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    await ad.dispose()
  })

  it('waits for the keyboard to close before measuring the MAX fallback', async () => {
    mocks.native.load.mockRejectedValueOnce(new Error('No fill')).mockRejectedValueOnce(new Error('No fill'))
    const prepare = vi.fn(async () => bounds)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile', prepare)
    const result = ad.start({ ...bounds, height: 200 })
    ad.setVisible(false)
    await vi.advanceTimersByTimeAsync(60000)
    expect(prepare).not.toHaveBeenCalled()
    expect(mocks.native.load).toHaveBeenCalledTimes(2)
    ad.setVisible(true)
    expect(await result).toBe(true)
    expect(prepare).toHaveBeenCalledOnce()
    expect(mocks.native.load).toHaveBeenCalledTimes(3)
    await ad.dispose()
  })

  it('releases a loaded ad if the user leaves while the keyboard is open', async () => {
    const loaded = deferred<void>()
    mocks.native.load.mockReturnValueOnce(loaded.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile')
    const result = ad.start({ ...bounds, height: 200 })
    await vi.advanceTimersByTimeAsync(0)
    ad.setVisible(false)
    loaded.resolve()
    await vi.advanceTimersByTimeAsync(0)
    await ad.dispose()
    expect(await result).toBe(false)
    expect(mocks.native.show).not.toHaveBeenCalled()
  })

  it('hides and recovers a retained ad after native bounds reject a transient resize', async () => {
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile')
    await ad.start({ ...bounds, height: 200 })
    mocks.native.updateBounds.mockRejectedValueOnce(new Error('AD_BOUNDS_UNAVAILABLE'))
    expect(await ad.updateBounds({ ...bounds, y: 600 })).toBe(false)
    expect(mocks.native.destroy).not.toHaveBeenCalled()
    expect(mocks.native.setVisible).toHaveBeenLastCalledWith({visible:false})
    expect(await ad.updateBounds({ ...bounds, height: 200 })).toBe(true)
    ad.setVisible(true)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    expect(mocks.native.setVisible).toHaveBeenLastCalledWith({visible:true})
    await ad.dispose()
  })
  it('uses the compact native IDs and skips MAX when the screen cannot prepare a larger slot', async () => {
    mocks.native.load.mockRejectedValue(new Error('No fill'))
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile')
    expect(await ad.start({ ...bounds, height: 200 })).toBe(false)
    expect(mocks.native.load.mock.calls.map(([value]) => [value.provider, value.adUnitId, value.theme])).toEqual([
      ['admob', 'ca-app-pub-8467610367562059/6983290797', 'profile'],
      ['admob', 'ca-app-pub-8467610367562059/5438364124', 'profile']
    ])
    await ad.dispose()
  })

  it('waits for the profile slot to expand before requesting the MAX fallback', async () => {
    mocks.native.load.mockRejectedValueOnce(new Error('No fill')).mockRejectedValueOnce(new Error('No fill'))
    const resized = deferred<typeof bounds | null>()
    const prepare = vi.fn(() => resized.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile', prepare)
    const result = ad.start({ ...bounds, height: 200 })
    await vi.advanceTimersByTimeAsync(0)
    expect(prepare).toHaveBeenCalledOnce()
    expect(mocks.native.load).toHaveBeenCalledTimes(2)
    resized.resolve({ ...bounds, y: 300 })
    expect(await result).toBe(true)
    expect(mocks.native.load).toHaveBeenLastCalledWith({provider:'appLovin',adUnitId:'34f6c522d7ed927a',theme:'profile',timeoutMs:12000})
    expect(mocks.native.show).toHaveBeenCalledWith({ ...bounds, y: 300 })
    await ad.dispose()
  })

  it.each([null, { ...bounds, height: 200 }])('does not request MAX when an expanded profile slot is unavailable: %s', async value => {
    mocks.native.load.mockRejectedValue(new Error('No fill'))
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile', async () => value)
    expect(await ad.start({ ...bounds, height: 200 })).toBe(false)
    expect(mocks.native.load).toHaveBeenCalledTimes(2)
    expect(mocks.native.show).not.toHaveBeenCalled()
    await ad.dispose()
  })

  it('does not start MAX after leaving during the profile resize', async () => {
    mocks.native.load.mockRejectedValue(new Error('No fill'))
    const resized = deferred<typeof bounds | null>()
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const ad = createOnboardingNativeAd('profile', () => resized.promise)
    const result = ad.start({ ...bounds, height: 200 })
    await vi.advanceTimersByTimeAsync(0)
    await ad.dispose()
    resized.resolve(bounds)
    expect(await result).toBe(false)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load).toHaveBeenCalledTimes(2)
    expect(mocks.native.show).not.toHaveBeenCalled()
  })

  it('clears a profile flow before a new flow mounts, even while a load is pending', async () => {
    const pending = deferred<void>()
    mocks.native.load.mockReturnValueOnce(pending.promise)
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const first = createOnboardingNativeAd('profile')
    const loading = first.start({ ...bounds, height: 200 })
    await vi.advanceTimersByTimeAsync(0)
    await first.dispose()
    const second = createOnboardingNativeAd('profile')
    expect(await second.start({ ...bounds, height: 200 })).toBe(true)
    const calls = mocks.native.destroy.mock.calls.length
    pending.resolve()
    await loading
    await first.dispose()
    expect(mocks.native.destroy).toHaveBeenCalledTimes(calls)
    expect(second.status.value).toBe('shown')
    await second.dispose()
  })

  it('clears the language session before the introduction starts on the shared bridge', async () => {
    const { createOnboardingNativeAd } = await import('./onboardingNativeAd')
    const language = createOnboardingNativeAd()
    const introduction = createOnboardingNativeAd()
    await language.start(bounds)
    const cleared = deferred<void>()
    mocks.native.destroy.mockReturnValueOnce(cleared.promise)
    const transition = (async () => {
      await language.dispose()
      return introduction.start(bounds)
    })()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    cleared.resolve()
    expect(await transition).toBe(true)
    expect(mocks.native.load).toHaveBeenCalledTimes(2)
    // The old component's unmount hook must not destroy the new placement.
    await language.dispose()
    expect(mocks.native.destroy).toHaveBeenCalledTimes(1)
    await introduction.dispose()
  })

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
