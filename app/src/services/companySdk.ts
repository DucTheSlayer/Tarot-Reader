import { ALF, initSDK, SUPPORTED_LOCALES, type SDKStatus, type SupportedLocale } from '@alf/app-sdk'
import type { Router } from 'vue-router'
import { config } from '../../config'

let controllers: Promise<void> | null = null
let initialization: Promise<SDKStatus> | null = null
let router: Router | undefined
let appLocale = config.settings.defaultLocale ?? 'en'
let extraMessages: Record<string, Record<string, unknown>> = {}
let initialized = false
let firstScreen: Promise<void> | null = null

// App catalogues keep their regional codes; the SDK uses language-only codes.
export function companySdkLocale(locale: string): SupportedLocale {
  const code = locale.toLowerCase().replace('_', '-').split('-')[0]
  return SUPPORTED_LOCALES.some(item => item.code === code) ? code as SupportedLocale : 'en'
}

export function configureCompanySdkApplication(options: {
  router: Router
  locale: string
  messages: Record<string, Record<string, unknown>>
}): void {
  router = options.router
  appLocale = options.locale
  extraMessages = Object.fromEntries(Object.entries(options.messages).map(([locale, messages]) =>
    [companySdkLocale(locale), messages]
  ))
}

export function prepareCompanySdk(): Promise<void> {
  if (!controllers) {
    controllers = (async () => {
      await ALF.Instance.initControllers()
      ALF.Instance.Localization.init(companySdkLocale(appLocale))
    })()
  }
  return controllers
}

async function applyAppLocale(): Promise<void> {
  const locale = companySdkLocale(appLocale)
  ALF.Instance.Localization.setLocale(locale)
  await ALF.Instance.Data.setLocale(locale)
}

export function syncCompanySdkLocale(locale: string): void {
  appLocale = locale
  if (initialized) void applyAppLocale().catch(error => console.warn('Could not save SDK locale.', error))
}

export function initializeCompanySdk(): Promise<SDKStatus> {
  if (!initialization) {
    initialization = (async () => {
      await prepareCompanySdk()
      // initSDK is the sole owner of controller/module initialization and
      // performance options. Never separately init Ads/Analytics/Firebase.
      const status = await initSDK({
        ...config,
        settings: { ...config.settings, defaultLocale: companySdkLocale(appLocale) }
      }, extraMessages)
      if (router) ALF.Instance.Screen.setRouter(router)
      initialized = true
      // Existing app preferences remain authoritative, including zh-CN/es-419.
      await applyAppLocale().catch(error => console.warn('Could not save SDK locale.', error))
      console.info('Company SDK initialized.', status, status.timings)
      return status
    })()
  }
  return initialization
}

function nextFrame(): Promise<void> {
  return new Promise(resolve => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve())
    else setTimeout(resolve, 16)
  })
}

export function markCompanySdkFirstScreenShown(): void {
  if (firstScreen) return
  firstScreen = (async () => {
    await prepareCompanySdk()
    await nextFrame()
    await nextFrame()
    ALF.Instance.Ads.MarkFirstScreenShown()
  })()
  void firstScreen.catch(error => console.warn('Could not mark the first SDK screen.', error))
}
