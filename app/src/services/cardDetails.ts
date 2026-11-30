import { readonly, shallowReadonly, shallowRef } from 'vue'
import type { TarotCard } from '../types/tarotCard'
import { readingAdsConfig } from '../../config'
import { testAdsEnabled, recordStartupInterstitialClosed } from './advertising'
import { createFullscreenAdSession, type FullscreenAdSession } from './fullscreenAds'
import { cardDetailAdPending, cardDetailOpen } from './readingAdState'

const activeAd = shallowRef<FullscreenAdSession | null>(null)
const selectedCard = shallowRef<TarotCard | null>(null)
export const cardDetailAd = shallowReadonly(activeAd)
export const cardDetailCard = readonly(selectedCard)
let current: { cancelled: boolean; ad: FullscreenAdSession } | null = null

/** One deliberate detail request -> one ad attempt -> detail, including no fill. */
export function openCardDetails(card: TarotCard, open?: () => void | Promise<unknown>): Promise<void> {
  return runDetailAd(async () => {
    if (open) { cardDetailOpen.value = true; await open() }
    else { selectedCard.value = card; cardDetailOpen.value = true }
  })
}

/**
 * Same ad step for a detail that is not a modal (Zodiac sign/horoscope pages):
 * one ad attempt, then `open` runs even on no fill. It never marks a modal as
 * open, so native footers and interaction ads resume on the new content.
 */
export function openDetailAfterAd(open: () => void | Promise<unknown>): Promise<void> {
  return runDetailAd(open)
}

async function runDetailAd(open: () => void | Promise<unknown>): Promise<void> {
  if (current || cardDetailOpen.value) return
  const ad = createFullscreenAdSession({
    units: readingAdsConfig.detailUnits,
    qa: testAdsEnabled,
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
    await open()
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
