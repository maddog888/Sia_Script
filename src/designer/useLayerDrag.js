import { reactive } from 'vue'
import { acceptsChildren, containsNode, findNode, moveNodeInto, moveNodeSibling, project } from './store.js'

/**
 * 图层树内部拖拽：上下移动、拖进容器。
 * 与组件面板一致，使用 Pointer 事件，不依赖 HTML5 drag&drop。
 */
export const layerDrag = reactive({
  active: false,
  id: '',
  label: '',
  x: 0,
  y: 0,
  targetId: '',
  position: '',
})

let pending = null
let startX = 0
let startY = 0
let moved = false

export function beginLayerDrag(id, label, event) {
  if (event.button !== undefined && event.button !== 0) return
  if (!id || id === project.page.root.id) return
  if (event.target?.closest?.('button')) return
  pending = { id, label }
  startX = event.clientX
  startY = event.clientY
  moved = false
  window.addEventListener('pointermove', onMove, { passive: false })
  window.addEventListener('pointerup', onUp, true)
  window.addEventListener('pointercancel', onCancel, true)
  window.addEventListener('blur', onCancel)
}

function activate(event) {
  moved = true
  layerDrag.active = true
  layerDrag.id = pending.id
  layerDrag.label = pending.label
  layerDrag.x = event.clientX
  layerDrag.y = event.clientY
  document.body.classList.add('sia-dragging')
}

function clearMarks() {
  document
    .querySelectorAll('.layer-drop-before, .layer-drop-after, .layer-drop-inside')
    .forEach((node) => node.classList.remove('layer-drop-before', 'layer-drop-after', 'layer-drop-inside'))
}

function setTarget(row, position, node) {
  clearMarks()
  layerDrag.targetId = node.id
  layerDrag.position = position
  row.classList.add(`layer-drop-${position}`)
}

function clearTarget() {
  clearMarks()
  layerDrag.targetId = ''
  layerDrag.position = ''
}

function onMove(event) {
  if (!pending) return
  if (!moved) {
    if (Math.hypot(event.clientX - startX, event.clientY - startY) < 5) return
    activate(event)
  }
  event.preventDefault()
  layerDrag.x = event.clientX
  layerDrag.y = event.clientY

  const element = document.elementFromPoint(event.clientX, event.clientY)
  const row = element?.closest?.('[data-layer-id]')
  if (!row) {
    clearTarget()
    return
  }
  const targetId = row.dataset.layerId
  if (!targetId || targetId === pending.id || containsNode(pending.id, targetId)) {
    clearTarget()
    return
  }
  const node = findNode(targetId)
  if (!node) {
    clearTarget()
    return
  }

  const rect = row.getBoundingClientRect()
  const ratio = rect.height ? (event.clientY - rect.top) / rect.height : 0.5
  let position = ratio < 0.3 ? 'before' : ratio > 0.7 ? 'after' : 'inside'
  if (position === 'inside' && !acceptsChildren(node.type)) {
    position = ratio < 0.5 ? 'before' : 'after'
  }
  setTarget(row, position, node)
}

function finish() {
  clearMarks()
  layerDrag.active = false
  layerDrag.targetId = ''
  layerDrag.position = ''
  pending = null
  moved = false
  document.body.classList.remove('sia-dragging')
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp, true)
  window.removeEventListener('pointercancel', onCancel, true)
  window.removeEventListener('blur', onCancel)
}

function onUp() {
  if (!moved || !pending) {
    finish()
    return
  }
  const { id } = pending
  const targetId = layerDrag.targetId
  const position = layerDrag.position
  finish()
  if (!targetId) return
  if (position === 'inside') moveNodeInto(id, targetId)
  else moveNodeSibling(id, targetId, position)
}

function onCancel() {
  finish()
}
