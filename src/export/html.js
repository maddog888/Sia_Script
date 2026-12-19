/**
 * 静态 HTML 导出。
 *
 * 同一个组件树会生成：
 * - 页面结构（spec.toHtml）
 * - __SIA_NAMES__（中文名称 → id）
 * - __SIA_COMPONENTS__（id → 类型/名称）
 * - __SIA_BINDINGS__（事件绑定）
 * - __SIA_SOURCE__ 内嵌工程数据（id="sia-source"）
 *
 * 所有用户数据进入 HTML/脚本前都必须经过 esc/safeJson/safeScript。
 */
import { SPECS, esc } from '../designer/specs.js'

/** 把组件名称映射成编号，运行时先用名称查、查不到再用编号 */
export function collectNodeNames(node, out = Object.create(null)) {
  if (!node) return out
  if (node.name && node.id) out[node.name] = node.id
  for (const child of node.children || []) collectNodeNames(child, out)
  return out
}

/** 组件编号 → 类型/名称；运行时靠它决定主值和可用属性 */
export function collectComponentInfo(node, out = Object.create(null)) {
  if (!node) return out
  if (node.id) out[node.id] = { type: node.type, name: node.name || '' }
  for (const child of node.children || []) collectComponentInfo(child, out)
  return out
}

/** 把组件树序列化成静态 HTML（与画布共用同一份组件规格） */
export function renderNodeHtml(node) {
  const spec = SPECS[node.type] || SPECS.text
  const inner = (node.children || []).map((child) => renderNodeHtml(child)).join('')
  return spec.toHtml(node, inner)
}

/** 把 JSON 放进 <script> 时先转义：< 防止 </script> 提前闭合，U+2028/2029 防止旧引擎换行 */
function safeJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}

/** 编译产物进入 <script> 前转义结束标签与行分隔符 */
function safeScript(code) {
  return String(code ?? '')
    .replace(/<\/script/gi, '<\\/script')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/** 导出页在运行时读取 sia_theme，保证与 Sia 当前主题一致 */
const THEME_BOOTSTRAP = `<script>
(function () {
  function resolveTheme() {
    var stored = null;
    try { stored = localStorage.getItem('sia_theme'); } catch (error) {}
    if (stored && stored !== 'auto') return stored;
    if (stored === 'auto') {
      try {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      } catch (error) {
        return 'dark';
      }
    }
    // 沙箱 / 无 localStorage 时，使用渲染时写入的主题作为兜底
    return document.documentElement.getAttribute('data-theme') || 'light';
  }
  document.documentElement.setAttribute('data-theme', resolveTheme());
  window.addEventListener('storage', function (event) {
    if (event.key !== 'sia_theme') return;
    document.documentElement.setAttribute('data-theme', resolveTheme());
  });
})();
</script>`

/**
 * 生成可独立运行的 HTML。
 * - externalJs 为空：JS 内联（预览用）
 * - externalJs 有值：HTML 与 JS 同目录，通过相对路径加载（导出用）
 */
export function buildHtml({
  project,
  theme = 'light',
  js = '',
  bindings = {},
  externalJs = null,
  externalCss = null,
  preview = false,
  css = '',
  runtime = '',
  title,
}) {
  const pageTitle = title || project.title || '未命名应用'
  const width = Math.min(1600, Math.max(360, Number(project.meta?.width) || 1000))
  const height = Math.min(1200, Math.max(240, Number(project.meta?.height) || 800))
  const markup = renderNodeHtml(project.page.root)
  // 组件中文名称 → id；运行时的「读/写」先用这张表查名称。
  const names = collectNodeNames(project.page.root)
  // id → 类型；运行时据此决定主值和属性表。
  const components = collectComponentInfo(project.page.root)
  const source = {
    version: 1,
    title: pageTitle,
    meta: project.meta,
    page: project.page,
    script: project.script,
    bindings,
  }

  const scriptTags = []
  if (preview) {
    scriptTags.push('<script>window.__SIA_PREVIEW__ = true;</script>')
    // 预览 iframe 与编辑器同源且已移除 sandbox。Sia 原生响应只回到主 frame，
    // 因此预览内的 Sia 调用复用父页面的 SiaAPI 对象。
    scriptTags.push(`<script>
try {
  if (window.parent && window.parent !== window && window.parent.SiaAPI) {
    window.SiaAPI = window.parent.SiaAPI;
  }
} catch (error) {}
</script>`)
  }
  // 用 JSON.parse 而不是对象字面量：即使名称/编号里出现 __proto__，也不会改到原型。
  scriptTags.push(`<script>window.__SIA_NAMES__ = JSON.parse(${safeJson(JSON.stringify(names))});</script>`)
  scriptTags.push(`<script>window.__SIA_COMPONENTS__ = JSON.parse(${safeJson(JSON.stringify(components))});</script>`)
  scriptTags.push(`<script>window.__SIA_BINDINGS__ = JSON.parse(${safeJson(JSON.stringify(bindings))});</script>`)
  scriptTags.push(`<script>${safeScript(runtime)}</script>`)
  if (externalJs) {
    scriptTags.push(`<script src="./${encodeURI(externalJs)}"></script>`)
  } else {
    scriptTags.push(`<script>${safeScript(js)}</script>`)
  }
  scriptTags.push(`<script type="application/json" id="sia-source">${safeJson(source)}</script>`)

  const styleTag = externalCss
    ? `<link rel="stylesheet" href="./${encodeURI(externalCss)}" />`
    : `<style>\n${css}\n</style>`

  return `<!doctype html>
<html lang="zh-CN" data-theme="${esc(theme)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="application-name" content="${esc(pageTitle)}" />
<meta name="width" content="${width}" />
<meta name="height" content="${height}" />
<title>${esc(pageTitle)}</title>
${THEME_BOOTSTRAP}
${styleTag}
</head>
<body class="min-h-screen bg-base-200">
<main class="mx-auto w-full p-6">
${markup}
</main>
${scriptTags.join('\n')}
</body>
</html>
`
}

/** 从导出的 HTML 里读回工程数据，供编辑器继续修改 */
export function extractProject(html) {
  const match = /<script[^>]*id=["']sia-source["'][^>]*>([\s\S]*?)<\/script>/i.exec(String(html ?? ''))
  if (!match) {
    throw new Error('这个文件不是由「Sia Script」导出的，找不到内嵌的工程数据')
  }
  let data
  try {
    data = JSON.parse(match[1])
  } catch {
    throw new Error('工程数据损坏，无法解析')
  }
  if (!data?.page?.root) throw new Error('工程数据不完整：缺少页面结构')
  return data
}

/** 导出为 .siaproj 的文本 */
export function serializeProject(project) {
  return JSON.stringify(
    {
      version: 1,
      title: project.title,
      meta: project.meta,
      page: project.page,
      script: project.script,
      bindings: project.bindings,
    },
    null,
    2,
  )
}
