import { ref } from 'vue'

// Shared UI coordination, never used to report impressions or rewards.
export const readingNativeReserved = ref(false)
export const cardDetailAdPending = ref(false)
export const cardDetailOpen = ref(false)
