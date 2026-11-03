<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { onAndroidBack } from '../../services/androidBack'
import { cancelInteractionAd, interactionAd } from '../../services/interactionAdvertising'
import FullscreenNativeAd from './FullscreenNativeAd.vue'

const { t } = useI18n()
const closeButton = ref<HTMLButtonElement | null>(null)
let previousFocus: HTMLElement | null = null
let removeBack: (() => void) | undefined

watch(interactionAd, async (ad, previous) => {
  removeBack?.()
  if (ad) {
    if (!previous && document.activeElement instanceof HTMLElement) previousFocus = document.activeElement
    removeBack = onAndroidBack(() => cancelInteractionAd())
  }
  await nextTick()
  if (ad) closeButton.value?.focus({ preventScroll: true })
  else if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
}, { flush: 'sync' })

function keydown(event: KeyboardEvent) {
  const ad = interactionAd.value
  if (!ad || ad.presentation.value || ad.phase.value === 'interstitial') return
  if (event.key === 'Escape') void cancelInteractionAd()
  if (event.key === 'Tab') { event.preventDefault(); closeButton.value?.focus() }
}
document.addEventListener('keydown', keydown)
onBeforeUnmount(() => {
  removeBack?.()
  document.removeEventListener('keydown', keydown)
  void cancelInteractionAd()
})
</script>

<template>
  <Teleport to="body">
    <FullscreenNativeAd v-if="interactionAd?.presentation.value" :session="interactionAd" />
    <section v-else-if="interactionAd" class="interaction-ad-loading" role="dialog" aria-modal="true" :aria-label="t('readingAds.preparing')">
      <button v-if="interactionAd.phase.value !== 'interstitial'" ref="closeButton" type="button" class="interaction-ad-loading__close" :aria-label="t('adDisplay.close')" @click="cancelInteractionAd">✕</button>
      <span aria-hidden="true">✦</span>
      <p role="status">{{ t('readingAds.preparing') }}</p>
    </section>
  </Teleport>
</template>

<style scoped>
.interaction-ad-loading { position: fixed; z-index: 90; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 20px; padding: 24px; background: #171023; color: #f5ecff; text-align: center; }
.interaction-ad-loading > span { color: #e6c76d; font-size: 40px; }
.interaction-ad-loading__close { position: absolute; right: 16px; top: max(16px, env(safe-area-inset-top)); width: 48px; height: 48px; border: 1px solid #80688e; border-radius: 50%; background: #241a32; color: #f6e9ff; font-size: 20px; cursor: pointer; }
</style>
