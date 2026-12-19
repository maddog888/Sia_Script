/**
 * 词法分析。
 *
 * 处理中文关键字、全角标点、中文引号、注释、数字和 @ 分隔符。
 * 字符串内容不会被标点折算，避免破坏用户输入。
 */
import { RESERVED } from './keywords.js'
import { CompileError } from './errors.js'

/** 全角 ASCII（！～）统一折算为半角，中文输入法误触也能通过 */
const FULLWIDTH_OFFSET = 0xfee0
function normalizeFullwidthAscii(code) {
  if (code >= 0xff01 && code <= 0xff5e) return code - FULLWIDTH_OFFSET
  if (code === 0x3000) return 0x20
  return code
}

/** 中文常用标点折算 */
const PUNCT_MAP = {
  '（': '(', '）': ')', '【': '[', '】': ']', '｛': '{', '｝': '}',
  '；': ';', '，': ',', '：': ':', '。': '。', '、': ',',
  '！': '!', '＝': '=', '＋': '+', '－': '-', '＊': '*', '／': '/',
  '％': '%', '＜': '<', '＞': '>', '＆': '&', '｜': '|', '～': '~',
  '？': '?', '＇': "'", '＂': '"',
}

const QUOTE_PAIRS = {
  '“': '”', '‘': '’', '"': '"', "'": "'",
}

const MULTI_PUNCT = ['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '=>']

const LETTER = /[\p{L}_$]/u
const LETTER_OR_DIGIT = /[\p{L}\p{N}_$]/u

function isDigit(ch) {
  return ch >= '0' && ch <= '9'
}

/**
 * 词法分析
 * @returns {{tokens: Array, comments: Array}}
 */
export function tokenize(source) {
  const text = String(source ?? '')
  const tokens = []
  const comments = []
  let i = 0
  let line = 1
  let column = 1

  const peek = (offset = 0) => text[i + offset]
  const advance = () => {
    const ch = text[i++]
    if (ch === '\r') {
      if (text[i] === '\n') i++
      line++
      column = 1
      return '\n'
    }
    if (ch === '\n') {
      line++
      column = 1
      return '\n'
    }
    column++
    return ch
  }
  const error = (message, hint, startLine = line, startColumn = column, length = 1) =>
    new CompileError(message, { line: startLine, column: startColumn, length, hint })

  const pushToken = (type, value, startLine, startColumn, raw) => {
    tokens.push({
      type,
      value,
      raw: raw ?? value,
      line: startLine,
      column: startColumn,
      endLine: line,
      endColumn: column,
    })
  }

  while (i < text.length) {
    const startLine = line
    const startColumn = column
    let ch = text[i]
    const code = normalizeFullwidthAscii(ch.codePointAt(0))
    const normalized = String.fromCodePoint(code)

    // 空白
    if (normalized === ' ' || normalized === '\t' || normalized === '\n' || normalized === '\r') {
      advance()
      continue
    }
    if (ch === '\uFEFF') {
      i++
      column++
      continue
    }

    // 注释：· 与 //
    if (ch === '·' || (ch === '/' && peek(1) === '/')) {
      let raw = ''
      while (i < text.length && text[i] !== '\n' && text[i] !== '\r') {
        raw += advance()
      }
      comments.push({ text: raw, line: startLine, column: startColumn })
      continue
    }

    // 字符串
    if (QUOTE_PAIRS[ch]) {
      const close = QUOTE_PAIRS[ch]
      const open = ch
      let raw = ''
      let value = ''
      advance() // 开引号
      let closed = false
      while (i < text.length) {
        const c = text[i]
        if (c === '\\') {
          advance()
          const esc = text[i]
          if (esc === undefined) break
          advance()
          raw += '\\' + esc
          const map = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'", '”': '”', '’': '’' }
          value += map[esc] ?? esc
          continue
        }
        if (c === close) {
          advance()
          closed = true
          break
        }
        if (c === '\n' || c === '\r') {
          throw error('字符串不能跨行', '请在行尾用「+」拼接，或补上结束引号。', startLine, startColumn, column - startColumn)
        }
        raw += advance()
        value += c
      }
      if (!closed) {
        throw error(`字符串没有结束`, `还需要一个「${close}」。`, startLine, startColumn, 1)
      }
      pushToken('string', value, startLine, startColumn, open + raw + close)
      continue
    }

    // 数字
    if (isDigit(normalized)) {
      let raw = ''
      while (i < text.length) {
        const c = String.fromCodePoint(normalizeFullwidthAscii(text[i].codePointAt(0)))
        if (isDigit(c) || (c === '.' && isDigit(String.fromCodePoint(normalizeFullwidthAscii(text[i + 1]?.codePointAt(0) ?? 32))))) {
          raw += advance()
        } else break
      }
      const value = Number(raw)
      pushToken('number', value, startLine, startColumn, raw)
      continue
    }

    // 标识符 / 关键字
    if (LETTER.test(normalized) || LETTER.test(ch)) {
      let word = ''
      while (i < text.length) {
        const rawCh = text[i]
        const norm = String.fromCodePoint(normalizeFullwidthAscii(rawCh.codePointAt(0)))
        if (LETTER_OR_DIGIT.test(norm) || LETTER_OR_DIGIT.test(rawCh)) {
          word += norm
          advance()
        } else break
      }
      if (RESERVED.has(word)) {
        pushToken('keyword', word, startLine, startColumn, word)
      } else {
        pushToken('ident', word, startLine, startColumn, word)
      }
      continue
    }

    // 标点
    if (ch === '[' || ch === ']' || ch === '［' || ch === '］') {
      throw error('下标改用中文方括号「【】」', '例如：名单【0】、记录【"名"】。', startLine, startColumn, 1)
    }
    const mapped = PUNCT_MAP[ch] ?? normalized
    let matched = null
    for (const p of MULTI_PUNCT) {
      const a = String.fromCodePoint(normalizeFullwidthAscii(text[i].codePointAt(0)))
      const b = String.fromCodePoint(normalizeFullwidthAscii((text[i + 1] ?? '').codePointAt(0) ?? 0))
      if (a + b === p) {
        matched = p
        break
      }
    }
    if (matched) {
      advance()
      advance()
      pushToken('punct', matched, startLine, startColumn, matched)
      continue
    }
    if ('()[]{};,.:=+-*/%<>!?&|~。@'.includes(mapped)) {
      advance()
      pushToken('punct', mapped, startLine, startColumn, mapped)
      continue
    }

    throw error(`无法识别的字符「${ch}」`, '请检查是否混入了键盘符号或不可见字符。', startLine, startColumn, 1)
  }

  tokens.push({ type: 'eof', value: '', raw: '', line, column, endLine: line, endColumn: column })
  return { tokens, comments }
}
