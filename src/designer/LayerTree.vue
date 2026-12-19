<template>
  <div class="flex-1 flex flex-col min-h-0">
    <div class="px-3 pt-2.5 pb-1.5 flex items-center justify-between border-t border-base-300">
      <div class="flex items-center gap-1.5">
        <Icon name="layers" :size="14" class="opacity-60" />
        <h2 class="text-[13px] font-bold tracking-wide">图层</h2>
      </div>
      <span class="text-[10px] opacity-40">{{ rows.length }} 个</span>
    </div>

    <div class="flex-1 overflow-auto sia-scroll px-1.5 pb-2">
      <div
        v-for="row in rows"
        :key="row.node.id"
        class="layer-row"
        :data-layer-id="row.node.id"
        :class="{ 'layer-row-active': row.node.id === ui.selectedId }"
        :style="{ paddingLeft: `${6 + row.depth * 12}px` }"
        @click="ui.selectedId = row.node.id"
        @pointerdown="beginLayerDrag(row.node.id, label(row.node), $event)"
      >
        <span
          v-for="level in row.depth"
          :key="level"
          class="layer-guide"
          :style="{ left: `${11 + (level - 1) * 12}px` }"
        ></span>

        <span class="layer-icon" :class="{ 'layer-icon-active': row.node.id === ui.selectedId }">
          <Icon :name="row.node.id === project.page.root.id ? 'layers' : row.node.type" :size="13" />
        </span>
        <span class="min-w-0 flex-1 truncate text-[11px]">{{ label(row.node) }}</span>
        <span class="layer-hint">{{ row.node.id }}</span>
      </div>
    </div>

    <div class="layer-toolbar">
      <button title="复制图层" :disabled="!canCopy" @click="duplicateNode(ui.selectedId)">
        <Icon name="copy" :size="13" />
      </button>
      <button title="上移一层" :disabled="!canUp" @click="moveNode(ui.selectedId, -1)">
        <Icon name="up" :size="13" />
      </button>
      <button title="下移一层" :disabled="!canDown" @click="moveNode(ui.selectedId, 1)">
        <Icon name="down" :size="13" />
      </button>
      <span class="flex-1"></span>
      <button title="删除图层" class="layer-toolbar-danger" :disabled="!canDelete" @click="removeNode(ui.selectedId)">
        <Icon name="trash" :size="13" />
      </button>
    </div>

    <div
      v-if="layerDrag.active"
      class="fixed z-[80] pointer-events-none"
      :style="{ left: `${layerDrag.x + 14}px`, top: `${layerDrag.y + 14}px` }"
    >
      <div class="flex items-center gap-2 rounded-lg border border-primary/50 bg-base-100/95 px-2 py-1 shadow-xl">
        <Icon name="layers" :size="12" class="text-primary" />
        <span class="text-[11px]">{{ layerDrag.label }}</span>
        <span class="text-[10px] opacity-50">{{ layerDrag.position === 'inside' ? '放入容器' : '调整顺序' }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import Icon from './Icon.vue'
import {
  duplicateNode,
  moveNode,
  project,
  removeNode,
  selectedNode,
  selectedParent,
  ui,
} from './store.js'
import { SPECS } from './specs.js'
import { beginLayerDrag, layerDrag } from './useLayerDrag.js'

const rows = computed(() => {
  const list = []
  const walk = (node, depth) => {
    list.push({ node, depth })
    for (const child of node.children || []) walk(child, depth + 1)
  }
  walk(project.page.root, 0)
  return list
})

const selected = computed(() => selectedNode.value)
const parent = computed(() => selectedParent.value)
const index = computed(() =>
  parent.value && selected.value ? parent.value.children.findIndex((child) => child.id === selected.value.id) : -1,
)

const canCopy = computed(() => !!selected.value && selected.value.id !== project.page.root.id)
const canDelete = canCopy
const canUp = computed(() => !!parent.value && index.value > 0)
const canDown = computed(() => !!parent.value && index.value >= 0 && index.value < parent.value.children.length - 1)

function label(node) {
  if (node.id === project.page.root.id) return node.name || '页面'
  const spec = SPECS[node.type]
  const base = node.name || spec?.label || node.type
  const hint =
    node.props?.text || node.props?.title || node.props?.label || node.props?.body || node.props?.placeholder || ''
  return hint ? `${base} · ${String(hint).slice(0, 10)}` : base
}
</script>
