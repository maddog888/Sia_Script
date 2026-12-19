import test from 'node:test'
import assert from 'node:assert/strict'

// 最小 DOM/窗口桩，供 vue 运行时与 appStorage 使用
globalThis.document = {
  createElement: () => ({ innerHTML: '', content: { firstChild: null }, appendChild() {}, removeChild() {} }),
  createElementNS: () => ({ innerHTML: '', content: { firstChild: null }, appendChild() {}, removeChild() {} }),
  createTextNode: () => ({}),
  createComment: () => ({}),
  querySelector: () => null,
  querySelectorAll: () => [],
}
globalThis.window = {}
globalThis.location = { protocol: 'file:', pathname: '/C:/Users/Test/app/index.html' }

const { appState, candidateDirs, getAppDir, markReady, pageDir, projectFileName, writeProject } = await import(
  '../src/platform/appStorage.js'
)
const { dirname, joinPath, normalizePath } = await import('../src/platform/sia.js')

function resetState() {
  appState.dir = ''
  appState.status = 'unknown'
  appState.message = ''
}

test('pageDir：从 file:// 的 index.html 推出目录', () => {
  assert.equal(pageDir(), 'C:\\Users\\Test\\app')
  assert.equal(dirname('C:\\Users\\Test\\app\\index.html'), 'C:\\Users\\Test\\app')
  assert.equal(dirname('C:\\index.html'), 'C:\\')
  assert.equal(dirname('relative.html'), '')
  assert.equal(joinPath('C:\\Users\\Test\\app', 'sia-script.css'), 'C:\\Users\\Test\\app\\sia-script.css')
  assert.equal(joinPath('C:\\', 'sia-script.css'), 'C:\\sia-script.css')
  assert.equal(normalizePath('file:///C:/Users/Test/app/index.html'), 'C:\\Users\\Test\\app\\index.html')
  assert.equal(normalizePath('file:///Users/Test/app/index.html'), '/Users/Test/app/index.html')
})

test('markReady：自动去掉末尾的 index.html', () => {
  assert.equal(markReady('C:\\Users\\Test\\app\\index.html'), true)
  assert.equal(getAppDir(), 'C:\\Users\\Test\\app')
})

test('projectFileName：使用应用名称，清理非法字符', () => {
  assert.equal(projectFileName('未命名应用'), '未命名应用.siaproj')
  assert.equal(projectFileName('我的应用.siaproj'), '我的应用.siaproj')
  assert.equal(projectFileName('a/b:c'), 'abc.siaproj')
  assert.equal(projectFileName(''), '未命名应用.siaproj')
})

test('writeProject：直接 fs.writeFile，文件名使用应用名称', async () => {
  resetState()
  const writes = []
  const options = []
  window.SiaAPI = {
    call(method, params, opts) {
      if (method === 'info.appPath') return Promise.resolve('C:\\Temp\\SiaApp')
      if (method === 'fs.writeFile') {
        writes.push(params)
        options.push(opts)
        return Promise.resolve('ok')
      }
      return Promise.resolve('')
    },
  }
  const path = await writeProject('{"x":1}', { fileName: '我的应用.siaproj' })
  assert.equal(path, 'C:\\Temp\\SiaApp\\我的应用.siaproj')
  assert.deepEqual(writes, [{ path, content: '{"x":1}' }])
  assert.deepEqual(options, [{ timeout: 7000 }])
})

test('writeProject：appPath 写失败时回退到页面目录', async () => {
  resetState()
  const writes = []
  window.SiaAPI = {
    call(method, params) {
      if (method === 'info.appPath') return Promise.resolve('C:\\bad')
      if (method === 'fs.writeFile') {
        writes.push(params.path)
        if (params.path.startsWith('C:\\bad')) return Promise.reject(new Error('无权限'))
        return Promise.resolve('ok')
      }
      return Promise.resolve('')
    },
  }
  const path = await writeProject('data', { fileName: '演示.siaproj' })
  assert.equal(path, 'C:\\Users\\Test\\app\\演示.siaproj')
  assert.equal(writes[0], 'C:\\bad\\演示.siaproj')
  assert.equal(writes[1], path)
})

test('writeProject：文件名里的非法字符会被清掉', async () => {
  resetState()
  window.SiaAPI = {
    call(method, params) {
      if (method === 'info.appPath') return Promise.resolve('C:\\Temp\\SiaApp')
      if (method === 'fs.writeFile') return Promise.resolve('ok')
      return Promise.resolve('')
    },
  }
  const path = await writeProject('x', { fileName: 'a/b:c.siaproj' })
  assert.equal(path, 'C:\\Temp\\SiaApp\\abc.siaproj')
})

test('candidateDirs：appPath 在前，页面目录在后且去重', () => {
  markReady('C:\\Users\\Test\\app')
  assert.deepEqual(candidateDirs(), ['C:\\Users\\Test\\app'])
})
