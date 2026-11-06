import { shallowReadonly, shallowRef } from 'vue'
import { Capacitor } from '@capacitor/core'
import type { Router } from 'vue-router'
import { interactionAdsConfig } from '../../config'
import { testAdsEnabled, recordStartupInterstitialClosed, isFrequencyAdCooldownComplete } from './advertising'
import { fullscreenSessionBusy, getAdRequestVersion, legacyFullscreenBusy } from './adActivity'
import { createFullscreenAdSession, type FullscreenAdSession } from './fullscreenAds'
import { cardDetailAdPending, cardDetailOpen } from './readingAdState'
import { startupInterstitialFinished } from './startupInterstitial'
import { isInteractionContentPath, navigationAdPlacement, type InteractionPlacement } from './interactionAdPolicy'

const active = shallowRef<FullscreenAdSession | null>(null)
export const interactionAd = shallowReadonly(active)
let request: { ad: FullscreenAdSession; cancelled: boolean } | null = null

export async function cancelInteractionAd(): Promise<void> {
  if (!request || request.ad.phase.value === 'interstitial') return
  request.cancelled = true
  await request.ad.dispose()
}

function canStart(): boolean {
  return Capacitor.getPlatform() === 'android' && startupInterstitialFinished.value &&
    document.visibilityState !== 'hidden' && !fullscreenSessionBusy.value && !legacyFullscreenBusy.value &&
    !cardDetailAdPending.value && !cardDetailOpen.value
}

// The result controls navigation, not fill: no inventory still continues.
async function showPlacement(placement: InteractionPlacement): Promise<boolean> {
  if (request || !canStart() || !isFrequencyAdCooldownComplete(interactionAdsConfig.cooldownMs)) return true
  const ad = createFullscreenAdSession({
    ...interactionAdsConfig,
    units: placement === 'two-taps' ? interactionAdsConfig.tapUnits : interactionAdsConfig.interstitialUnits,
    qa: testAdsEnabled,
    onClosed: recordStartupInterstitialClosed
  })
  const current = { ad, cancelled: false }
  request = current
  active.value = ad
  try {
    await ad.show()
    return !current.cancelled
  } catch (error) {
    console.info('Interaction ad unavailable; continuing.', error)
    return !current.cancelled
  } finally {
    await ad.dispose().catch(() => {})
    if (request === current) { request = null; active.value = null }
  }
}

export function installInteractionAdvertising(router: Router): () => void {
  if (Capacitor.getPlatform() !== 'android') return () => {}
  let taps = 0
  let counterVersion = getAdRequestVersion()
  let navigationVersion = 0
  const timers = new Set<ReturnType<typeof setTimeout>>()

  function resetTaps() { taps = 0; counterVersion = getAdRequestVersion() }

  const removeGuard = router.beforeEach(async (to, from) => {
    const version = ++navigationVersion
    // A different navigation invalidates a loading/two-tap placement.
    if (request) {
      if (request.ad.phase.value === 'interstitial') return false
      await cancelInteractionAd()
      if (version !== navigationVersion) return false
    }
    const placement = navigationAdPlacement(to, from)
    if (!placement || !canStart()) return
    resetTaps()
    const proceed = await showPlacement(placement)
    resetTaps()
    if (!proceed || version !== navigationVersion) return false
  })

  function click(event: MouseEvent) {
    if (!canStart() || request || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    if (!(event.target instanceof Element)) return
    const control = event.target.closest('button, a[href], [role="button"]')
    if (!control?.closest('.app-shell__content') || control.closest('[disabled], [aria-disabled="true"], [inert], [data-ad-tap-ignore]')) return
    if (!isInteractionContentPath(router.currentRoute.value.path)) return
    const version = getAdRequestVersion()
    const path = router.currentRoute.value.path
    // Capture before component handlers; allow them/the router to claim the
    // interaction first, including an immediate no-fill or rewarded request.
    const timer = setTimeout(() => {
      timers.delete(timer)
      if (getAdRequestVersion() !== version) { resetTaps(); return }
      if (path !== router.currentRoute.value.path || !canStart() || request) return
      if (counterVersion !== version) resetTaps()
      taps += 1
      if (taps < interactionAdsConfig.tapsPerAd) return
      resetTaps()
      void showPlacement('two-taps').finally(resetTaps)
    }, 0)
    timers.add(timer)
  }

  function visibilityChanged() {
    if (document.visibilityState !== 'hidden') return
    for (const timer of timers) clearTimeout(timer)
    timers.clear()
    resetTaps()
    // Native SDK interstitials own their pause/close lifecycle.
    if (request?.ad.phase.value !== 'interstitial') void cancelInteractionAd()
  }

  document.addEventListener('click', click, true)
  document.addEventListener('visibilitychange', visibilityChanged)
  return () => {
    removeGuard()
    navigationVersion += 1
    for (const timer of timers) clearTimeout(timer)
    document.removeEventListener('click', click, true)
    document.removeEventListener('visibilitychange', visibilityChanged)
    void cancelInteractionAd()
  }
}
