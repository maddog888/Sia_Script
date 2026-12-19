<template>
  <div class="border-b border-base-300 min-w-0">
    <div class="px-3 pt-2.5 pb-1.5 flex items-center justify-between">
      <div class="flex items-center gap-1.5">
        <Icon name="layers" :size="14" class="opacity-60" />
        <h2 class="text-[13px] font-bold tracking-wide">组件</h2>
        <span class="badge badge-ghost badge-xs">{{ PALETTE.length }}</span>
      </div>
      <span class="text-[10px] opacity-40">拖到画布</span>
    </div>

    <div class="px-2.5 pb-2">
      <label class="flex items-center gap-1.5 rounded-lg border border-base-300 bg-base-100 px-2 py-1 focus-within:border-primary/60">
        <Icon name="search" :size="12" class="opacity-40 shrink-0" />
        <input v-model="keyword" class="w-full bg-transparent text-[11px] outline-none" placeholder="搜索组件…" />
        <button v-if="keyword" class="opacity-40 hover:opacity-80" title="清空" @click="keyword = ''">
          <Icon name="close" :size="11" />
        </button>
      </label>
    </div>

    <div class="px-2 pb-3 max-h-[40vh] overflow-auto sia-scroll space-y-3">
      <div v-for="group in groups" :key="group.name">
        <div class="flex items-center gap-1.5 px-1 mb-1.5">
          <span class="text-[10px] font-semibold uppercase tracking-wider opacity-40">{{ group.name }}</span>
          <span class="h-px flex-1 bg-base-300"></span>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <button
            v-for="item in group.items"
            :key="item.type"
            class="palette-card"
            :title="`拖拽或点击添加：${item.label}`"
            @pointerdown="beginPaletteDrag(item.type, item.label, $event)"
            @click="onClick(item)"
          >
            <span class="palette-icon"><Icon :name="item.type" :size="15" /></span>
            <span class="truncate text-[11px]">{{ item.label }}</span>
          </button>
        </div>
      </div>
      <p v-if="!groups.length" class="py-6 text-center text-[11px] opacity-40">没有匹配的组件</p>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import { CATEGORIES, PALETTE } from './specs.js'
import { addNode } from './store.js'
import { beginPaletteDrag, wasJustDragging } from './usePaletteDrag.js'

const keyword = ref('')

const groups = computed(() => {
  const query = keyword.value.trim().toLowerCase()
  return CATEGORIES.map((name) => ({
    name,
    items: PALETTE.filter((item) => item.category === name).filter(
      (item) => !query || item.label.toLowerCase().includes(query) || item.type.includes(query),
    ),
  })).filter((group) => group.items.length)
})

function onClick(item) {
  if (wasJustDragging()) return
  addNode(item.type)
}
</script>
