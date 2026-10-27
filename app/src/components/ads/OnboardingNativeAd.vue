<script setup lang="ts">
import { ref } from 'vue'
import ReadyNativeAd from './ProfileNativeAd.vue'

withDefaults(defineProps<{ compact?: boolean; paused?: boolean }>(), { compact: false, paused: false })
const emit = defineEmits<{ reservedChange: [value: boolean] }>()
const ad = ref<InstanceType<typeof ReadyNativeAd> | null>(null)
defineExpose({ dispose: () => ad.value?.dispose() })
</script>

<template>
  <ReadyNativeAd ref="ad" :compact="compact" :paused="paused" @reserved-change="emit('reservedChange', $event)" />
</template>
