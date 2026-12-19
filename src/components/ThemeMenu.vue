<template>
  <details ref="menu" class="dropdown dropdown-end">
    <summary class="btn btn-sm btn-ghost gap-1" title="主题（全局 sia_theme）">
      <span class="text-xs">◐</span>
      <span class="hidden md:inline text-xs max-w-[80px] truncate">{{ themeLabel }}</span>
    </summary>
    <div class="dropdown-content z-50 mt-2 w-64 max-h-[70vh] overflow-auto sia-scroll rounded-box border border-base-300 bg-base-100 p-2 shadow-xl">
      <button
        class="w-full text-left px-2 py-1.5 rounded text-xs mb-1"
        :class="themeState.mode === 'auto' ? 'bg-primary text-primary-content' : 'hover:bg-base-200'"
        @click="choose('auto')"
      >
        跟随系统
      </button>
      <div v-for="group in THEME_GROUPS" :key="group.title" class="mt-2">
        <div class="text-[10px] uppercase tracking-wider opacity-40 px-1 mb-1">{{ group.title }}</div>
        <div class="grid grid-cols-2 gap-1">
          <button
            v-for="name in group.themes"
            :key="name"
            class="flex items-center justify-between gap-1 rounded border px-2 py-1 text-[11px]"
            :class="currentTheme === name ? 'border-primary text-primary font-bold' : 'border-base-300 hover:border-base-content/20'"
            :data-theme="name"
            @click="choose(name)"
          >
            <span class="truncate">{{ name }}</span>
            <span class="flex gap-0.5 shrink-0">
              <span class="w-1.5 h-2 rounded-sm bg-primary"></span>
              <span class="w-1.5 h-2 rounded-sm bg-secondary"></span>
              <span class="w-1.5 h-2 rounded-sm bg-accent"></span>
            </span>
          </button>
        </div>
      </div>
    </div>
  </details>
</template>

<script setup>
import { ref } from 'vue'
import { THEME_GROUPS, currentTheme, setTheme, themeLabel, themeState } from '../theme.js'

const menu = ref(null)

function choose(mode) {
  setTheme(mode)
  if (menu.value) menu.value.open = false
}
</script>
