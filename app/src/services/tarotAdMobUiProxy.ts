import { registerPlugin } from '@capacitor/core'
import type { ALFAdMob, NativeAdData } from '@alf/app-sdk'

interface AdUnitOptions {
  adUnitId: string
}

interface ReadyResult {
  ready: boolean
}

interface BannerOptions extends AdUnitOptions {
  position: 'TOP_CENTER' | 'BOTTOM_CENTER'
  size: 'ADAPTIVE' | 'BANNER'
  hidden?: boolean
}

interface BannerSizeResult {
  width: number
  height: number
}

interface TarotAdMobUiProxyPlugin {
  createBanner(options: BannerOptions): Promise<BannerSizeResult>
  getBannerHeight(): Promise<{ height: number }>
  getBannerState(options: AdUnitOptions): Promise<{ exists: boolean; visible: boolean; height: number }>
  showBanner(options: AdUnitOptions): Promise<void>
  hideBanner(options: AdUnitOptions): Promise<void>
  destroyBanner(options: AdUnitOptions): Promise<void>
  createMaxBanner(options: BannerOptions): Promise<void>
  showMaxBanner(options: AdUnitOptions): Promise<void>
  hideMaxBanner(options: AdUnitOptions): Promise<void>
  destroyMaxBanner(options: AdUnitOptions): Promise<void>
  loadInterstitial(options: AdUnitOptions): Promise<void>
  isInterstitialReady(options: AdUnitOptions): Promise<ReadyResult>
  showInterstitial(options: AdUnitOptions): Promise<void>
  loadRewardedAd(options: AdUnitOptions): Promise<void>
  isRewardedAdReady(options: AdUnitOptions): Promise<ReadyResult>
  showRewardedAd(options: AdUnitOptions): Promise<void>
  loadOpenAppAd(options: AdUnitOptions): Promise<void>
  isOpenAppAdReady(options: AdUnitOptions): Promise<ReadyResult>
  showOpenAppAd(options: AdUnitOptions): Promise<void>
  loadNativeAd(options: Parameters<typeof ALFAdMob.loadNativeAd>[0]): Promise<NativeAdData>
  showNativeAd(options: Parameters<typeof ALFAdMob.showNativeAd>[0]): Promise<void>
  updateNativeAdRect(options: Parameters<typeof ALFAdMob.updateNativeAdRect>[0]): Promise<void>
  destroyNativeAd(options: Parameters<typeof ALFAdMob.destroyNativeAd>[0]): Promise<void>
}

export const TarotAdMobUiProxy = registerPlugin<TarotAdMobUiProxyPlugin>(
  'TarotAdMobUiProxy'
)
