import { watch } from 'vue'

/**
 * 编辑后自动保存：
 * - 1.2 秒防抖
 * - 写盘进行中又有修改时，完成后补一次
 * - 连续失败两次暂停，手动保存成功后由 projectIO 复位
 */
export function createAutosave({
  project,
  ui,
  isActive = () => true,
  buildText,
  buildFileName,
  writeProject,
  notify,
  errorText,
  delay = 1200,
}) {
  let timer = null
  let writing = false
  let pending = false

  async function flush() {
    if (!isActive() || ui.autoSavePaused) return false
    if (writing) {
      pending = true
      return false
    }
    writing = true
    try {
      const fileName = buildFileName()
      const path = await writeProject(buildText(), { fileName, timeout: 6000 })
      ui.lastSavePath = path
      ui.lastSaveError = ''
      ui.autoSaveFailures = 0
      return true
    } catch (error) {
      ui.autoSaveFailures = (ui.autoSaveFailures || 0) + 1
      ui.lastSaveError = errorText ? errorText(error) : String(error?.message || error)
      if (ui.autoSaveFailures >= 2) {
        ui.autoSavePaused = true
        notify?.(`自动保存失败：${ui.lastSaveError}`, 'error')
      }
      return false
    } finally {
      writing = false
      if (pending) {
        pending = false
        schedule()
      }
    }
  }

  function schedule() {
    if (!isActive() || ui.autoSavePaused) return
    if (writing) {
      pending = true
      return
    }
    clearTimeout(timer)
    timer = setTimeout(flush, delay)
  }

  const stopWatch = watch(project, schedule, { deep: true })

  function dispose() {
    clearTimeout(timer)
    timer = null
    stopWatch()
  }

  return { schedule, flush, dispose }
}
