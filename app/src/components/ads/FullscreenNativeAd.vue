<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { onAndroidBack } from '../../services/androidBack'
import type { FullscreenAdSession } from '../../services/fullscreenAds'

const props = defineProps<{ session: FullscreenAdSession }>()
const { t } = useI18n()
const host = ref<HTMLElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)
const template = computed(() => props.session.presentation.value?.template ?? 'video')
let observer: ResizeObserver | undefined
let disposed = false
let attached = false
const removeBackHandler = onAndroidBack(() => props.session.dismissNative())

function measure() {
  const rect = host.value?.getBoundingClientRect()
  const viewport = window.visualViewport
  const bottom = Math.min(innerHeight, (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight))
  if (!rect || rect.width < 256 || rect.height < 320 || rect.left < 0 || rect.top < (viewport?.offsetTop ?? 0) || rect.right > innerWidth + 1 || rect.bottom > bottom + 1) return null
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, viewportWidth: innerWidth }
}
function resize() {
  if (disposed || !attached) return
  const bounds = measure()
  if (!bounds) props.session.dismissNative()
  else void props.session.updateNativeBounds(bounds)
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape') props.session.dismissNative()
}
onMounted(async () => {
  closeButton.value?.focus({ preventScroll: true })
  document.addEventListener('keydown', keydown)
  await nextTick()
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
  if (disposed) return
  const bounds = measure()
  if (!bounds) { props.session.dismissNative(); return }
  attached = await props.session.showNative(bounds)
  if (!attached || disposed) return
  observer = new ResizeObserver(resize)
  observer.observe(host.value!)
  window.addEventListener('resize', resize)
  window.visualViewport?.addEventListener('resize', resize)
  window.visualViewport?.addEventListener('scroll', resize)
})
onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  window.removeEventListener('resize', resize)
  window.visualViewport?.removeEventListener('resize', resize)
  window.visualViewport?.removeEventListener('scroll', resize)
  document.removeEventListener('keydown', keydown)
  removeBackHandler()
})
</script>

<template>
  <section class="fullscreen-native" :class="`fullscreen-native--${template}`" role="dialog" aria-modal="true" :aria-label="t('adDisplay.advertisement')">
    <header class="fullscreen-native__toolbar">
      <span>{{ t('adDisplay.advertisement') }}</span>
      <button ref="closeButton" type="button" class="fullscreen-native__close" :aria-label="t('adDisplay.close')" @click="session.dismissNative()">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
    </header>
    <div ref="host" class="fullscreen-native__creative" />
  </section>
</template>

<style scoped>
.fullscreen-native { position: fixed; z-index: 100; inset: 0; display: flex; padding: env(safe-area-inset-top, 0px) 12px max(12px, env(safe-area-inset-bottom, 0px)); flex-direction: column; gap: 12px; background: #111018; color: #ede8f3; }
.fullscreen-native--image { background: #f5f0e8; color: #302639; }
.fullscreen-native__toolbar { display: flex; flex: 0 0 56px; align-items: center; justify-content: space-between; gap: 16px; padding-left: 8px; font-size: 12px; }
.fullscreen-native__close { display: grid; flex: 0 0 48px; width: 48px; height: 48px; padding: 12px; place-items: center; border: 1px solid #b8a9cd80; border-radius: 50%; background: transparent; color: inherit; cursor: pointer; }
.fullscreen-native__close svg { width: 22px; height: 22px; stroke: currentColor; stroke-width: 2; }
.fullscreen-native__close:focus-visible { outline: 2px solid #b787eb; outline-offset: 2px; }
.fullscreen-native__creative { flex: 1; min-height: 0; width: 100%; max-width: 620px; align-self: center; }
</style>
