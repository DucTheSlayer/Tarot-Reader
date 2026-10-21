<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createOnboardingNativeAd } from '../../services/onboardingNativeAd'

const emit = defineEmits<{ reservedChange: [value: boolean] }>()
const host = ref<HTMLElement | null>(null)
const ad = createOnboardingNativeAd()
const status = ad.status
let observer: ResizeObserver | undefined
let disposed = false

watch(status, (value) => emit('reservedChange', value === 'loading' || value === 'shown'), { immediate: true })

function measure() {
  const rect = host.value?.getBoundingClientRect()
  const story = host.value?.closest('.onboarding')?.querySelector('.onboarding__pages')?.getBoundingClientRect()
  if (!rect || !story || story.height < 220 || rect.width < 300 || rect.height < 250 ||
      rect.left < 0 || rect.top < 0 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1) return null
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, viewportWidth: innerWidth }
}

function updateBounds() {
  if (disposed || status.value === 'unavailable') return
  const bounds = measure()
  if (bounds) ad.updateBounds(bounds)
  else void dispose()
}

function updateVisibility() {
  ad.setVisible(document.visibilityState !== 'hidden')
}

async function dispose() {
  disposed = true
  observer?.disconnect()
  window.removeEventListener('resize', updateBounds)
  window.removeEventListener('scroll', updateBounds, true)
  document.removeEventListener('visibilitychange', updateVisibility)
  await ad.dispose()
}

onMounted(async () => {
  await nextTick()
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  if (disposed) return
  const bounds = measure()
  if (!bounds || document.visibilityState === 'hidden') {
    await dispose()
    return
  }
  observer = new ResizeObserver(updateBounds)
  observer.observe(host.value!)
  observer.observe(host.value!.closest('.onboarding')!)
  window.addEventListener('resize', updateBounds)
  window.addEventListener('scroll', updateBounds, true)
  document.addEventListener('visibilitychange', updateVisibility)
  void ad.start(bounds).catch(() => dispose())
})

onBeforeUnmount(() => { void dispose() })
defineExpose({ dispose })
</script>

<template>
  <aside v-if="status === 'loading' || status === 'shown'" class="intro-ad-frame">
    <div ref="host" class="intro-ad-frame__slot">
      <div v-if="status === 'loading'" class="intro-ad-frame__placeholder" aria-hidden="true">
        <span class="intro-ad-frame__media" />
        <span class="intro-ad-frame__line" />
        <span class="intro-ad-frame__line intro-ad-frame__line--short" />
      </div>
    </div>
  </aside>
</template>

<style scoped>
.intro-ad-frame {
  display: flex;
  width: min(326px, calc(100% - 8px));
  margin: 0 auto max(12px, env(safe-area-inset-bottom, 0px));
  padding: 10px 0;
  flex: 0 0 auto;
  justify-content: center;
  border: 1px solid rgba(202, 169, 250, 0.18);
  border-radius: 22px;
  background: linear-gradient(150deg, #2d2246, #1d1733);
  box-shadow: 0 8px 24px rgba(5, 2, 15, 0.24), inset 0 1px rgba(255, 255, 255, 0.04);
}

.intro-ad-frame__slot {
  width: 300px;
  height: 250px;
  flex: 0 0 300px;
}

.intro-ad-frame__placeholder {
  display: flex;
  height: 100%;
  padding: 22px 12px;
  flex-direction: column;
  gap: 14px;
  border-radius: 14px;
  background: #241d3f;
}

.intro-ad-frame__media,
.intro-ad-frame__line {
  display: block;
  border-radius: 8px;
  background: rgba(197, 166, 245, 0.08);
}

.intro-ad-frame__media { height: 124px; }
.intro-ad-frame__line { height: 12px; }
.intro-ad-frame__line--short { width: 64%; }
</style>
