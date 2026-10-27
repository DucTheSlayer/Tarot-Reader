<script setup lang="ts">
import type { TarotCard } from '../../types/tarotCard'
import { openCardDetails } from '../../services/cardDetails'
defineProps<{ cards: readonly TarotCard[]; labels?: readonly string[] }>()
</script>
<template>
  <div class="revealed-cards" :class="{ 'revealed-cards--single': cards.length === 1 }">
    <button v-for="(card, index) in cards" :key="card.id" type="button" @click="openCardDetails(card)">
      <img :src="card.image" :alt="card.name" /><span v-if="labels?.[index]">{{ labels[index] }}</span><strong>{{ card.name }}</strong>
    </button>
  </div>
</template>
<style scoped>
.revealed-cards { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px; width: min(100%,440px); margin: 0 auto 20px; }
.revealed-cards--single { grid-template-columns: minmax(0,180px); justify-content: center; }
button { display: flex; min-width: 0; padding: 0; flex-direction: column; align-items: center; gap: 8px; background: none; border: 0; color: #e5d4f1; cursor: pointer; }
img { display: block; width: 100%; aspect-ratio: 5/7; object-fit: contain; border-radius: 9px; box-shadow: 0 8px 24px #0004; }
span { color: #e2c581; font-size: 11px; } strong { font-size: 12px; line-height: 1.4; }
button:focus-visible { outline: 2px solid #e2c581; outline-offset: 3px; }
</style>
