<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import { App } from '@capacitor/app'
import {
  bannerHeight,
  bannerVisible,
  destroyBannerAd,
  hideBannerAd,
  showBannerAd,
  checkBannerHealth
} from '../../services/advertising'
import { shouldShowBannerForPath } from '../../services/adPolicy'
import { fullscreenAdActive } from '../../services/fullscreenAds'
import { fullscreenSessionBusy, legacyFullscreenBusy } from '../../services/adActivity'
import { cardDetailAdPending, cardDetailOpen, readingNativeReserved } from '../../services/readingAdState'

const route = useRoute()
let healthTimer: ReturnType<typeof setInterval> | undefined
let appStateListener: PluginListenerHandle | undefined
let disposed = false
let appActive = true

function updateBanner(): void {
  if (appActive && !fullscreenAdActive.value && !fullscreenSessionBusy.value && !legacyFullscreenBusy.value && !cardDetailAdPending.value && !cardDetailOpen.value && !readingNativeReserved.value && shouldShowBannerForPath(route.path) && document.visibilityState !== 'hidden') {
    void showBannerAd()
  } else {
    void hideBannerAd()
  }
}

watch(
  [() => route.path, fullscreenAdActive, fullscreenSessionBusy, legacyFullscreenBusy, cardDetailAdPending, cardDetailOpen, readingNativeReserved],
  updateBanner,
  { immediate: true }
)

onMounted(() => {
  document.addEventListener('visibilitychange', updateBanner)
  if (Capacitor.getPlatform() === 'android') {
    healthTimer = setInterval(() => {
      if (!appActive) return
      void checkBannerHealth().catch(error => console.warn('Banner health check failed.', error))
    }, 15_000)
    void App.addListener('appStateChange', ({ isActive }) => {
      if (disposed) return
      appActive = isActive
      // Android may report resume before the WebView visibility state updates.
      // Trust the native foreground event instead of hiding the banner again.
      if (isActive && !fullscreenAdActive.value && !fullscreenSessionBusy.value && !legacyFullscreenBusy.value && !cardDetailAdPending.value && !cardDetailOpen.value && !readingNativeReserved.value && shouldShowBannerForPath(route.path)) void showBannerAd()
      else void hideBannerAd()
    }).then(listener => {
      if (disposed) void listener.remove()
      else appStateListener = listener
    }).catch(error => console.warn('Banner lifecycle listener unavailable.', error))
  }
})

onUnmounted(() => {
  disposed = true
  clearInterval(healthTimer)
  void appStateListener?.remove()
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
