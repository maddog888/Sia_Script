---
name: sia-script-language
description: "Work on the Sia Script Chinese language implementation: lexer, parser, AST, code generator, runtime, keywords, component property descriptors, API definitions, Monaco grammar/completion, and language tests."
---

# Sia Script Language

## When to use

- Add/change a keyword, operator, statement, or async behavior.
- Change `读` / `写` component property syntax.
- Change component property read/write semantics.
- Add a utility or native API exposed to scripts.
- Fix compiler errors, runtime errors, Monaco highlighting/completion.
- Change generated JavaScript.

## Pipeline

```text
source
  → lexer.js        tokens (Unicode identifiers, fullwidth punctuation, strings/comments)
  → parser.js       recursive descent + precedence climbing; 读/写; async; errors
  → codegen.js      JavaScript + line map
  → compile.js      { ok, js, map, functions, ast, error }
  → runtime.js      browser runtime injected into exported HTML as a source string
```

Language tests: `tests/language.test.mjs`, `tests/runtime.test.mjs`,
`tests/componentProps.test.mjs`, `tests/apiConfig.test.mjs`.

## Syntax contract

```sia
术 问候(名) {
  归 "你好，" + 名；
}

异步术 保存() {
  试 {
    布 名 = 读("姓名框")；
    等 文件@写文本("资料.txt", 名)；
    写("结果文字")@字("已保存")；
  } 捕 (错误) {
    宣("失败：" + 错误)；
  }
}
```

Keywords:

| Chinese | JavaScript |
| --- | --- |
| `术` / `异步术` | `function` / `async function` |
| `布` / `帛` | `let` / `const` |
| `读` / `写` | runtime reads/writes, not JS keywords |
| `归` | `return` |
| `等` | `await` (async only) |
| `试` / `捕` / `终` | try/catch/finally |
| `如` / `若` / `否` | if/else if/else |
| `逐` / `于` | for / for-of |
| `恒` | while / while(true); `恒 (条件)` vs `恒 { }` |
| `出恒` / `跳恒` | break / continue |
| `当` / `为` / `余` | switch/case/default |
| `观` | console.log |
| `真` `假` `空` `无` | true/false/null/undefined |
| `且` `或` `非` | && / \|\| / ! |

Fullwidth punctuation is normalized; strings preserve content. `。` is a statement terminator.
Only postfix `++` / `--` are supported. `观` accepts multiple arguments.
JSON parse/stringify use the postfix methods `值@解` and `值@编`, compiled to
`JSON.parse` / `JSON.stringify`; empty parentheses are optional. `宣` is the native alert,
and `问` is the prompt.

## Component properties

Property separator is **`@`** only:

```sia
读("标题")@字体
读("标题")@字体()
写("输入框")@值("新数据")
```

- `.` and `。` are rejected with a migration hint.
- `!` is rejected as a property separator.
- `@` also joins native API namespaces: `应用@目录`、`文件@读文本`、`对话框@选文件夹`.
- A trailing `@解` / `@编` on a value is a JSON method, not a component property.
- `@` is the only Monaco completion trigger; component properties and namespace methods use it.
- `读/写` expressions cannot be assignment targets.
- `写` requires a property and a value.

`componentProps.js` is the single source of truth:

```js
COMPONENT_PROPS[type] = {
  primary: '值' | null,
  props: { 属性名: descriptor, ... }
}
```

Descriptor `kind` drives runtime behavior:

`value`, `slot`, `attr`, `enumAttr`, `numberAttr`, `boolAttr`, `attrToggle`,
`checked`, `classGroup`, `boolClass`, `stylePx`, `gridColumns`, `spacerHeight`,
`tag`, `table`, `tableHeaders`, `tableRows`, `options`, `selectedIndex`,
`dot`, `progress`, `progressMax`, `progressLabel`,
`image`, `visible`, `disabled`.

`values` maps Chinese labels to internal tokens/classes. Reads return Chinese labels;
writes accept both labels and internal tokens. Some class groups may not find a label
(e.g. a panel-only `text-xs` on a heading) and return an empty string.

`extra` (额外类名) is editor-only and is not exposed through `读/写`.
Property names have no aliases; use the canonical names from `COMPONENT_PROPS[type].props`.

## API configuration

`apiConfig.js` is the only name source for utility/native APIs (10 utility + 8 native):

Host method semantics and caveats: [docs/WebAPI.md](../../WebAPI.md).

- `impl`: runtime `OPS` key; do not change casually.
- `name`: recommended Chinese name; native APIs use `命名空间@方法` (e.g. `应用@目录`).
- `namespace` / `method`: native API namespace.
- `args` / `returns` / `desc` / `example`: docs and completion.
- `async`: Promise-returning (use `等`).

JSON suffix methods (`值@解` / `值@编`) are language syntax, not entries in
`API_DEFINITIONS`; their completion/hover metadata lives in `JSON_METHODS` in the same file.

There are no aliases: every API has exactly one canonical name. The parser resolves
`命名空间@方法` and codegen emits `命名空间.方法`.
The fullwidth separator `＠` is normalized to `@`, so `应用＠目录` is equivalent.

Add a native API by:

1. Add definition in `apiConfig.js`.
2. Implement `OPS[impl]` in `runtime.js`.
3. Ensure `callSia()` is used for `SiaAPI`.
4. Add tests; `apiConfig.test.mjs` verifies each `impl` exists in `RUNTIME_SOURCE`.

Do not hardcode a new API only in Monaco; completion must come from config.

## Runtime

`runtime.js` exports `RUNTIME_SOURCE` as a **source string** and is injected into exported HTML.
It is not a normal import used by the editor bundle at runtime.

It provides:

- `读值` / `读属性` / `写属性` globals (generated by codegen for `读/写`)
- component lookup by Chinese name or id (`__SIA_NAMES__`, `__SIA_COMPONENTS__`)
- component property engine (`readPropertyOn` / `writePropertyOn`)
- utility/native wrappers (`文件`, `应用`, `对话框`, `系统`, ...)
- alias registration and the `界面` namespace bag
- event binding from `__SIA_BINDINGS__` to `window.SiaProgram`
- preview console bridge (`__SIA_PREVIEW__`)

When adding component property behavior, update all of:

- `runtime.js` read/write logic
- `specs.js` render + `toHtml`
- `componentProps.js` descriptor
- tests

## Monaco language

`monaco.js` registers:

- language id `sia`
- comments (`·`, `//`; no block comments), brackets, auto-closing
- Monarch highlighting
- completion
- hover/signature/help/symbols
- themes `sia-wenmo` / `sia-xuanmo`

Completion contract:

- `@` / `＠` → current component's properties, or methods under `应用@` / `文件@` / `对话框@`.
- After a variable, `@` offers `解` / `编` when the preceding name is not a known API namespace.
- `@` is the only automatic trigger character; `quickSuggestions` is off.
- `Ctrl+Space` → full keyword/API/user-function/snippet list.
- Snippets cover `术` / `异步术` / `读` / `写` / `如` / `若` / `否` / `逐` / `恒` / `当` / `试`.

## Error model

`CompileError` carries `line`, `column`, `length`, `hint`.
Use Chinese messages with actionable examples.

Test negative cases:

```js
const out = compile('术 演示() { 读("x").值； }')
assert.equal(out.ok, false)
assert.match(out.error.message, /@/)
```

## Extension checklist

- [ ] Token added/removed in lexer.
- [ ] Parser AST branch.
- [ ] Codegen branch and line map.
- [ ] Runtime implementation if executed.
- [ ] Monaco highlight/completion updated.
- [ ] Docs (`LANGUAGE.md`, `COMPONENTS.md`) updated.
- [ ] Tests added/updated; older syntax rejection tested.
- [ ] Export page still runs in browser (runtime is a source string).
