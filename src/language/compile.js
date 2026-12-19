import { parse } from './parser.js'
import { generate } from './codegen.js'
import { CompileError } from './errors.js'

/**
 * 一次性完成编译
 * @returns {{ok: boolean, js: string, map: number[], functions: string[], ast?: object, error?: CompileError}}
 */
export function compile(source) {
  try {
    const ast = parse(source)
    const out = generate(ast)
    return { ok: true, js: out.js, map: out.map, functions: ast.functions, ast, error: null }
  } catch (error) {
    if (error instanceof CompileError) {
      return { ok: false, js: '', map: [], functions: tolerantFunctions(source), error }
    }
    throw error
  }
}

/** 容错地扫描函数名，供补全和事件下拉使用（源码有错时也能用） */
export function tolerantFunctions(source) {
  const names = []
  const re = /(?:异步术|术)\s*([\p{L}_$][\p{L}\p{N}_$]*)/gu
  let m
  while ((m = re.exec(String(source ?? '')))) names.push(m[1])
  return names
}

/** 容错地扫描变量名，供补全使用 */
export function tolerantIdentifiers(source) {
  const names = new Set()
  const re = /[\p{L}_$][\p{L}\p{N}_$]*/gu
  let m
  while ((m = re.exec(String(source ?? '')))) {
    if (m[0].length > 1) names.add(m[0])
  }
  return [...names]
}

/** 把产物行号回查为源码行号 */
export function sourceLineOf(map, jsLine) {
  if (!map || !map.length) return null
  for (let i = Math.min(jsLine, map.length) - 1; i >= 0; i--) {
    if (map[i]) return map[i]
  }
  return null
}
