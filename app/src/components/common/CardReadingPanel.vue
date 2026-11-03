<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TarotCard } from '../../types/tarotCard'
import { openCardDetails } from '../../services/cardDetails'

const props = defineProps<{ cards: readonly TarotCard[]; labels?: readonly string[]; activeIndex?: number; flipCards?: boolean; customDetail?: boolean }>()
const emit = defineEmits<{ 'update:activeIndex': [index: number]; read: [index: number]; allRead: []; detail: [index: number] }>()
const { t } = useI18n()
const cardBack = '/cards/back.svg'
const localIndex = ref(0)
const body = ref<HTMLElement | null>(null)
const readIds = ref(new Set<string>())
const flippedIds = ref(new Set<string>())
const turningIds = ref(new Set<string>())
const timers: ReturnType<typeof setTimeout>[] = []
onBeforeUnmount(() => timers.forEach(clearTimeout))
const index = computed(() => props.activeIndex ?? localIndex.value)
const card = computed(() => props.cards[index.value])
const flipped = computed(() => !!card.value && (!props.flipCards || (flippedIds.value.has(card.value.id) && !turningIds.value.has(card.value.id))))
const reading = computed(() => !!card.value && readIds.value.has(card.value.id))
function select(value: number) { localIndex.value = value; emit('update:activeIndex', value) }
async function read() {
  if (!card.value || !flipped.value || reading.value) return
  readIds.value = new Set(readIds.value).add(card.value.id)
  emit('read', index.value)
  if (props.cards.every(item => readIds.value.has(item.id))) emit('allRead')
  await nextTick()
  body.value?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
function detail(value = index.value) {
  const target = props.cards[value]
  if (!target) return
  void openCardDetails(target, props.customDetail ? () => emit('detail', value) : undefined)
}
function flip(value: number) {
  const target = props.cards[value]
  if (!target) return
  select(value)
  if (turningIds.value.has(target.id)) return
  if (flippedIds.value.has(target.id)) detail(value)
  else {
    flippedIds.value = new Set(flippedIds.value).add(target.id)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      turningIds.value = new Set(turningIds.value).add(target.id)
      timers.push(setTimeout(() => { const next = new Set(turningIds.value); next.delete(target.id); turningIds.value = next }, 500))
    }
  }
}
</script>

<template>
  <section v-if="card" class="card-reading-panel" :class="{ 'is-reading': reading }">
    <div v-if="flipCards" class="card-reading-panel__flips">
      <button v-for="(item, number) in cards" :key="item.id" type="button" class="card-reading-panel__flip" :class="{ 'is-flipped': flippedIds.has(item.id) }" :aria-label="flippedIds.has(item.id) ? item.name : t('readingAds.flipCard', { number: number + 1 })" @click="flip(number)">
        <span class="card-reading-panel__faces"><img class="card-reading-panel__back" :src="cardBack" alt="" /><img class="card-reading-panel__front" :src="item.image" :alt="flippedIds.has(item.id) ? item.name : ''" /></span>
      </button>
    </div>
    <nav v-if="cards.length > 1" class="card-reading-panel__tabs" :aria-label="t('readingAds.chooseCard')">
      <button v-for="(item, number) in cards" :key="item.id" type="button" :aria-pressed="index === number" @click="select(number)">{{ labels?.[number] ?? t('readingAds.cardNumber', { number: number + 1 }) }}</button>
    </nav>
    <h2 class="card-reading-panel__name">{{ flipped ? card.name : t('readingAds.flipFirst') }}</h2>
    <button v-if="flipped && !reading" type="button" class="card-reading-panel__read" @click="read"><span>{{ t('readingAds.read') }}<small>{{ card.name }}</small></span><span aria-hidden="true">↗</span></button>
    <div v-if="reading" ref="body" class="card-reading-panel__body"><slot :card="card" :index="index" /></div>
    <button v-if="flipped" type="button" class="card-reading-panel__detail" @click="detail()">{{ t('readingAds.detailWithAd') }}</button>
  </section>
</template>

<style scoped>
.card-reading-panel { display: grid; width: min(100%, 520px); gap: 16px; margin: 0 auto; text-align: center; }
.card-reading-panel__name { margin: 0; color: #ead397; font-size: 22px; line-height: 1.4; }
.card-reading-panel__tabs { display: flex; gap: 8px; overflow-x: auto; padding: 3px; }
.card-reading-panel__tabs button { flex: 1 0 auto; min-height: 44px; max-width: 180px; padding: 8px 14px; border: 1px solid #735984; border-radius: 20px; background: #241932; color: #c8b4d9; font: inherit; font-size: 12px; }
.card-reading-panel__tabs button[aria-pressed="true"] { border-color: #e2c77d; color: #f8e1a1; background: #46314d; }
.card-reading-panel__read { display: flex; min-height: 52px; align-items: center; justify-content: center; gap: 16px; border: 1px solid #ddc384; border-radius: 16px; background: linear-gradient(120deg,#dfc27d,#f3deaa); color: #2a1c30; font: inherit; font-weight: 650; cursor: pointer; }
.card-reading-panel__read small { display: none; font-size: 11px; font-weight: 400; }
.card-reading-panel__detail { justify-self: center; min-height: 44px; padding: 8px 12px; border: 0; background: transparent; color: #d5b6ef; font: inherit; font-size: 13px; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
.card-reading-panel__body { display: grid; gap: 20px; }
.card-reading-panel__flips { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px; }
.card-reading-panel__flip { padding: 0; border: 0; background: transparent; aspect-ratio: 5/7; perspective: 800px; cursor: pointer; }
.card-reading-panel__faces { position: relative; display: block; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform 500ms; }
.is-flipped .card-reading-panel__faces { transform: rotateY(180deg); }
.card-reading-panel__faces img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; border-radius: 10px; backface-visibility: hidden; }
.card-reading-panel__front { transform: rotateY(180deg); }
button:focus-visible { outline: 2px solid #f3db9c; outline-offset: 3px; }
@media(prefers-reduced-motion:reduce) { .card-reading-panel__faces { transition: none; } }
</style>
