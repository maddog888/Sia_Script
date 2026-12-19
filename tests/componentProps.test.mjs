import test from 'node:test'
import assert from 'node:assert/strict'
import { SPECS } from '../src/designer/specs.js'
import {
  COMPONENT_PROPS,
  PROPERTY_WORDS,
  primaryProperty,
  propertyNames,
  resolveProperty,
} from '../src/language/componentProps.js'

const KINDS = new Set([
  'value', 'slot', 'attr', 'enumAttr', 'numberAttr', 'boolAttr', 'checked',
  'classGroup', 'boolClass', 'stylePx', 'gridColumns', 'spacerHeight', 'tag',
  'table', 'tableHeaders', 'tableRows', 'options', 'selectedIndex',
  'dot', 'progress', 'progressMax', 'progressLabel', 'image',
  'visible', 'disabled', 'icon', 'attrToggle',
])

test('组件属性配置：覆盖全部 19 个组件', () => {
  assert.equal(Object.keys(COMPONENT_PROPS).length, 19)
  for (const type of Object.keys(SPECS)) {
    assert.ok(COMPONENT_PROPS[type], `${type} 缺少属性配置`)
    const spec = COMPONENT_PROPS[type]
    assert.ok(spec.primary === null || typeof spec.primary === 'string', `${type} primary 非法`)
    if (spec.primary) {
      assert.ok(spec.props[spec.primary], `${type} 的主值 ${spec.primary} 不在属性表里`)
    }
    assert.ok(Object.keys(spec.props).length > 0, `${type} 没有属性`)
  }
})

test('组件属性配置：每个描述符类型合法，属性名不重复', () => {
  for (const [type, spec] of Object.entries(COMPONENT_PROPS)) {
    const seen = new Set()
    for (const [name, def] of Object.entries(spec.props)) {
      assert.ok(KINDS.has(def.kind), `${type}.${name} 的 kind 非法：${def.kind}`)
      assert.equal(seen.has(name), false, `${type} 属性重复：${name}`)
      seen.add(name)
      assert.equal(def.aliases, undefined, `${type}.${name} 不应再有 aliases`)
      if (def.kind === 'classGroup') {
        assert.ok(def.values && Object.keys(def.values).length, `${type}.${name} 缺少 values`)
      }
      if (def.kind === 'slot') {
        assert.ok(def.slot, `${type}.${name} 缺少 slot`)
      }
    }
  }
})

test('组件属性配置：只解析规范属性名', () => {
  assert.equal(primaryProperty('input'), '值')
  assert.equal(primaryProperty('container'), null)
  assert.equal(resolveProperty('input', '文本'), '')
  assert.equal(resolveProperty('input', '值'), '值')
  assert.equal(resolveProperty('input', '当前值'), '')
  assert.equal(resolveProperty('heading', '文本'), '')
  assert.equal(resolveProperty('heading', '字体'), '字体')
  assert.ok(propertyNames('input').includes('值'))
  for (const name of PROPERTY_WORDS) {
    assert.equal(typeof name, 'string')
  }
})
