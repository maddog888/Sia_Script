/**
 * 极简 DOM 桩：只实现运行时和测试实际用到的接口。
 * 目的不是替代浏览器，而是让「编译产物 + 运行时」能在 Node 里真实跑一遍，
 * 覆盖名称查找、文本槽、表格、属性、安全过滤等逻辑。
 */

let uid = 0

function matchesSimple(el, selector) {
  const text = selector.trim()
  if (!text) return false
  if (text === '*') return true
  const attrMatch = /^\[([a-z0-9-]+)(?:="([^"]*)")?\]$/.exec(text)
  if (attrMatch) {
    const value = el.getAttribute(attrMatch[1])
    return attrMatch[2] === undefined ? value !== null : value === attrMatch[2]
  }
  const tagAttr = /^([a-z0-9-]+)\[([a-z0-9-]+)(?:="([^"]*)")?\]$/.exec(text)
  if (tagAttr) {
    if (el.tagName !== tagAttr[1].toUpperCase()) return false
    const value = el.getAttribute(tagAttr[2])
    return tagAttr[3] === undefined ? value !== null : value === tagAttr[3]
  }
  return el.tagName === text.toUpperCase()
}

function matchesChain(el, chain) {
  const parts = chain.trim().split(/\s+/)
  if (!matchesSimple(el, parts[parts.length - 1])) return false
  let index = parts.length - 2
  let node = el.parentElement
  while (index >= 0 && node) {
    if (matchesSimple(node, parts[index])) index -= 1
    node = node.parentElement
  }
  return index < 0
}

function collectDescendants(el, out = []) {
  for (const child of el.children) {
    out.push(child)
    collectDescendants(child, out)
  }
  return out
}

export class FakeElement {
  constructor(tagName, document) {
    this.tagName = String(tagName).toUpperCase()
    this.ownerDocument = document
    this.attributes = new Map()
    this.children = []
    this.parentElement = null
    this.style = {
      display: '',
      values: new Map(),
      setProperty(name, value) {
        this.values.set(String(name), String(value))
      },
      getPropertyValue(name) {
        return this.values.get(String(name)) || ''
      },
    }
    this.classList = {
      add: (...names) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean))
        for (const name of names) set.add(String(name))
        this.className = [...set].join(' ')
      },
      remove: (...names) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean))
        for (const name of names) set.delete(String(name))
        this.className = [...set].join(' ')
      },
      contains: (name) => this.className.split(/\s+/).includes(String(name)),
    }
    this.className = ''
    this._text = ''
    this.value = ''
    this.checked = false
    this.disabled = false
    this.hidden = false
    this.selectedIndex = 0
    this.max = 100
    this.listeners = new Map()
    this._id = `fake-${++uid}`
  }

  get id() {
    return this._id
  }

  get dataset() {
    const out = {}
    for (const [key, value] of this.attributes) {
      if (key.startsWith('data-')) out[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value
    }
    return out
  }

  get firstChild() {
    return this.children[0] || null
  }

  get options() {
    return this.children.filter((child) => child.tagName === 'OPTION')
  }

  get textContent() {
    if (this.children.length) {
      return this.children.map((child) => child.textContent).join('')
    }
    return this._text
  }

  set textContent(value) {
    this.children = []
    this._text = String(value ?? '')
  }

  setAttribute(name, value) {
    const key = String(name)
    this.attributes.set(key, String(value))
    if (key === 'class') this.className = String(value)
    if (key === 'value') this.value = String(value)
    if (key === 'checked') this.checked = true
    if (key === 'disabled') this.disabled = true
  }

  getAttribute(name) {
    const key = String(name)
    if (key === 'class') return this.className || null
    if (key === 'value') return this.value
    return this.attributes.has(key) ? this.attributes.get(key) : null
  }

  getAttributeNames() {
    const names = [...this.attributes.keys()]
    if (this.className && !names.includes('class')) names.push('class')
    return names
  }

  removeAttribute(name) {
    const key = String(name)
    this.attributes.delete(key)
    if (key === 'checked') this.checked = false
    if (key === 'disabled') this.disabled = false
    if (key === 'value') this.value = ''
  }

  hasAttribute(name) {
    return this.getAttribute(name) !== null
  }

  appendChild(child) {
    child.parentElement = this
    this.children.push(child)
    return child
  }

  insertBefore(child, before) {
    if (!before) return this.appendChild(child)
    const index = this.children.indexOf(before)
    if (index < 0) return this.appendChild(child)
    child.parentElement = this
    this.children.splice(index, 0, child)
    return child
  }

  replaceChild(next, old) {
    const index = this.children.indexOf(old)
    if (index < 0) return old
    next.parentElement = this
    old.parentElement = null
    this.children.splice(index, 1, next)
    return old
  }

  removeChild(child) {
    const index = this.children.indexOf(child)
    if (index >= 0) this.children.splice(index, 1)
    child.parentElement = null
    return child
  }

  addEventListener(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, [])
    this.listeners.get(type).push(handler)
  }

  dispatch(type, event = {}) {
    for (const handler of this.listeners.get(type) || []) handler(event)
  }

  click() {
    this.dispatch('click', { type: 'click', target: this })
  }

  focus() {
    if (this.ownerDocument) this.ownerDocument.activeElement = this
  }

  contains(other) {
    if (!other) return false
    let node = other
    while (node) {
      if (node === this) return true
      node = node.parentElement
    }
    return false
  }

  querySelectorAll(selector) {
    return collectDescendants(this).filter((el) => matchesChain(el, selector))
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null
  }
}

export class FakeDocument {
  constructor() {
    this.readyState = 'complete'
    this.activeElement = null
    this.roots = []
    this.body = new FakeElement('body', this)
    this.listeners = new Map()
  }

  createElement(tagName) {
    return new FakeElement(tagName, this)
  }

  append(child) {
    this.roots.push(child)
    child.parentElement = this.body
    this.body.children.push(child)
    return child
  }

  querySelectorAll(selector) {
    if (this.body.children.length) return this.body.querySelectorAll(selector)
    const out = []
    for (const root of this.roots) {
      if (matchesChain(root, selector)) out.push(root)
      out.push(...root.querySelectorAll(selector))
    }
    return out
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null
  }

  addEventListener(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, [])
    this.listeners.get(type).push(handler)
  }
}

/** 快捷创建元素并挂到 document 上 */
export function h(document, tagName, attributes = {}, children = []) {
  const el = document.createElement(tagName)
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'text') el.textContent = value
    else if (name === 'value') el.value = value
    else if (name === 'checked') el.checked = !!value
    else if (name === 'selectedIndex') el.selectedIndex = value
    else if (name === 'max') el.max = value
    else el.setAttribute(name, value)
  }
  for (const child of children) el.appendChild(child)
  return el
}
