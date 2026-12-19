<template>
  <footer class="h-7 shrink-0 border-t border-base-300 bg-base-200 flex items-center gap-3 px-3 text-[11px]">
    <span class="opacity-60">{{ modeLabel }}</span>
    <span class="opacity-30">|</span>
    <span :class="compileResult.ok ? 'text-success' : 'text-error'">
      {{ compileResult.ok ? '编译通过' : `编译错误 · 第 ${compileResult.error?.line ?? '?'} 行` }}
    </span>
    <span v-if="!compileResult.ok" class="opacity-60 truncate max-w-[40ch]">{{ compileResult.error?.message }}</span>
    <span class="opacity-30">|</span>
    <span class="opacity-60">第 {{ ui.cursor?.line ?? 1 }} 行 第 {{ ui.cursor?.column ?? 1 }} 列</span>
    <span class="flex-1"></span>
    <span v-if="ui.busy" class="opacity-60">{{ ui.busy }}</span>
    <span v-else-if="ui.saving" class="opacity-60">自动保存中…</span>
    <span v-else-if="ui.savedAt" class="opacity-60">已自动保存 {{ savedTime }}</span>
    <span class="opacity-30">|</span>
    <span
      class="opacity-60"
      :class="ui.lastSaveError ? 'text-error' : ''"
      :title="ui.lastSaveError || ui.lastSavePath || appState.message || '浏览器模式使用 localStorage'"
    >
      {{ appState.status === 'ready' ? '应用目录' : '本地保存' }}
    </span>
    <span class="opacity-30">|</span>
    <span class="opacity-60">{{ availableFunctions.length }} 个术</span>
  </footer>
</template>

<script setup>
import { computed } from 'vue'
import { availableFunctions, compileResult, ui } from '../designer/store.js'
import { appState } from '../platform/appStorage.js'
import { siaModeLabel } from '../platform/sia.js'

const modeLabel = computed(() => siaModeLabel())

const savedTime = computed(() => {
  if (!ui.savedAt) return ''
  const date = new Date(ui.savedAt)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`
})
</script>
