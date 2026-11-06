<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ButtonIcon from './ButtonIcon.vue'

// The single "Read card" control for every Tarot feature (one card or a spread).
defineProps<{ subtitle?: string }>()
const emit = defineEmits<{ click: [] }>()
const { t } = useI18n()
</script>

<template>
  <button type="button" class="read-card-button" @click="emit('click')">
    <span class="read-card-button__chip" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10.2 5.2 7.6 4.6 4 4.8v12.6c3.6-.2 6.2.4 8 1.7 1.8-1.3 4.4-1.9 8-1.7V4.8c-3.6-.2-6.2.4-8 1.7Z" /><path d="M12 6.5v12.6" /></svg>
    </span>
    <span class="read-card-button__text">{{ t('readingAds.read') }}<small v-if="subtitle">{{ subtitle }}</small></span>
    <ButtonIcon class="read-card-button__chevron" name="chevron" />
  </button>
</template>

<style scoped>
.read-card-button { display: grid; grid-template-columns: 34px 1fr 34px; width: 100%; min-height: 52px; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid #ddc384; border-radius: 16px; background: linear-gradient(120deg,#dfc27d,#f3deaa); color: #2a1c30; font: inherit; font-weight: 650; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.read-card-button:active { filter: brightness(0.95); }
.read-card-button:focus-visible { outline: 2px solid #f3db9c; outline-offset: 3px; }
.read-card-button__chip { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: #2a1c3014; color: #4a2f55; }
.read-card-button__text { display: grid; min-width: 0; gap: 1px; text-align: center; line-height: 1.25; }
/* The subtitle (card name/s) shows only once a native footer compacts the screen. */
.read-card-button__text small { display: none; overflow: hidden; color: #4a2f55; font-size: 11px; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; }
.read-card-button__chevron { justify-self: center; color: #4a2f55; }
</style>
