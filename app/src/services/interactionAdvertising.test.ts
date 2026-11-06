import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { interactionAdsConfig } from '../../config'

const mocks = vi.hoisted(() => ({ platform: 'android', create: vi.fn(), startupFinished: true, cooldownDone: true, cooldownArg: 0 }))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => mocks.platform } }))
vi.mock('./advertising', () => ({
  testAdsEnabled: false, recordStartupInterstitialClosed: vi.fn(),
  isFrequencyAdCooldownComplete: (ms: number) => { mocks.cooldownArg = ms; return mocks.cooldownDone }
}))
vi.mock('./startupInterstitial', () => ({ startupInterstitialFinished: { get value() { return mocks.startupFinished } } }))
vi.mock('./fullscreenAds', () => ({ createFullscreenAdSession: mocks.create }))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

class Control {
  actionable = true
  content = true
  ignored = false
  closest(selector: string): Control | null {
    if (selector === '.app-shell__content') return this.content ? this : null
    if (selector.startsWith('[disabled]')) return this.ignored ? this : null
    return this.actionable ? this : null
  }
}

const listeners = new Map<string, EventListener>()
let router: Router
let stop: (() => void) | undefined
let visible = 'visible'

function emitClick(control = new Control(), overrides = {}) {
  listeners.get('click')?.({ target: control, button: 0, ...overrides } as unknown as Event)
}

async function install(path = '/tarot') {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ['/tarot', 'tarot-home'], ['/zodiac', 'zodiac-home'], ['/settings', 'settings-home'],
      ['/welcome', 'welcome'], ['/profile/loading', 'profile-completion'],
      ['/tarot/daily', 'card-of-the-day'], ['/tarot/love', 'love-tarot'],
      ['/tarot/library', 'tarot-library'], ['/tarot/library/:cardId', 'tarot-card-detail'],
      ['/zodiac/origin', 'zodiac-origin-list'], ['/zodiac/origin/:signId', 'zodiac-origin-detail'],
      ['/zodiac/horoscope', 'horoscope']
    ].map(([path, name]) => ({ path: path!, name, component: {} }))
  })
  await router.push(path)
  const service = await import('./interactionAdvertising')
  stop = service.installInteractionAdvertising(router)
  return service
}

beforeEach(async () => {
  vi.resetModules(); vi.resetAllMocks(); vi.useFakeTimers()
  listeners.clear(); visible = 'visible'; mocks.platform = 'android'; mocks.startupFinished = true; mocks.cooldownDone = true
  vi.stubGlobal('Element', Control)
  vi.stubGlobal('document', {
    get visibilityState() { return visible },
    addEventListener: (name: string, listener: EventListener) => listeners.set(name, listener),
    removeEventListener: (name: string) => listeners.delete(name)
  })
  const activity = await import('./adActivity')
  mocks.create.mockImplementation(() => {
    activity.claimAdInteraction()
    const closed = deferred<boolean>()
    const phase = ref('loading')
    return {
      phase, closed,
      show: vi.fn(() => { activity.fullscreenSessionBusy.value = true; return closed.promise }),
      dispose: vi.fn(async () => { phase.value = 'finished'; activity.fullscreenSessionBusy.value = false; closed.resolve(false) })
    }
  })
})
afterEach(() => { stop?.(); stop = undefined; vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('interaction advertising', () => {
  it('skips tap, feature and Home ads inside the shared fullscreen cooldown but keeps navigating', async () => {
    mocks.cooldownDone = false
    await install('/tarot')
    emitClick(); emitClick()
    await vi.advanceTimersByTimeAsync(0)
    await router.push('/tarot/love')
    await router.push('/tarot')
    expect(router.currentRoute.value.path).toBe('/tarot')
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.cooldownArg).toBe(interactionAdsConfig.cooldownMs)
  })

  it('attempts the waterfall on the second actionable tap and starts a fresh pair after close', async () => {
    await install('/tarot/daily')
    emitClick(); await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).not.toHaveBeenCalled()
    emitClick(); await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ units: interactionAdsConfig.tapUnits }))
    mocks.create.mock.results[0]!.value.closed.resolve(true)
    await vi.advanceTimersByTimeAsync(0)
    emitClick(); await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).toHaveBeenCalledOnce()
    emitClick(); await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).toHaveBeenCalledTimes(2)
  })

  it('ignores blank space, disabled controls, ad UI, modified clicks, and settings', async () => {
    await install()
    const blank = new Control(); blank.actionable = false
    const disabled = new Control(); disabled.ignored = true
    const ad = new Control(); ad.content = false
    for (let i = 0; i < 2; i++) {
      emitClick(blank); emitClick(disabled); emitClick(ad); emitClick(new Control(), { ctrlKey: true })
    }
    await vi.advanceTimersByTimeAsync(0)
    await router.push('/settings')
    emitClick(); emitClick(); await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('waits for MAX close before entering a feature, even immediately after another placement', async () => {
    await install()
    for (const path of ['/tarot/daily', '/tarot', '/tarot/love']) {
      const before = router.currentRoute.value.path
      const navigation = router.push(path)
      await vi.advanceTimersByTimeAsync(0)
      expect(router.currentRoute.value.path).toBe(before)
      const ad = mocks.create.mock.results.at(-1)!.value
      expect(mocks.create.mock.calls.at(-1)![0].units).toEqual(interactionAdsConfig.interstitialUnits)
      ad.closed.resolve(true)
      await navigation
      expect(router.currentRoute.value.path).toBe(path)
    }
    expect(mocks.create).toHaveBeenCalledTimes(3)
  })

  it('uses the same Home guard for history Back and proceeds when there is no fill', async () => {
    const service = await install()
    const entering = router.push('/tarot/daily')
    await vi.advanceTimersByTimeAsync(0)
    mocks.create.mock.results[0]!.value.closed.resolve(false)
    await entering
    expect(router.currentRoute.value.path).toBe('/tarot/daily')
    router.back()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).toHaveBeenCalledTimes(2)
    expect(router.currentRoute.value.path).toBe('/tarot/daily')
    mocks.create.mock.results[1]!.value.closed.resolve(false)
    await vi.advanceTimersByTimeAsync(0)
    expect(router.currentRoute.value.path).toBe('/tarot')
    expect(service.interactionAd.value).toBeNull()
  })

  it('shows only the feature ad when the second tap also selects a feature', async () => {
    await install()
    emitClick(); await vi.advanceTimersByTimeAsync(0)
    emitClick()
    const navigation = router.push('/tarot/daily')
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).toHaveBeenCalledOnce()
    mocks.create.mock.results[0]!.value.closed.resolve(false)
    await navigation
    emitClick(); await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).toHaveBeenCalledOnce()
  })

  it('does not add a tap ad when another placement claims the tap, including immediate no fill', async () => {
    await install('/tarot/daily')
    emitClick(); await vi.advanceTimersByTimeAsync(0)
    emitClick()
    const { claimAdInteraction } = await import('./adActivity')
    claimAdInteraction()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).not.toHaveBeenCalled()
    emitClick(); await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('cancels a loading navigation when dismissed and never navigates from its late callback', async () => {
    const service = await install()
    const navigation = router.push('/tarot/daily')
    await vi.advanceTimersByTimeAsync(0)
    const ad = mocks.create.mock.results[0]!.value
    await service.cancelInteractionAd()
    await navigation
    ad.closed.resolve(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(router.currentRoute.value.path).toBe('/tarot')
    expect(service.interactionAd.value).toBeNull()
  })

  it('cancels native/loading ads on background and does not replay on resume', async () => {
    const service = await install('/tarot/daily')
    emitClick(); emitClick(); await vi.advanceTimersByTimeAsync(0)
    visible = 'hidden'; listeners.get('visibilitychange')?.(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(service.interactionAd.value).toBeNull()
    visible = 'visible'; listeners.get('visibilitychange')?.(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(mocks.create).toHaveBeenCalledOnce()
  })

  it('keeps an SDK interstitial alive during pause and blocks new route requests until close', async () => {
    await install()
    const navigation = router.push('/tarot/daily')
    await vi.advanceTimersByTimeAsync(0)
    const ad = mocks.create.mock.results[0]!.value
    ad.phase.value = 'interstitial'
    visible = 'hidden'; listeners.get('visibilitychange')?.(new Event('visibilitychange'))
    expect(ad.dispose).not.toHaveBeenCalled()
    visible = 'visible'
    await router.push('/zodiac')
    expect(mocks.create).toHaveBeenCalledOnce()
    ad.closed.resolve(true)
    await navigation
    expect(router.currentRoute.value.path).toBe('/tarot')
  })

  it('does not request on web, during startup, or while a detail/rewarded placement owns the UI', async () => {
    mocks.platform = 'web'
    await install('/tarot/daily')
    expect(listeners.has('click')).toBe(false)
    stop?.(); mocks.platform = 'android'
    await install('/tarot/daily')
    mocks.startupFinished = false
    emitClick(); emitClick(); await vi.advanceTimersByTimeAsync(0)
    mocks.startupFinished = true
    const { cardDetailOpen } = await import('./readingAdState')
    cardDetailOpen.value = true
    emitClick(); emitClick(); await vi.advanceTimersByTimeAsync(0)
    cardDetailOpen.value = false
    const { legacyFullscreenBusy } = await import('./adActivity')
    legacyFullscreenBusy.value = true
    emitClick(); emitClick(); await vi.advanceTimersByTimeAsync(0)
    expect(mocks.create).not.toHaveBeenCalled()
  })
})
