<script setup lang="ts">
import { ui } from '../../i18n/reading'
import { computed, ref } from 'vue'
import type { TarotCard } from '../../types/tarotCard'
import {
  getMoneyCardReading,
  MONEY_CONTEXT_OPTIONS,
  MONEY_SLOTS,
  type MoneyContext
} from '../../data/spreadReadings'
import { useDrawCards } from '../../composables/useDrawCards'
import ScreenHeader from '../../components/common/ScreenHeader.vue'
import ScreenContent from '../../components/common/ScreenContent.vue'
import CardDrawAnimation from '../../components/common/CardDrawAnimation.vue'
import CardResultItem from '../../components/common/CardResultItem.vue'
import ContextChipGroup from '../../components/common/ContextChipGroup.vue'
import SpreadSummary from '../../components/common/SpreadSummary.vue'
import DrawAgainBar from '../../components/common/DrawAgainBar.vue'
import PrimaryButton from '../../components/common/PrimaryButton.vue'
import CardReadingPanel from '../../components/common/CardReadingPanel.vue'
import RevealedCards from '../../components/common/RevealedCards.vue'
import ReadingNativeAd from '../../components/ads/ReadingNativeAd.vue'

type Phase = 'initial' | 'drawing' | 'result'

const { draw } = useDrawCards()
const phase = ref<Phase>('initial')
const cards = ref<TarotCard[]>([])
const context = ref<MoneyContext | ''>('')
const allRead = ref(false)

const cardDetails = computed(() => {
  const ctx = context.value
  if (!ctx) return []
  return cards.value.map((card, index) => ({
    card,
    label: MONEY_SLOTS[index],
    ...getMoneyCardReading(card, index, ctx)
  }))
})

function selectContext(value: string) {
  if (MONEY_CONTEXT_OPTIONS.some((option) => option.value === value)) {
    context.value = value as MoneyContext
  }
}

function startDraw() {
  if (!context.value || phase.value !== 'initial') return
  cards.value = draw(3)
  phase.value = 'drawing'
}

function onRevealed() {
  if (phase.value !== 'drawing') return
  phase.value = 'result'
}

function drawAgain() {
  cards.value = []
  allRead.value = false
  phase.value = 'initial'
}
</script>

<template>
  <main class="screen themed-result-screen themed-result-screen--money" :class="{ 'themed-result-screen--active': phase === 'result' }">
    <ScreenHeader class="money__header" :title='ui("Money Tarot")' back-to="/tarot" />
    <ScreenContent :spread="phase === 'initial'">
      <CardDrawAnimation
        v-if="phase === 'drawing'"
        :cards="cards"
        :active="phase === 'drawing'"
        :tappable="false"
        :show-captions="false"
        :captions="cards.map((card, index) => ({ label: MONEY_SLOTS[index], name: card.name }))"
        :preview-captions="[...MONEY_SLOTS]"
        layout="triangle"
        variant="money"
        :fly-duration="360"
        :hold-duration="180"
        :flip-duration="520"
        @revealed="onRevealed"
      />
      <section v-if="phase === 'result' && context" class="money__reading-result">
        <RevealedCards :cards="cards" :labels="MONEY_SLOTS.map(label => ui(label))" />
        <CardReadingPanel :key="cards.map(card => card.id).join(',')" :cards="cards" :labels="MONEY_SLOTS.map(label => ui(label))" @all-read="allRead = true">
          <template #default="{ card, index }">
            <CardResultItem :card="card" :meaning="cardDetails[index].meaning" :advice="cardDetails[index].advice" :show-image="false" variant="money" />
          </template>
        </CardReadingPanel>
        <SpreadSummary v-if="allRead" variant="money" :cards="cards" :context="context" />
        <DrawAgainBar back-to="/tarot" @draw-again="drawAgain" />
      </section>

      <Transition name="idle">
        <div v-if="phase === 'initial'" class="screen__idle money__idle">
          <div class="money__intro">
            <p class="money__eyebrow">{{ ui("A practical path forward") }}</p>
            <p class="screen__intro">{{ ui("Read the current position, the opportunity or obstacle, and the action worth considering next.") }}</p>
          </div>
          <ContextChipGroup
            :label='ui("Choose a financial focus")'
            name="money-context"
            :model-value="context"
            :options="MONEY_CONTEXT_OPTIONS"
            @update:model-value="selectContext"
          />
          <PrimaryButton icon="coin" :disabled="!context" @click="startDraw">{{ ui("Draw Cards") }}</PrimaryButton>
          <p class="money__initial-disclaimer">{{ ui("For reflection only — this reading is not financial advice.") }}</p>
        </div>
      </Transition>
    </ScreenContent>
    <ReadingNativeAd :paused="phase === 'drawing'" />
  </main>
</template>

<style scoped>
.money__reading-result { display: grid; gap: 24px; }
.themed-result-screen--active .money__header {
  border-radius: var(--radius-lg);
  background: linear-gradient(135deg, rgba(9, 35, 38, 0.98), rgba(15, 52, 46, 0.98));
  box-shadow:
    0 -60px 0 28px rgba(9, 35, 38, 0.98),
    0 10px 28px rgba(3, 20, 23, 0.36);
  backdrop-filter: blur(12px);
}

.money__idle {
  padding-bottom: var(--space-2);
}

.money__intro {
  display: grid;
  gap: var(--space-2);
}

.money__eyebrow {
  color: var(--color-gold);
  font-family: var(--font-display);
  font-size: 12px;
  letter-spacing: 1.2px;
  text-align: center;
  text-transform: uppercase;
}

.money__initial-disclaimer {
  color: var(--color-text-muted);
  font-size: 12.5px;
  text-align: center;
}

.money__initial-disclaimer {
  font-size: 10.5px;
  line-height: 1.45;
}

.money__card {
  display: flex;
  width: 100%;
  max-width: 460px;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
}

.money__card + .money__card {
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}
</style>
