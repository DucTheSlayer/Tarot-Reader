import { createApp } from 'vue'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/animations.css'
import './styles/screen.css'
import './styles/reveal.css'
import App from './App.vue'
import router from './router'
import { i18n } from './i18n'
import { loadCardStore } from './stores/cardStore'
import { loadZodiacStore } from './stores/zodiacStore'
import {
  initializeAdvertising,
  preloadBannerAd,
  warmRewardedAd
} from './services/advertising'
import { preloadStartupInterstitial } from './services/startupInterstitial'
import { installAndroidBack } from './services/androidBack'
import { installInteractionAdvertising } from './services/interactionAdvertising'

async function bootstrap() {
  createApp(App).use(i18n).use(router).mount('#app')
  await router.isReady()
  await installAndroidBack(router)
  installInteractionAdvertising(router)

  const startBackgroundServices = async () => {
    // Start ad SDKs and cache a hidden banner while the local database opens.
    // The banner can use AdMob as soon as it is ready, independently of MAX.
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
