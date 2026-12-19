import test from 'node:test'
import assert from 'node:assert/strict'
import {
  API_ALIASES,
  API_DEFINITIONS,
  API_NAMESPACES,
  API_WORDS,
  BUILTIN_DOCS,
  JSON_METHODS,
} from '../src/language/apiConfig.js'
import { RUNTIME_SOURCE } from '../src/language/runtime.js'

test('API 配置：每条定义都有实现、参数、说明和示例', () => {
  assert.ok(API_DEFINITIONS.length >= 15)
  for (const api of API_DEFINITIONS) {
    assert.ok(api.impl, `${api.name} 缺少 impl`)
    assert.ok(api.name, `${api.name || api.impl} 缺少 name`)
    assert.equal(typeof api.args, 'string', `${api.name} 缺少 args`)
    assert.equal(typeof api.desc, 'string', `${api.name} 缺少 desc`)
    assert.equal(typeof api.example, 'string', `${api.name} 缺少 example`)
    assert.ok(['component', 'utility', 'native'].includes(api.kind), `${api.name} kind 非法`)
    assert.ok(api.group, `${api.name} 缺少 group`)
  }
})

test('API 配置：工具函数与命名空间按约定生成', () => {
  assert.equal(API_ALIASES['宣'], 'alert')
  assert.equal(API_ALIASES['问'], 'prompt')
  assert.equal(API_ALIASES['sia'], 'isSia')
  assert.equal(API_ALIASES['系统'], 'nativeCall')
  assert.equal(API_ALIASES['列'], 'makeArray')
  assert.equal(API_ALIASES['阵'], 'makeObject')
  assert.equal(API_NAMESPACES['应用']['目录'], 'appPath')
  assert.equal(API_NAMESPACES['文件']['读文本'], 'fileReadText')
  assert.equal(API_NAMESPACES['对话框']['选文件夹'], 'selectFolder')
  assert.ok(API_WORDS.includes('宣'))
  assert.ok(API_WORDS.includes('问'))
  assert.ok(API_WORDS.includes('sia'))
  assert.ok(API_WORDS.includes('系统'))
  assert.equal(JSON_METHODS['解'].name, '@解')
  assert.equal(JSON_METHODS['编'].name, '@编')
  assert.ok(!API_WORDS.includes('@解'))
  assert.ok(!API_WORDS.includes('@编'))
  assert.ok(API_WORDS.includes('应用@目录'))
  assert.equal(BUILTIN_DOCS['应用@目录']?.desc, '读取 Sia 应用的所在目录。')
})

test('API 配置：配置里的每个实现都必须存在于运行时', () => {
  for (const api of API_DEFINITIONS) {
    assert.ok(
      RUNTIME_SOURCE.includes(`${api.impl}:`),
      `运行时缺少实现：${api.impl}（${api.name}）`,
    )
  }
})

test('API 配置：名称不会重复，且没有 aliases 字段', () => {
  const seen = new Set()
  for (const api of API_DEFINITIONS) {
    assert.equal(api.aliases, undefined, `${api.name} 不应再有 aliases`)
    assert.equal(seen.has(api.name), false, `名称重复：${api.name}`)
    seen.add(api.name)
  }
})
