<template>
  <div class="h-full min-h-0 flex flex-col">
    <div class="h-8 shrink-0 px-3 flex items-center gap-2 border-b border-base-300 text-[11px]">
      <span class="font-bold">设计</span>
      <span class="opacity-40">画布</span>
      <span class="flex-1"></span>
      <span class="opacity-50">点击选中 · Delete 删除</span>
    </div>
    <Canvas class="flex-1 min-h-0" />
  </div>
</template>

<script setup>
import Canvas from '../designer/Canvas.vue'
</script>
