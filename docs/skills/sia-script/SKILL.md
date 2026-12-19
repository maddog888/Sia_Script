---
name: sia-script
description: "Work on the Sia Script editor project (Vue 3 + Vite + Monaco + daisyUI). Use for designer UI, component palette/inspector, project persistence, save/open/export, preview, Monaco integration, build, tests, or embedding the built editor into Sia."
---

# Sia Script Editor

## When to use

Use this skill for tasks involving:

- `src/**`, `tests/**`, `docs/**`
- the designer UI, palette, inspector, layer tree, drag interactions
- project save/open/autosave/export/preview
- Monaco language registration, completion, themes, context menu
- building `dist/index.html` and embedding it into the native Sia shell

## Current product

Sia Script is a browser/Vue low-code editor that runs inside Sia:

```text
designer components (daisyUI)
+ Chinese script (Sia Script language)
→ JavaScript
→ preview / export HTML
```

Output is a single-file `dist/index.html` (Monaco/CSS/runtime inlined, ~6.5 MB).
The default demo project includes all 19 components and all 18 APIs, with 4-space indentation,
fullwidth Chinese punctuation, and `·` line comments.

## Commands

Run from the repository root:

```bash
npm install
npm run dev       # browser mode; no SiaAPI
npm test          # node --test; currently 80 tests
npm run build     # dist/index.html
npm run smoke     # export smoke test; requires npm run build first
```

Host API reference: [docs/WebAPI.md](../../WebAPI.md) (Sia `window.SiaAPI`).

## Architecture

| Path | Responsibility |
| --- | --- |
| `src/App.vue` | Shell layout, shortcuts, drag-open, autosave wiring |
| `src/views/DesignView.vue` | Canvas layout |
| `src/views/LogicView.vue` | Monaco + compiler output/problems/console |
| `src/components/TopBar.vue` | New/open/save/export/run/theme/undo/redo |
| `src/components/PreviewModal.vue` | Same-origin preview iframe + console |
| `src/components/OpenDialog.vue` | Project/directory chooser |
| `src/designer/specs.js` | Component specs: defaults/fields/events/render/toHtml |
| `src/designer/store.js` | Project state, selection, tree ops, history, localStorage |
| `src/designer/Inspector.vue` | Property panel |
| `src/designer/Palette.vue` / `LayerTree.vue` / drag hooks | Component palette/layers/drag |
| `src/language/` | Lexer/parser/codegen/runtime/Monaco/API configs |
| `src/export/` | Preview/export HTML generation |
| `src/platform/` | SiaAPI wrapper, app storage, project IO |
| `src/editor/CodeEditor.vue` | Monaco instance, theme, markers, component resolver |
| `src/style.css` | Tailwind/daisyUI + Monaco context menu overrides |
| `docs/` | Language, components, editor, skills |

## Project model

```js
{
  version: 1,
  title: '未命名应用',
  meta: { width: 0, height: 0 },   // 0 = auto; export falls back to 1000×800
  page: { root: Node },
  script: '中文脚本',
  bindings: { 'btn-submit': { 点击: '提交' } }
}
```

Node:

```js
{ id, type, name, props, children }
```

- `id` stable for DOM/bindings; generated as `${type}-${random5}`.
- `name` unique in tree, used by `读/写`.
- `props` normalized against `SPECS[type].defaults` plus `extra: ''`.
- `bindings` filtered to existing nodes and declared events.
- `meta.width/height` are clamped to 360–1600 / 240–1200 on export.

## Editor contract (important)

These behaviors were explicitly tuned and must not regress:

### `@` component properties

```sia
读("说明文字")@字
写("说明文字")@字("新内容")
应用@目录()
文件@读文本("资料.txt")
```

- `@` is the only property separator, and also joins native API namespaces.
- Completion after `@` shows **only the target component's properties**, or the methods of
  `应用` / `文件` / `对话框` when the prefix is a namespace.
- Resolution: `CodeEditor.vue` installs `setComponentTypeResolver`, using `findNodeByRef` in `designer/store.js`.
- If the target cannot be resolved, show no property suggestions (do not fall back to all methods).

### Completion trigger

- `@` / `＠` are the only automatic trigger characters (`triggerCharacters: ['@', '＠']`).
- `quickSuggestions` is `false`; typing ordinary words does not pop suggestions.
- Keywords, builtin APIs, user functions and snippets are available via manual `Ctrl+Space`.
- `·` and `!` have no special completion behavior; `!` is only logical-not.

### Old separators

- `!` / `.` / `。` produce migration errors; `@` is correct.
- `。` is still a valid statement terminator.

## Save/open/export

- No SiaAPI at startup.
- Save/autosave/open resolve `info.appPath` only on user action (3 s timeout); export uses `dialog.saveFile`.
- Save writes `<title>.siaproj` with `fs.writeFile`; no existence check.
- Candidate dirs: `info.appPath` → page directory (`file://`).
- Save timeout: 7 s; autosave timeout: 6 s.
- The host injects its own `SiaAPI.call` with a 15 s default; `platform/sia.js` explicitly passes
  `{ timeout }`; export writes wait 500 ms for the response and then verify the file.
- Autosave debounce: 1.2 s; localStorage fallback: 500 ms.
- Autosave pauses after two consecutive failures; manual save success resets it.
- Export writes the chosen `.html` first, then `sia-script.css`; each waits 500 ms for the RPC
  response and then verifies the file via `exists` / `listDir`.
- Export normalizes Windows/Unix paths; if the CSS write fails it retries with the other
  separator and finally inlines the CSS into the HTML.
- Some Windows clients write the file but fail to serialize the `fs.writeFile` RPC response;
  export verifies with `fs.exists` / `fs.listDir` before treating it as a timeout.
- `ExportProgress.vue` shows export stage, percentage and elapsed time in the lower-right corner.
- `dialog.saveFile` and `dialog.selectFolder` must have no timeout in `platform/sia.js`; the save panel can stay open indefinitely.
- `SiaAPI.call(..., 0)` means no timer.

## Preview

- `PreviewModal.vue` iframe has **no `sandbox`**; preview is same-origin.
- `export/html.js` in preview mode bridges `window.SiaAPI` to `window.parent.SiaAPI` because native responses are evaluated in the main frame.
- When the editor runs in Sia, the preview iframe can access native APIs; do not put untrusted content in it.
- Console messages go through `postMessage` and the `__sia_console` marker.
- Output keyword is `观`; `宣` is `alert`; `问` is `prompt`; `值@解` / `值@编` are JSON parse/stringify.
- `runPreview()` refuses to open when compilation fails; it switches to logic view.

## Monaco

- Chinese UI: `import 'monaco-editor/nls/lang/zh-cn.js'` **before** `editor.main.js`.
- Current themes: `sia-wenmo` (light), `sia-xuanmo` (dark).
- `CodeEditor.vue` sets `useShadowDOM: false`: Monaco 0.58 defaults to true and renders the
  context menu inside a shadow root, where the app's daisyUI menu variables cannot reach.
- `tabSize` is 4.
- Context menu is portaled to `body`; theme variables are not inherited from `.monaco-editor`, so `style.css` must keep opaque `.context-view.monaco-menu-container` styles.
- Completion:
  - `@` is the only automatic trigger: component properties, or namespace methods.
  - `Ctrl+Space` → keywords, builtins, user functions and snippets.
- `@` never falls back to the full method list when the component type is unresolved.

## Build/embed checklist

```bash
npm test
npm run build
# dist/index.html is the embeddable artifact
```

Do not edit `dist/index.html` by hand. The repo does not own the native Sia shell; if you copy the
artifact into another project, follow that project's resource/integrity rules.

## Common failures

| Symptom | Likely cause |
| --- | --- |
| `@` lists methods | property/namespace context broken; check `componentRefBefore` and `setComponentTypeResolver` |
| ordinary typing pops suggestions | `quickSuggestions` was turned back on or extra `triggerCharacters` added |
| Save panel closes with no file | `dialog.saveFile` timed out; use timeout 0 |
| Export HTML missing | `fs.writeFile` rejected, save path bad, or CSS write order/timeout |
| Preview can't call native | parent `SiaAPI` bridge missing, or editor not running in Sia |
| Right-click menu transparent | `.context-view.monaco-menu-container` CSS removed |
| Monaco English | zh-cn NLS import removed/reordered |
| `读("姓名框")` fails | name/id mismatch, `__SIA_NAMES__` missing, or `data-sia-id` changed |
| `写(...)@字号` returns empty | heading panel has 8 sizes but runtime maps only 4 |

## Verification

- `npm test` → 80/80 currently.
- `npm run build` → `dist/index.html` ~6.5 MB.
- For interaction changes, verify in Chrome headless/Sia, not only unit tests:
  - `@` property list
  - `应用@` method list
  - ordinary typing does not pop suggestions
  - right-click menu opaque
  - preview native call works (or reports not-in-Sia in browser mode)
- For native integration, rebuild the host and check system authorization.
