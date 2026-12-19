<template>
  <div v-if="ui.preview" class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
    <div class="bg-base-100 rounded-box shadow-2xl w-full max-w-6xl h-[86vh] flex flex-col overflow-hidden border border-base-300">
      <header class="h-11 shrink-0 px-3 flex items-center gap-2 border-b border-base-300 bg-base-100">
        <span class="font-song font-bold text-sm">运行预览</span>
        <span class="text-[11px] opacity-50">{{ project.title }}</span>
        <span class="flex-1"></span>
        <button class="btn btn-xs btn-ghost" @click="clear">清空日志</button>
        <button class="btn btn-xs btn-ghost" @click="ui.preview = false">退出</button>
      </header>
      <div class="flex-1 min-h-0 flex">
        <iframe
          ref="frame"
          class="flex-1 w-full h-full bg-base-100 border-0"
          :srcdoc="ui.previewHtml"
        ></iframe>
        <aside class="w-72 shrink-0 border-l border-base-300 flex flex-col bg-base-200 min-h-0">
          <div class="px-2 py-1 text-[10px] uppercase tracking-wider opacity-40 border-b border-base-300">控制台</div>
          <div ref="logs" class="flex-1 overflow-auto sia-scroll p-2 space-y-1 text-[11px] sia-mono break-words">
            <p v-if="!ui.consoleLines.length" class="opacity-40">运行后这里显示 观() 的输出和报错。</p>
            <p v-for="(line, index) in ui.consoleLines" :key="index" :class="lineClass(line.level)">
              <span class="opacity-40 mr-1">{{ line.level === 'error' ? '✖' : line.level === 'warn' ? '!' : '›' }}</span>{{ line.text }}
            </p>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { compileResult, project, pushConsole, ui } from '../designer/store.js'
import { sourceLineOf } from '../language/compile.js'

const frame = ref(null)
const logs = ref(null)

function lineClass(level) {
  if (level === 'error') return 'text-error'
  if (level === 'warn') return 'text-warning'
  return 'opacity-80'
}

function clear() {
  ui.consoleLines.splice(0, ui.consoleLines.length)
}

function onMessage(event) {
  const data = event.data
  if (!data || !data.__sia_console) return
  if (frame.value && event.source && event.source !== frame.value.contentWindow) return
  let text = String(data.text ?? '')
  if (data.line) {
    const srcLine = sourceLineOf(compileResult.value.map, Number(data.line))
    if (srcLine) text += `（对应源码第 ${srcLine} 行）`
  }
  pushConsole(data.level || 'log', text)
}

watch(
  () => ui.consoleLines.length,
  () => nextTick(() => {
    if (logs.value) logs.value.scrollTop = logs.value.scrollHeight
  }),
)

onMounted(() => window.addEventListener('message', onMessage))
onBeforeUnmount(() => window.removeEventListener('message', onMessage))
</script>
