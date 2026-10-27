import { registerPlugin } from '@capacitor/core'

export interface NativeAdBounds {
  x: number
  y: number
  width: number
  height: number
  viewportWidth: number
}

export interface NativeAdLoadInfo {
  format: 'native' | 'mrec'
  hasMediaContent?: boolean
  hasVideoContent?: boolean
  adapter?: string
}

interface NativeAdViewPlugin {
  load(options: { provider: 'admob' | 'appLovin'; adUnitId: string; theme?: 'onboarding' | 'profile'; timeoutMs?: number }): Promise<NativeAdLoadInfo>
  show(options: NativeAdBounds): Promise<void>
  updateBounds(options: NativeAdBounds): Promise<void>
  setVisible(options: { visible: boolean }): Promise<void>
  destroy(): Promise<void>
}

// Register the single native slot once. Loading, language and introduction
// dispose their sessions before the next placement uses the shared bridge.
export const NativeAdBridge = registerPlugin<NativeAdViewPlugin>('TarotLoadingAd')
