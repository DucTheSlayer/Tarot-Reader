<script setup lang="ts">
import ButtonIcon, { type ButtonIconName } from './ButtonIcon.vue'

withDefaults(defineProps<{ disabled?: boolean; type?: 'button' | 'submit'; icon?: ButtonIconName }>(), {
  disabled: false,
  type: 'button',
  icon: undefined
})

const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <button :type="type" class="btn" :class="{ 'btn--icon': icon }" :disabled="disabled" @click="emit('click')">
    <template v-if="icon">
      <span class="btn__chip"><ButtonIcon :name="icon" /></span>
      <span class="btn__label"><slot></slot></span>
      <ButtonIcon class="btn__chevron" name="chevron" />
    </template>
    <slot v-else></slot>
  </button>
</template>

<style scoped>
.btn {
  width: 100%;
  margin-top: var(--space-2);
  padding: var(--space-3) var(--space-4);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--radius-full);
  border: none;
  background: var(--color-primary);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-weight: 600;
  font-size: 16px;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
  -webkit-tap-highlight-color: transparent;
}

/* Same rhythm as the Read card button: icon chip · centred label · chevron. */
.btn--icon {
  display: grid;
  grid-template-columns: 36px 1fr 36px;
  min-height: 56px;
  padding: 8px 10px;
  background: linear-gradient(120deg, #7c4ff0, #9b6cff);
  box-shadow: 0 8px 22px rgba(124, 79, 240, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.18);
}

.btn__chip {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  color: #fbe7b0;
}

.btn__label {
  min-width: 0;
  text-align: center;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.btn__chevron {
  justify-self: center;
  opacity: 0.75;
}

.btn:active {
  filter: brightness(0.92);
}

.btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
  filter: saturate(0.6);
}
</style>
