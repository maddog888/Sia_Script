import test from 'node:test'
import assert from 'node:assert/strict'

// 极简 DOM/窗口桩：只覆盖拖拽用到的 API
const listeners = new Map()
const cardEl = {
  dataset: { siaId: 'card-form' },
  classList: { add() {}, remove() {} },
  parentElement: null,
}
const canvasEl = {
  classList: { add() {}, remove() {} },
  closest(selector) {
    if (selector === '.sia-canvas') return canvasEl
    if (selector === '[data-sia-id]') return cardEl
    return null
  },
}

globalThis.window = {
  addEventListener(type, handler) {
    if (!listeners.has(type)) listeners.set(type, [])
    listeners.get(type).push(handler)
  },
  removeEventListener(type, handler) {
    const list = listeners.get(type) || []
    const index = list.indexOf(handler)
    if (index >= 0) list.splice(index, 1)
  },
}
globalThis.document = {
  createElement: () => ({ innerHTML: '', content: { firstChild: null }, appendChild() {}, removeChild() {} }),
  createElementNS: () => ({ innerHTML: '', content: { firstChild: null }, appendChild() {}, removeChild() {} }),
  createTextNode: () => ({}),
  createComment: () => ({}),
  querySelector: () => null,
  elementFromPoint: () => canvasEl,
  querySelectorAll: () => [],
  body: { classList: { add() {}, remove() {} } },
}

const { addNode, compileResult, findNode, moveNodeInto, moveNodeSibling, project, renameNode } = await import('../src/designer/store.js')
const { beginPaletteDrag, dragState, wasJustDragging } = await import('../src/designer/usePaletteDrag.js')

function emit(type, event) {
  for (const handler of [...(listeners.get(type) || [])]) handler(event)
}

test('拖拽：从组件面板落到卡片容器', () => {
  const card = findNode('card-form')
  assert.ok(card, '示例项目里应有 card-form')
  const before = card.children.length

  beginPaletteDrag('button', '按钮', { button: 0, clientX: 0, clientY: 0 })
  emit('pointermove', { clientX: 120, clientY: 80, preventDefault() {} })
  assert.equal(dragState.active, true)
  assert.equal(dragState.overCanvas, true)
  emit('pointerup', { clientX: 120, clientY: 80 })

  assert.equal(card.children.length, before + 1)
  assert.equal(card.children[card.children.length - 1].type, 'button')
  assert.equal(dragState.active, false)
  assert.equal(wasJustDragging(), true)
})

test('拖拽：原地点击不会误加组件', async () => {
  // 上一个用例的落点会短暂抑制 click，等抑制窗口过去
  await new Promise((resolve) => setTimeout(resolve, 400))
  const card = findNode('card-form')
  const before = card.children.length
  beginPaletteDrag('text', '文本', { button: 0, clientX: 0, clientY: 0 })
  emit('pointerup', { clientX: 0, clientY: 0 })
  assert.equal(card.children.length, before)
  assert.equal(wasJustDragging(), false)
})

test('图层：同父级拖动排序', () => {
  const card = findNode('card-form')
  const first = card.children[0]
  const last = card.children[card.children.length - 1]
  assert.notEqual(first.id, last.id)
  assert.equal(moveNodeSibling(last.id, first.id, 'before'), true)
  assert.equal(card.children[0].id, last.id)
})

test('图层：拖入容器，并阻止拖进自己的子树', () => {
  const card = findNode('card-form')
  const badge = addNode('badge', 'root')
  assert.equal(moveNodeInto(badge.id, card.id), true)
  assert.equal(card.children[card.children.length - 1].id, badge.id)

  const inner = addNode('container', card.id)
  assert.equal(moveNodeInto(card.id, inner.id), false)
  assert.equal(moveNodeInto('card-form', 'input-name'), false)
  assert.equal(moveNodeSibling('root', 'card-form', 'before'), false)
})

test('组件名称：新增自动命名，重命名与已有名称自动避让', () => {
  assert.ok(project.page.root.name, '根节点应有名称')
  const created = addNode('input', 'root')
  assert.ok(created.name, '新增组件应有名称')

  assert.equal(renameNode(created.id, '邮箱框'), '邮箱框')
  assert.equal(findNode(created.id).name, '邮箱框')

  const duplicate = renameNode(created.id, '主容器')
  assert.equal(duplicate, '主容器2')
  assert.equal(findNode(created.id).name, '主容器2')
})

test('示例工程：新读/写语法可以编译', () => {
  assert.equal(compileResult.value.ok, true, compileResult.value.error?.message)
  assert.ok(compileResult.value.functions.includes('提交'))
})
