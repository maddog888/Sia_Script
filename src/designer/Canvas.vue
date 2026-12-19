<template>
  <div class="relative h-full overflow-auto sia-scroll sia-canvas p-6" @click.self="ui.selectedId = null">
    <div
      v-if="dragState.active"
      class="pointer-events-none sticky top-0 z-10 flex justify-center pb-2"
    >
      <span class="badge badge-primary badge-sm shadow-md">{{ dragState.overCanvas ? '松开即可添加' : '拖到画布中' }}</span>
    </div>

    <div
      class="mx-auto w-full min-h-[calc(100%-2rem)] rounded-box shadow-xl border border-base-300 overflow-hidden"
      :style="{ background: 'var(--color-base-100)' }"
    >
      <NodeRenderer :node="project.page.root" :selected-id="ui.selectedId" :is-design="true" @select="select" />
    </div>

    <p class="text-center text-xs opacity-40 mt-4 select-none">从右侧拖入组件 · 点击选中 · Delete 删除</p>
  </div>
</template>

<script setup>
import { NodeRenderer } from './NodeRenderer.js'
import { project, ui } from './store.js'
import { dragState } from './usePaletteDrag.js'

function select(id) {
  ui.selectedId = id
}
</script>
