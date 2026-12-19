import css from '../style.css?inline'
import { RUNTIME_SOURCE } from '../language/runtime.js'
import { buildHtml as build } from './html.js'
import { currentTheme } from '../theme.js'
import { compileResult, project, projectData, ui, notify } from '../designer/store.js'

export { collectComponentInfo, collectNodeNames, extractProject, serializeProject, renderNodeHtml } from './html.js'

/**
 * 导出页 / 预览页需要能滚动：
 * 应用外壳自己的 body{overflow:hidden} 不能带到页面里。
 */
const PAGE_RESET = `
html, body { height: auto !important; min-height: 100%; overflow: auto !important; }
#app { height: auto !important; overflow: visible !important; }
`
const PAGE_CSS = `${css}\n${PAGE_RESET}`

/** 导出时统一使用的样式文件名与内容：第一行统一引入 Sia 自带的 daisyui.css */
export const EXPORT_CSS_NAME = 'sia-script.css'
export const EXPORT_CSS = `@import url("daisyui.css");\n\n${PAGE_CSS}`

/** 预览与导出共用：样式、运行时都在这里注入 */
export function buildHtml(options = {}) {
  return build({
    css: PAGE_CSS,
    runtime: RUNTIME_SOURCE,
    theme: currentTheme.value,
    project: projectData(),
    js: compileResult.value.js,
    bindings: project.bindings,
    ...options,
  })
}

/** 运行：在沙箱 iframe 里执行当前页面 + 编译后的中文代码 */
export function runPreview() {
  const result = compileResult.value
  if (!result.ok) {
    ui.mode = 'logic'
    notify(`编译未通过：${result.error.message}`, 'error')
    return
  }
  ui.consoleLines.splice(0, ui.consoleLines.length)
  ui.previewHtml = buildHtml({ preview: true })
  ui.preview = true
}
