import { createApp, nextTick } from 'vue'
import './styles/fonts.css'
import '@alf/app-sdk/style.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/animations.css'
import './styles/screen.css'
import './styles/reveal.css'
import App from './App.vue'
import router from './router'
import { i18n, messages } from './i18n'
import { configureCompanySdkApplication, initializeCompanySdk, prepareCompanySdk } from './services/companySdk'
import { loadCardStore } from './stores/cardStore'
import { loadZodiacStore } from './stores/zodiacStore'
import {
  initializeAdvertising,
  notifyAdvertisingScreenChange,
  preloadBannerAd,
  warmRewardedAd
} from './services/advertising'
import { preloadStartupInterstitial } from './services/startupInterstitial'
import { installAndroidBack } from './services/androidBack'
import { installInteractionAdvertising } from './services/interactionAdvertising'

async function bootstrap() {
  configureCompanySdkApplication({ router, locale: i18n.global.locale.value, messages })
  await prepareCompanySdk()
  // Keep the app's existing i18n/catalogues, onboarding and SQLite data. The
  // SDK has its own localized overlays; both follow the same saved app choice.
  createApp(App).use(i18n).use(router).mount('#app')
  await router.isReady()
  router.afterEach((_to, _from, failure) => {
    if (!failure) notifyAdvertisingScreenChange(nextTick())
  })
  await installAndroidBack(router)
  installInteractionAdvertising(router)

  const startBackgroundServices = async () => {
    // Unified SDK boot from sdk-import-3.0.0.md. Its Ads group runs alongside
    // data modules; AppsFlyer may still be pending when this promise resolves.
    void initializeCompanySdk().catch(error => console.error('Company SDK initialization failed.', error))
    // Initialize providers once while SQLite opens. Background banner/rewarded
    // preloads wait for their configured SDK startup stages inside the service;
    // the loading-native and one-shot startup interstitial keep priority.
    const advertisingReady = initializeAdvertising()
    void preloadBannerAd()
    preloadStartupInterstitial()
    void advertisingReady.then(() => {
      warmRewardedAd()
    })

    try {
      await Promise.all([loadCardStore(), loadZodiacStore()])
    } catch (error) {
      console.error('Failed to initialize the local content database.', error)
    }
  }

  // Give the WebView one frame to paint Home or the loading state before
  // opening SQLite and initializing advertising SDKs.
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => void startBackgroundServices())
  } else {
    void startBackgroundServices()
  }
}

void bootstrap()
