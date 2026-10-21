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
  load(options: { provider: 'admob' | 'appLovin'; adUnitId: string; theme?: 'onboarding'; timeoutMs?: number }): Promise<NativeAdLoadInfo>
  show(options: NativeAdBounds): Promise<void>
  updateBounds(options: NativeAdBounds): Promise<void>
  setVisible(options: { visible: boolean }): Promise<void>
  destroy(): Promise<void>
}

// Register the single native slot once. Loading disposes it before onboarding
// creates its own session, so both screens use the same SDK view contract.
export const NativeAdBridge = registerPlugin<NativeAdViewPlugin>('TarotLoadingAd')
