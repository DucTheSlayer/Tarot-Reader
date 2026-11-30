<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createOnboardingNativeAd } from '../../services/onboardingNativeAd'
import type { NativeAdBounds } from '../../services/nativeAdView'

const props = withDefaults(defineProps<{ compact?: boolean; paused?: boolean }>(), { compact: false, paused: false })
const emit = defineEmits<{ reservedChange: [value: boolean] }>()
const host = ref<HTMLElement | null>(null)
const reserved = ref(false)
const slotHeight = ref(props.compact ? 200 : 250)
const ad = createOnboardingNativeAd(props.compact ? 'profile' : 'onboarding', undefined, prepareLoadedBounds)
const status = ad.status
let disposed = false
let timer: ReturnType<typeof setInterval> | undefined
let busy = false
let quietUntil = 0
let visibilityRequested = true
let lastBounds = ''
const pointers = new Set<number>()

watch(reserved, value => emit('reservedChange', value), { flush: 'sync' })

function allowed() {
  return !disposed && !props.paused && !document.hidden && pointers.size === 0 && Date.now() >= quietUntil
}

function collapse() {
  if (visibilityRequested) ad.setVisible(false)
  visibilityRequested = false
  lastBounds = ''
  reserved.value = false
}

function interaction(event: Event) {
  if (event instanceof PointerEvent) {
    if (event.type === 'pointerdown') pointers.add(event.pointerId)
    else pointers.delete(event.pointerId)
  }
  quietUntil = Date.now() + 300
  // Keep an already displayed ad steady during ordinary taps; cancel an
  // insertion that could move a control beneath the user's finger.
  if (status.value !== 'shown') collapse()
}

function viewportChanged() {
  quietUntil = Date.now() + 300
  collapse()
}

function measure(): NativeAdBounds | null {
  const rect = host.value?.getBoundingClientRect()
  const pages = host.value?.closest('.onboarding')?.querySelector('.onboarding__pages')?.getBoundingClientRect()
  const viewport = window.visualViewport
  const bottom = Math.min(innerHeight, (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight))
  if (!rect || !pages || pages.height < 220 || rect.width < 300 || rect.height < slotHeight.value ||
      rect.left < 0 || rect.top < (viewport?.offsetTop ?? 0) || rect.right > innerWidth + 1 || rect.bottom > bottom + 1) return null
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, viewportWidth: innerWidth }
}

async function reserveBounds() {
  if (!allowed()) return null
  // Predict available space before reserving anything, then measure the real
  // layout after Vue commits it. No height animation while native is attached.
  const screen = host.value?.closest('.onboarding')?.getBoundingClientRect()
  const viewport = window.visualViewport
  const bottom = Math.min(screen?.bottom ?? 0, innerHeight, (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight))
  const margin = Math.max(12, Number.parseFloat(getComputedStyle(host.value!.parentElement!).marginBottom) || 0)
  if (!screen || bottom - screen.top - slotHeight.value - 14 - margin < 220 || screen.width < 308) return null
  reserved.value = true
  await nextTick()
  const bounds = allowed() ? measure() : null
  if (!bounds) collapse()
  return bounds
}

async function prepareLoadedBounds(format: 'native' | 'mrec', signal: AbortSignal) {
  slotHeight.value = format === 'mrec' || !props.compact ? 250 : 200
  // Waiting here has no display timeout: the user may keep typing for minutes.
  // Cancellation releases the waiter immediately when the route is left.
  while (!disposed && !signal.aborted) {
    const bounds = await reserveBounds()
    if (bounds) { ad.setVisible(true); visibilityRequested = true; return bounds }
    await new Promise<void>(resolve => {
      const done = () => { clearTimeout(delay); signal.removeEventListener('abort', done); resolve() }
      const delay = setTimeout(done, 100)
      signal.addEventListener('abort', done, { once: true })
      if (signal.aborted) done()
    })
  }
  return null
}

async function sync() {
  if (busy || disposed || (status.value !== 'shown' && status.value !== 'attaching')) return
  busy = true
  try {
    if (!allowed()) { if (props.paused || document.hidden) collapse(); return }
    const bounds = reserved.value ? measure() : await reserveBounds()
    if (!bounds) { collapse(); return }
    const key = JSON.stringify(bounds)
    if (key !== lastBounds && !await ad.updateBounds(bounds)) { collapse(); return }
    if (!allowed()) { collapse(); return }
    lastBounds = key
    if (!visibilityRequested) ad.setVisible(true)
    visibilityRequested = true
  } finally { busy = false }
}

watch(() => props.paused, () => { quietUntil = Date.now() + 300; collapse() }, { flush: 'sync' })
watch(status, value => {
  if (value === 'unavailable' || value === 'disposed') collapse()
})

async function dispose() {
  disposed = true
  clearInterval(timer)
  collapse()
  for (const name of ['pointerdown', 'pointerup', 'pointercancel', 'input', 'change']) document.removeEventListener(name, interaction, true)
  document.removeEventListener('visibilitychange', viewportChanged)
  window.removeEventListener('resize', viewportChanged)
  window.visualViewport?.removeEventListener('resize', viewportChanged)
  window.visualViewport?.removeEventListener('scroll', viewportChanged)
  await ad.dispose()
}

onMounted(() => {
  quietUntil = Date.now() + 300
  for (const name of ['pointerdown', 'pointerup', 'pointercancel', 'input', 'change']) document.addEventListener(name, interaction, true)
  document.addEventListener('visibilitychange', viewportChanged)
  window.addEventListener('resize', viewportChanged)
  window.visualViewport?.addEventListener('resize', viewportChanged)
  window.visualViewport?.addEventListener('scroll', viewportChanged)
  timer = setInterval(() => { void sync() }, 100)
  // Loading never depends on an HTML slot or on the keyboard being closed.
  void ad.start(null).catch(() => dispose())
})
onBeforeUnmount(() => { void dispose() })
defineExpose({ dispose })
</script>

<template>
  <aside v-show="reserved" class="profile-ad intro-ad-frame" :class="{ 'profile-ad--visible': status === 'shown', 'intro-ad-frame--compact': compact }">
    <div ref="host" class="profile-ad__slot intro-ad-frame__slot" :style="{ height: `${slotHeight}px` }" />
  </aside>
</template>

<style scoped>
.profile-ad { display: flex; width: min(326px, calc(100% - 8px)); margin: 0 auto max(12px, env(safe-area-inset-bottom, 0px)); padding: 6px 0; flex: 0 0 auto; justify-content: center; border: 1px solid transparent; border-radius: 16px; }
.profile-ad--visible { border-color: rgba(202, 169, 250, .18); background: linear-gradient(150deg, #2d2246, #1d1733); box-shadow: 0 8px 24px rgba(5, 2, 15, .24); }
.profile-ad__slot { width: 300px; flex: 0 0 300px; }
</style>
