<template>
  <header class="h-14 shrink-0 border-b border-base-300 bg-base-100 flex items-center gap-2 px-3">
    <div class="flex items-center gap-2 min-w-0">
      <span class="font-song text-xl leading-none tracking-wide">Sia Script</span>
      <span class="badge badge-ghost badge-sm">中文编程</span>
    </div>

    <input
      class="input input-sm input-bordered w-40 md:w-52 ml-1"
      :value="project.title"
      title="应用名称"
      @input="project.title = $event.target.value"
    />

    <div class="flex items-center gap-0.5">
      <button class="btn btn-sm btn-ghost" title="新建示例项目" @click="onNew">新建</button>
      <button class="btn btn-sm btn-ghost" title="打开 .siaproj 或导出的 HTML" @click="openProject">打开</button>
      <button class="btn btn-sm btn-ghost" title="保存工程文件" @click="saveProject">保存</button>
      <button class="btn btn-sm btn-ghost" title="导出 HTML + JS（同目录）" @click="exportProject">导出</button>
    </div>

    <div class="flex-1"></div>

    <div class="flex items-center gap-0.5">
      <button class="btn btn-sm btn-ghost px-2" title="撤销（Ctrl+Z）" :disabled="!historyState.canUndo" @click="undo">↶</button>
      <button class="btn btn-sm btn-ghost px-2" title="重做（Ctrl+Y）" :disabled="!historyState.canRedo" @click="redo">↷</button>
      <ThemeMenu />
      <a
        class="btn btn-sm btn-ghost px-2"
        href="https://www.siass.cn/docs/"
        target="_blank"
        rel="noopener noreferrer"
        title="查看 Sia Script 文档"
        aria-label="查看 Sia Script 文档"
      >文档</a>
      <a
        class="btn btn-sm btn-ghost px-2"
        href="https://github.com/maddog888/Sia_Script"
        target="_blank"
        rel="noopener noreferrer"
        title="打开 GitHub 开源仓库"
        aria-label="打开 GitHub 开源仓库"
      >GitHub ↗</a>
      <button class="btn btn-sm btn-primary gap-1" title="运行（Ctrl+Enter）" @click="runPreview">
        <span class="text-xs">▶</span> 运行
      </button>
    </div>
  </header>
</template>

<script setup>
import ThemeMenu from './ThemeMenu.vue'
import { exportProject, openProject, saveProject } from '../platform/projectIO.js'
import { historyState, newProject, project, redo, ui, undo } from '../designer/store.js'
import { runPreview } from '../export/buildHtml.js'

function onNew() {
  const ok = typeof window.confirm === 'function' ? window.confirm('新建会替换当前项目（当前内容已自动保存在本地），继续？') : true
  if (!ok) return
  newProject()
  ui.mode = 'design'
}
</script>
