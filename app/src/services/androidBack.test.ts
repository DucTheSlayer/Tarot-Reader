import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'

const mocks = vi.hoisted(() => ({ platform: 'android', addListener: vi.fn(), minimizeApp: vi.fn() }))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => mocks.platform } }))
vi.mock('@capacitor/app', () => ({ App: mocks }))

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  mocks.platform = 'android'
})
afterEach(() => vi.restoreAllMocks())

async function setup(path: string, previous: string | null = null) {
  const router = {
    currentRoute: { value: { path } },
    options: { history: { state: { back: previous } } },
    back: vi.fn(), replace: vi.fn()
  }
  const service = await import('./androidBack')
  await service.installAndroidBack(router as unknown as Router)
  const press = () => mocks.addListener.mock.calls[0]![1]()
  return { router, press, ...service }
}

describe('Android system Back', () => {
  it('returns from a feature to the previous route without minimizing the app', async () => {
    const { router, press } = await setup('/tarot/daily', '/tarot')
    expect(mocks.addListener).toHaveBeenCalledWith('backButton', expect.any(Function))
    await press()
    expect(router.back).toHaveBeenCalledOnce()
    expect(mocks.minimizeApp).not.toHaveBeenCalled()
  })

  it.each([
    ['/tarot/daily', '/tarot'],
    ['/tarot/library/the-fool', '/tarot/library'],
    ['/zodiac/origin/aries', '/zodiac/origin'],
    ['/zodiac/horoscope', '/zodiac'],
    ['/settings/language', '/settings']
  ])('returns a directly opened %s to its parent %s', async (path, parent) => {
    const { router, press } = await setup(path)
    await press()
    expect(router.replace).toHaveBeenCalledWith(parent)
    expect(mocks.minimizeApp).not.toHaveBeenCalled()
  })

  it('does not navigate back into the completed onboarding', async () => {
    const { router, press } = await setup('/tarot/daily', '/welcome')
    await press()
    expect(router.replace).toHaveBeenCalledWith('/tarot')
    expect(router.back).not.toHaveBeenCalled()
  })

  it.each(['/settings', '/zodiac'])('returns the %s tab to Tarot before allowing minimize', async path => {
    const { router, press } = await setup(path)
    await press()
    expect(router.replace).toHaveBeenCalledWith('/tarot')
    expect(mocks.minimizeApp).not.toHaveBeenCalled()
  })

  it('minimizes only from the Tarot home screen', async () => {
    const { press } = await setup('/tarot', '/tarot/daily')
    await press()
    expect(mocks.minimizeApp).toHaveBeenCalledOnce()
  })

  it('lets onboarding go to the previous step, then removes its handler on unmount', async () => {
    const { router, press, onAndroidBack } = await setup('/welcome')
    const stepBack = vi.fn()
    const remove = onAndroidBack(stepBack)
    await press()
    expect(stepBack).toHaveBeenCalledOnce()
    expect(router.replace).not.toHaveBeenCalled()
    expect(mocks.minimizeApp).not.toHaveBeenCalled()
    remove()
    remove()
    router.currentRoute.value.path = '/tarot/daily'
    await press()
    expect(stepBack).toHaveBeenCalledOnce()
    expect(router.replace).toHaveBeenCalledWith('/tarot')
  })

  it('does not register native listeners on web', async () => {
    mocks.platform = 'web'
    await setup('/tarot/daily', '/tarot')
    expect(mocks.addListener).not.toHaveBeenCalled()
  })
})
