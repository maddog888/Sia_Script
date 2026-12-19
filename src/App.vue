<template>
  <div class="h-full flex flex-col bg-base-100 text-base-content overflow-hidden">
    <TopBar />

    <div class="flex-1 flex min-h-0">
      <aside class="w-64 xl:w-72 shrink-0 border-r border-base-300 bg-base-100 min-h-0">
        <Inspector />
      </aside>

      <main class="flex-1 min-w-0 flex flex-col min-h-0">
        <div class="h-9 shrink-0 flex items-center gap-1 px-2 border-b border-base-300 bg-base-100">
          <button class="btn btn-xs" :class="ui.mode === 'design' ? 'btn-primary' : 'btn-ghost'" @click="ui.mode = 'design'">
            设计
          </button>
          <button class="btn btn-xs" :class="ui.mode === 'logic' ? 'btn-primary' : 'btn-ghost'" @click="ui.mode = 'logic'">
            逻辑
          </button>
          <span class="flex-1"></span>
          <span class="text-[11px] opacity-40">Sia Script → JavaScript</span>
        </div>
        <div class="flex-1 min-h-0">
          <DesignView v-if="ui.mode === 'design'" />
          <LogicView v-else />
        </div>
      </main>

      <aside class="w-64 xl:w-72 shrink-0 border-l border-base-300 bg-base-100 flex flex-col min-h-0">
        <Palette />
        <LayerTree />
      </aside>
    </div>

    <StatusBar />
    <PreviewModal />
    <OpenDialog />
    <Toast />
    <ExportProgress />
    <DragGhost />

    <div
      v-if="ui.fileDrag"
      class="fixed inset-0 z-[75] flex items-center justify-center bg-base-100/70 backdrop-blur-sm pointer-events-none"
    >
      <div class="rounded-3xl border-2 border-dashed border-primary/70 bg-base-100/90 px-12 py-10 text-center shadow-2xl">
        <Icon name="file" :size="40" class="mx-auto text-primary" />
        <p class="mt-4 text-base font-bold">松开以打开 Sia Script 项目</p>
        <p class="mt-1 text-xs opacity-50">支持 .siaproj / .html 项目文件</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import TopBar from './components/TopBar.vue'
import StatusBar from './components/StatusBar.vue'
import PreviewModal from './components/PreviewModal.vue'
import OpenDialog from './components/OpenDialog.vue'
import Toast from './components/Toast.vue'
import ExportProgress from './components/ExportProgress.vue'
import Inspector from './designer/Inspector.vue'
import Palette from './designer/Palette.vue'
import LayerTree from './designer/LayerTree.vue'
import DragGhost from './designer/DragGhost.vue'
import Icon from './designer/Icon.vue'
import DesignView from './views/DesignView.vue'
import LogicView from './views/LogicView.vue'
import { notify, project, redo, removeNode, ui, undo } from './designer/store.js'
import { currentProjectText, exportProject, importFromText, saveProject } from './platform/projectIO.js'
import { projectFileName, writeProject } from './platform/appStorage.js'
import { createAutosave } from './designer/autosave.js'
import { errorText, isSia } from './platform/sia.js'
import { runPreview } from './export/buildHtml.js'

const autosave = createAutosave({
  project,
  ui,
  isActive: () => isSia(),
  buildText: currentProjectText,
  buildFileName: () => projectFileName(project.title),
  writeProject,
  notify,
  errorText,
})

function isTyping(event) {
  const target = event.target
  if (!target) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (target.isContentEditable) return true
  return !!target.closest?.('.monaco-editor')
}

function onKeydown(event) {
  const mod = event.ctrlKey || event.metaKey
  const key = event.key.toLowerCase()

  if (mod && key === 's') {
    event.preventDefault()
    saveProject()
    return
  }
  if (mod && event.key === 'Enter') {
    event.preventDefault()
    runPreview()
    return
  }
  if (mod && key === 'e') {
    event.preventDefault()
    exportProject()
    return
  }
  if (event.key === 'Escape' && ui.preview) {
    ui.preview = false
    return
  }
  if (isTyping(event)) return

  if (mod && key === 'z') {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
    return
  }
  if (mod && key === 'y') {
    event.preventDefault()
    redo()
    return
  }
  if ((event.key === 'Delete' || event.key === 'Backspace') && ui.mode === 'design' && ui.selectedId) {
    event.preventDefault()
    removeNode(ui.selectedId)
  }
}

function hasFilePayload(event) {
  const transfer = event.dataTransfer
  if (!transfer) return false
  if (transfer.files && transfer.files.length) return true
  return Array.from(transfer.types || []).includes('Files')
}

function onDragEnter(event) {
  if (!hasFilePayload(event)) return
  event.preventDefault()
  ui.fileDrag = true
}

function onDragOver(event) {
  // 无条件阻止默认行为：文件拖入时浏览器/WebView2 不能把 .siaproj 当网页打开
  event.preventDefault()
  if (hasFilePayload(event)) {
    ui.fileDrag = true
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  }
}

function onDragLeave(event) {
  if (event.relatedTarget) return
  ui.fileDrag = false
}

async function onDrop(event) {
  const files = event.dataTransfer?.files
  ui.fileDrag = false
  if (!files || !files.length) return
  // 阻止浏览器直接打开 JSON/HTML，也阻止 Monaco/输入框接管
  event.preventDefault()
  event.stopPropagation()
  const file = files[0]
  if (!/\.(siaproj|json|html?)$/i.test(file.name)) {
    notify('只支持 .siaproj / .html 项目文件', 'error')
    return
  }
  try {
    const text = await file.text()
    importFromText(text, file.name)
  } catch {
    notify('读取拖入的文件失败', 'error')
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('dragenter', onDragEnter, true)
  window.addEventListener('dragover', onDragOver, true)
  window.addEventListener('dragleave', onDragLeave, true)
  window.addEventListener('drop', onDrop, true)
})

onBeforeUnmount(() => {
  autosave.dispose()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('dragenter', onDragEnter, true)
  window.removeEventListener('dragover', onDragOver, true)
  window.removeEventListener('dragleave', onDragLeave, true)
  window.removeEventListener('drop', onDrop, true)
})
</script>
