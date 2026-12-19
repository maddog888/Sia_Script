<template>
  <div class="relative h-full w-full min-h-0 overflow-hidden">
    <div ref="host" class="absolute inset-0"></div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { monaco, setComponentTypeResolver, setEditorTheme, setMarkers, setupMonaco } from '../language/monaco.js'
import { findNodeByRef } from '../designer/store.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  theme: { type: String, default: 'sia-wenmo' },
  error: { type: Object, default: null },
})
const emit = defineEmits(['update:modelValue', 'cursor'])

const host = ref(null)
let editor = null
let model = null
let applying = false
let observer = null

const URI = () => monaco.Uri.parse('inmemory://Sia Script/主程序.sia')

onMounted(() => {
  setupMonaco()
  // @ 后只补当前组件属性；解析器读到的是组件名称/编号。
  setComponentTypeResolver((ref) => findNodeByRef(ref)?.type || '')
  model = monaco.editor.getModel(URI()) || monaco.editor.createModel(props.modelValue, 'sia', URI())
  if (model.getValue() !== props.modelValue) model.setValue(props.modelValue)
  editor = monaco.editor.create(host.value, {
    model,
    theme: props.theme,
    automaticLayout: true,
    fontSize: 14,
    lineHeight: 23,
    fontFamily: '"Cascadia Code", Consolas, "Microsoft YaHei", "PingFang SC", monospace',
    fontLigatures: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    renderWhitespace: 'selection',
    renderLineHighlight: 'all',
    tabSize: 4,
    detectIndentation: false,
    wordWrap: 'on',
    padding: { top: 12, bottom: 24 },
    fixedOverflowWidgets: true,
    // Monaco 0.58 默认把右键菜单放进 shadow DOM，外部主题变量无法作用到菜单，
    // 会表现为透明菜单。关掉 shadow DOM 后菜单回到 body，style.css 里的主题规则才能生效。
    useShadowDOM: false,
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: true, indentation: true },
    suggest: { showWords: false, showSnippets: true },
    quickSuggestions: false,
    unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: false },
    scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
  })

  editor.onDidChangeModelContent(() => {
    if (applying) return
    emit('update:modelValue', editor.getValue())

    // 全角 ＠ 不是 Monaco 默认的触发字符，这里补一次手动触发；
    // 属性/API 上下文由 monaco.js 的补全提供者判断。
    const position = editor.getPosition()
    if (!position) return
    const prefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
    if (!prefix.endsWith('＠')) return
    setTimeout(() => {
      if (!editor) return
      const current = editor.getPosition()
      if (!current) return
      const line = model.getLineContent(current.lineNumber)
      if (!line.slice(0, current.column - 1).endsWith('＠')) return
      editor.trigger('sia', 'editor.action.triggerSuggest', {})
    }, 0)
  })
  editor.onDidChangeCursorPosition((event) => {
    emit('cursor', { line: event.position.lineNumber, column: event.position.column })
  })

  setMarkers(model, props.error)
  editor.focus()

  // 布局兜底：父容器是 flex/grid 时，创建瞬间的高度可能还没稳定
  const relayout = () => editor?.layout()
  requestAnimationFrame(relayout)
  setTimeout(relayout, 60)
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(relayout)
    observer.observe(host.value)
  }
})

watch(
  () => props.modelValue,
  (value) => {
    if (!editor) return
    if (value === editor.getValue()) return
    applying = true
    const position = editor.getPosition()
    editor.setValue(value)
    if (position) editor.setPosition(position)
    applying = false
  },
)

watch(
  () => props.error,
  (error) => setMarkers(model, error),
)

watch(
  () => props.theme,
  (theme) => setEditorTheme(theme),
)

onBeforeUnmount(() => {
  setComponentTypeResolver(null)
  observer?.disconnect()
  observer = null
  editor?.dispose()
  editor = null
})
</script>
