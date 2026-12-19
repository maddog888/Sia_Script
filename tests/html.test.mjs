import test from 'node:test'
import assert from 'node:assert/strict'
import { buildHtml, collectNodeNames, extractProject, serializeProject } from '../src/export/html.js'

const project = {
  version: 1,
  title: '测试应用',
  meta: { width: 900, height: 700 },
  page: {
    root: {
      id: 'root',
      type: 'container',
      name: '主容器',
      props: { direction: 'column', gap: 4, padding: 6, bg: 'bg-base-100', radius: 'rounded-box', extra: '' },
      children: [
        { id: 'btn-1', type: 'button', name: '提交按钮', props: { text: '提交', variant: 'btn-primary', size: 'btn-md', block: false, extra: '' }, children: [] },
        { id: 'txt-1', type: 'text', name: '结果文字', props: { text: '结果', size: 'text-base', muted: false, extra: '' }, children: [] },
      ],
    },
  },
  script: '术 提交() {\n  写("结果文字")@字("好")；\n}\n',
  bindings: { 'btn-1': { 点击: '提交' } },
}

test('导出 HTML：包含结构与绑定', () => {
  const html = buildHtml({
    project,
    theme: 'dark',
    js: 'console.log("hi")',
    bindings: project.bindings,
    css: '/*css*/',
    runtime: '/*runtime*/',
  })
  assert.match(html, /data-theme="dark"/)
  assert.match(html, /data-sia-id="btn-1"/)
  assert.match(html, /提交/)
  assert.match(html, /window\.__SIA_NAMES__ = JSON\.parse\(/)
  assert.match(html, /主容器/)
  assert.match(html, /window\.__SIA_COMPONENTS__ = JSON\.parse\(/)
  assert.match(html, /"type":"button"/)
  assert.match(html, /window\.__SIA_BINDINGS__ = JSON\.parse\(/)
  assert.match(html, /提交按钮/)
  assert.match(html, /<script>console\.log\("hi"\)<\/script>/)
  assert.match(html, /<meta name="width" content="900"/)
  assert.match(html, /<meta name="height" content="700"/)
  assert.match(html, /<meta name="application-name" content="测试应用"/)
  assert.doesNotMatch(html, /max-width:900px/)
})

test('导出 HTML：外链 JS 与 CSS 放在同目录', () => {
  const html = buildHtml({
    project,
    theme: 'light',
    js: 'x',
    bindings: {},
    externalJs: '我的 页面.js',
    externalCss: 'sia-script.css',
    css: '',
    runtime: '',
  })
  assert.match(html, /<script src="\.\/%E6%88%91%E7%9A%84%20%E9%A1%B5%E9%9D%A2\.js"><\/script>/)
  assert.match(html, /<link rel="stylesheet" href="\.\/sia-script\.css" \/>/)
  assert.doesNotMatch(html, /<style>/)
  assert.doesNotMatch(html, /<script>x<\/script>/)
})

test('导出 HTML：主题运行时读取 sia_theme', () => {
  const html = buildHtml({ project, theme: 'dark', js: '', bindings: {}, externalCss: 'a.css', css: '', runtime: '' })
  assert.match(html, /localStorage\.getItem\('sia_theme'\)/)
  assert.match(html, /prefers-color-scheme: dark/)
  assert.match(html, /data-theme="dark"/)
})

test('导出 HTML：内嵌工程数据可被读回', () => {
  const html = buildHtml({ project, theme: 'light', js: '', bindings: project.bindings, css: '', runtime: '' })
  const data = extractProject(html)
  assert.equal(data.title, '测试应用')
  assert.equal(data.script, project.script)
  assert.equal(data.page.root.children.length, 2)
  assert.deepEqual(data.bindings, project.bindings)
})

test('导出 HTML：用户代码里的 </script> 不会截断页面', () => {
  const js = 'console.log("</script><script>alert(1)</script>")'
  const html = buildHtml({ project, theme: 'light', js, bindings: {}, css: '', runtime: '' })
  assert.equal((html.match(/<\/script>/g) || []).length >= 3, true)
  assert.ok(html.includes('<\\/script>'))
})

test('工程序列化：可 JSON 往返', () => {
  const text = serializeProject(project)
  const back = JSON.parse(text)
  assert.equal(back.title, project.title)
  assert.equal(back.page.root.id, 'root')
})

test('HTML 转义：属性与文字', () => {
  const html = buildHtml({
    project: {
      ...project,
      page: { root: { ...project.page.root, children: [{ id: 'b', type: 'button', props: { text: '<b>&"', variant: 'btn-primary', size: 'btn-md', block: false, extra: '' }, children: [] }] } },
    },
    theme: 'light',
    js: '',
    bindings: {},
    css: '',
    runtime: '',
  })
  assert.match(html, /&lt;b&gt;&amp;&quot;/)
})

test('安全：脚本里的 U+2028 / U+2029 会转义，不会破坏页面', () => {
  const js = 'var a = "行分隔\u2028段落\u2029";'
  const html = buildHtml({ project, theme: 'light', js, bindings: {}, css: '', runtime: '' })
  assert.ok(html.includes('行分隔\\u2028段落\\u2029'))
  assert.doesNotMatch(html, /行分隔\u2028段落\u2029/)
})

test('安全：组件名称进入 JSON 名称表时也会转义 <', () => {
  const html = buildHtml({
    project: {
      ...project,
      page: {
        root: {
          ...project.page.root,
          name: '</script><script>alert(1)</script>',
          children: [],
        },
      },
    },
    theme: 'light',
    js: '',
    bindings: {},
    css: '',
    runtime: '',
  })
  assert.ok(html.includes('\\u003c/script>'))
  assert.doesNotMatch(html, /window\.__SIA_NAMES__ = JSON\.parse\("[^"]*<\/script>/)
})

test('安全：名称表用无原型对象，__proto__ 不会污染原型', () => {
  const names = collectNodeNames({ id: 'x', name: '__proto__', children: [] })
  assert.equal(Object.getPrototypeOf(names), null)
  assert.equal(names['__proto__'], 'x')
})

test('组件槽位：文本、卡片、表格输出 data-sia-slot', () => {
  const html = buildHtml({
    project: {
      ...project,
      page: {
        root: {
          id: 'root',
          type: 'container',
          name: '主容器',
          props: { direction: 'column', gap: 4, padding: 6, bg: 'bg-base-100', radius: 'rounded-box', extra: '' },
          children: [
            { id: 't', type: 'text', name: '文字', props: { text: '你好', size: 'text-base', align: 'text-left', color: 'text-base-content', muted: false, extra: '' }, children: [] },
            { id: 'c', type: 'card', name: '卡片', props: { title: '标题', body: '正文', bg: 'bg-base-100', radius: 'rounded-box', shadow: 'shadow-sm', bordered: true, extra: '' }, children: [] },
            { id: 'tb', type: 'table', name: '表格', props: { headers: '甲', rows: '乙', caption: '', zebra: true, size: '', extra: '' }, children: [] },
          ],
        },
      },
    },
    theme: 'light',
    js: '',
    bindings: {},
    css: '',
    runtime: '',
  })
  assert.match(html, /data-sia-slot="text"[^>]*>你好/)
  assert.match(html, /data-sia-slot="title">标题/)
  assert.match(html, /data-sia-slot="body">正文/)
  assert.match(html, /data-sia-slot="header">甲/)
  assert.match(html, /data-sia-slot="cell">乙/)
})
