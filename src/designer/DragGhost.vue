<template>
  <div
    v-if="dragState.active"
    class="fixed z-[80] pointer-events-none select-none"
    :style="{ left: `${dragState.x + 14}px`, top: `${dragState.y + 14}px` }"
  >
    <div class="flex items-center gap-2 rounded-xl border border-primary/50 bg-base-100/95 px-2.5 py-1.5 shadow-2xl backdrop-blur">
      <span class="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon :name="dragState.type" :size="14" />
      </span>
      <span class="text-xs font-medium">{{ dragState.label }}</span>
      <span class="text-[10px] opacity-50">{{ dragState.overCanvas ? '松开添加' : '拖到画布' }}</span>
    </div>
  </div>
</template>

<script setup>
import Icon from './Icon.vue'
import { dragState } from './usePaletteDrag.js'
</script>
