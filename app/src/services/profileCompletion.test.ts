import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { profileCompletionAdsConfig } from '../../config'

const mocks = vi.hoisted(() => ({
  signal: new AbortController(), preload: vi.fn(), show: vi.fn(), dispose: vi.fn(), skip: vi.fn(), create: vi.fn()
}))
vi.mock('./advertising', () => ({ testAdsEnabled: false, recordStartupInterstitialClosed: vi.fn() }))
vi.mock('./fullscreenAds', () => ({ createFullscreenAdSession: mocks.create }))
beforeEach(() => {
  vi.resetModules(); vi.resetAllMocks(); vi.useFakeTimers()
  mocks.signal = new AbortController()
  mocks.preload.mockResolvedValue(null)
  mocks.show.mockResolvedValue(false)
  mocks.dispose.mockImplementation(async () => { mocks.signal.abort() })
  mocks.create.mockImplementation(() => ({ signal: mocks.signal.signal, preload: mocks.preload, show: mocks.show, dispose: mocks.dispose, skipInBackground: mocks.skip }))
})
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers() })

describe('profile completion transition', () => {
  it('passes the four configured IDs to the shared full-screen session', async () => {
    const { createProfileCompletion } = await import('./profileCompletion')
    createProfileCompletion()
    expect(mocks.create).toHaveBeenCalledWith({ ...profileCompletionAdsConfig, qa: false, onClosed: expect.any(Function) })
    expect(profileCompletionAdsConfig.units.map(unit => unit.adUnitId)).toEqual([
      'ca-app-pub-8467610367562059/8313347043', 'ca-app-pub-8467610367562059/6065050085',
      'ca-app-pub-8467610367562059/5888907413', 'ce264f1335f42a81'
    ])
  })
  it('keeps the setup screen for its minimum duration and only presents once', async () => {
    const { createProfileCompletion } = await import('./profileCompletion')
    const session = createProfileCompletion()
    const flow = session.run()
    expect(session.run()).toBe(flow)
    await vi.advanceTimersByTimeAsync(profileCompletionAdsConfig.loadingMs - 1)
    expect(mocks.preload).toHaveBeenCalledOnce()
    expect(mocks.show).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(await flow).toBe(false)
    expect(mocks.show).toHaveBeenCalledOnce()
  })
  it('releases the setup timer immediately on cancellation', async () => {
    const { createProfileCompletion } = await import('./profileCompletion')
    const session = createProfileCompletion()
    const flow = session.run()
    await session.dispose()
    await flow
    expect(vi.getTimerCount()).toBe(0)
  })
  it('guards the transition route and clears its pending session on exit', async () => {
    const ads = await import('./profileCompletion')
    expect(ads.getPendingProfileCompletion()).toBeNull()
    ads.beginProfileCompletion()
    const session = ads.getPendingProfileCompletion()!
    ads.beginProfileCompletion()
    expect(ads.getPendingProfileCompletion()).toBe(session)
    await ads.releaseProfileCompletion(session)
    expect(ads.getPendingProfileCompletion()).toBeNull()
  })
})
