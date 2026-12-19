import test from 'node:test'
import assert from 'node:assert/strict'

// vue 运行时需要的最小 DOM 桩
globalThis.document = {
  createElement: () => ({ innerHTML: '', content: { firstChild: null }, appendChild() {}, removeChild() {} }),
  createElementNS: () => ({ innerHTML: '', content: { firstChild: null }, appendChild() {}, removeChild() {} }),
  createTextNode: () => ({}),
  createComment: () => ({}),
  querySelector: () => null,
  querySelectorAll: () => [],
}
globalThis.window = {}

const { reactive } = await import('vue')
const { createAutosave } = await import('../src/designer/autosave.js')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function makeUI() {
  return reactive({
    autoSavePaused: false,
    autoSaveFailures: 0,
    lastSavePath: '',
    lastSaveError: '',
  })
}

test('自动保存：编辑后防抖写入 <应用名称>.siaproj', async () => {
  const project = reactive({ title: '甲' })
  const ui = makeUI()
  const writes = []
  const autosave = createAutosave({
    project,
    ui,
    isActive: () => true,
    buildText: () => JSON.stringify({ title: project.title }),
    buildFileName: () => `${project.title}.siaproj`,
    writeProject: async (text, options) => {
      writes.push({ text, options })
      return `C:\\Temp\\SiaApp\\${options.fileName}`
    },
    notify: () => {},
    errorText: (error) => error.message,
    delay: 20,
  })

  project.title = '乙'
  await sleep(100)

  assert.equal(writes.length, 1)
  assert.equal(writes[0].options.fileName, '乙.siaproj')
  assert.equal(ui.lastSavePath, 'C:\\Temp\\SiaApp\\乙.siaproj')
  assert.equal(ui.lastSaveError, '')
  autosave.dispose()
})

test('自动保存：连续失败两次暂停并只提示一次', async () => {
  const project = reactive({ title: '甲' })
  const ui = makeUI()
  const notices = []
  const autosave = createAutosave({
    project,
    ui,
    isActive: () => true,
    buildText: () => '{}',
    buildFileName: () => '甲.siaproj',
    writeProject: async () => {
      throw new Error('无权限')
    },
    notify: (message) => notices.push(message),
    errorText: (error) => error.message,
    delay: 15,
  })

  project.title = '乙'
  await sleep(80)
  assert.equal(ui.autoSaveFailures, 1)
  assert.equal(ui.autoSavePaused, false)

  project.title = '丙'
  await sleep(120)
  assert.equal(ui.autoSaveFailures, 2)
  assert.equal(ui.autoSavePaused, true)
  assert.equal(notices.length, 1)

  project.title = '丁'
  await sleep(80)
  assert.equal(ui.autoSaveFailures, 2)
  autosave.dispose()
})

test('自动保存：dispose 后不再写入', async () => {
  const project = reactive({ title: '甲' })
  const ui = makeUI()
  let count = 0
  const autosave = createAutosave({
    project,
    ui,
    isActive: () => true,
    buildText: () => '{}',
    buildFileName: () => '甲.siaproj',
    writeProject: async () => {
      count += 1
      return 'C:\\x.siaproj'
    },
    notify: () => {},
    errorText: (error) => error.message,
    delay: 20,
  })

  autosave.dispose()
  project.title = '乙'
  await sleep(80)
  assert.equal(count, 0)
})
