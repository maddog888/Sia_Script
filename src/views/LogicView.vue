<template>
  <div class="h-full min-h-0 grid" style="grid-template-rows: 32px minmax(0, 1fr) 36%">
    <div class="h-8 min-h-0 px-3 flex items-center gap-2 border-b border-base-300 text-[11px]">
      <span class="font-bold">逻辑</span>
      <span class="opacity-40">Sia Script 源码</span>
      <span class="flex-1"></span>
      <span class="opacity-50">Ctrl+S 保存 · Ctrl+Enter 运行</span>
    </div>

    <div class="min-h-0 overflow-hidden">
      <CodeEditor
        v-model="script"
        :theme="editorTheme"
        :error="compileResult.error"
        @cursor="ui.cursor = $event"
      />
    </div>

    <div class="min-h-0 border-t border-base-300 flex flex-col bg-base-100">
      <div class="h-8 shrink-0 flex items-center gap-1 px-2 border-b border-base-300">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          class="btn btn-xs"
          :class="panel === tab.id ? 'btn-primary' : 'btn-ghost'"
          @click="panel = tab.id"
        >
          {{ tab.label }}
          <span v-if="tab.id === 'console' && ui.consoleLines.length" class="badge badge-xs">{{ ui.consoleLines.length }}</span>
        </button>
        <span class="flex-1"></span>
        <button v-if="panel === 'js'" class="btn btn-xs btn-ghost" @click="copyJs">复制</button>
        <button v-if="panel === 'console'" class="btn btn-xs btn-ghost" @click="ui.consoleLines.splice(0)">清空</button>
      </div>

      <div class="flex-1 min-h-0 overflow-auto sia-scroll">
        <template v-if="panel === 'js'">
          <pre class="p-3 text-[11px] leading-relaxed sia-mono whitespace-pre-wrap">{{ compileResult.js || '// 还没有可编译的代码' }}</pre>
        </template>

        <template v-else-if="panel === 'problems'">
          <div v-if="compileResult.ok" class="p-4 text-sm text-success">没有发现问题，代码可以运行。</div>
          <div v-else class="p-3 space-y-2">
            <div class="alert alert-error py-2 text-xs">
              <div>
                <p class="font-bold">{{ compileResult.error.location }}：{{ compileResult.error.message }}</p>
                <p v-if="compileResult.error.hint" class="opacity-80 mt-1">提示：{{ compileResult.error.hint }}</p>
              </div>
            </div>
            <pre class="text-[11px] sia-mono whitespace-pre">{{ snippet }}</pre>
          </div>
        </template>

        <template v-else>
          <div class="p-2 space-y-1 text-[11px] sia-mono">
            <p v-if="!ui.consoleLines.length" class="opacity-40 p-2">点「运行」后，观() 的输出会显示在这里。</p>
            <p v-for="(line, index) in ui.consoleLines" :key="index" :class="line.level === 'error' ? 'text-error' : line.level === 'warn' ? 'text-warning' : ''">
              <span class="opacity-40 mr-1">{{ line.level === 'error' ? '✖' : line.level === 'warn' ? '!' : '›' }}</span>{{ line.text }}
            </p>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import CodeEditor from '../editor/CodeEditor.vue'
import { compileResult, notify, project, ui, updateScript } from '../designer/store.js'
import { errorSnippet } from '../language/errors.js'
import { editorTheme } from '../theme.js'

const panel = ref('js')
const tabs = [
  { id: 'js', label: '编译输出' },
  { id: 'problems', label: '问题' },
  { id: 'console', label: '控制台' },
]

const script = computed({
  get: () => project.script,
  set: (value) => updateScript(value),
})

const snippet = computed(() => (compileResult.value.ok ? '' : errorSnippet(project.script, compileResult.value.error)))

async function copyJs() {
  try {
    await navigator.clipboard.writeText(compileResult.value.js)
    notify('已复制生成的 JavaScript', 'success')
  } catch {
    notify('复制失败，请手动选择文本', 'error')
  }
}
</script>
