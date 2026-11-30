<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  cancelLoadingAdvertising,
  loadingAdVisible,
  loadingAdReserved,
  setLoadingAdVisible,
  startLoadingAdvertising,
  updateLoadingAdBounds
} from '../../services/loadingAdvertising'

const host = ref<HTMLElement | null>(null)
let observer: ResizeObserver | undefined

function measure() {
  const rect = host.value?.getBoundingClientRect()
  const panel = host.value?.parentElement?.getBoundingClientRect()
  if (!rect) return null
  // A fixed-size MREC must fit without covering the loader or system bars.
  if (rect.width < 300 || rect.height < 250 || rect.x < 0 || rect.y < 0 ||
      rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1 ||
      (panel && panel.bottom > window.innerHeight + 1)) return null
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, viewportWidth: window.innerWidth }
}

function updateBounds() {
  if (!loadingAdReserved.value) return
  const bounds = measure()
  if (bounds) updateLoadingAdBounds(bounds)
  else cancelLoadingAdvertising()
}

function updateVisibility() {
  setLoadingAdVisible(document.visibilityState !== 'hidden')
}

async function prepareBounds(signal: AbortSignal) {
  await nextTick()
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  if (signal.aborted || document.visibilityState === 'hidden') return null
  return measure()
}

onMounted(() => {
  if (document.visibilityState === 'hidden') {
    cancelLoadingAdvertising()
    return
  }
  observer = new ResizeObserver(updateBounds)
  observer.observe(host.value!)
  window.addEventListener('resize', updateBounds)
  window.addEventListener('scroll', updateBounds, true)
  document.addEventListener('visibilitychange', updateVisibility)
  void startLoadingAdvertising(prepareBounds).catch(() => cancelLoadingAdvertising())
})

onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('resize', updateBounds)
  window.removeEventListener('scroll', updateBounds, true)
  document.removeEventListener('visibilitychange', updateVisibility)
  cancelLoadingAdvertising()
})
</script>

<template>
  <div ref="host" class="loading-ad-host" :class="{ 'is-reserved': loadingAdReserved, 'is-visible': loadingAdVisible }" />
</template>

<style scoped>
.loading-ad-host {
  display: none;
}

.loading-ad-host.is-reserved {
  display: block;
  width: 300px;
  height: 250px;
  flex: 0 0 250px;
  align-self: center;
}

.loading-ad-host.is-visible {
  background: #fff;
}
</style>
