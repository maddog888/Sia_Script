/** 编译错误：全中文，带行列与修复提示 */
export class CompileError extends Error {
  constructor(message, { line = 1, column = 1, length = 1, hint = '' } = {}) {
    super(message)
    this.name = 'CompileError'
    this.line = line
    this.column = column
    this.length = Math.max(1, length)
    this.hint = hint
  }

  /** 便于展示：第 3 行 第 12 列：…… */
  get location() {
    return `第 ${this.line} 行 第 ${this.column} 列`
  }
}

/** 取源码某一行（1 基），用于错误片段 */
export function lineText(source, line) {
  if (!source) return ''
  return String(source).split(/\r\n|\r|\n/)[line - 1] ?? ''
}

/** 生成带下划线的错误片段，例如：
 *   3 | 如 (甲 > 0 {
 *                   ^
 */
export function errorSnippet(source, error, context = 1) {
  const lines = []
  const start = Math.max(1, error.line - context)
  const end = Math.min(source.split(/\r\n|\r|\n/).length, error.line + context)
  for (let n = start; n <= end; n++) {
    const text = lineText(source, n)
    const gutter = String(n).padStart(3, ' ')
    lines.push(`${gutter} | ${text}`)
    if (n === error.line) {
      const pad = ' '.repeat(Math.max(0, error.column - 1))
      lines.push(`    | ${pad}${'^'.repeat(error.length)}`)
    }
  }
  return lines.join('\n')
}
