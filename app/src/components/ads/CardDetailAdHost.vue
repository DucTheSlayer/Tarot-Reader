<script setup lang="ts">
import { defineAsyncComponent, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { onAndroidBack } from '../../services/androidBack'
import { cardDetailAd, cardDetailCard, closeCardDetails } from '../../services/cardDetails'
import { cardDetailAdPending, cardDetailOpen } from '../../services/readingAdState'
import FullscreenNativeAd from './FullscreenNativeAd.vue'
const TarotCardDetailView = defineAsyncComponent(() => import('../../views/tarot/TarotCardDetailView.vue'))

const route = useRoute()
const { t } = useI18n()
const loadingClose = ref<HTMLButtonElement | null>(null)
const detailClose = ref<HTMLButtonElement | null>(null)
let previousFocus: HTMLElement | null = null
// Only own Back while a detail dialog or request is open.
let removeDialogBack: (() => void) | undefined
watch([cardDetailAdPending, cardDetailCard], async ([pending, card], [wasPending]) => {
  if (pending && !wasPending && document.activeElement instanceof HTMLElement) previousFocus = document.activeElement
  removeDialogBack?.()
  removeDialogBack = pending || card ? onAndroidBack(() => closeCardDetails()) : undefined
  await nextTick()
  if (card) detailClose.value?.focus({ preventScroll: true })
  else if (pending) loadingClose.value?.focus({ preventScroll: true })
  else if (!cardDetailOpen.value && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
}, { flush: 'sync' })
watch(() => route.fullPath, () => { void closeCardDetails() })
function visibilityChanged() {
  if (document.visibilityState === 'hidden') cardDetailAd.value?.skipInBackground()
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Tab' && cardDetailCard.value) { event.preventDefault(); detailClose.value?.focus(); return }
  if (event.key === 'Escape' && (cardDetailCard.value || (cardDetailAdPending.value && !cardDetailAd.value?.presentation.value && cardDetailAd.value?.phase.value !== 'interstitial'))) void closeCardDetails()
}
document.addEventListener('visibilitychange', visibilityChanged)
document.addEventListener('keydown', keydown)
onBeforeUnmount(() => {
  removeDialogBack?.()
  document.removeEventListener('visibilitychange', visibilityChanged)
  document.removeEventListener('keydown', keydown)
  void closeCardDetails()
})
</script>

<template>
  <Teleport to="body">
    <FullscreenNativeAd v-if="cardDetailAd?.presentation.value" :session="cardDetailAd" />
    <section v-else-if="cardDetailAdPending" class="detail-ad-loading" role="dialog" aria-modal="true" :aria-label="t('readingAds.preparing')">
      <button ref="loadingClose" type="button" class="detail-ad-loading__close" :aria-label="t('adDisplay.close')" @click="closeCardDetails">✕</button>
      <span class="detail-ad-loading__star" aria-hidden="true">✦</span>
      <p role="status">{{ t('readingAds.preparing') }}</p>
    </section>
    <section v-else-if="cardDetailCard" class="reading-detail" role="dialog" aria-modal="true" :aria-label="cardDetailCard.name">
      <header class="reading-detail__header">
        <span>{{ t('readingAds.detail') }}</span>
        <button ref="detailClose" type="button" :aria-label="t('readingAds.closeDetail')" @click="closeCardDetails">✕</button>
      </header>
      <TarotCardDetailView :card-override="cardDetailCard" embedded />
    </section>
  </Teleport>
</template>

<style scoped>
.detail-ad-loading, .reading-detail { position: fixed; z-index: 90; inset: 0; background: #171023; color: #f5ecff; }
.detail-ad-loading { display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 20px; padding: 24px; text-align: center; }
.detail-ad-loading__star { color: #e6c76d; font-size: 40px; }
.detail-ad-loading__close { position: absolute; right: 16px; top: max(16px, env(safe-area-inset-top)); }
.reading-detail { display: flex; flex-direction: column; padding-top: env(safe-area-inset-top); }
.reading-detail__header { display: flex; flex: 0 0 60px; align-items: center; justify-content: space-between; padding: 4px 16px; font-size: 13px; color: #d2bddc; }
.reading-detail__header button, .detail-ad-loading__close { width: 48px; height: 48px; border: 1px solid #80688e; border-radius: 50%; background: #241a32; color: #f6e9ff; font-size: 20px; cursor: pointer; }
.reading-detail :deep(.card-detail) { flex: 1; min-height: 0; height: auto; }
</style>
