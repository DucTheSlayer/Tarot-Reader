import { ref } from 'vue'

// Shared by the SDK placements and the app-owned fullscreen renderer.
export const fullscreenSessionBusy = ref(false)
export const legacyFullscreenBusy = ref(false)
let requestVersion = 0

export function claimAdInteraction(): void { requestVersion += 1 }
export function getAdRequestVersion(): number { return requestVersion }
