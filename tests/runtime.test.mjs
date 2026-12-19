import test from 'node:test'
import assert from 'node:assert/strict'
import { RUNTIME_SOURCE } from '../src/language/runtime.js'
import { compile } from '../src/language/compile.js'
import { FakeDocument, h } from './helpers/fakeDom.js'

/** 用极简 DOM 运行真实运行时源码，并注入组件类型表 */
function createRuntime(document, extras = {}) {
  const window = {
    __SIA_BINDINGS__: {},
    __SIA_NAMES__: {},
    __SIA_COMPONENTS__: {},
    ...extras,
  }
  const fn = new Function('window', 'document', 'console', 'setTimeout', 'clearTimeout', 'Promise', RUNTIME_SOURCE)
  fn(window, document, console, setTimeout, clearTimeout, Promise)
  return window
}

function types(map) {
  const out = {}
  for (const [id, type] of Object.entries(map)) out[id] = { type, name: '' }
  return out
}

test('读/写：输入框按编号和中文名称读取，写入后值更新', () => {
  const document = new FakeDocument()
  const input = h(document, 'input', { value: '小明' })
  const label = h(document, 'label', { 'data-sia-id': 'input-name' }, [input])
  document.append(label)
  const runtime = createRuntime(document, {
    __SIA_NAMES__: { 姓名框: 'input-name' },
    __SIA_COMPONENTS__: types({ 'input-name': 'input' }),
  })

  assert.equal(runtime['读值']('input-name'), '小明')
  assert.equal(runtime['读值']('姓名框'), '小明')
  runtime['写属性']('姓名框', '值', '小红')
  assert.equal(input.value, '小红')
  assert.throws(() => runtime['读值']('missing'), /找不到组件/)
})

test('读/写：勾选主值是选中，规范属性名可读写', () => {
  const document = new FakeDocument()
  const checkbox = h(document, 'input', { type: 'checkbox' })
  const label = h(document, 'label', { 'data-sia-id': 'check-1' }, [checkbox])
  document.append(label)
  const runtime = createRuntime(document, { __SIA_COMPONENTS__: types({ 'check-1': 'checkbox' }) })

  assert.equal(runtime['读值']('check-1'), false)
  runtime['写属性']('check-1', '选中', true)
  assert.equal(checkbox.checked, true)
  assert.equal(runtime['读属性']('check-1', '选中'), true)
})

test('读/写：标题文字、字体、颜色按中文标签读写', () => {
  const document = new FakeDocument()
  const heading = h(document, 'h2', {
    'data-sia-id': 'heading-title',
    'data-sia-slot': 'text',
    class: 'font-bold font-song text-2xl text-left text-base-content',
  })
  heading.textContent = '标题文字'
  document.append(heading)
  const runtime = createRuntime(document, { __SIA_COMPONENTS__: types({ 'heading-title': 'heading' }) })

  assert.equal(runtime['读值']('heading-title'), '标题文字')
  assert.equal(runtime['读属性']('heading-title', '字体'), '宋体')
  assert.equal(runtime['读属性']('heading-title', '颜色'), '默认')

  runtime['写属性']('heading-title', '颜色', '主色')
  assert.equal(runtime['读属性']('heading-title', '颜色'), '主色')
  assert.ok(heading.className.includes('text-primary'))

  runtime['写属性']('heading-title', '字', '新标题')
  assert.equal(heading.textContent, '新标题')
})

test('读/写：进度条、最大值与百分比标签', () => {
  const document = new FakeDocument()
  const progress = h(document, 'progress', {
    'data-sia-id': 'progress-1',
    'data-sia-slot': 'progress',
    value: 30,
    max: 100,
  })
  document.append(progress)
  const runtime = createRuntime(document, { __SIA_COMPONENTS__: types({ 'progress-1': 'progress' }) })

  assert.equal(runtime['读值']('progress-1'), 30)
  runtime['写属性']('progress-1', '进度', 80)
  assert.equal(progress.value, 80)
  assert.equal(runtime['读属性']('progress-1', '进度'), 80)

  runtime['写属性']('progress-1', '最大值', 200)
  assert.equal(progress.max, 200)
  runtime['写属性']('progress-1', '显示百分比', true)
  assert.equal(runtime['读属性']('progress-1', '显示百分比'), true)
  assert.ok(document.querySelector('[data-sia-slot="text"]').textContent.endsWith('%'))
})

test('读/写：标题级别替换标签并保留内容', () => {
  const document = new FakeDocument()
  const parent = h(document, 'div', {})
  const heading = h(document, 'h2', { 'data-sia-id': 'heading-1', 'data-sia-slot': 'text', class: 'font-bold' })
  heading.textContent = '标题'
  parent.appendChild(heading)
  document.append(parent)
  const runtime = createRuntime(document, { __SIA_COMPONENTS__: types({ 'heading-1': 'heading' }) })

  assert.equal(runtime['读属性']('heading-1', '级别'), '二级')
  runtime['写属性']('heading-1', '级别', '一级')
  const next = document.querySelector('[data-sia-id="heading-1"]')
  assert.equal(next.tagName, 'H1')
  assert.equal(next.textContent, '标题')
  assert.equal(runtime['读属性']('heading-1', '级别'), '一级')
})

test('读/写：表格、表头、行', () => {
  const document = new FakeDocument()
  const table = h(document, 'table', { 'data-sia-id': 'table-1', 'data-sia-slot': 'table' })
  const thead = h(document, 'thead', {}, [h(document, 'tr', {}, [h(document, 'th', {}, []), h(document, 'th', {}, [])])])
  const tbody = h(document, 'tbody', {}, [h(document, 'tr', {}, [h(document, 'td', {}, []), h(document, 'td', {}, [])])])
  thead.querySelectorAll('th')[0].textContent = '姓名'
  thead.querySelectorAll('th')[1].textContent = '年龄'
  tbody.querySelectorAll('td')[0].textContent = '张三'
  tbody.querySelectorAll('td')[1].textContent = '18'
  table.appendChild(thead)
  table.appendChild(tbody)
  const wrap = h(document, 'div', { 'data-sia-id': 'table-wrap' }, [table])
  document.append(wrap)
  const runtime = createRuntime(document, { __SIA_COMPONENTS__: types({ 'table-wrap': 'table' }) })

  assert.deepEqual(runtime['读值']('table-wrap'), [['姓名', '年龄'], ['张三', '18']])
  runtime['写属性']('table-wrap', '表头', ['名称', '数量'])
  runtime['写属性']('table-wrap', '行', [['甲', '1'], ['乙', '2']])
  assert.deepEqual(runtime['读属性']('table-wrap', '表头'), ['名称', '数量'])
  assert.deepEqual(runtime['读属性']('table-wrap', '行'), [['甲', '1'], ['乙', '2']])
})

test('读/写：下拉选项、图片、圆点', () => {
  const document = new FakeDocument()
  const select = h(document, 'select', { 'data-sia-id': 'select-1', 'data-sia-slot': 'value' }, [
    h(document, 'option', { value: '甲' }),
    h(document, 'option', { value: '乙' }),
  ])
  const selectLabel = h(document, 'label', { 'data-sia-id': 'select-wrap' }, [select])
  const image = h(document, 'img', { 'data-sia-id': 'img-1', 'data-sia-slot': 'image', src: 'a.png' })
  const badge = h(document, 'span', { 'data-sia-id': 'badge-1' }, [h(document, 'span', { 'data-sia-slot': 'text' })])
  document.append(selectLabel)
  document.append(image)
  document.append(badge)
  const runtime = createRuntime(document, {
    __SIA_COMPONENTS__: types({ 'select-wrap': 'select', 'img-1': 'image', 'badge-1': 'badge' }),
  })

  runtime['写属性']('select-wrap', '选项', ['子', '丑'])
  assert.deepEqual(runtime['读属性']('select-wrap', '选项'), ['子', '丑'])
  runtime['写属性']('select-wrap', '选中项', 1)
  assert.equal(runtime['读属性']('select-wrap', '选中项'), 1)

  runtime['写属性']('img-1', '地址', 'b.png')
  assert.equal(runtime['读值']('img-1'), 'b.png')
  runtime['写属性']('img-1', '懒加载', true)
  assert.equal(image.getAttribute('loading'), 'lazy')

  runtime['写属性']('badge-1', '圆点', true)
  assert.equal(document.querySelector('[data-sia-dot]') !== null, true)
  runtime['写属性']('badge-1', '圆点', false)
  assert.equal(document.querySelector('[data-sia-dot]'), null)
})

test('读/写：容器布局、边框与像素间距', () => {
  const document = new FakeDocument()
  const container = h(document, 'div', {
    'data-sia-id': 'box-1',
    class: 'flex flex-col bg-base-100 rounded-box',
  })
  document.append(container)
  const runtime = createRuntime(document, { __SIA_COMPONENTS__: types({ 'box-1': 'container' }) })

  runtime['写属性']('box-1', '方向', '横向')
  assert.equal(runtime['读属性']('box-1', '方向'), '横向')
  assert.ok(container.className.includes('flex-row'))

  runtime['写属性']('box-1', '间距', 16)
  assert.equal(runtime['读属性']('box-1', '间距'), 16)

  runtime['写属性']('box-1', '边框', true)
  assert.equal(runtime['读属性']('box-1', '边框'), true)
  runtime['写属性']('box-1', '边框', false)
  assert.equal(runtime['读属性']('box-1', '边框'), false)
})

test('读/写 + 编译产物：点击后按名称读写并更新结果文字', () => {
  const document = new FakeDocument()
  const input = h(document, 'input', { value: '' })
  const label = h(document, 'label', { 'data-sia-id': 'input-name' }, [input])
  const button = h(document, 'button', { 'data-sia-id': 'btn-submit' })
  const result = h(document, 'p', { 'data-sia-id': 'text-result', 'data-sia-slot': 'text' })
  document.append(label)
  document.append(button)
  document.append(result)

  const runtime = createRuntime(document, {
    __SIA_BINDINGS__: { 'btn-submit': { 点击: '提交' } },
    __SIA_NAMES__: { 姓名框: 'input-name', 结果文字: 'text-result' },
    __SIA_COMPONENTS__: types({ 'input-name': 'input', 'btn-submit': 'button', 'text-result': 'text' }),
  })

  const { ok, js, error } = compile(`术 提交() {
  布 名 = 读("姓名框")；
  写("结果文字")@字("你好，" + 名 + "！")；
}`)
  assert.equal(ok, true, error?.message)

  const runCompiled = new Function('读值', '读属性', '写属性', js)
  runCompiled(runtime['读值'], runtime['读属性'], runtime['写属性'])
  runtime['SiaProgram'] = globalThis.SiaProgram
  try {
    input.value = '小明'
    button.click()
    assert.equal(result.textContent, '你好，小明！')
  } finally {
    delete globalThis.SiaProgram
  }
})

test('读/写 + 异步术：等原生读取并写回文字', async () => {
  const document = new FakeDocument()
  const result = h(document, 'p', { 'data-sia-id': 'text-result', 'data-sia-slot': 'text' })
  document.append(result)
  const runtime = createRuntime(document, {
    __SIA_NAMES__: { 结果文字: 'text-result' },
    __SIA_COMPONENTS__: types({ 'text-result': 'text' }),
    SiaAPI: {
      call(method) {
        if (method === 'fs.readFile') return Promise.resolve('文件内容')
        return Promise.reject(new Error('未知接口'))
      },
    },
  })

  const { ok, js, error } = compile(`异步术 读取() {
  试 {
    布 文本 = 等 文件@读文本("a.txt")；
    写("结果文字")@字(文本)；
  } 捕 (错误) {
    写("结果文字")@字("失败：" + 错误)；
  }
}`)
  assert.equal(ok, true, error?.message)

  const runCompiled = new Function('文件', '读值', '读属性', '写属性', js)
  runCompiled(runtime['文件'], runtime['读值'], runtime['读属性'], runtime['写属性'])
  runtime['SiaProgram'] = globalThis.SiaProgram
  try {
    await runtime['SiaProgram']['读取']()
    assert.equal(result.textContent, '文件内容')
  } finally {
    delete globalThis.SiaProgram
  }
})

test('原生 API 与工具函数仍然可用', async () => {
  const document = new FakeDocument()
  const alerts = []
  let promptResult = ''
  const runtime = createRuntime(document, {
    alert(message) { alerts.push(message) },
    prompt(message, fallback) { promptResult = `${message}:${fallback}`; return '名字' },
    SiaAPI: {
      call(method) {
        if (method === 'info.appPath') return Promise.resolve('C:/App')
        if (method === 'fs.readFile') return Promise.resolve('内容')
        if (method === 'fs.exists') return Promise.resolve({ exists: true })
        if (method === 'fs.writeFile') return Promise.reject({ code: 'TIMEOUT', message: 'SiaAPI timeout' })
        if (method === 'dialog.selectFolder') return Promise.reject({ code: 'CANCELLED' })
        return Promise.reject(new Error('未知接口'))
      },
    },
  })

  assert.equal(await runtime['应用']['目录'](), 'C:/App')
  assert.equal(runtime['取应用目录'], undefined)
  assert.equal(await runtime['文件']['读文本']('a.txt'), '内容')
  assert.equal(await runtime['文件']['存在']('a.txt'), true)
  assert.equal(await runtime['文件']['写文本']('a.txt', '内容'), true)
  assert.equal(await runtime['对话框']['选文件夹'](), null)
  assert.equal(runtime['取长度']('你好'), 2)
  assert.deepEqual(runtime['列']('甲', '乙'), ['甲', '乙'])
  runtime['宣']('你好')
  assert.deepEqual(alerts, ['你好'])
  assert.equal(runtime['问']('请问', '默认'), '名字')
  assert.equal(promptResult, '请问:默认')
})

test('读/写：栅格列数、留白高度、按钮图标与可见/禁用', () => {
  const document = new FakeDocument()
  const grid = h(document, 'div', { 'data-sia-id': 'grid-1', class: 'grid' })
  const spacer = h(document, 'div', { 'data-sia-id': 'spacer-1', class: 'w-full' })
  const text = h(document, 'span', { 'data-sia-slot': 'text' })
  text.textContent = '按钮'
  const button = h(document, 'button', { 'data-sia-id': 'btn-1' }, [text])
  const image = h(document, 'img', { 'data-sia-id': 'img-2', 'data-sia-slot': 'image' })
  document.append(grid)
  document.append(spacer)
  document.append(button)
  document.append(image)
  const runtime = createRuntime(document, {
    __SIA_COMPONENTS__: types({ 'grid-1': 'grid', 'spacer-1': 'spacer', 'btn-1': 'button', 'img-2': 'image' }),
  })

  runtime['写属性']('grid-1', '列数', 3)
  assert.equal(runtime['读属性']('grid-1', '列数'), 3)

  runtime['写属性']('spacer-1', '高度', 40)
  assert.equal(runtime['读属性']('spacer-1', '高度'), 40)
  runtime['写属性']('spacer-1', '模式', '撑满剩余空间')
  runtime['写属性']('spacer-1', '高度', 24)
  assert.equal(runtime['读属性']('spacer-1', '模式'), '撑满剩余空间')
  assert.ok(spacer.className.includes('flex-1'))
  assert.equal(spacer.style.getPropertyValue('min-height'), '24px')

  runtime['写属性']('btn-1', '图标', '＋')
  assert.equal(runtime['读属性']('btn-1', '图标'), '＋')
  runtime['写属性']('btn-1', '可见', false)
  assert.equal(runtime['读属性']('btn-1', '可见'), false)
  runtime['写属性']('btn-1', '禁用', true)
  assert.equal(runtime['读属性']('btn-1', '禁用'), true)

  runtime['写属性']('img-2', '高度', 120)
  assert.equal(runtime['读属性']('img-2', '高度'), 120)
})

test('安全：文字只当文本，图片地址拒绝 javascript:', () => {
  const document = new FakeDocument()
  const text = h(document, 'p', { 'data-sia-id': 'text-1', 'data-sia-slot': 'text' })
  const image = h(document, 'img', { 'data-sia-id': 'img-1', 'data-sia-slot': 'image' })
  document.append(text)
  document.append(image)
  const runtime = createRuntime(document, {
    __SIA_COMPONENTS__: types({ 'text-1': 'text', 'img-1': 'image' }),
  })

  runtime['写属性']('text-1', '字', '<img src=x onerror=alert(1)>')
  assert.equal(text.textContent, '<img src=x onerror=alert(1)>')
  assert.equal(text.children.length, 0)
  assert.throws(() => runtime['写属性']('img-1', '地址', 'javascript:alert(1)'), /不安全的地址/)
})

test('错误提示：未知属性、无主值、非法枚举值', () => {
  const document = new FakeDocument()
  const input = h(document, 'input', { 'data-sia-id': 'input-1' })
  const label = h(document, 'label', { 'data-sia-id': 'input-wrap' }, [input])
  const box = h(document, 'div', { 'data-sia-id': 'box-1' })
  document.append(label)
  document.append(box)
  const runtime = createRuntime(document, {
    __SIA_COMPONENTS__: types({ 'input-wrap': 'input', 'box-1': 'container' }),
  })

  assert.throws(() => runtime['读属性']('input-wrap', '字体'), /没有属性「字体」/)
  assert.throws(() => runtime['读值']('box-1'), /没有主值/)
  assert.throws(() => runtime['写属性']('input-wrap', '类型', '不存在'), /属性值不支持/)
})
