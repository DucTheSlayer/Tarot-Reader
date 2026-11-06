<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { showInterstitialAtNaturalBreak } from '../../services/advertising'
import ButtonIcon from './ButtonIcon.vue'

const { t } = useI18n()
const router = useRouter()
const props = withDefaults(defineProps<{ backTo: string; changeQuestion?: boolean }>(), {
  changeQuestion: false
})

const emit = defineEmits<{ 'draw-again': []; 'change-question': [] }>()
const isNavigating = ref(false)

async function runAfterNaturalBreak(action: () => void | Promise<void>): Promise<void> {
  if (isNavigating.value) return
  isNavigating.value = true
  try {
    await showInterstitialAtNaturalBreak()
    await action()
  } finally {
    isNavigating.value = false
  }
}

function drawAgain(): void {
  void runAfterNaturalBreak(() => emit('draw-again'))
}

function goBack(): void {
  // Home navigation has its own interstitial in the router guard.
  if (isNavigating.value) return
  isNavigating.value = true
  void router.push(props.backTo).finally(() => { isNavigating.value = false })
}
</script>

<template>
  <div class="bar">
    <button
      type="button"
      class="bar__btn bar__btn--primary"
      :disabled="isNavigating"
      @click="drawAgain"
    >
      <span class="bar__chip"><ButtonIcon name="again" /></span>
      <span class="bar__label">{{ t('common.drawAgain') }}</span>
      <ButtonIcon class="bar__chevron" name="chevron" />
    </button>
    <button
      v-if="changeQuestion"
      type="button"
      class="bar__btn bar__btn--ghost"
      :disabled="isNavigating"
      @click="emit('change-question')"
    >
      <ButtonIcon name="edit" />
      <span>{{ t('common.changeQuestion') }}</span>
    </button>
    <button
      type="button"
      class="bar__btn bar__btn--ghost"
      :disabled="isNavigating"
      @click="goBack"
    >
      <ButtonIcon name="back" />
      <span>{{ t('common.back') }}</span>
    </button>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: 100%;
}

.bar__btn {
  width: 100%;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-full);
  border: none;
  font-family: var(--font-sans);
  font-weight: 600;
  font-size: 16px;
  text-align: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.bar__btn--primary {
  display: grid;
  grid-template-columns: 36px 1fr 36px;
  align-items: center;
  min-height: 56px;
  padding: 8px 10px;
  background: linear-gradient(120deg, #7c4ff0, #9b6cff);
  color: var(--color-text);
  box-shadow: 0 8px 22px rgba(124, 79, 240, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.18);
}

.bar__chip {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  color: #fbe7b0;
}

.bar__label {
  min-width: 0;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.bar__chevron {
  justify-self: center;
  opacity: 0.75;
}

.bar__btn--primary:active {
  filter: brightness(0.92);
}

.bar__btn--ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: transparent;
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
}

.bar__btn:disabled {
  cursor: wait;
  opacity: 0.62;
}
</style>
