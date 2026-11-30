import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import 'vue'
import { loadingAdsConfig } from '../../config'

const mocks = vi.hoisted(() => ({
  platform: 'android',
  qa: false,
  initialize: vi.fn(),
  native: {
    load: vi.fn(), show: vi.fn(), destroy: vi.fn(), updateBounds: vi.fn(), setVisible: vi.fn()
  }
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => mocks.platform },
  registerPlugin: () => mocks.native
}))
vi.mock('./advertising', () => ({
  get testAdsEnabled() { return mocks.qa },
  initializeAdProvider: mocks.initialize
}))

const bounds = { x: 30, y: 320, width: 300, height: 250, viewportWidth: 360 }

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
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

describe('loading ad waterfall', () => {
  it('allows cold SDK initialization and then a full independent native request budget', async () => {
    const initialized = deferred<boolean>()
    const inventory = deferred<void>()
    mocks.initialize.mockReturnValueOnce(initialized.promise)
    mocks.native.load.mockReturnValueOnce(inventory.promise)
    const ads = await import('./loadingAdvertising')
    ads.finishLoadingAdvertisingForContent()
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(mocks.native.load).not.toHaveBeenCalled()
    initialized.resolve(true)
    await vi.advanceTimersByTimeAsync(6_000)
    expect(ads.loadingAdFinished.value).toBe(false)
    expect(mocks.native.destroy).not.toHaveBeenCalled()
    inventory.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(ads.loadingAdVisible.value).toBe(true)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    await flow
    expect(ads.loadingAdFinished.value).toBe(true)
  })

  it('lets the MAX fallback finish after two no-fills without the old eight-second cancellation', async () => {
    const inventory = deferred<void>()
    mocks.native.load.mockRejectedValueOnce(new Error('No fill')).mockRejectedValueOnce(new Error('No fill')).mockReturnValueOnce(inventory.promise)
    const ads = await import('./loadingAdvertising')
    ads.finishLoadingAdvertisingForContent()
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(9_000)
    expect(mocks.native.load).toHaveBeenCalledTimes(3)
    expect(mocks.initialize.mock.calls.map(([provider]) => provider)).toEqual(['admob', 'appLovin'])
    expect(ads.loadingAdFinished.value).toBe(false)
    inventory.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(ads.loadingAdVisible.value).toBe(true)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    await flow
  })

  it('loads without a slot and reserves space only after inventory succeeds', async () => {
    const loaded = deferred<void>()
    mocks.native.load.mockReturnValueOnce(loaded.promise)
    const prepare = vi.fn(async () => bounds)
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(prepare)
    await vi.advanceTimersByTimeAsync(0)
    expect(prepare).not.toHaveBeenCalled()
    expect(ads.loadingAdReserved.value).toBe(false)
    loaded.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(prepare).toHaveBeenCalledWith(expect.any(AbortSignal))
    expect(ads.loadingAdReserved.value).toBe(true)
    expect(mocks.native.show).toHaveBeenCalledWith(bounds)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    await flow
    expect(ads.loadingAdReserved.value).toBe(false)
  })

  it('still starts the waterfall when local content was already ready', async () => {
    const ads = await import('./loadingAdvertising')
    ads.finishLoadingAdvertisingForContent()
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.show).toHaveBeenCalledWith(bounds)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    await flow
    expect(ads.loadingAdFinished.value).toBe(true)
  })

  it('gives a pending request time to load after content is ready', async () => {
    const loaded = deferred<void>()
    mocks.native.load.mockReturnValueOnce(loaded.promise)
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    ads.finishLoadingAdvertisingForContent()
    await vi.advanceTimersByTimeAsync(2_000)
    expect(ads.loadingAdFinished.value).toBe(false)
    expect(mocks.native.destroy).not.toHaveBeenCalled()
    loaded.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.show).toHaveBeenCalledWith(bounds)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    await flow
    expect(ads.loadingAdFinished.value).toBe(true)
  })

  it('bounds total waiting after content is ready and cleans up before entering', async () => {
    const cleared = deferred<void>()
    mocks.native.load.mockReturnValue(new Promise(() => {}))
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    ads.finishLoadingAdvertisingForContent()
    // Repeated readiness notifications must not extend the deadline.
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.contentWaitMs - 1)
    ads.finishLoadingAdvertisingForContent()
    mocks.native.destroy.mockReturnValueOnce(cleared.promise)
    await vi.advanceTimersByTimeAsync(1)
    expect(ads.loadingAdFinished.value).toBe(false)
    cleared.resolve()
    await flow
    expect(ads.loadingAdFinished.value).toBe(true)
    expect(mocks.native.show).not.toHaveBeenCalled()
  })

  it('never reserves space when all requests return no fill', async () => {
    mocks.native.load.mockRejectedValue(new Error('No fill'))
    const prepare = vi.fn(async () => bounds)
    const ads = await import('./loadingAdvertising')
    await ads.startLoadingAdvertising(prepare)
    expect(prepare).not.toHaveBeenCalled()
    expect(ads.loadingAdReserved.value).toBe(false)
    expect(mocks.native.load).toHaveBeenCalledTimes(3)
  })

  it('skips loaded inventory that cannot fit instead of loading more ads', async () => {
    const ads = await import('./loadingAdvertising')
    await ads.startLoadingAdvertising(async () => null)
    expect(mocks.native.show).not.toHaveBeenCalled()
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    expect(ads.loadingAdReserved.value).toBe(false)
    expect(ads.loadingAdFinished.value).toBe(true)
  })

  it('keeps the existing display hold when content becomes ready after the first frame', async () => {
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    ads.finishLoadingAdvertisingForContent()
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs - 1)
    expect(ads.loadingAdFinished.value).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await flow
    expect(ads.loadingAdFinished.value).toBe(true)
  })

  it('stops on the first success and clears the ad before allowing Home', async () => {
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    expect(mocks.native.load).toHaveBeenCalledWith({
      provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/6983290797', timeoutMs: loadingAdsConfig.attemptTimeoutMs
    })
    expect(mocks.native.show).toHaveBeenCalledWith(bounds)
    expect(ads.loadingAdVisible.value).toBe(true)
    expect(ads.loadingAdFinished.value).toBe(false)
    const cleared = deferred<void>()
    mocks.native.destroy.mockReturnValueOnce(cleared.promise)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    expect(ads.loadingAdFinished.value).toBe(false)
    cleared.resolve()
    await flow
    expect(ads.loadingAdVisible.value).toBe(false)
    expect(ads.loadingAdFinished.value).toBe(true)
  })

  it('waits for a miss and cleanup before requesting the next ID', async () => {
    const first = deferred<void>()
    mocks.native.load.mockReturnValueOnce(first.promise)
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    first.reject(new Error('No fill'))
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load).toHaveBeenCalledTimes(2)
    expect(mocks.native.load.mock.calls[1]?.[0]).toEqual({
      provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/5438364124', timeoutMs: loadingAdsConfig.attemptTimeoutMs
    })
    expect(mocks.native.destroy.mock.invocationCallOrder[0]).toBeLessThan(mocks.native.load.mock.invocationCallOrder[1]!)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    await flow
    expect(mocks.native.load).toHaveBeenCalledTimes(2)
  })

  it('gives a late load the full display hold after the first frame is acknowledged', async () => {
    const loaded = deferred<void>()
    const drawn = deferred<void>()
    mocks.native.load.mockReturnValueOnce(loaded.promise)
    mocks.native.show.mockReturnValueOnce(drawn.promise)
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.attemptTimeoutMs - 10)
    loaded.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.show).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.showTimeoutMs - 10)
    expect(ads.loadingAdVisible.value).toBe(false)
    expect(mocks.native.destroy).not.toHaveBeenCalled()
    drawn.resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(ads.loadingAdVisible.value).toBe(true)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs - 1)
    expect(ads.loadingAdFinished.value).toBe(false)
    expect(mocks.native.destroy).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await flow
    expect(ads.loadingAdFinished.value).toBe(true)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
  })

  it('bounds a view that never draws and ignores its late acknowledgement', async () => {
    const drawn = deferred<void>()
    mocks.native.show.mockReturnValueOnce(drawn.promise)
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.showTimeoutMs)
    await flow
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    expect(mocks.native.destroy).toHaveBeenCalledTimes(1)
    expect(ads.loadingAdVisible.value).toBe(false)
    expect(ads.loadingAdReserved.value).toBe(false)
    drawn.resolve()
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    expect(ads.loadingAdFinished.value).toBe(true)
    expect(ads.loadingAdVisible.value).toBe(false)
  })

  it('uses the corrected MAX MREC only after both native units miss', async () => {
    mocks.native.load.mockRejectedValueOnce(new Error('No fill')).mockRejectedValueOnce(new Error('No fill'))
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load.mock.calls.map(([value]) => value)).toEqual([
      { provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/6983290797', timeoutMs: loadingAdsConfig.attemptTimeoutMs },
      { provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/5438364124', timeoutMs: loadingAdsConfig.attemptTimeoutMs },
      { provider: 'appLovin', adUnitId: '34f6c522d7ed927a', timeoutMs: loadingAdsConfig.mrecTimeoutMs }
    ])
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    await flow
  })

  it('releases startup without a retry loop or test inventory when all IDs miss', async () => {
    mocks.native.load.mockRejectedValue(new Error('No fill'))
    const ads = await import('./loadingAdvertising')
    await ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(mocks.native.load).toHaveBeenCalledTimes(3)
    expect(mocks.native.show).not.toHaveBeenCalled()
    expect(ads.loadingAdFinished.value).toBe(true)
  })

  it('bounds stalled initialization and prevents late requests after startup ends', async () => {
    const ready = deferred<boolean>()
    mocks.initialize.mockReturnValue(ready.promise)
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(3 * loadingAdsConfig.attemptTimeoutMs)
    await flow
    ready.resolve(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(ads.loadingAdFinished.value).toBe(true)
    expect(mocks.native.load).not.toHaveBeenCalled()
  })

  it('cancels a request on exit and never displays its late result', async () => {
    const pending = deferred<void>()
    mocks.native.load.mockReturnValueOnce(pending.promise)
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    ads.cancelLoadingAdvertising()
    await flow
    pending.resolve()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
    expect(mocks.native.show).not.toHaveBeenCalled()
    expect(ads.loadingAdFinished.value).toBe(true)
  })

  it('does not duplicate the waterfall when startup is requested twice', async () => {
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    expect(ads.startLoadingAdvertising(bounds)).toBe(flow)
    await vi.advanceTimersByTimeAsync(loadingAdsConfig.displayMs)
    await flow
    expect(mocks.native.load).toHaveBeenCalledTimes(1)
  })

  it('uses only sample native inventory in QA and ends the display hold in the background', async () => {
    mocks.qa = true
    const ads = await import('./loadingAdvertising')
    const flow = ads.startLoadingAdvertising(bounds)
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.native.load).toHaveBeenCalledWith({
      provider: 'admob', adUnitId: 'ca-app-pub-3940256099942544/2247696110', timeoutMs: loadingAdsConfig.attemptTimeoutMs
    })
    ads.setLoadingAdVisible(false)
    expect(mocks.native.setVisible).toHaveBeenCalledWith({ visible: false })
    await flow
    expect(ads.loadingAdFinished.value).toBe(true)
    expect(ads.loadingAdReserved.value).toBe(false)
  })

  it('does not request native ads or hold startup on the web', async () => {
    mocks.platform = 'web'
    const ads = await import('./loadingAdvertising')
    await ads.startLoadingAdvertising(bounds)
    expect(ads.loadingAdFinished.value).toBe(true)
    expect(mocks.native.load).not.toHaveBeenCalled()
  })
})
