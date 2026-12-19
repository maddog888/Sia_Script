/**
 * 语法分析：递归下降 + 优先级爬升。
 *
 * 额外处理：
 * - 读/写 组件语法和 @ 属性分隔符
 * - 异步术 / 等 / 试捕终
 * - 中文句号可以结束语句
 */
import { tokenize } from './lexer.js'
import { API_NAMESPACES } from './apiConfig.js'
import { CompileError } from './errors.js'

const BINARY = {
  '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1,
  '||': 2, '&&': 3,
  '==': 4, '!=': 4,
  '<': 5, '>': 5, '<=': 5, '>=': 5,
  '+': 6, '-': 6,
  '*': 7, '/': 7, '%': 7,
}
const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/='])

/** 报错时优先显示中文标点，读起来更自然 */
const GLYPH = { '(': '「（」', ')': '「）」', ';': '「；」', ',': '「，」', ':': '「：」', '[': '「【」', ']': '「】」', '{': '「{」', '}': '「}」' }
const glyph = (v) => GLYPH[v] ?? `「${v}」`

const DEFAULT_HINT = {
  ')': '括号要成对出现，请补上「）」。',
  '(': '「（」后面要跟内容，并用「）」闭合。',
  '}': '代码块需要「}」闭合。',
  '{': '代码块要以「{」开始。',
  ']': '方括号要成对出现。',
  '[': '方括号要成对出现。',
  ';': '语句之间用「；」分隔。',
}

/**
 * 语法分析：递归下降 + 优先级爬升
 * @returns AST，根节点 type = 'Program'，附带 functions 列表
 */
export function parse(source) {
  const { tokens } = tokenize(source)
  let pos = 0
  /** 当前是否位于异步术内部；「等」只允许出现在这里 */
  let asyncDepth = 0

  const peek = (o = 0) => tokens[Math.min(pos + o, tokens.length - 1)]
  const next = () => tokens[Math.min(pos++, tokens.length - 1)]
  const at = (type, value) => peek().type === type && (value === undefined || peek().value === value)
  const atPunct = (v) => at('punct', v)
  const atKw = (v) => at('keyword', v)

  const fail = (message, hint = '') => {
    const t = peek()
    return new CompileError(message, {
      line: t.line,
      column: t.column,
      length: Math.max(1, (t.raw || '').length),
      hint,
    })
  }

  const expectPunct = (v, hint) => {
    if (!atPunct(v)) throw fail(`这里应当是${glyph(v)}`, hint || DEFAULT_HINT[v] || '')
    return next()
  }
  const expectKw = (v, hint) => {
    if (!atKw(v)) throw fail(`这里应当是「${v}」`, hint)
    return next()
  }
  const expectIdent = (what = '名字') => {
    if (!at('ident')) throw fail(`这里应当是一个${what}`, '名字可以包含中文、字母、数字和下划线，但不能以数字开头。')
    return next()
  }

  function parseProgram() {
    const body = []
    while (!at('eof')) {
      if (atPunct(';') || atPunct('。')) { next(); continue }
      body.push(parseStatement())
    }
    const functions = body.filter((s) => s.type === 'FuncDecl').map((s) => s.name)
    return { type: 'Program', body, functions }
  }

  function parseBlock() {
    const line = peek().line
    expectPunct('{', '代码块需要用「{ }」包起来。')
    const body = []
    while (!atPunct('}') && !at('eof')) {
      if (atPunct(';') || atPunct('。')) { next(); continue }
      body.push(parseStatement())
    }
    if (at('eof')) throw fail('代码块没有闭合', '请补上「}」。')
    expectPunct('}')
    return { type: 'Block', body, line }
  }

  function parseStatement() {
    const t = peek()
    const line = t.line

    if (atKw('布') || atKw('帛')) {
      const kind = next().value === '帛' ? 'const' : 'let'
      const name = expectIdent('变量名').value
      let init = null
      if (atPunct('=')) {
        next()
        init = parseExpression()
      }
      expectSemi()
      return { type: 'VarDecl', kind, name, init, line }
    }

    if (atKw('术') || atKw('异步术')) {
      const isAsync = next().value === '异步术'
      const name = expectIdent('术名').value
      expectPunct('(', '术名后面要跟参数表，例如：术 问候(名) { … }')
      const params = []
      if (!atPunct(')')) {
        do {
          params.push(expectIdent('参数名').value)
        } while (atPunct(',') && next())
      }
      expectPunct(')')
      // 进入函数体时切换异步上下文；嵌套的普通「术」里不能直接使用「等」。
      const outerAsync = asyncDepth
      asyncDepth = isAsync ? outerAsync + 1 : 0
      let body
      try {
        body = parseBlock()
      } finally {
        asyncDepth = outerAsync
      }
      return { type: 'FuncDecl', name, params, body, line, async: isAsync }
    }

    if (atKw('归')) {
      next()
      let arg = null
      if (!atPunct(';') && !atPunct('}')) arg = parseExpression()
      expectSemi()
      return { type: 'Return', arg, line }
    }

    if (atKw('如')) return parseIf()

    if (atKw('试')) return parseTry()

    if (atKw('逐')) return parseFor()

    if (atKw('恒')) {
      next()
      if (atPunct('(')) {
        next()
        const test = parseExpression()
        expectPunct(')')
        const body = parseBlock()
        return { type: 'While', test, body, line }
      }
      const body = parseBlock()
      return { type: 'Loop', body, line }
    }

    if (atKw('出恒')) {
      next()
      expectSemi()
      return { type: 'Break', line }
    }

    if (atKw('跳恒')) {
      next()
      expectSemi()
      return { type: 'Continue', line }
    }

    if (atKw('当')) {
      next()
      expectPunct('(', '「当」后面要跟要判断的值。')
      const disc = parseExpression()
      expectPunct(')')
      expectPunct('{', '「当」的情况要写在「{ }」里。')
      const cases = []
      while (atKw('为')) {
        next()
        const test = parseExpression()
        const body = parseBlock()
        cases.push({ test, body })
      }
      let fallback = null
      if (atKw('余')) {
        next()
        fallback = parseBlock()
      }
      expectPunct('}')
      return { type: 'Switch', disc, cases, fallback, line }
    }

    if (atPunct('{')) return parseBlock()

    const expr = parseExpression()
    expectSemi()
    return { type: 'ExprStmt', expr, line }
  }

  /** 语句结束：半角分号、中文分号、中文句号都接受 */
  function expectSemiLike(hint) {
    if (atPunct(';') || atPunct('。')) { next(); return }
    if (atPunct('}') || at('eof')) return
    throw fail(hint || '这里缺少「；」', '中文句号「。」也可以作为语句结束。')
  }

  function expectSemi() {
    expectSemiLike()
  }

  function parseIf() {
    const line = peek().line
    expectKw('如')
    expectPunct('(', '「如」后面要跟括号包住的条件。')
    const test = parseExpression()
    expectPunct(')')
    let cons = parseBlock()
    let alt = null
    if (atKw('若')) {
      alt = parseIfTail()
    } else if (atKw('否')) {
      next()
      alt = parseBlock()
    }
    return { type: 'If', test, cons, alt, line }

    function parseIfTail() {
      const t = peek()
      expectKw('若')
      expectPunct('(')
      const test2 = parseExpression()
      expectPunct(')')
      const cons2 = parseBlock()
      let alt2 = null
      if (atKw('若')) alt2 = parseIfTail()
      else if (atKw('否')) {
        next()
        alt2 = parseBlock()
      }
      return { type: 'If', test: test2, cons: cons2, alt: alt2, line: t.line }
    }
  }

  /**
   * 异常处理：
   *   试 { … } 捕 (错误) { … } 终 { … }
   * 「捕」和「终」至少出现一个；错误变量名由用户指定，便于在提示里直接使用。
   */
  function parseTry() {
    const line = peek().line
    expectKw('试')
    const block = parseBlock()
    if (atPunct(';') || atPunct('。')) next()
    let catchName = ''
    let catchBlock = null
    let finallyBlock = null
    if (atKw('捕')) {
      next()
      expectPunct('(', '「捕」后面要跟括号包住的错误变量名，例如：捕 (错误) { … }')
      catchName = expectIdent('错误变量名').value
      expectPunct(')')
      catchBlock = parseBlock()
      if (atPunct(';') || atPunct('。')) next()
    }
    if (atKw('终')) {
      next()
      finallyBlock = parseBlock()
    }
    if (!catchBlock && !finallyBlock) {
      throw fail('「试」后面需要接「捕」或「终」', '例如：试 { … } 捕 (错误) { … }')
    }
    return { type: 'Try', block, catchName, catchBlock, finallyBlock, line }
  }

  function parseFor() {
    const line = peek().line
    expectKw('逐')
    expectPunct('(', '「逐」后面要跟括号，例如：逐 (布 甲 = 0； 甲 < 3； 甲++) { … }')

    // 遍历式：逐 (项 于 表) { }
    if (at('ident') && peek(1).type === 'keyword' && peek(1).value === '于') {
      const name = next().value
      next() // 于
      const iter = parseExpression()
      expectPunct(')')
      const body = parseBlock()
      return { type: 'ForOf', name, iter, body, line }
    }

    let init = null
    if (atKw('布') || atKw('帛')) {
      const kind = next().value === '帛' ? 'const' : 'let'
      const name = expectIdent('变量名').value
      let value = null
      if (atPunct('=')) {
        next()
        value = parseExpression()
      }
      init = { kind, name, init: value }
    } else if (!atPunct(';') && !atPunct('。')) {
      init = parseExpression()
    }
    expectSemiLike('计数循环的三段之间用「；」分隔。')
    const test = atPunct(';') || atPunct('。') ? null : parseExpression()
    expectSemiLike('计数循环的三段之间用「；」分隔。')
    const update = atPunct(')') ? null : parseExpression()
    expectPunct(')')
    const body = parseBlock()
    return { type: 'For', init, test, update, body, line }
  }

  /**
   * 组件读写语法：
   *   读(组件)
   *   读(组件)@属性
   *   写(组件)@属性(值)
   *
   * @ 是唯一属性分隔符。
   */
  function parseComponentAccess(kind) {
    const line = peek().line
    next() // 读 / 写
    expectPunct('(', `${kind} 后面要跟组件，例如：${kind}("输入框")`)
    const target = parseExpression()
    expectPunct(')', `${kind} 的组件参数要用「）」闭合。`)

    let property = ''
    if (atPunct('@')) {
      next()
      property = expectIdent('属性名').value
    }

    if (kind === '读') {
      // 允许 读("标题")@字体() 这种空括号写法
      if (atPunct('(')) {
        next()
        if (!atPunct(')')) throw fail('读属性不需要参数', '写成 读("标题")@字体 即可。')
        next()
      }
      return { type: 'Read', target, property, line }
    }

    if (!property) {
      throw fail('写(...)后面要跟属性', '例如：写("输入框")@值("新数据")')
    }
    expectPunct('(', `属性「${property}」后面要跟一个值，例如：写("输入框")@值("新数据")`)
    const value = parseExpression()
    expectPunct(')', '写入的值要用「）」闭合。')
    return { type: 'Write', target, property, value, line }
  }

  function parseExpression(minPrec = 0) {
    let left = parseUnary()

    for (;;) {
      const t = peek()
      let op = null
      if (t.type === 'punct' && BINARY[t.value]) op = t.value
      else if (t.type === 'keyword' && (t.value === '且' || t.value === '或')) {
        op = t.value === '且' ? '&&' : '||'
      }
      if (!op) break
      const prec = BINARY[op]
      if (prec < minPrec) break
      next()
      const right = parseExpression(ASSIGN_OPS.has(op) ? prec : prec + 1)
      if (ASSIGN_OPS.has(op) && (left.type === 'Read' || left.type === 'Write')) {
        throw fail('读/写表达式不能作为赋值目标', '写入请用 写("组件")@属性(值)。')
      }
      left = ASSIGN_OPS.has(op)
        ? { type: 'Assign', op, target: left, value: right, line: t.line }
        : { type: 'Binary', op, left, right, line: t.line }
    }
    return left
  }

  function parseUnary() {
    const t = peek()
    if (t.type === 'keyword' && t.value === '等') {
      if (asyncDepth <= 0) {
        throw fail('「等」只能写在「异步术」里', '请把外层的「术」改成「异步术」，例如：异步术 读取() { … }')
      }
      next()
      return { type: 'Await', operand: parseUnary(), line: t.line }
    }
    if ((t.type === 'punct' && (t.value === '!' || t.value === '-' || t.value === '+')) || (t.type === 'keyword' && t.value === '非')) {
      next()
      const op = t.value === '非' ? '!' : t.value
      return { type: 'Unary', op, operand: parseUnary(), line: t.line }
    }
    return parsePostfix()
  }

  function parsePostfix() {
    let node = parsePrimary()
    for (;;) {
      const t = peek()
      if (atPunct('(')) {
        next()
        const args = []
        if (!atPunct(')')) {
          do {
            args.push(parseExpression())
          } while (atPunct(',') && next())
        }
        expectPunct(')', '函数调用的参数表要用「）」闭合。')
        node = { type: 'Call', callee: node, args, line: t.line }
        continue
      }
      if (atPunct('.')) {
        next()
        const prop = expectIdent('属性名').value
        node = { type: 'Member', object: node, property: prop, line: t.line }
        continue
      }
      if (atPunct('@')) {
        const at = next()
        const prop = expectIdent('方法名').value
        if (prop === '解' || prop === '编') {
          // 允许 值@解 和 值@解() 两种写法；JSON 方法不需要参数。
          if (atPunct('(')) {
            next()
            if (!atPunct(')')) {
              throw fail(`${prop} 不需要参数`, `写成 值@${prop} 即可。`)
            }
            next()
          }
          node = { type: 'JsonMethod', object: node, method: prop, line: at.line }
          continue
        }
        const objectName = node.type === 'Identifier' ? node.name : ''
        if (!objectName || !API_NAMESPACES[objectName]?.[prop]) {
          throw fail(
            `未知的 API：${objectName || '表达式'}@${prop}`,
            '可用的写法例如：应用@目录、文件@读文本、对话框@选文件夹，或 JSON 的 值@解 / 值@编。',
          )
        }
        node = { type: 'Member', object: node, property: prop, line: t.line }
        continue
      }
      if (atPunct('[')) {
        next()
        const index = parseExpression()
        expectPunct(']')
        node = { type: 'Index', object: node, index, line: t.line }
        continue
      }
      if (atPunct('++') || atPunct('--')) {
        const op = next().value
        node = { type: 'Update', op, prefix: false, argument: node, line: t.line }
        continue
      }
      break
    }
    return node
  }

  function parsePrimary() {
    const t = peek()

    if (t.type === 'number') {
      next()
      return { type: 'Literal', value: t.value, raw: t.raw, line: t.line }
    }
    if (t.type === 'string') {
      next()
      return { type: 'Literal', value: t.value, raw: t.raw, string: true, line: t.line }
    }
    if (t.type === 'keyword') {
      if (t.value === '真' || t.value === '假') {
        next()
        return { type: 'Literal', value: t.value === '真', raw: t.value, line: t.line }
      }
      if (t.value === '空') {
        next()
        return { type: 'Literal', value: null, raw: '空', line: t.line }
      }
      if (t.value === '无') {
        next()
        return { type: 'Literal', value: undefined, raw: '无', line: t.line }
      }
      if (t.value === '观') {
        next()
        return { type: 'Identifier', name: '观', builtin: true, line: t.line }
      }
      if (t.value === '读' || t.value === '写') {
        return parseComponentAccess(t.value)
      }
      throw fail(`「${t.value}」不能出现在这里`, '关键字只能用在语句开头，或者作为值的一部分（如 真、假、空、无）。')
    }
    if (t.type === 'ident') {
      next()
      return { type: 'Identifier', name: t.value, line: t.line }
    }
    if (atPunct('(')) {
      next()
      const expr = parseExpression()
      expectPunct(')', '括号没有闭合。')
      return expr
    }
    if (atPunct('[')) {
      next()
      const items = []
      if (!atPunct(']')) {
        do {
          items.push(parseExpression())
        } while (atPunct(',') && next())
      }
      expectPunct(']')
      return { type: 'ArrayLit', items, line: t.line }
    }
    if (atPunct('{')) {
      next()
      const entries = []
      if (!atPunct('}')) {
        do {
          const keyTok = peek()
          if (keyTok.type !== 'ident' && keyTok.type !== 'string' && keyTok.type !== 'number') {
            throw fail('这里的键名应当是名字或文字')
          }
          next()
          expectPunct(':', '键和值之间用「：」分隔。')
          entries.push({ key: keyTok.value, value: parseExpression() })
        } while (atPunct(',') && next())
      }
      expectPunct('}')
      return { type: 'ObjectLit', entries, line: t.line }
    }

    throw fail('这里应当是一个值或一个语句', '比如：数字、文字、变量名，或「布」「术」「如」等关键字开头的语句。')
  }

  return parseProgram()
}
