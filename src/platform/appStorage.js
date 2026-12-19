import { reactive } from 'vue'
import * as sia from './sia.js'

/**
 * 启动时不调用任何 SiaAPI。
 * 只有用户点保存 / 打开 / 导出时才解析目录并调用 fs.*。
 */
export const appState = reactive({
  status: 'unknown', // browser / ready / unknown
  dir: '',
  message: '',
  lastCheck: 0,
})

let ready = false

function normalizeDir(input) {
  let dir = sia.normalizePath(input)
  if (!dir) return ''
  // 有些宿主返回 .../index.html，而不是目录
  if (/[\\/]index\.html?$/i.test(dir)) dir = dir.replace(/[\\/][^\\/]+$/, '')
  return dir
}

/** Sia 用 file:// 加载 index.html，页面目录是无需调用 API 就能得到的安全候选 */
export function pageDir() {
  try {
    if (typeof location === 'undefined' || location.protocol !== 'file:') return ''
    let path = decodeURIComponent(location.pathname)
    if (/^\/[A-Za-z]:\//.test(path)) path = path.slice(1)
    const dir = path.replace(/\/[^/]*$/, '')
    if (/^[A-Za-z]:/.test(dir)) return dir.replace(/\//g, '\\')
    return dir
  } catch {
    return ''
  }
}

export function candidateDirs() {
  const list = [normalizeDir(appState.dir), pageDir()].filter(Boolean)
  const seen = new Set()
  return list.filter((dir) => {
    const key = dir.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function markReady(dir) {
  const normalized = normalizeDir(dir)
  if (!normalized) return false
  appState.dir = normalized
  appState.status = 'ready'
  appState.message = ''
  ready = true
  return true
}

export function isAppStorageReady() {
  return ready
}

export function getAppDir() {
  return appState.dir
}

/** 只在用户操作时调用：解析 info.appPath（失败返回空，不当作授权结论） */
export async function resolveAppDir(timeout = 3000) {
  if (appState.dir) return appState.dir
  if (!sia.isSia()) {
    appState.status = 'browser'
    return ''
  }
  try {
    const dir = normalizeDir(await sia.call('info.appPath', {}, timeout))
    if (dir) {
      markReady(dir)
      return dir
    }
    appState.message = 'info.appPath 返回空路径'
  } catch (error) {
    appState.message = sia.errorText(error)
  }
  appState.lastCheck = Date.now()
  return ''
}

function sanitizeFileName(fileName) {
  const name = String(fileName || '未命名应用.siaproj')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
  return name || '未命名应用.siaproj'
}

/** 保存文件名 = 应用名称.siaproj */
export function projectFileName(title) {
  const base = sia
    .safeFileName(title, '未命名应用')
    .replace(/\.siaproj$/i, '')
    .trim()
  return `${base || '未命名应用'}.siaproj`
}/** 直接 fs.writeFile：不检查文件是否存在，不存在就新建 */
export async function writeProject(text, { fileName = '未命名应用.siaproj', timeout = 7000 } = {}) {
  if (!sia.isSia()) {
    const error = new Error('当前不在 Sia 中')
    error.code = 'NO_SIA'
    throw error
  }

  // 保存属于用户显式操作，这时才解析 info.appPath
  if (!appState.dir) await resolveAppDir(3000)

  const dirs = candidateDirs()
  const name = sanitizeFileName(fileName)
  if (!dirs.length) {
    const error = new Error('没有可用的应用目录')
    error.code = 'NO_DIR'
    throw error
  }

  const failures = []
  for (const dir of dirs) {
    const path = sia.joinPath(dir, name)
    try {
      await sia.writeTextFile(path, text, timeout)
      markReady(dir)
      return path
    } catch (error) {
      if (error?.code === 'CANCELLED') throw error
      failures.push({ dir, error })
    }
  }

  const first = failures[0]?.error
  const wrapped = new Error(`写入失败：${sia.errorText(first)}`)
  wrapped.code = first?.code || 'WRITE_FAILED'
  wrapped.failures = failures
  throw wrapped
}
