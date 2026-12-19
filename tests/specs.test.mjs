import test from 'node:test'
import assert from 'node:assert/strict'
import { h } from 'vue'
import {
  SPECS,
  createNode,
  defaultProps,
  normalizeNode,
  normalizeProps,
} from '../src/designer/specs.js'

const FIELD_TYPES = new Set(['text', 'textarea', 'number', 'range', 'select', 'switch'])

test('组件规格：19 个组件都有默认属性、字段、事件与两套渲染', () => {
  assert.equal(Object.keys(SPECS).length, 19)
  for (const [type, spec] of Object.entries(SPECS)) {
    assert.ok(spec.label, `${type} 缺少 label`)
    assert.ok(spec.icon, `${type} 缺少 icon`)
    assert.ok(spec.defaults && typeof spec.defaults === 'object', `${type} 缺少 defaults`)
    assert.ok(Array.isArray(spec.fields) && spec.fields.length, `${type} 缺少 fields`)
    assert.ok(Array.isArray(spec.events) && spec.events.length, `${type} 缺少 events`)
    assert.equal(typeof spec.render, 'function', `${type} 缺少 render`)
    assert.equal(typeof spec.toHtml, 'function', `${type} 缺少 toHtml`)

    const fieldKeys = spec.fields.map((field) => field.key)
    assert.equal(new Set(fieldKeys).size, fieldKeys.length, `${type} 有重复字段`)
    for (const field of spec.fields) {
      assert.ok(FIELD_TYPES.has(field.type), `${type}.${field.key} 字段类型非法`)
      assert.ok(field.label, `${type}.${field.key} 缺少 label`)
      if (field.type === 'select') {
        assert.ok(Array.isArray(field.options) && field.options.length, `${type}.${field.key} 缺少选项`)
      }
    }
    for (const key of Object.keys(spec.defaults)) {
      assert.ok(fieldKeys.includes(key), `${type}.${key} 有默认值但属性面板没有字段`)
    }
  }
})

test('组件规格：每个组件的默认渲染都带 id 且没有 undefined / NaN', () => {
  for (const [type, spec] of Object.entries(SPECS)) {
    const node = createNode(type)
    const html = spec.toHtml(node, '')
    assert.equal(typeof html, 'string')
    assert.match(html, /data-sia-id="[^"]+"/, `${type} 缺少 data-sia-id`)
    assert.equal((html.match(/data-sia-id/g) || []).length, 1, `${type} 有重复 data-sia-id`)
    assert.doesNotMatch(html, /undefined|NaN/, `${type} 渲染出了 undefined / NaN`)
    assert.ok(!html.includes('style=""'), `${type} 输出了空 style`)
  }
})

test('画布渲染：每个组件根节点也带 data-sia-id（供拖拽命中）', () => {
  for (const [type, spec] of Object.entries(SPECS)) {
    const node = createNode(type)
    const vnode = spec.render(h, node, [], { isDesign: false })
    assert.equal(vnode?.props?.['data-sia-id'], node.id, `${type} 画布缺少 data-sia-id`)
  }
})

test('组件属性：缺失字段补默认值，多余字段被丢弃', () => {
  const props = normalizeProps('input', { label: '邮箱', type: 'email', removedField: '未知字段' })
  assert.equal(props.label, '邮箱')
  assert.equal(props.type, 'email')
  assert.equal(props.size, 'input-md')
  assert.equal(props.hint, '')
  assert.equal(props.extra, '')
  assert.equal('removedField' in props, false)
})

test('组件树：递归归一化并丢弃未知组件', () => {
  const root = normalizeNode({
    id: 'root',
    type: 'container',
    props: { direction: 'row', removed: 1 },
    children: [
      { id: 'badge-1', type: 'badge', props: { kind: 'badge-success' } },
      { id: 'unknown-1', type: 'not-exist', props: {} },
    ],
  })
  assert.equal(root.props.direction, 'row')
  assert.equal(root.props.gap, 4)
  assert.equal('removed' in root.props, false)
  assert.equal(root.children.length, 1)
  assert.equal(root.children[0].props.kind, 'badge-success')
  assert.equal(root.children[0].props.variant, '')
})

test('组件名称：缺失时自动生成，重名自动加序号', () => {
  const root = normalizeNode({
    id: 'root',
    type: 'container',
    children: [
      { id: 'a', type: 'input' },
      { id: 'b', type: 'input', name: '输入框' },
      { id: 'c', type: 'input', name: '姓名框' },
      { id: 'd', type: 'input', name: '姓名框' },
    ],
  })
  assert.equal(root.name, '容器')
  assert.deepEqual(root.children.map((child) => child.name), ['输入框', '输入框2', '姓名框', '姓名框2'])
})

test('安全：图片地址里的 javascript: 不会进入导出 HTML', () => {
  const image = createNode('image')
  image.props = { ...image.props, src: 'javascript:alert(1)' }
  const html = SPECS.image.toHtml(image)
  assert.doesNotMatch(html, /javascript:/)
  assert.match(html, /data:image\/svg\+xml/)
})

test('默认属性：包含 extra，且重置后与新建一致', () => {
  const props = defaultProps('button')
  assert.equal(props.extra, '')
  assert.equal(props.size, 'btn-md')
  assert.deepEqual(createNode('button').props, props)
})

test('表单组件：类型、必填、说明与默认选中会进入导出 HTML', () => {
  const input = createNode('input')
  input.id = 'input-email'
  input.props = {
    ...input.props,
    label: '邮箱',
    type: 'email',
    placeholder: 'you@example.com',
    value: 'a@b.c',
    name: 'email',
    required: true,
    hint: '用于登录',
  }
  const inputHtml = SPECS.input.toHtml(input)
  assert.match(inputHtml, /type="email"/)
  assert.match(inputHtml, /name="email"/)
  assert.match(inputHtml, /required/)
  assert.match(inputHtml, /用于登录/)

  const select = createNode('select')
  select.props = { ...select.props, options: '甲, 乙', value: '乙' }
  const selectHtml = SPECS.select.toHtml(select)
  assert.match(selectHtml, /<option value="乙" selected>乙<\/option>/)
})

test('不同组件：只声明各自真正能触发的事件', () => {
  assert.deepEqual(SPECS.button.events, ['点击', '双击'])
  assert.ok(SPECS.input.events.includes('输入'))
  assert.ok(SPECS.input.events.includes('回车'))
  assert.ok(SPECS.select.events.includes('改变'))
  assert.ok(!SPECS.select.events.includes('输入'))
  assert.ok(!SPECS.heading.events.includes('提交'))
})

test('特殊属性：图片与进度条的 HTML 与属性一致', () => {
  const image = createNode('image')
  image.props = { ...image.props, src: 'a.png', lazy: true, height: 120, fit: 'object-contain' }
  const imageHtml = SPECS.image.toHtml(image)
  assert.match(imageHtml, /loading="lazy"/)
  assert.doesNotMatch(imageHtml, /loading(?![=])/)
  assert.match(imageHtml, /height:120px/)
  assert.match(imageHtml, /object-contain/)

  const progress = createNode('progress')
  progress.props = { ...progress.props, value: 180, max: 100, showLabel: true }
  const progressHtml = SPECS.progress.toHtml(progress)
  assert.match(progressHtml, /value="100"/)
  assert.match(progressHtml, /100%/)
})
