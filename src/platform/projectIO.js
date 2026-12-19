import {
  compileResult,
  loadProject,
  notify,
  project,
  projectData,
  saveLocalNow,
  ui,
} from '../designer/store.js'
import { EXPORT_CSS, EXPORT_CSS_NAME, buildHtml, extractProject, serializeProject } from '../export/buildHtml.js'
import { candidateDirs, projectFileName, resolveAppDir, writeProject } from './appStorage.js'
import * as sia from './sia.js'

function handleSiaError(error, action) {
  const hint = error?.code === 'TIMEOUT' ? '（可能未开启 Sia 系统功能授权）' : ''
  const message = `${action}失败：${sia.errorText(error)}${hint}`
  ui.lastSaveError = message
  notify(message, 'error')
}

/** Windows 上某些客户端只接受另一种分隔符；返回可重试的路径。 */
function alternateWindowsPath(path) {
  if (!/^[A-Za-z]:/.test(path) && !path.startsWith('\\\\')) return ''
  return path.includes('\\') ? path.replace(/\\/g, '/') : path.replace(/\//g, '\\')
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function pathExists(path) {
  if (await sia.exists(path, 2000)) return true
  const dir = sia.dirname(path)
  const name = sia.basename(path)
  if (!dir || !name) return false
  try {
    const entries = await sia.listDir(dir, 2000)
    return entries.includes(name)
  } catch {
    return false
  }
}

/**
 * 某些 Windows 客户端会先把文件写完，但回传 fs.writeFile 的 RPC 响应失败。
 * 这种情况下 SiaAPI.call 会超时，但文件其实已经落到磁盘，用 exists 轮询确认。
 */
async function writeTextFileVerified(path, content, timeout = 60000) {
  try {
    await sia.writeTextFile(path, content, Math.min(timeout, 500))
    return
  } catch (error) {
    if (error?.code !== 'TIMEOUT') throw error
    const deadline = Date.now() + 15000
    while (Date.now() < deadline) {
      if (await pathExists(path)) return
      await delay(200)
    }
    throw error
  }
}

function startExportProgress() {
  ui.exportProgress = {
    active: true,
    percent: 2,
    title: '准备导出',
    detail: '正在生成页面…',
    startedAt: Date.now(),
  }
}

function setExportProgress(percent, title, detail) {
  if (!ui.exportProgress.active) return
  ui.exportProgress = { ...ui.exportProgress, percent, title, detail }
}

function finishExportProgress(title = '导出完成', detail = '') {
  ui.exportProgress = { ...ui.exportProgress, active: true, percent: 100, title, detail }
  setTimeout(() => {
    if (ui.exportProgress.percent === 100) {
      ui.exportProgress = { ...ui.exportProgress, active: false }
    }
  }, 700)
}

function failExportProgress() {
  ui.exportProgress = { ...ui.exportProgress, active: false }
}

function withBusy(text, fn) {
  ui.busy = text
  return Promise.resolve()
    .then(fn)
    .catch((error) => {
      notify(`操作未完成：${sia.errorText(error)}`, 'error')
    })
    .finally(() => {
      ui.busy = ''
    })
}

export function importFromText(text, name = '') {
  try {
    const trimmed = String(text ?? '').trim()
    const data = trimmed.startsWith('{') && !/\.html?$/i.test(name) ? JSON.parse(trimmed) : extractProject(text)
    loadProject(data)
    ui.mode = 'design'
    notify(`已打开：${data.title || name || '未命名应用'}`, 'success')
    return true
  } catch (error) {
    notify(`打开失败：${error.message}`, 'error')
    return false
  }
}

export function currentProjectText() {
  return serializeProject(projectData())
}

/** 保存：文件名 = 应用名称.siaproj，直接 fs.writeFile，不判断文件是否存在 */
export async function saveProject() {
  await withBusy('保存中…', async () => {
    if (!sia.isSia()) {
      saveLocalNow()
      notify('已保存到本地（浏览器模式）', 'success')
      return
    }
    const fileName = projectFileName(project.title)
    try {
      const path = await writeProject(currentProjectText(), { fileName, timeout: 7000 })
      ui.lastSavePath = path
      ui.lastSaveError = ''
      ui.autoSavePaused = false
      ui.autoSaveFailures = 0
      notify(`已保存：${path}`, 'success')
    } catch (error) {
      handleSiaError(error, '保存')
    }
  })
}

export async function openProject() {
  await withBusy('打开中…', async () => {
    if (!sia.isSia()) {
      const file = await sia.pickLocalFile('.html,.htm,.siaproj,.json')
      if (!file) return
      importFromText(file.text, file.name)
      return
    }

    // 打开属于用户显式操作，这时才解析应用目录
    await resolveAppDir(3000)
    const errors = []
    for (const dir of candidateDirs()) {
      try {
        await listFolder(dir)
        return
      } catch (error) {
        errors.push(error)
      }
    }

    const first = errors[0]
    ui.openDialog = {
      dir: candidateDirs()[0] || '',
      files: [],
      error: first ? sia.errorText(first) : '没有可用的目录',
    }
  })
}

export async function listFolder(dir) {
  const files = await sia.listDir(dir, 4000)
  const candidates = files
    .filter((name) => /\.(siaproj|html?)$/i.test(name))
    .sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
  ui.openDialog = { dir, files: candidates }
  return true
}

export async function chooseOtherFolder() {
  try {
    const dir = await sia.pickFolder()
    if (!dir) return
    ui.openDialog = { ...(ui.openDialog || {}), dir, files: [] }
    await listFolder(dir)
  } catch (error) {
    handleSiaError(error, '选择文件夹')
  }
}

export async function openDialogFile(name) {
  const dir = ui.openDialog?.dir
  if (!dir) return
  ui.busy = '读取中…'
  try {
    const text = await sia.readTextFile(sia.joinPath(dir, name), 6000)
    importFromText(text, name)
    ui.openDialog = null
  } catch (error) {
    notify(`读取失败：${sia.errorText(error)}`, 'error')
  } finally {
    ui.busy = ''
  }
}

export async function exportProject() {
  const result = compileResult.value
  if (!result.ok) {
    ui.mode = 'logic'
    notify(`编译未通过：${result.error.message}`, 'error')
    return
  }

  startExportProgress()
  await withBusy('导出中…', async () => {
    if (!sia.isSia()) {
      const base = sia.safeFileName(project.title)
      setExportProgress(25, '准备下载', '正在生成 HTML / CSS…')
      const html = buildHtml({
        externalCss: EXPORT_CSS_NAME,
        css: EXPORT_CSS,
      })
      sia.downloadText(EXPORT_CSS_NAME, EXPORT_CSS, 'text/css;charset=utf-8')
      setTimeout(() => sia.downloadText(`${base}.html`, html, 'text/html;charset=utf-8'), 300)
      notify('已开始下载 HTML / CSS，JavaScript 已内联进 HTML', 'success')
      finishExportProgress('已开始下载', '浏览器模式：HTML / CSS 下载中')
      return
    }

    try {
      setExportProgress(5, '选择保存位置', '请选择导出的 HTML 路径')
      const picked = await sia.pickSavePath()
      if (!picked) {
        failExportProgress()
        return
      }
      const pickedPath = sia.normalizePath(picked)
      const path = /\.html?$/i.test(pickedPath) ? pickedPath : `${pickedPath}.html`
      setExportProgress(12, '生成页面', '正在生成 HTML 与内嵌工程数据…')
      const html = buildHtml({
        externalCss: EXPORT_CSS_NAME,
        css: EXPORT_CSS,
      })

      // 先写主文件，避免 CSS 写入失败时用户看不到任何导出结果。
      const writeWithAlternate = async (target, content) => {
        try {
          await writeTextFileVerified(target, content, 60000)
          return target
        } catch (error) {
          const alternate = alternateWindowsPath(target)
          if (!alternate || alternate === target) throw error
          await writeTextFileVerified(alternate, content, 60000)
          return alternate
        }
      }

      setExportProgress(25, '写入 HTML', '正在写入页面文件，请稍候…')
      const htmlPath = await writeWithAlternate(path, html)
      const cssPath = sia.joinPath(sia.dirname(htmlPath), EXPORT_CSS_NAME)
      try {
        setExportProgress(55, '写入样式', `正在写入 ${EXPORT_CSS_NAME}（较大文件），请稍候…`)
        await writeTextFileVerified(cssPath, EXPORT_CSS, 60000)
        setExportProgress(85, '校验文件', '正在确认导出文件是否完整…')
        if (!(await pathExists(cssPath))) throw new Error('CSS 文件没有写入')
        ui.lastExport = { html: htmlPath, css: cssPath }
        notify(`已导出：${htmlPath}（JavaScript 已内联；同目录 ${EXPORT_CSS_NAME}）`, 'success')
        finishExportProgress('导出完成', htmlPath)
        return
      } catch (cssError) {
        // Windows 客户端可能对分隔符敏感；先换一种分隔符重试。
        const alternate = alternateWindowsPath(cssPath)
        if (alternate && alternate !== cssPath) {
          try {
            setExportProgress(60, '重试样式写入', '正在尝试另一种 Windows 路径分隔符…')
            await writeTextFileVerified(alternate, EXPORT_CSS, 60000)
            if (await pathExists(alternate)) {
              ui.lastExport = { html: htmlPath, css: alternate }
              notify(`已导出：${htmlPath}（JavaScript 已内联；同目录 ${EXPORT_CSS_NAME}）`, 'success')
              finishExportProgress('导出完成', htmlPath)
              return
            }
          } catch {
            /* 继续尝试内联 */
          }
        }

        // 最后兜底：把 CSS 直接内联进 HTML，保证换到其他客户端也能打开。
        setExportProgress(70, '改为内联样式', '外部 CSS 写入失败，正在把样式内联进 HTML…')
        const inlineHtml = buildHtml({ css: EXPORT_CSS })
        await writeTextFileVerified(htmlPath, inlineHtml, 60000)
        ui.lastExport = { html: htmlPath, css: '' }
        notify(`已导出：${htmlPath}（CSS 改为内联；${sia.errorText(cssError)}）`, 'success')
        finishExportProgress('导出完成（CSS 已内联）', htmlPath)
      }
    } catch (error) {
      handleSiaError(error, '导出')
      failExportProgress()
    }
  })
  if (ui.exportProgress.active && ui.exportProgress.percent < 100) failExportProgress()
}
