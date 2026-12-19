<template>
  <div class="h-full flex flex-col min-h-0">
    <div class="px-4 py-3 border-b border-base-300 flex items-center justify-between gap-2">
      <h2 class="text-sm font-bold font-song tracking-wide">属性</h2>
      <div class="flex items-center gap-2">
        <button v-if="selected" class="btn btn-xs btn-ghost" title="恢复该组件的默认属性" @click="reset">重置</button>
        <span class="text-[11px] opacity-50">{{ selected ? spec.label : '应用' }}</span>
      </div>
    </div>

    <div class="flex-1 overflow-auto sia-scroll p-4 space-y-4">
      <!-- 未选中：页面设置 -->
      <template v-if="!selected">
        <label class="block">
          <span class="label-text text-xs opacity-70">应用名称</span>
          <input
            class="input input-sm input-bordered w-full mt-1"
            :value="project.title"
            @input="project.title = $event.target.value"
          />
        </label>
        <div class="grid grid-cols-2 gap-2">
          <label class="block">
            <span class="label-text text-xs opacity-70">窗口宽度</span>
            <input
              type="number"
              min="360"
              max="1600"
              class="input input-sm input-bordered w-full mt-1"
              :value="project.meta.width"
              @input="project.meta.width = Number($event.target.value) || 1000"
            />
          </label>
          <label class="block">
            <span class="label-text text-xs opacity-70">窗口高度</span>
            <input
              type="number"
              min="240"
              max="1200"
              class="input input-sm input-bordered w-full mt-1"
              :value="project.meta.height"
              @input="project.meta.height = Number($event.target.value) || 800"
            />
          </label>
        </div>
        <p class="text-[11px] opacity-50 leading-relaxed">
          此配置用于使用 Sia 运行该页面的初始窗口大小。
        </p>
        <div class="alert alert-info py-2 text-xs">
          <span>点击画布里的组件开始编辑；右侧面板可拖入新组件。</span>
        </div>
        <div class="divider my-1 text-[11px] opacity-50">逻辑绑定</div>
        <p class="text-xs opacity-60 leading-relaxed">
          在「逻辑」里写 <code class="sia-mono">术 名字() { … }</code>，选中组件后在下方把事件绑到这个名字上。
        </p>
      </template>

      <!-- 选中组件 -->
      <template v-else>
        <div class="flex items-center gap-2">
          <span class="badge badge-primary badge-sm">{{ spec.label }}</span>
          <code class="text-[11px] opacity-50 truncate" :title="selected.id">{{ selected.id }}</code>
        </div>

        <label class="block">
          <span class="label-text text-xs opacity-70">名称</span>
          <input
            class="input input-sm input-bordered w-full mt-1"
            :value="selected.name"
            placeholder="如：姓名框"
            @change="rename"
          />
          <span class="block text-[11px] opacity-50 mt-1">逻辑代码里可以用名称或编号引用；重名会自动加序号。</span>
        </label>

        <p v-if="spec.description" class="text-[11px] opacity-50 leading-relaxed">{{ spec.description }}</p>

        <template v-for="(field, index) in fields" :key="selected.id + ':' + field.key">
          <div v-if="showGroup(index)" class="flex items-center gap-2 mt-2">
            <span class="text-[10px] font-semibold uppercase tracking-wider opacity-40">{{ field.group }}</span>
            <span class="h-px flex-1 bg-base-300"></span>
          </div>

          <div v-if="field.type === 'switch'">
            <div class="flex items-center justify-between gap-3">
              <span class="label-text text-xs opacity-70">{{ field.label }}</span>
              <input
                type="checkbox"
                class="toggle toggle-sm toggle-primary"
                :checked="!!selected.props[field.key]"
                @change="update(field.key, $event.target.checked)"
              />
            </div>
            <span v-if="field.hint" class="block text-[11px] opacity-50 mt-1">{{ field.hint }}</span>
          </div>

          <label v-else class="block">
            <span class="label-text text-xs opacity-70">{{ field.label }}</span>

            <input
              v-if="field.type === 'text'"
              class="input input-sm input-bordered w-full mt-1"
              :value="selected.props[field.key]"
              :placeholder="field.placeholder || ''"
              @input="update(field.key, $event.target.value)"
            />

            <textarea
              v-else-if="field.type === 'textarea'"
              class="textarea textarea-sm textarea-bordered w-full mt-1"
              rows="3"
              :value="selected.props[field.key]"
              :placeholder="field.placeholder || ''"
              @input="update(field.key, $event.target.value)"
            ></textarea>

            <input
              v-else-if="field.type === 'number'"
              type="number"
              class="input input-sm input-bordered w-full mt-1"
              :min="field.min"
              :max="field.max"
              :step="field.step || 1"
              :value="selected.props[field.key]"
              @input="updateNumber(field, $event)"
              @change="updateNumber(field, $event, true)"
            />

            <div v-else-if="field.type === 'range'" class="flex items-center gap-2 mt-2">
              <input
                type="range"
                class="range range-xs range-primary flex-1"
                :min="field.min"
                :max="field.max"
                :step="field.step || 1"
                :value="selected.props[field.key]"
                @input="updateNumber(field, $event, true)"
              />
              <span class="text-[11px] tabular-nums opacity-70 w-8 text-right">{{ selected.props[field.key] }}</span>
            </div>

            <select
              v-else-if="field.type === 'select'"
              class="select select-sm select-bordered w-full mt-1"
              :value="selected.props[field.key]"
              @change="update(field.key, $event.target.value)"
            >
              <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>

            <span v-if="field.hint" class="block text-[11px] opacity-50 mt-1">{{ field.hint }}</span>
          </label>
        </template>

        <details v-if="generated.length" class="rounded-lg border border-base-300 bg-base-200/40 px-2 py-1.5">
          <summary class="text-[11px] opacity-60 cursor-pointer select-none">生成的类名 / 样式</summary>
          <div class="mt-1 space-y-1">
            <code v-for="line in generated" :key="line" class="block text-[10px] sia-mono opacity-70 break-all">{{ line }}</code>
          </div>
        </details>

        <div class="divider my-1 text-[11px] opacity-50">事件绑定</div>
        <div v-for="eventName in events" :key="selected.id + ':' + eventName" class="flex items-center gap-2">
          <span class="text-xs w-10 shrink-0 opacity-70" :title="EVENT_HINTS[eventName] || ''">{{ eventName }}</span>
          <select
            class="select select-sm select-bordered flex-1"
            :value="bindings[eventName] || ''"
            @change="bind(eventName, $event.target.value)"
          >
            <option value="">不绑定</option>
            <option v-for="fn in availableFunctions" :key="fn" :value="fn">{{ fn }}</option>
          </select>
        </div>
        <p v-if="!availableFunctions.length" class="text-[11px] opacity-50 leading-relaxed">
          还没有可绑定的术。先到「逻辑」里写一个，例如：<code class="sia-mono">术 提交() { … }</code>
        </p>
        <p v-else class="text-[11px] opacity-40 leading-relaxed">
          {{ spec.label }}支持：{{ events.join(' / ') }}。不同组件只显示它真正会触发的事件。
        </p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { COMMON_EXTRA, SPECS, styleStr } from './specs.js'
import {
  availableFunctions,
  bindingsOf,
  notify,
  project,
  renameNode,
  resetProps,
  selectedNode,
  setBinding,
  updateProps,
} from './store.js'

const EVENT_HINTS = {
  点击: '单击组件时触发',
  双击: '双击组件时触发',
  输入: '输入内容时触发（每次输入）',
  改变: '值改变并确认后触发',
  回车: '在输入框按下 Enter 时触发',
}

const FALLBACK_EVENTS = ['点击', '双击']

const selected = computed(() => selectedNode.value)
const spec = computed(() => (selected.value ? SPECS[selected.value.type] || SPECS.text : null))
const fields = computed(() => {
  if (!selected.value || !spec.value) return []
  return [...(spec.value.fields || []), { ...COMMON_EXTRA, group: '高级' }]
})
const events = computed(() => spec.value?.events?.length ? spec.value.events : FALLBACK_EVENTS)
const bindings = computed(() => (selected.value ? bindingsOf(selected.value.id) : {}))
const generated = computed(() => {
  const s = spec.value
  const node = selected.value
  if (!s || !node) return []
  const lines = []
  if (typeof s.classes === 'function') {
    const classes = s.classes(node.props)
    if (classes) lines.push(`class="${classes}"`)
  }
  if (typeof s.style === 'function') {
    const style = styleStr(s.style(node.props))
    if (style) lines.push(`style="${style}"`)
  }
  return lines
})

function showGroup(index) {
  const current = fields.value[index]
  const previous = fields.value[index - 1]
  return !!current?.group && current.group !== previous?.group
}

function update(key, value) {
  if (!selected.value) return
  updateProps(selected.value.id, { [key]: value }, `${selected.value.id}:${key}`)
}

function updateNumber(field, event, clamp = false) {
  const raw = event.target.value
  if (raw === '') return
  let value = Number(raw)
  if (!Number.isFinite(value)) return
  if (clamp) {
    if (field.min != null) value = Math.max(field.min, value)
    if (field.max != null) value = Math.min(field.max, value)
  }
  update(field.key, value)
  if (clamp && String(value) !== raw) event.target.value = String(value)
}

function bind(eventName, fnName) {
  if (!selected.value) return
  setBinding(selected.value.id, eventName, fnName)
}

function reset() {
  if (!selected.value) return
  resetProps(selected.value.id)
  notify(`已恢复「${spec.value.label}」默认属性`, 'success')
}

function rename(event) {
  if (!selected.value) return
  const actual = renameNode(selected.value.id, event.target.value)
  if (actual) event.target.value = actual
}
</script>
