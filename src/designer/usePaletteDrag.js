import { reactive } from 'vue'
import { acceptsChildren, addNode, findNode, notify, project, ui } from './store.js'

/**
 * 组件面板 → 画布的拖拽。
 * 不用 HTML5 drag&drop（在部分 WebView 里 dataTransfer 不可靠），
 * 改用 Pointer 事件 + elementFromPoint，鼠标/触控板/触屏都能用。
 */
export const dragState = reactive({
  active: false,
  type: '',
  label: '',
  x: 0,
  y: 0,
  overCanvas: false,
  targetId: null,
})

let pending = null
let startX = 0
let startY = 0
let moved = false
let lastEnd = 0

export function beginPaletteDrag(type, label, event) {
  if (event.button !== undefined && event.button !== 0) return
  pending = { type, label }
  startX = event.clientX
  startY = event.clientY
  moved = false
  window.addEventListener('pointermove', onMove, { passive: false })
  window.addEventListener('pointerup', onUp, true)
  window.addEventListener('pointercancel', onCancel, true)
  window.addEventListener('blur', onCancel)
}

/** 拖拽结束后的 click 不应该再触发“点击添加” */
export function wasJustDragging() {
  return Date.now() - lastEnd < 350
}

function activate(event) {
  moved = true
  dragState.active = true
  dragState.type = pending.type
  dragState.label = pending.label
  dragState.x = event.clientX
  dragState.y = event.clientY
  document.body.classList.add('sia-dragging')
}

function clearHighlight() {
  document.querySelectorAll('.sia-drop-target').forEach((node) => node.classList.remove('sia-drop-target'))
}

function highlight(nodeEl) {
  clearHighlight()
  if (!nodeEl) return
  let target = nodeEl
  const node = findNode(target.dataset.siaId)
  if (node && !acceptsChildren(node.type)) {
    target = target.parentElement?.closest?.('[data-sia-id]')
  }
  target?.classList.add('sia-drop-target')
}

function onMove(event) {
  if (!pending) return
  if (!moved) {
    if (Math.hypot(event.clientX - startX, event.clientY - startY) < 5) return
    activate(event)
  }
  event.preventDefault()
  dragState.x = event.clientX
  dragState.y = event.clientY

  const element = document.elementFromPoint(event.clientX, event.clientY)
  const inCanvas = !!element?.closest?.('.sia-canvas')
  dragState.overCanvas = inCanvas
  dragState.targetId = element?.closest?.('[data-sia-id]')?.dataset?.siaId || null

  highlight(inCanvas ? element.closest('[data-sia-id]') : null)
}

function finish() {
  clearHighlight()
  dragState.active = false
  dragState.overCanvas = false
  dragState.targetId = null
  pending = null
  moved = false
  document.body.classList.remove('sia-dragging')
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp, true)
  window.removeEventListener('pointercancel', onCancel, true)
  window.removeEventListener('blur', onCancel)
}

function onUp(event) {
  const type = pending?.type
  const dropped = moved
  const element = document.elementFromPoint(event.clientX, event.clientY)
  finish()
  if (!dropped || !type) return
  lastEnd = Date.now()

  const canvas = element?.closest?.('.sia-canvas')
  if (canvas) {
    const nodeEl = element.closest('[data-sia-id]')
    addNode(type, nodeEl?.dataset?.siaId || null)
    return
  }
  // 拖到逻辑编辑区也接受：落到画布根节点，并切回设计视图
  if (element?.closest?.('main')) {
    addNode(type, project.page.root.id)
    ui.mode = 'design'
    notify('已添加到画布', 'success')
  }
}

function onCancel() {
  const dropped = moved
  finish()
  if (dropped) lastEnd = Date.now()
}
