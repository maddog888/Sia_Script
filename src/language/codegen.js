/**
 * JavaScript 生成器。
 *
 * 负责把 AST 变成可运行 JS，并维护行映射。
 * 字符串字面量统一走 quoteString：把 < 写成 \u003c，避免用户字符串
 * 里的 </script> / <script> 和 HTML 的 script 标签互相干扰。
 */
const PREC = {
  '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1,
  '||': 2, '&&': 3,
  '==': 4, '!=': 4,
  '<': 5, '>': 5, '<=': 5, '>=': 5,
  '+': 6, '-': 6,
  '*': 7, '/': 7, '%': 7,
}

function precOf(node) {
  switch (node.type) {
    case 'Binary':
    case 'Assign':
      return PREC[node.op] ?? 1
    case 'Unary':
      return 8
    case 'Await':
      return 8
    case 'Update':
      return 9
    case 'Call':
    case 'Member':
    case 'Index':
    case 'Read':
    case 'Write':
    case 'JsonMethod':
      return 11
    default:
      return 11
  }
}

const IDENT_RE = /^[\p{L}_$][\p{L}\p{N}_$]*$/u

/**
 * 生成 JavaScript 字符串字面量。
 * 除了 JSON.stringify 自带的反斜杠/引号转义外，再把「<」写成 \u003c：
 * 这样用户字符串里出现 <script> / </script> / <!-- 时，不会和 HTML 的 script 标签
 * 产生解析歧义。运行时值不变。
 */
function quoteString(value) {
  return JSON.stringify(String(value))
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/**
 * 生成 JavaScript
 * @returns {{js: string, map: number[]}} map[i] 是第 i+1 行产物对应的源码行（0 表示无对应）
 */
export function generate(program) {
  const lines = []
  const map = []
  let indent = 0

  const push = (text, srcLine = 0) => {
    lines.push(text === '' ? '' : '    '.repeat(indent) + text)
    map.push(srcLine)
  }

  function expr(node, minPrec = 0) {
    const text = rawExpr(node)
    return precOf(node) < minPrec ? `(${text})` : text
  }

  function rawExpr(node) {
    switch (node.type) {
      case 'Literal': {
        if (node.value === null) return 'null'
        if (node.value === undefined) return 'undefined'
        if (typeof node.value === 'boolean') return String(node.value)
        if (typeof node.value === 'string') return quoteString(node.value)
        return String(node.value)
      }
      case 'Identifier':
        return node.name === '观' ? 'console.log' : node.name
      case 'JsonMethod':
        return `JSON.${node.method === '解' ? 'parse' : 'stringify'}(${expr(node.object, 0)})`
      case 'ArrayLit':
        return '[' + node.items.map((i) => expr(i, 0)).join(', ') + ']'
      case 'ObjectLit': {
        const entries = node.entries.map((e) => {
          const key = typeof e.key === 'string' && IDENT_RE.test(e.key) ? e.key : quoteString(e.key)
          return `${key}: ${expr(e.value, 0)}`
        })
        return `{ ${entries.join(', ')} }`
      }
      case 'Unary':
        return `${node.op}${expr(node.operand, 8)}`
      case 'Await':
        // 等是前缀运算，优先级与一元运算相同
        return `await ${expr(node.operand, 8)}`
      case 'Read':
        // 读(组件) / 读(组件)@属性；属性由运行时按组件类型解释
        return node.property
          ? `读属性(${expr(node.target, 0)}, ${quoteString(node.property)})`
          : `读值(${expr(node.target, 0)})`
      case 'Write':
        return `写属性(${expr(node.target, 0)}, ${quoteString(node.property)}, ${expr(node.value, 0)})`
      case 'Update':
        return node.prefix ? `${node.op}${expr(node.argument, 10)}` : `${expr(node.argument, 10)}${node.op}`
      case 'Binary': {
        const prec = PREC[node.op] ?? 1
        const associative = node.op === '+' || node.op === '*' || node.op === '&&' || node.op === '||'
        return `${expr(node.left, prec)} ${node.op} ${expr(node.right, associative ? prec : prec + 1)}`
      }
      case 'Assign':
        return `${expr(node.target, 10)} ${node.op} ${expr(node.value, PREC[node.op] ?? 1)}`
      case 'Call':
        return `${expr(node.callee, 10)}(${node.args.map((a) => expr(a, 0)).join(', ')})`
      case 'Member':
        return `${expr(node.object, 10)}.${node.property}`
      case 'Index':
        return `${expr(node.object, 10)}[${expr(node.index, 0)}]`
      default:
        throw new Error(`未知表达式：${node.type}`)
    }
  }

  function body(block) {
    for (const stmt of block.body) statement(stmt)
  }

  function endsWithExit(block) {
    const last = block.body[block.body.length - 1]
    return !!last && (last.type === 'Break' || last.type === 'Return')
  }

  function statement(node) {
    switch (node.type) {
      case 'VarDecl':
        push(`${node.kind} ${node.name}${node.init ? ' = ' + expr(node.init) : ''};`, node.line)
        break
      case 'FuncDecl':
        push(`${node.async ? 'async ' : ''}function ${node.name}(${node.params.join(', ')}) {`, node.line)
        indent++
        body(node.body)
        indent--
        push('}', node.line)
        break
      case 'Return':
        push(`return${node.arg ? ' ' + expr(node.arg) : ''};`, node.line)
        break
      case 'If': {
        push(`if (${expr(node.test)}) {`, node.line)
        indent++
        body(node.cons)
        indent--
        let alt = node.alt
        while (alt) {
          if (alt.type === 'If') {
            push(`} else if (${expr(alt.test)}) {`, alt.line)
            indent++
            body(alt.cons)
            indent--
            alt = alt.alt
          } else {
            push('} else {', alt.line)
            indent++
            body(alt)
            indent--
            alt = null
          }
        }
        push('}', node.line)
        break
      }
      case 'For': {
        let init = ''
        if (!node.init) init = ''
        else if (node.init.type === 'VarDecl' || node.init.kind) {
          init = `${node.init.kind} ${node.init.name}${node.init.init ? ' = ' + expr(node.init.init) : ''}`
        } else {
          init = expr(node.init)
        }
        const test = node.test ? expr(node.test) : ''
        const update = node.update ? expr(node.update) : ''
        push(`for (${init}; ${test}; ${update}) {`, node.line)
        indent++
        body(node.body)
        indent--
        push('}', node.line)
        break
      }
      case 'ForOf':
        push(`for (const ${node.name} of ${expr(node.iter)}) {`, node.line)
        indent++
        body(node.body)
        indent--
        push('}', node.line)
        break
      case 'While':
        push(`while (${expr(node.test)}) {`, node.line)
        indent++
        body(node.body)
        indent--
        push('}', node.line)
        break
      case 'Loop':
        push('while (true) {', node.line)
        indent++
        body(node.body)
        indent--
        push('}', node.line)
        break
      case 'Break':
        push('break;', node.line)
        break
      case 'Continue':
        push('continue;', node.line)
        break
      case 'Switch': {
        push(`switch (${expr(node.disc)}) {`, node.line)
        for (const c of node.cases) {
          push(`case ${expr(c.test)}:`, c.body.line)
          indent++
          body(c.body)
          if (!endsWithExit(c.body)) push('break;', c.body.line)
          indent--
        }
        if (node.fallback) {
          push('default:', node.fallback.line)
          indent++
          body(node.fallback)
          indent--
        }
        push('}', node.line)
        break
      }
      case 'Try': {
        push('try {', node.line)
        indent++
        body(node.block)
        indent--
        if (node.catchBlock) {
          push(`} catch (${node.catchName || '错误'}) {`, node.line)
          indent++
          body(node.catchBlock)
          indent--
        }
        if (node.finallyBlock) {
          push('} finally {', node.line)
          indent++
          body(node.finallyBlock)
          indent--
        }
        push('}', node.line)
        break
      }
      case 'ExprStmt':
        push(`${expr(node.expr)};`, node.line)
        break
      case 'Block':
        push('{', node.line)
        indent++
        body(node)
        indent--
        push('}', node.line)
        break
      default:
        throw new Error(`未知语句：${node.type}`)
    }
  }

  push('/* 本文件由「Sia Script」编译器自动生成，请勿直接修改。 */')
  push('/* 中文标识符原样保留，可直接调试。 */')
  push('"use strict";')
  push('')

  for (const stmt of program.body) statement(stmt)

  push('')
  const names = program.functions ?? []
  push(`;globalThis.SiaProgram = { ${names.join(', ')} };`)

  return { js: lines.join('\n') + '\n', map }
}
