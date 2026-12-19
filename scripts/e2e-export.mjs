/**
 * 本地冒烟：用构建产物里的真实 CSS 生成一份「导出 HTML + JS」，
 * 并注入一段测试脚本模拟点击，供无头浏览器验证编译产物与运行时。
 * 用法：node scripts/e2e-export.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from '../src/language/compile.js'
import { RUNTIME_SOURCE } from '../src/language/runtime.js'
import { buildHtml } from '../src/export/html.js'
import { normalizeNode } from '../src/designer/specs.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distHtml = readFileSync(resolve(root, 'dist/index.html'), 'utf8')
const styles = [...distHtml.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1])
const css = styles.find((text) => text.includes('--color-base-100')) || styles.sort((a, b) => b.length - a.length)[0] || ''
if (!css) throw new Error('没有从 dist/index.html 里找到 daisyUI 样式')

const script = `· 问候示例
术 提交() {
  布 名 = 读("姓名框")；
  如 (名 == "") {
    写("结果文字")@字("请先填写姓名。")；
    归；
  }
  写("结果文字")@字("你好，" + 名 + "！")；
  观("提交成功：" + 名)；
}
`
const compiled = compile(script)
if (!compiled.ok) throw new Error(`编译失败：${compiled.error.message}`)

const project = {
  version: 1,
  title: '端到端测试',
  meta: { width: 900, height: 700 },
  page: {
    root: {
      id: 'root',
      type: 'container',
      name: '主容器',
      props: { direction: 'column', gap: 4, padding: 6, bg: 'bg-base-100', radius: 'rounded-box', extra: '' },
      children: [
        { id: 'input-name', type: 'input', name: '姓名框', props: { label: '姓名', placeholder: '请输入', type: 'text', value: '', extra: '' }, children: [] },
        { id: 'btn-submit', type: 'button', name: '提交按钮', props: { text: '提交', variant: 'btn-primary', size: 'btn-md', block: false, extra: '' }, children: [] },
        { id: 'text-result', type: 'text', name: '结果文字', props: { text: '等提交…', size: 'text-lg', muted: false, extra: '' }, children: [] },
      ],
    },
  },
  script,
  bindings: { 'btn-submit': { 点击: '提交' } },
}

// 归一化示例工程：补齐当前组件规格的默认属性，再导出
project.page.root = normalizeNode(project.page.root)

const html = buildHtml({
  project,
  theme: 'light',
  js: compiled.js,
  bindings: project.bindings,
  externalCss: 'sia-script.css',
  css,
  runtime: RUNTIME_SOURCE,
})

const outDir = resolve(root, 'dist/e2e')
mkdirSync(outDir, { recursive: true })
writeFileSync(resolve(outDir, 'page.html'), html, 'utf8')
writeFileSync(
  resolve(outDir, 'sia-script.css'),
  `@import url("daisyui.css");\n\n${css}\nhtml, body { height: auto !important; min-height: 100%; overflow: auto !important; }\n#app { height: auto !important; overflow: visible !important; }\n`,
  'utf8',
)

const probe = `<script>
window.addEventListener('load', function () {
  try {
    document.querySelector('[data-sia-id="input-name"] input').value = '小明';
    document.querySelector('[data-sia-id="btn-submit"]').click();
    document.title = document.querySelector('[data-sia-id="text-result"]').textContent;
  } catch (error) {
    document.title = 'ERR:' + error.message;
  }
});
</script>
`
writeFileSync(resolve(outDir, 'harness.html'), html.replace('</body>', probe + '</body>'), 'utf8')
console.log('exports written to', outDir)
