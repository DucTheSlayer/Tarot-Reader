<script setup lang="ts">
export type ButtonIconName =
  | 'cards' | 'card' | 'heart' | 'coin' | 'year' | 'reveal'
  | 'again' | 'edit' | 'back' | 'ad' | 'waiting' | 'chevron'

defineProps<{ name: ButtonIconName }>()
</script>

<!-- Line icons shared by draw/read buttons: 24px grid, currentColor stroke. -->
<template>
  <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <template v-if="name === 'cards'">
      <rect x="2.5" y="8.5" width="6" height="9" rx="1.3" />
      <rect x="9" y="5" width="6" height="9.5" rx="1.3" />
      <rect x="15.5" y="8.5" width="6" height="9" rx="1.3" />
      <path d="M12 17.5v2.5M10.8 18.8h2.4" />
    </template>
    <template v-else-if="name === 'card'">
      <rect x="6" y="3.5" width="12" height="17" rx="2" />
      <path d="m12 8.4 1.1 2.3 2.5.3-1.8 1.7.5 2.4-2.3-1.2-2.3 1.2.5-2.4-1.8-1.7 2.5-.3Z" />
    </template>
    <path v-else-if="name === 'heart'" d="M12 19.8s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10Z" />
    <template v-else-if="name === 'coin'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.6 9.3c-.5-.9-1.5-1.4-2.6-1.4-1.5 0-2.6.8-2.6 2s1.1 1.7 2.6 2 2.7.8 2.7 2.1-1.2 2.1-2.7 2.1c-1.2 0-2.2-.5-2.7-1.4M12 6.3v1.6M12 16.2v1.5" />
    </template>
    <template v-else-if="name === 'year'">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <path d="m12 12 .9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3Z" />
    </template>
    <template v-else-if="name === 'reveal'">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </template>
    <path v-else-if="name === 'again'" d="M19.5 10.5A7.7 7.7 0 0 0 5.6 7.3M4.5 3.8v3.9h3.9M4.5 13.5a7.7 7.7 0 0 0 13.9 3.2M19.5 20.2v-3.9h-3.9" />
    <template v-else-if="name === 'edit'">
      <path d="M4.5 19.5h3.8L19 8.8a2.7 2.7 0 0 0-3.8-3.8L4.5 15.7v3.8Z" />
      <path d="m13.8 6.4 3.8 3.8" />
    </template>
    <path v-else-if="name === 'back'" d="M19 12H5.5M11 6l-6 6 6 6" />
    <template v-else-if="name === 'ad'">
      <rect x="2.5" y="5" width="19" height="14" rx="3" />
      <path class="button-icon__solid" d="M10 9.1 15.2 12 10 14.9Z" />
    </template>
    <path v-else-if="name === 'waiting'" d="M7 3.5h10M7 20.5h10M8 3.5c0 4.2 8 4.3 8 8.5s-8 4.3-8 8.5M16 3.5c0 4.2-8 4.3-8 8.5s8 4.3 8 8.5" />
    <path v-else d="m9 6 6 6-6 6" />
  </svg>
</template>

<style scoped>
.button-icon {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.button-icon__solid {
  fill: currentColor;
  stroke: none;
}
</style>
