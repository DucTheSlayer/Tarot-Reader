import type { Config } from '@alf/app-sdk'

// App development/QA screens are independent of the SDK's ad inventory mode.
const developmentMode = import.meta.env.DEV || import.meta.env.VITE_ADS_QA === 'true'

export const config: Config = {
  settings: {
    dev: developmentMode,
    // Single source for SDK ads AND the app-owned native ad bridges.
    testAds: false,
    // SDK 3.0 guide: staged background ads start after the first content screen.
    // Startup-native and its one-shot interstitial keep their own launch flow.
    adsPerformance: {
      legacy: false,
      startupAnchor: 'firstScreen',
      nativeShowGapMs: 300,
      screenSettleMs: 150,
      afterFullscreenMs: 1_000,
      maxConcurrentLoads: 2,
      refillDelayMs: 800,
    },
    isGame: false,
    isApp: true,
    appName: 'Tarot Zodiac Pocket Zone',
    appVersion: '1.0',
    environment: developmentMode ? 'dev' : 'production',
    hasSettingsScreen: true,
    hasGameplayScreen: false,
    defaultLocale: 'en',
    defaultFont: 'Inter Variable',
  },
  keys: {
    applovin: {
      android: {
        // SDK key confirmed against the full value supplied from the Tarot sheet.
        sdkKey:
          'eQt0q3679KmUyKeNcSzqC01eB-lILmfTnJoufGxpSn__n1NVhHLeMgxZOaICke451El4ZBfuZum9Qw4WxzpW52',
        banner: 'a9dd9b0347f7faa4',
        mrec: '34f6c522d7ed927a',
        interstitial: 'ce264f1335f42a81',
        rewarded: 'd5b8923b3904d789',
        appOpen: 'c198857470c629a6',
      },
      ios: {
        sdkKey:
          'eQt0q3679KmUyKeNcSzqC01eB-lILmfTnJoufGxpSn__n1NVhHLeMgxZOaICke451El4ZBfuZum9Qw4WxzpW52',
        banner: 'YOUR_BANNER_AD_UNIT_IOS',
        mrec: 'YOUR_MREC_AD_UNIT_IOS',
        interstitial: 'YOUR_INTERSTITIAL_AD_UNIT_IOS',
        rewarded: 'YOUR_REWARDED_AD_UNIT_IOS',
        appOpen: 'YOUR_APP_OPEN_AD_UNIT_IOS',
      },
    },
    admob: {
      android: {
        appId: 'ca-app-pub-8467610367562059~4715426549',
        // BN_Bidding01 (Auto refresh) is the active banner unit from the sheet.
        banner: 'ca-app-pub-8467610367562059/1817413428',
        interstitial: 'ca-app-pub-8467610367562059/9828152426',
        rewarded: 'ca-app-pub-8467610367562059/5565086741',
        openApp: 'ca-app-pub-8467610367562059/1183375641',
        native: 'ca-app-pub-8467610367562059/8313347043',
      },
      ios: {
        appId: 'ca-app-pub-8467610367562059~6827880762',
        banner: 'ca-app-pub-8467610367562059/9097006795',
        interstitial: 'ca-app-pub-8467610367562059/1026945086',
        rewarded: 'ca-app-pub-8467610367562059/3653108421',
        openApp: 'ca-app-pub-8467610367562059/9643801704',
        native: 'ca-app-pub-8467610367562059/2886821660',
      },
    },
    appsflyer: {
      devKey: 'XM6HPCReBAqLH5uCaQHRDY',
      iosAppId: '',
      androidAppId: 'com.zl.ob.tarot.zodiac.pocket',
    },
    firebase: {
      apiKey: 'AIzaSyBRcfmMKDHEJzheMm2pLI7-jqtvbR376vU',
      projectId: 'tarot-zodiac-pocket-zone',
      appId: '1:659896885597:android:a5b333a28e08d728e648b4',
      messagingSenderId: '659896885597',
    },
  },
}

// App-owned background preloads use the SDK 3.0 startup clock, not new timers.
// Startup native + its one-shot interstitial keep their dedicated launch flow.
export const startupAdsSchedule = {
  bannerMs: 2_500,
  interstitialMs: 5_000,
  rewardedMs: 5_000,
} as const

// "Mở app (inter 15s)": after loading, an inter still loading may keep the
// launch screen until 15 s after app open. Ready → show; miss/timeout → enter.
export const startupInterstitialConfig = {
  waitMs: 15_000
} as const

// The sheet's MREC_Meta column is an AdMob ad unit: request it through
// AdMob mediation, rather than treating it as a direct Meta placement ID.
export const loadingAdsConfig = {
  units: [
    { name: 'MREC_Meta', provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/6983290797' },
    { name: 'MREC_Native', provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/5438364124' },
    { name: 'MREC_MAX', provider: 'appLovin', adUnitId: '34f6c522d7ed927a' }
  ],
  contentWaitMs: 20_000,
  initializationTimeoutMs: 10_000,
  attemptTimeoutMs: 8_000,
  mrecTimeoutMs: 12_000,
  showTimeoutMs: 2_000,
  displayMs: 5_000
} as const

// Introduction slides remain usable while ads load, so their background
// requests can tolerate a slower network without extending the launch screen.
export const onboardingAdsConfig = {
  nativeTimeoutMs: 8_000,
  mrecTimeoutMs: 12_000,
  qaVideoAdUnitId: 'ca-app-pub-3940256099942544/1044960115'
} as const

// Full-screen placements share the renderer; each placement owns its ID order.
export const profileCompletionAdsConfig = {
  units: [
    { name: 'Native_video', format: 'native', template: 'video', provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/8313347043' },
    { name: 'Native_image', format: 'native', template: 'image', provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/6065050085' },
    { name: 'Inter_image', format: 'interstitial', provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/5888907413' },
    { name: 'Inter_MAX', format: 'interstitial', provider: 'appLovin', adUnitId: 'ce264f1335f42a81' }
  ],
  loadingMs: 3_000,
  attemptTimeoutMs: 3_000,
  maxLoadingMs: 12_000,
  showTimeoutMs: 2_000
} as const

export const readingAdsConfig = {
  nativeUnits: [
    { provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/8313347043' },
    { provider: 'admob', adUnitId: 'ca-app-pub-8467610367562059/6065050085' },
    // Last resort when AdMob has no inventory (or rejects the app): MAX MREC,
    // the loading screen's ID. It needs a 300×250 slot instead of 300×200.
    { provider: 'appLovin', adUnitId: '34f6c522d7ed927a' }
  ],
  nativeTimeoutMs: 6_000,
  mrecTimeoutMs: 12_000,
  showTimeoutMs: 2_000,
  detailUnits: profileCompletionAdsConfig.units,
  detailAttemptTimeoutMs: 2_000,
  detailMaxLoadingMs: 8_000
} as const

export const interactionAdsConfig = {
  tapsPerAd: 2,
  // Shared rest after any fullscreen ad closes; the action continues without an ad.
  cooldownMs: 30_000,
  tapUnits: profileCompletionAdsConfig.units,
  interstitialUnits: [profileCompletionAdsConfig.units[3]],
  attemptTimeoutMs: 2_000,
  maxLoadingMs: 8_000,
  showTimeoutMs: 2_000
} as const
