import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  controllers: vi.fn(), init: vi.fn(), localeInit: vi.fn(), setLocale: vi.fn(), saveLocale: vi.fn(),
  setRouter: vi.fn(), mark: vi.fn(),
  status: { admob: 'ok', applovin: 'ok', appsflyer: 'pending', timings: { total: 42 } }
}))
vi.mock('@alf/app-sdk', () => ({
  ALF: { Instance: {
    initControllers: mocks.controllers,
    Localization: { init: mocks.localeInit, setLocale: mocks.setLocale },
    Data: { setLocale: mocks.saveLocale }, Screen: { setRouter: mocks.setRouter },
    Ads: { MarkFirstScreenShown: mocks.mark }
  } },
  initSDK: mocks.init,
  SUPPORTED_LOCALES: ['en', 'vi', 'zh', 'es', 'pt', 'ja', 'ko', 'th', 'fr', 'de', 'hi', 'id'].map(code => ({ code }))
}))

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.useFakeTimers()
  mocks.controllers.mockResolvedValue(undefined)
  mocks.init.mockResolvedValue(mocks.status)
  mocks.saveLocale.mockResolvedValue(undefined)
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(() => callback(0), 16))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('company SDK import guide', () => {
  it('defaults to English before an app language is selected', async () => {
    const sdk = await import('./companySdk')
    await sdk.prepareCompanySdk()
    await sdk.initializeCompanySdk()
    expect(mocks.localeInit).toHaveBeenCalledWith('en')
    expect(mocks.init.mock.calls[0]![0].settings.defaultLocale).toBe('en')
    expect(mocks.setLocale).toHaveBeenLastCalledWith('en')
  })

  it('prepares controllers/localization before mount and initializes all modules once', async () => {
    const sdk = await import('./companySdk')
    const router = {} as Parameters<typeof sdk.configureCompanySdkApplication>[0]['router']
    sdk.configureCompanySdkApplication({ router, locale: 'zh-CN', messages: { 'zh-CN': { title: '中文' } } })
    await Promise.all([sdk.prepareCompanySdk(), sdk.prepareCompanySdk()])
    expect(mocks.controllers).toHaveBeenCalledOnce()
    expect(mocks.localeInit).toHaveBeenCalledExactlyOnceWith('zh')
    expect(mocks.init).not.toHaveBeenCalled()
    const first = sdk.initializeCompanySdk()
    expect(sdk.initializeCompanySdk()).toBe(first)
    const status = await first
    expect(status).toBe(mocks.status)
    expect(status.appsflyer).toBe('pending')
    expect(status.timings.total).toBe(42)
    expect(mocks.init).toHaveBeenCalledOnce()
    const [config, messages] = mocks.init.mock.calls[0]!
    expect(config.settings).toMatchObject({ testAds: false, defaultLocale: 'zh', adsPerformance: { startupAnchor: 'firstScreen' } })
    expect(config.settings).not.toHaveProperty('hasChooseLanguageScreen')
    expect(config.settings).not.toHaveProperty('hasOnboardingScreen')
    expect(messages).toEqual({ zh: { title: '中文' } })
    expect(mocks.setRouter).toHaveBeenCalledExactlyOnceWith(router)
    expect(mocks.setRouter.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.init.mock.invocationCallOrder[0]!)
    expect(mocks.setLocale).toHaveBeenLastCalledWith('zh')
    expect(mocks.saveLocale).toHaveBeenLastCalledWith('zh')
  })

  it.each([['zh-CN', 'zh'], ['es-419', 'es'], ['pt-BR', 'pt'], ['vi', 'vi'], ['unknown', 'en']])('maps app locale %s to SDK locale %s', async (locale, expected) => {
    const sdk = await import('./companySdk')
    expect(sdk.companySdkLocale(locale)).toBe(expected)
  })

  it('keeps the current app choice when initSDK restores an older stored SDK locale', async () => {
    mocks.init.mockImplementation(async () => { mocks.setLocale('vi'); return mocks.status })
    const sdk = await import('./companySdk')
    sdk.syncCompanySdkLocale('en')
    await sdk.initializeCompanySdk()
    expect(mocks.setLocale).toHaveBeenLastCalledWith('en')
    sdk.syncCompanySdkLocale('pt-BR')
    expect(mocks.setLocale).toHaveBeenLastCalledWith('pt')
    expect(mocks.saveLocale).toHaveBeenLastCalledWith('pt')
  })

  it('marks the first screen once, after two rendered frames, without waiting for all data modules', async () => {
    const sdk = await import('./companySdk')
    sdk.markCompanySdkFirstScreenShown()
    sdk.markCompanySdkFirstScreenShown()
    await vi.advanceTimersByTimeAsync(31)
    expect(mocks.mark).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(mocks.mark).toHaveBeenCalledOnce()
    expect(mocks.init).not.toHaveBeenCalled()
  })
})
