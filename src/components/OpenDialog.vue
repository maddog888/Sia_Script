<template>
  <div v-if="ui.openDialog" class="modal modal-open">
    <div class="modal-box max-w-xl">
      <div class="flex items-center justify-between">
        <h3 class="font-bold font-song">打开项目</h3>
        <button class="btn btn-xs btn-ghost" @click="ui.openDialog = null">✕</button>
      </div>
      <p class="text-[11px] opacity-50 mt-1 break-all">{{ ui.openDialog.dir }}</p>

      <div v-if="ui.openDialog.error" class="alert alert-error alert-sm mt-3 py-2 text-xs">{{ ui.openDialog.error }}</div>

      <div v-if="files.length" class="mt-3 max-h-72 overflow-auto sia-scroll divide-y divide-base-200 rounded-box border border-base-300">
        <button
          v-for="file in files"
          :key="file"
          class="w-full flex items-center justify-between gap-3 px-3 py-2 text-left hover:bg-base-200"
          @click="openDialogFile(file)"
        >
          <span class="truncate text-sm">{{ file }}</span>
          <span class="text-[11px] opacity-40 shrink-0">{{ file.endsWith('.html') ? '导出页' : '工程' }}</span>
        </button>
      </div>
      <p v-else class="py-8 text-center text-sm opacity-50">这个目录里没有 .siaproj 或导出的 .html</p>

      <div class="modal-action">
        <button class="btn btn-sm" @click="chooseOtherFolder">选择其它文件夹</button>
        <button class="btn btn-sm btn-primary" @click="ui.openDialog = null">关闭</button>
      </div>
    </div>
    <div class="modal-backdrop" @click="ui.openDialog = null"></div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { ui } from '../designer/store.js'
import { chooseOtherFolder, openDialogFile } from '../platform/projectIO.js'

const files = computed(() => ui.openDialog?.files || [])
</script>
