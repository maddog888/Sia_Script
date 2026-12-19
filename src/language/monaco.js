/**
 * Monaco 集成。
 *
 * 只注册 Sia Script 需要的部分：
 * - 语言配置、注释、括号、自动闭合
 * - Monarch 高亮（关键字列表来自 keywords.js）
 * - 补全：关键字、工具/原生 API、用户术、读/写 后的组件属性
 * - 悬停、签名帮助、文档符号
 * - sia-wenmo / sia-xuanmo 主题
 */
import 'monaco-editor/nls/lang/zh-cn.js'
import * as monaco from 'monaco-editor/editor/editor.main.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker&inline'
import { API_WORDS, BUILTINS_ZH, COMPLETION_ITEMS, HIGHLIGHT_WORDS, KEYWORDS } from './keywords.js'
import { COMPONENT_PROPS } from './componentProps.js'
import { API_NAMESPACES, JSON_METHODS } from './apiConfig.js'
import { tolerantFunctions } from './compile.js'

// 只内联基础 worker：Sia Script 是自定义语言，不需要 TS/JSON/CSS 语言服务
window.MonacoEnvironment = {
  getWorker() {
    return new EditorWorker()
  },
}

export { monaco }

const LANGUAGE_ID = 'sia'
let registered = false

// Monaco 的 Monarch 需要一个可复用的关键字匹配表达式；
// 从 KEYWORDS 生成，新增「异步术 / 等 / 试 / 捕 / 终」时不需要再手改这里。
const KEYWORD_TOKEN_RE = new RegExp(
  '(?:' + HIGHLIGHT_WORDS.join('|') + ')(?![\\u4e00-\\u9fa5A-Za-z0-9_])',
)

// 内置函数和原生 API：从 API 配置生成，包含完整的 应用@目录 这类方法名。
const API_FUNCTION_TOKEN_RE = new RegExp(
  '(?:' +
    API_WORDS
      .filter((name) => !KEYWORDS[name])
      .sort((a, b) => b.length - a.length)
      .map((name) => name.split('@').join('[@＠]'))
      .join('|') +
    ')(?![\\u4e00-\\u9fa5A-Za-z0-9_])',
)

const CONSTANT_TOKEN_RE = /(?:真|假|空|无)(?![\u4e00-\u9fa5A-Za-z0-9_])/
const LOGICAL_OPERATOR_TOKEN_RE = /(?:且|或|非)(?![\u4e00-\u9fa5A-Za-z0-9_])/
const JSON_METHOD_TOKEN_RE = /[@＠](?:解|编)(?![\u4e00-\u9fa5A-Za-z0-9_])/

let componentTypeResolver = null

/** 由编辑器注入：把组件名称/编号解析成组件类型，用于只补当前组件的属性。 */
export function setComponentTypeResolver(resolver) {
  componentTypeResolver = typeof resolver === 'function' ? resolver : null
}

/** 从 `读("名称")@` / `写("名称")@` 中取出组件名称或编号。 */
function componentRefBefore(before) {
  const match = /(?:读|写)\s*[（(]\s*(?:"([^"]*)"|'([^']*)'|“([^”]*)”|([\p{L}\p{N}_$-]+))\s*[）)]\s*[@＠]\s*$/u.exec(before)
  return match ? (match[1] || match[2] || match[3] || match[4] || '') : ''
}

function charactersToMarker(error) {
  return {
    startLineNumber: error.line,
    startColumn: error.column,
    endLineNumber: error.line,
    endColumn: error.column + Math.max(1, error.length || 1),
    message: error.hint ? `${error.message}\n\n提示：${error.hint}` : error.message,
    severity: monaco.MarkerSeverity.Error,
  }
}

function wordRangeAt(model, position) {
  const line = model.getLineContent(position.lineNumber)
  let start = position.column - 1
  while (start > 0 && /[\p{L}\p{N}_$]/u.test(line[start - 1])) start--
  return {
    startLineNumber: position.lineNumber,
    startColumn: start + 1,
    endLineNumber: position.lineNumber,
    endColumn: position.column,
  }
}

/** 取光标处的关键字/API 名称；支持 应用@目录 这种带 @ 的完整规范名。 */
function builtinRefAt(model, position) {
  const line = model.getLineContent(position.lineNumber)
  const offset = position.column - 1
  const re = /[@＠]?[\p{L}_$][\p{L}\p{N}_$]*(?:[@＠][\p{L}_$][\p{L}\p{N}_$]*)?/gu
  let match
  while ((match = re.exec(line))) {
    const start = match.index
    const end = start + match[0].length
    if (offset >= start && offset <= end) return match[0]
    if (start > offset) break
  }
  return ''
}

function jsonMetaAt(name) {
  const match = /[@＠](解|编)$/.exec(name)
  return match ? JSON_METHODS[match[1]] : null
}

function registerLanguage() {
  if (registered) return
  registered = true

  monaco.languages.register({ id: LANGUAGE_ID, aliases: ['Sia Script'], extensions: ['.sia'] })

  monaco.languages.setLanguageConfiguration(LANGUAGE_ID, {
    comments: { lineComment: '·' },
    brackets: [
      ['{', '}'],
      ['｛', '｝'],
      ['(', ')'],
      ['（', '）'],
      ['【', '】'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '｛', close: '｝' },
      { open: '(', close: ')' },
      { open: '（', close: '）' },
      { open: '【', close: '】' },
      { open: '“', close: '”' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '｛', close: '｝' },
      { open: '(', close: ')' },
      { open: '（', close: '）' },
      { open: '【', close: '】' },
      { open: '"', close: '"' },
    ],
    indentationRules: {
      increaseIndentPattern: /(\{|｛|（)\s*$/,
      decreaseIndentPattern: /^\s*[})）】｝]/,
    },
  })

  monaco.languages.setMonarchTokensProvider(LANGUAGE_ID, {
    defaultToken: '',
    tokenPostfix: '.sia',
    keywords: Object.keys(KEYWORDS),
    tokenizer: {
      root: [
        [/[ \t\r\n]+/, 'white'],
        [/·.*$/, 'comment'],
        [/\/\/.*$/, 'comment'],
        [/“/, 'string', '@strCurly'],
        [/"/, 'string', '@strDouble'],
        [/'/, 'string', '@strSingle'],
        [/\d+(?:\.\d+)?/, 'number'],
        [CONSTANT_TOKEN_RE, 'constant'],
        [LOGICAL_OPERATOR_TOKEN_RE, 'operator'],
        [JSON_METHOD_TOKEN_RE, 'function'],
        [API_FUNCTION_TOKEN_RE, 'function'],
        [KEYWORD_TOKEN_RE, 'keyword'],
        // 用户定义的术：声明名和调用点后面会跟括号，统一按函数着色。
        [/[a-zA-Z_\u4e00-\u9fa5][a-zA-Z0-9_\u4e00-\u9fa5]*(?=\s*[（(])/, 'function'],
        [/[a-zA-Z_\u4e00-\u9fa5][a-zA-Z0-9_\u4e00-\u9fa5]*/, 'identifier'],
        [/[{}()（）【】｛｝；，：。@＠．]/, 'delimiter'],
        [/[+\-*/%=<>!&|^~?＋－＊／％＜＞！＆｜＝]+/, 'operator'],
      ],
      strCurly: [
        [/[^”\\]+/, 'string'],
        [/\\./, 'string.escape'],
        [/”/, 'string', '@pop'],
      ],
      strDouble: [
        [/[^"\\]+/, 'string'],
        [/\\./, 'string.escape'],
        [/"/, 'string', '@pop'],
      ],
      strSingle: [
        [/[^'\\]+/, 'string'],
        [/\\./, 'string.escape'],
        [/'/, 'string', '@pop'],
      ],
    },
  })

  monaco.languages.registerCompletionItemProvider(LANGUAGE_ID, {
    triggerCharacters: ['@', '＠'],
    provideCompletionItems(model, position, context) {
      const range = wordRangeAt(model, position)
      const before = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
      const propertyContext = /(?:读|写)\s*[（(].*[）)]\s*[@＠]\s*$/u.test(before)

      // @ 后优先补当前组件属性。
      if (propertyContext) {
        const ref = componentRefBefore(before)
        const type = ref && componentTypeResolver ? componentTypeResolver(ref) : ''
        const props = type ? Object.keys(COMPONENT_PROPS[type]?.props || {}) : []
        return {
          suggestions: props.map((property) => ({
            label: property,
            kind: monaco.languages.CompletionItemKind.Property,
            insertText: property,
            documentation: '当前组件属性',
            detail: '属性',
            range,
            sortText: `4${property}`,
          })),
        }
      }

      // 应用@ / 文件@ / 对话框@：只补该命名空间下的方法。
      const apiContext = /([\p{L}_$][\p{L}\p{N}_$]*)[@＠]\s*$/u.exec(before)
      if (apiContext) {
        const namespace = apiContext[1]
        const methods = API_NAMESPACES[namespace]
        if (!methods) {
          return {
            suggestions: Object.keys(JSON_METHODS).map((method) => {
              const meta = JSON_METHODS[method]
              return {
                label: method,
                kind: monaco.languages.CompletionItemKind.Function,
                insertText: method,
                documentation: meta.desc,
                detail: 'JSON 方法',
                range,
                sortText: `4${method}`,
              }
            }),
          }
        }
        return {
          suggestions: Object.keys(methods).map((method) => {
            const name = `${namespace}@${method}`
            const meta = BUILTINS_ZH[name]
            return {
              label: method,
              kind: monaco.languages.CompletionItemKind.Function,
              insertText: method,
              documentation: meta ? meta.desc : `${name}()`,
              detail: 'API 方法',
              range,
              sortText: `4${method}`,
            }
          }),
        }
      }

      if (context?.triggerCharacter === '@' || context?.triggerCharacter === '＠') {
        return { suggestions: [] }
      }
      // 手动触发时没有 context.triggerCharacter；孤立 @ / ＠ 也不应列出全量补全。
      if (/[@＠]\s*$/u.test(before)) return { suggestions: [] }

      const functionNames = tolerantFunctions(model.getValue())
      const snippets = {
        术: '术 ${1:名字}(${2:参数}) {\n  $0\n}',
        异步术: '异步术 ${1:名字}(${2:参数}) {\n  $0\n}',
        读: '读("${1:组件}")${0}',
        写: '写("${1:组件}")@${2:属性}(${3:值})',
        如: '如 (${1:条件}) {\n  $0\n}',
        若: '若 (${1:条件}) {\n  $0\n}',
        否: '否 {\n  $0\n}',
        逐: '逐 (${1:项} 于 ${2:表}) {\n  $0\n}',
        恒: '恒 (${1:条件}) {\n  $0\n}',
        当: '当 (${1:值}) {\n  为 ${2:情况} {\n    $0\n  }\n  余 {\n  }\n}',
        试: '试 {\n  $0\n} 捕 (${1:错误}) {\n  \n}',
      }

      const suggestions = []
      for (const [label, snippet] of Object.entries(snippets)) {
        suggestions.push({
          label,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: snippet,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: KEYWORDS[label]?.desc || '',
          detail: KEYWORDS[label]?.js,
          range,
          sortText: `0${label}`,
        })
      }

      for (const item of COMPLETION_ITEMS) {
        if (item.type === 'keyword') {
          if (snippets[item.word]) continue
          suggestions.push({
            label: item.word,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: item.word,
            documentation: `${item.desc}\n\n对应 JavaScript：${item.js}`,
            detail: item.kind,
            range,
            sortText: `1${item.word}`,
          })
        } else {
          suggestions.push({
            label: item.word,
            kind: monaco.languages.CompletionItemKind.Function,
            insertText: item.word,
            documentation: `${item.desc}\n\n用法：${item.word}(${item.args})`,
            detail: item.args,
            range,
            sortText: `2${item.word}`,
          })
        }
      }

      for (const name of functionNames) {
        suggestions.push({
          label: name,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: `${name}()`,
          documentation: '你在Sia Script定义的术',
          detail: '术',
          range,
          sortText: `3${name}`,
        })
      }

      return { suggestions }
    },
  })

  monaco.languages.registerHoverProvider(LANGUAGE_ID, {
    provideHover(model, position) {
      const ref = builtinRefAt(model, position)
      if (!ref) return null
      if (KEYWORDS[ref]) {
        const meta = KEYWORDS[ref]
        return {
          contents: [
            { value: `**${ref}**　${meta.kind}` },
            { value: meta.desc },
            { value: '```sia\n' + meta.example + '\n```' },
            { value: `编译为 JavaScript：\`${meta.js}\`` },
          ],
        }
      }
      if (BUILTINS_ZH[ref]) {
        const meta = BUILTINS_ZH[ref]
        return {
          contents: [
            { value: `**${ref}**　内置函数` },
            { value: meta.desc },
            { value: '```sia\n' + meta.example + '\n```' },
          ],
        }
      }
      const jsonMeta = jsonMetaAt(ref)
      if (jsonMeta) {
        return {
          contents: [
            { value: `**${ref}**　JSON 方法` },
            { value: jsonMeta.desc },
            { value: '```sia\n' + jsonMeta.example + '\n```' },
          ],
        }
      }
      return null
    },
  })

  monaco.languages.registerSignatureHelpProvider(LANGUAGE_ID, {
    signatureHelpTriggerCharacters: ['(', '（'],
    provideSignatureHelp(model, position) {
      const text = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
      const match = /([@＠]?[\p{L}_$][\p{L}\p{N}_$]*(?:[@＠][\p{L}_$][\p{L}\p{N}_$]*)?)\s*[（(][^（()）]*$/u.exec(text)
      if (!match) return null
      const name = match[1]
      const meta = BUILTINS_ZH[name] || jsonMetaAt(name)
      if (!meta) return null
      return {
        value: {
          signatures: [
            {
              label: `${name}(${meta.args})`,
              documentation: meta.desc,
              parameters: meta.args.split(/[,，]\s*/).filter(Boolean).map((label) => ({ label })),
            },
          ],
          activeSignature: 0,
          activeParameter: 0,
        },
        dispose() {},
      }
    },
  })

  monaco.languages.registerDocumentSymbolProvider(LANGUAGE_ID, {
    provideDocumentSymbols(model) {
      const symbols = []
      const lines = model.getValue().split(/\r\n|\r|\n/)
      const re = /(?:异步术|术)\s*([\p{L}_$][\p{L}\p{N}_$]*)/u
      lines.forEach((line, index) => {
        const match = re.exec(line)
        if (!match) return
        symbols.push({
          name: match[1],
          detail: '术',
          kind: monaco.languages.SymbolKind.Function,
          range: new monaco.Range(index + 1, 1, index + 1, line.length + 1),
          selectionRange: new monaco.Range(index + 1, match.index + 1, index + 1, match.index + match[0].length + 1),
        })
      })
      return symbols
    },
  })
}

function defineThemes() {
  monaco.editor.defineTheme('sia-xuanmo', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '8C99A6', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'FF7AB2', fontStyle: 'bold' },
      { token: 'function', foreground: '67B7A4' },
      { token: 'constant', foreground: 'FF9F0A' },
      { token: 'number', foreground: 'D9C97C' },
      { token: 'string', foreground: 'FF8170' },
      { token: 'string.escape', foreground: 'F2B880' },
      { token: 'identifier', foreground: 'E6E6E6' },
      { token: 'operator', foreground: 'D4D4D4' },
      { token: 'delimiter', foreground: '9AA0A6' },
    ],
    colors: {
      'editor.background': '#1F1F24',
      'editor.foreground': '#E6E6E6',
      'editorLineNumber.foreground': '#6B7280',
      'editorLineNumber.activeForeground': '#C9D1D9',
      'editor.selectionBackground': '#3A4D63',
      'editor.inactiveSelectionBackground': '#2A3645',
      'editor.lineHighlightBackground': '#27292E',
      'editorCursor.foreground': '#FF7AB2',
      'editorIndentGuide.background1': '#343A40',
      'editorIndentGuide.activeBackground1': '#4B5563',
      'editorWidget.background': '#25272C',
      'editorWidget.border': '#3A3F47',
      'editorSuggestWidget.background': '#25272C',
      'editorSuggestWidget.selectedBackground': '#3A4D63',
      'editorHoverWidget.background': '#25272C',
      'menu.background': '#25272C',
      'menu.foreground': '#E6E6E6',
      'menu.selectionBackground': '#3A4D63',
      'menu.selectionForeground': '#E6E6E6',
      'menu.border': '#3A3F47',
      'menu.separatorBackground': '#3A3F47',
      'editorBracketMatch.background': '#3A4D63',
      'editorBracketMatch.border': '#FF7AB2',
    },
  })

  monaco.editor.defineTheme('sia-wenmo', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '5D6C79', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'AA0D91', fontStyle: 'bold' },
      { token: 'function', foreground: '5C2699' },
      { token: 'constant', foreground: '9A6700' },
      { token: 'number', foreground: '1C00CF' },
      { token: 'string', foreground: 'C41A16' },
      { token: 'string.escape', foreground: '8C5A3B' },
      { token: 'identifier', foreground: '1F2328' },
      { token: 'operator', foreground: '6B4E3D' },
      { token: 'delimiter', foreground: '5F6B76' },
    ],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#1F2328',
      'editorLineNumber.foreground': '#9CA3AF',
      'editorLineNumber.activeForeground': '#4B5563',
      'editor.selectionBackground': '#CCE3FF',
      'editor.inactiveSelectionBackground': '#E8F2FF',
      'editor.lineHighlightBackground': '#F6F8FA',
      'editorCursor.foreground': '#AA0D91',
      'editorIndentGuide.background1': '#E5E7EB',
      'editorIndentGuide.activeBackground1': '#CBD5E1',
      'editorWidget.background': '#FFFFFF',
      'editorWidget.border': '#D0D7DE',
      'editorSuggestWidget.background': '#FFFFFF',
      'editorSuggestWidget.selectedBackground': '#DCEBFF',
      'editorHoverWidget.background': '#FFFFFF',
      'menu.background': '#FFFFFF',
      'menu.foreground': '#1F2328',
      'menu.selectionBackground': '#DCEBFF',
      'menu.selectionForeground': '#1F2328',
      'menu.border': '#D0D7DE',
      'menu.separatorBackground': '#D0D7DE',
      'editorBracketMatch.background': '#E8F2FF',
      'editorBracketMatch.border': '#AA0D91',
    },
  })
}

export function setupMonaco() {
  registerLanguage()
  defineThemes()
  return monaco
}

export function setEditorTheme(themeName) {
  monaco.editor.setTheme(themeName)
}

export function markersFor(error) {
  return error ? [charactersToMarker(error)] : []
}

export function setMarkers(model, error) {
  if (!model) return
  monaco.editor.setModelMarkers(model, 'sia', markersFor(error))
}
