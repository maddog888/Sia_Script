/**
 * 项目内的 SiaAPI 封装，不是宿主注入的 Sia/Resources/sia.js。
 *
 * 宿主会在页面载入后自动注入 window.SiaAPI（Windows WebView2 / macOS WKWebView
 * 共用同一份协议）。这里只负责调用、超时、取消、错误和跨平台路径。
 */
const DEFAULT_TIMEOUT = 15000

export function isSia() {
  return typeof window !== 'undefined' && !!window.SiaAPI && typeof window.SiaAPI.call === 'function'
}

export function siaModeLabel() {
  return isSia() ? 'Sia 环境' : '浏览器模式'
}

function normalizeError(error) {
  if (error && error.code === 'CANCELLED') return error
  const message = typeof error === 'string' ? error : error?.message || String(error ?? '')
  const wrapped = new Error(message)
  if (message === '') wrapped.code = 'CANCELLED'
  else if (message === 'SiaAPI timeout') wrapped.code = 'TIMEOUT'
  else wrapped.code = 'SIA_ERROR'
  return wrapped
}

export function call(method, params = {}, timeout = DEFAULT_TIMEOUT) {
  return new Promise((resolve, reject) => {
    if (!isSia()) {
      const error = new Error('当前不在 Sia 中运行，已自动切换为浏览器模式')
      error.code = 'NO_SIA'
      reject(error)
      return
    }
    let settled = false
    let timer = null
    if (timeout > 0) {
      timer = setTimeout(() => {
        if (settled) return
        settled = true
        const seconds = Math.max(1, Math.round(timeout / 1000))
        const error = new Error(`Sia ${seconds} 秒未响应：请确认已开启「系统功能」授权后重试`)
        error.code = 'TIMEOUT'
        reject(error)
      }, timeout)
    }

    let promise
    try {
      // 宿主注入的 sia.js 对非 dialog 方法默认 15 秒超时。
      // 必须把本项目的 timeout 传进去，否则保存 / 导出都会被宿主的 15 秒默认值截断。
      promise = window.SiaAPI.call(method, params, { timeout })
    } catch (error) {
      settled = true
      if (timer) clearTimeout(timer)
      reject(normalizeError(error))
      return
    }
    Promise.resolve(promise).then(
      (value) => {
        if (settled) return
        settled = true
        if (timer) clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        if (settled) return
        settled = true
        if (timer) clearTimeout(timer)
        reject(normalizeError(error))
      },
    )
  })
}

export function isCancel(error) {
  return error?.code === 'CANCELLED'
}

export function errorText(error) {
  if (!error) return '未知错误'
  if (error.code === 'NO_SIA') return '当前不在 Sia 中运行（浏览器模式）'
  if (error.code === 'TIMEOUT') return 'Sia 未响应：可能未开启系统功能授权'
  if (error.code === 'CANCELLED') return '已取消'
  if (error.code === 'SIA_ERROR' && error.message === 'ok') return '宿主未确认写入（Sia 在失败时也会返回 ok）'
  return error.message || String(error)
}

/**
 * 把宿主可能返回的 file:// URL 收敛成本地路径。
 * Windows 的 file:///C:/... 会变成 C:\...，避免把 URL 直接交给 fs.*。
 */
export function normalizePath(path) {
  let value = String(path ?? '').trim()
  if (!value) return ''
  if (/^file:\/\//i.test(value)) {
    try {
      const url = new URL(value)
      let pathname = decodeURIComponent(url.pathname || '')
      if (url.host && url.host !== 'localhost') pathname = `//${url.host}${pathname}`
      if (/^\/[A-Za-z]:\//.test(pathname)) pathname = pathname.slice(1)
      if (/^[A-Za-z]:\//.test(pathname)) pathname = pathname.replace(/\//g, '\\')
      return pathname
    } catch {
      return value
    }
  }
  return value
}

export function joinPath(dir, name) {
  const base = normalizePath(dir)
  if (!base) return name
  const windows = /^[A-Za-z]:/.test(base) || base.startsWith('\\\\') || base.includes('\\')
  const sep = windows ? '\\' : '/'
  if (base.endsWith('/') || base.endsWith('\\')) return base + name
  return base + sep + name
}

export function dirname(path) {
  const value = normalizePath(path)
  if (!value) return ''
  const index = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'))
  if (index < 0) return ''
  if (index === 0) return value.slice(0, 1)
  const head = value.slice(0, index)
  if (/^[A-Za-z]:$/.test(head)) return head + (value[index] === '\\' ? '\\' : '/')
  return head
}

export function basename(path) {
  const value = normalizePath(path)
  if (!value) return ''
  const index = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'))
  return index < 0 ? value : value.slice(index + 1)
}

export function stripExtension(name) {
  const index = name.lastIndexOf('.')
  return index <= 0 ? name : name.slice(0, index)
}

export function safeFileName(name, fallback = '应用') {
  const cleaned = String(name ?? '')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
  return cleaned || fallback
}

export async function getAppPath() {
  try {
    const value = await call('info.appPath')
    if (typeof value === 'string' && value.trim()) return value
  } catch {
    /* 落到目录选择 */
  }
  return ''
}

export async function listDir(path, timeout = DEFAULT_TIMEOUT) {
  const raw = await call('fs.listDir', { path: normalizePath(path) }, timeout)
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('目录列表格式异常')
  }
  if (!Array.isArray(parsed)) throw new Error('目录列表格式异常')
  return parsed
    .map((item) => (typeof item === 'string' ? item : item?.name))
    .filter((name) => typeof name === 'string' && name)
}

export async function readTextFile(path, timeout = DEFAULT_TIMEOUT) {
  const content = await call('fs.readFile', { path: normalizePath(path) }, timeout)
  return typeof content === 'string' ? content : String(content ?? '')
}

export async function writeTextFile(path, content, timeout = DEFAULT_TIMEOUT) {
  return call('fs.writeFile', { path: normalizePath(path), content }, timeout)
}

export async function exists(path, timeout = DEFAULT_TIMEOUT) {
  try {
    const result = await call('fs.exists', { path: normalizePath(path) }, timeout)
    return result === true || result?.exists === true
  } catch {
    return false
  }
}

export async function pickFolder() {
  try {
    const path = await call('dialog.selectFolder', {}, 0)
    return path || null
  } catch (error) {
    if (isCancel(error)) return null
    throw error
  }
}

export async function pickSavePath() {
  try {
    const path = await call('dialog.saveFile', {}, 0)
    return path || null
  } catch (error) {
    if (isCancel(error)) return null
    throw error
  }
}

/** 浏览器模式：下载文本文件 */
export function downloadText(name, text, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 浏览器模式：选择本地文件 */
export function pickLocalFile(accept = '.html,.siaproj,.json') {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) {
        resolve(null)
        return
      }
      const reader = new FileReader()
      reader.onload = () => resolve({ name: file.name, text: String(reader.result ?? '') })
      reader.onerror = () => resolve(null)
      reader.readAsText(file, 'utf-8')
    }
    input.click()
  })
}
