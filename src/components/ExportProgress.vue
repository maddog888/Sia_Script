<template>
  <div
    v-if="progress.active"
    class="fixed bottom-5 right-5 z-[90] w-[22rem] max-w-[calc(100vw-2rem)] rounded-box border border-base-300 bg-base-100 p-4 shadow-2xl"
  >
    <div class="flex items-center gap-2">
      <span class="loading loading-spinner loading-xs text-primary"></span>
      <span class="text-sm font-bold">{{ progress.title || '正在导出' }}</span>
      <span class="ml-auto text-xs opacity-60">{{ progress.percent }}%</span>
    </div>
    <progress class="progress progress-primary mt-2 w-full" :value="progress.percent" max="100"></progress>
    <p v-if="progress.detail" class="mt-2 text-[11px] leading-relaxed opacity-60 break-all">{{ progress.detail }}</p>
    <p class="mt-1 text-[10px] opacity-40">已用 {{ elapsed }} 秒</p>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ui } from '../designer/store.js'

const progress = computed(() => ui.exportProgress)
const elapsed = ref(0)
let timer = null

function tick() {
  if (!progress.value.active) return
  elapsed.value = Math.max(0, Math.floor((Date.now() - (progress.value.startedAt || Date.now())) / 1000))
}

watch(
  () => progress.value.active,
  (active) => {
    clearInterval(timer)
    timer = null
    if (active) {
      tick()
      timer = setInterval(tick, 500)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => clearInterval(timer))
</script>
