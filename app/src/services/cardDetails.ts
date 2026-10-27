import { readonly, shallowReadonly, shallowRef } from 'vue'
import type { TarotCard } from '../types/tarotCard'
import { readingAdsConfig } from '../../config'
import { adsQaEnabled, recordStartupInterstitialClosed } from './advertising'
import { createFullscreenAdSession, type FullscreenAdSession } from './fullscreenAds'
import { cardDetailAdPending, cardDetailOpen } from './readingAdState'

const activeAd = shallowRef<FullscreenAdSession | null>(null)
const selectedCard = shallowRef<TarotCard | null>(null)
export const cardDetailAd = shallowReadonly(activeAd)
export const cardDetailCard = readonly(selectedCard)
let current: { cancelled: boolean; ad: FullscreenAdSession } | null = null

/** One deliberate detail request -> one ad attempt -> detail, including no fill. */
export async function openCardDetails(card: TarotCard, open?: () => void | Promise<unknown>): Promise<void> {
  if (current || cardDetailOpen.value) return
  const ad = createFullscreenAdSession({
    units: readingAdsConfig.detailUnits,
    qa: adsQaEnabled,
    attemptTimeoutMs: readingAdsConfig.detailAttemptTimeoutMs,
    maxLoadingMs: readingAdsConfig.detailMaxLoadingMs,
    showTimeoutMs: readingAdsConfig.showTimeoutMs,
    onClosed: recordStartupInterstitialClosed
  })
  const request = { cancelled: false, ad }
  current = request
  cardDetailAdPending.value = true
  activeAd.value = ad
  try {
    await ad.show().catch(error => console.info('Card detail ad unavailable; opening the card.', error))
    if (request.cancelled) return
    if (open) { cardDetailOpen.value = true; await open() }
    else { selectedCard.value = card; cardDetailOpen.value = true }
  } finally {
    await ad.dispose().catch(() => {})
    if (current === request) {
      current = null
      activeAd.value = null
      cardDetailAdPending.value = false
    }
  }
}

export async function closeCardDetails(): Promise<void> {
  selectedCard.value = null
  cardDetailOpen.value = false
  if (current) {
    current.cancelled = true
    await current.ad.dispose().catch(() => {})
  }
}
