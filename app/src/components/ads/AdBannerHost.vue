<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  bannerHeight,
  bannerVisible,
  destroyBannerAd,
  hideBannerAd,
  showBannerAd
} from '../../services/advertising'
import { shouldShowBannerForPath } from '../../services/adPolicy'

const route = useRoute()

function updateBanner(): void {
  if (shouldShowBannerForPath(route.path) && document.visibilityState !== 'hidden') {
    void showBannerAd()
  } else {
    void hideBannerAd()
  }
}

watch(
  () => route.path,
  updateBanner,
  { immediate: true }
)

onMounted(() => {
  document.addEventListener('visibilitychange', updateBanner)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', updateBanner)
  void destroyBannerAd()
})
</script>

<template>
  <div
    v-if="bannerVisible"
    class="ad-banner-host"
    :style="{ height: `${bannerHeight}px` }"
    aria-hidden="true"
  />
</template>

<style scoped>
.ad-banner-host {
  width: 100%;
  flex: 0 0 auto;
  min-height: 50px;
  position: relative;
  z-index: 50;
  background: var(--color-surface-raised);
}
</style>
