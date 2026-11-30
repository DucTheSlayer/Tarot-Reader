<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Capacitor } from '@capacitor/core'
import { createReadingNativeAd } from '../../services/readingNative'
import { fullscreenAdActive } from '../../services/fullscreenAds'
import { fullscreenSessionBusy, legacyFullscreenBusy } from '../../services/adActivity'
import { cardDetailAdPending, cardDetailOpen, readingNativeReserved } from '../../services/readingAdState'
const ad = createReadingNativeAd()
const props = defineProps<{ paused?: boolean }>()
const host = ref<HTMLElement | null>(null)
const reserved = ref(false)
const loaded = ad.ready
const slotHeight = ad.slotHeight
const suspended = computed(() => props.paused || fullscreenAdActive.value || fullscreenSessionBusy.value || legacyFullscreenBusy.value || cardDetailAdPending.value || cardDetailOpen.value || (typeof document !== 'undefined' && document.hidden))
let timer: ReturnType<typeof setInterval> | undefined
let disposed = false
let busy = false
let shown = false
let quietUntil = Date.now() + 300
let lastBounds = ''
let lastSkip = ''
// One log line per distinct reason, so device logs explain a missing footer.
function skip(reason: string) {
  if (reason !== lastSkip) console.info(`Reading native hidden: ${reason}`)
  lastSkip = reason
  collapse()
}
const pointers = new Set<number>()

watch(reserved, value => { readingNativeReserved.value = value }, { flush: 'sync' })
function collapse() {
  reserved.value = false
  if (shown) void ad.setVisible(false)
  lastBounds = ''
}
function interaction(event: Event) {
  if (event instanceof PointerEvent) {
    if (event.type === 'pointerdown') pointers.add(event.pointerId)
    else pointers.delete(event.pointerId)
  }
  quietUntil = Date.now() + 300
}
function changed() { quietUntil = Date.now() + 300; collapse() }
watch(suspended, value => { if (value) collapse() }, { flush: 'sync' })

async function sync() {
  if (disposed || busy || !loaded.value) return
  if (suspended.value || document.hidden) { collapse(); return }
  if (pointers.size || Date.now() < quietUntil) return
  busy = true
  try {
    const screen = host.value?.closest('.screen')?.getBoundingClientRect()
    const header = host.value?.closest('.screen')?.querySelector('.screen-header')?.getBoundingClientRect()
    if (!screen || screen.width < 308 || screen.height - (header?.height ?? 56) - 260 < slotHeight.value) { skip(`screen ${Math.round(screen?.width ?? 0)}x${Math.round(screen?.height ?? 0)}`); return }
    reserved.value = true
    await nextTick()
    if (disposed || suspended.value || document.hidden) { collapse(); return }
    const rect = host.value?.getBoundingClientRect()
    const content = host.value?.closest('.screen')?.querySelector('.screen-content')?.getBoundingClientRect()
    if (!rect || rect.width < 300 || rect.height < slotHeight.value || rect.left < 0 || rect.top < 0 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1 || (content && content.height < 180)) {
      skip(`slot ${JSON.stringify(rect && { x: rect.x, y: rect.y, w: rect.width, h: rect.height })} content ${Math.round(content?.height ?? -1)} viewport ${innerWidth}x${innerHeight}`)
      return
    }
    const bounds = { x: rect.x, y: rect.y, width: rect.width, height: rect.height, viewportWidth: innerWidth }
    if (!shown) {
      if (!await ad.show(bounds)) { skip('native show failed'); return }
      shown = true
      console.info('Reading native shown.', bounds)
    } else if (JSON.stringify(bounds) !== lastBounds && !await ad.updateBounds(bounds)) { collapse(); return }
    if (disposed || suspended.value || document.hidden) { collapse(); return }
    await ad.setVisible(true)
    lastBounds = JSON.stringify(bounds)
  } catch {
    collapse()
    await ad.dispose()
  } finally { busy = false }
}

async function load() {
  if (await ad.start() && !disposed) await sync()
}
onMounted(() => {
  if (Capacitor.getPlatform() !== 'android') return
  for (const event of ['pointerdown','pointerup','pointercancel','input']) document.addEventListener(event, interaction, true)
  window.addEventListener('resize', changed)
  document.addEventListener('visibilitychange', changed)
  timer = setInterval(() => { void sync() }, 150)
  void load()
})
onBeforeUnmount(() => {
  disposed = true
  clearInterval(timer)
  collapse()
  readingNativeReserved.value = false
  for (const event of ['pointerdown','pointerup','pointercancel','input']) document.removeEventListener(event, interaction, true)
  window.removeEventListener('resize', changed)
  document.removeEventListener('visibilitychange', changed)
  void ad.dispose()
})
</script>
<template>
  <aside v-show="reserved" class="reading-native-ad" aria-label="Ad"><div ref="host" class="reading-native-ad__slot" :style="{ height: `${slotHeight}px` }" /></aside>
</template>
<style scoped>
.reading-native-ad { display: flex; flex: 0 0 auto; align-self: center; width: 302px; padding: 4px 0; border-top: 1px solid #ac83ca44; }
.reading-native-ad__slot { width: 300px; height: 200px; }
</style>
