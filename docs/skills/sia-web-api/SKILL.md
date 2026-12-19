---
name: sia-web-api
description: "Call and wrap the Sia window.SiaAPI bridge from Sia Script. Covers the editor-side platform wrapper, the exported-page runtime wrapper, timeout/cancel/error semantics, file/dialog/info methods, authorization, preview bridging, and debugging native calls that hang or fail."
---

# Sia Web API (Sia Script integration)

## When to use

- Call native files/dialogs/info from the editor or an exported page.
- Debug `SiaAPI` hangs, timeouts, cancellation, or “未授权” errors.
- Add or change a native method in `apiConfig.js` / `runtime.js`.
- Work on save/open/export in `platform/` or preview bridging.
- Review security of a page calling native APIs.

Full host contract: [docs/WebAPI.md](../../WebAPI.md). That document describes the
Sia host's `window.SiaAPI`. This skill describes how Sia Script uses it.

The repository does not own the native Sia shell. It relies on:

- `src/platform/sia.js` — editor-side wrapper (not the host-injected bridge script);
- `src/language/runtime.js` — exported-page/preview wrapper and script API;
- `src/platform/appStorage.js` / `src/platform/projectIO.js` — save/open/export flows.

## Bridge contract

```js
const data = await window.SiaAPI.call(method, params, options)
```

- `window.SiaAPI` is injected by the Sia host. In the browser it is absent.
- The host script and both Sia clients share the same `window.SiaAPI` protocol; the project
  never ships or rewrites that injected file.
- `call()` may return a value or a Promise; wrappers always `Promise.resolve` it.
- The host `call(method, params, options)` defaults to 15 s for non-dialog calls and 0 for
  `dialog.*`. `platform/sia.js` passes the project timeout through as `{ timeout }`; export
  writes use a 500 ms response window and then verify the file on disk.
- Native envelope: `{ type: 'rpc', id, method, status: 'success' | 'error', data }`.
- `status: 'success'` resolves `data`; `status: 'error'` rejects `data`.
- Rejected `data` is often a string (`"FILE_NOT_FOUND"`, `"missing path"`), not an `Error`.
- The project never probes authorization at startup. Native calls happen only on user actions
  (save / open / export / autosave) or when user code explicitly calls them.

Host default timeouts in `sia.js`:

- `dialog.*`: **0** (no timer, the user may take any amount of time);
- other methods: **15000 ms**.

Both project wrappers override or select timeouts explicitly; see below.

## Two wrappers

| Layer | File | Timeout | Used by |
| --- | --- | --- | --- |
| Editor platform | `src/platform/sia.js` | default 15 s; `0` = no timer | save/open/export, appStorage |
| Exported runtime | `src/language/runtime.js` (`callSia`) | 15 s for normal calls; dialog ops pass 0 | scripts in preview / exported HTML |

Do not confuse them:

- Editor dialogs (`pickFolder`, `pickSavePath`) call `dialog.*` with **timeout 0**, matching the
  host default, so the panel can stay open.
- Exported-page `对话框@选文件夹` / `对话框@选保存` pass timeout 0, matching the host's dialog default.
- Other exported-page calls use 15 s; `callSia(method, params, timeout)` supports a custom timeout.

## Timeouts and errors (editor wrapper)

```js
call(method, params = {}, timeout = 15000)
```

- `timeout > 0`: reject after N ms with code `TIMEOUT`.
- `timeout = 0`: no timer.
- Not in Sia: code `NO_SIA`.
- Host rejection: code `SIA_ERROR` (or `CANCELLED` when preserved).
- Empty error message is normalized to `CANCELLED`.

`errorText()` maps:

| Code | Text |
| --- | --- |
| `NO_SIA` | 当前不在 Sia 中运行（浏览器模式） |
| `TIMEOUT` | Sia 未响应：可能未开启系统功能授权 |
| `CANCELLED` | 已取消 |
| `SIA_ERROR` | host message |

The runtime wrapper (`callSia`) rejects with Chinese text, including:
`当前不在 Sia 中运行，无法调用系统功能` and
`Sia 15 秒未响应：请确认已开启「系统功能」授权`.

## Methods used by Sia Script

| SiaAPI method | Wrapper | Expected result |
| --- | --- | --- |
| `info.appPath` | `getAppPath` / `应用@目录` | directory string with trailing `/`; created if missing |
| `fs.readFile` | `readTextFile` / `文件@读文本` | file text; missing = `FILE_NOT_FOUND`; unreadable = `READ_ERROR` |
| `fs.writeFile` | `writeTextFile` / `文件@写文本` | success; runtime returns `true`; parent dirs are not created |
| `fs.exists` | `exists` / `文件@存在` | `{ exists: boolean }`; status is always success |
| `fs.listDir` | `listDir` / `文件@列目录` | **JSON array string**; missing path = `"[]"` |
| `dialog.selectFolder` | `pickFolder` / `对话框@选文件夹` | path, or `""` + status error on cancel |
| `dialog.saveFile` | `pickSavePath` / `对话框@选保存` | path, or `""` + status error on cancel |
| `SiaAPI.call` | `系统` | raw escape hatch |

Notes:

- Script names use `命名空间@方法` (e.g. `应用@目录`); there are no flat aliases.
- `fs.listDir` is parsed with `JSON.parse`; items may be strings or `{ name }`.
- `fs.exists` is normalized to a boolean; runtime treats `true` or `{ exists: true }` as true.
- `fs.readFile` can resolve the literal string `"READ_ERROR"` when the file exists but is not
  valid UTF-8; `readTextFile` passes it through, so open/import will fail to parse it.
- `fs.writeFile` failure may still carry `data: "已执行"` with `status: "error"`; the wrapper
  rejects, so callers should use the rejection, not the data string.
- `info.appPath` is the app **download** directory (`~/Documents/Sia/<app>/`), not an install dir.
- Editor wrapper: an empty host error is normalized to `CANCELLED`, so cancelled dialogs return
  `null` (Sia Script `空`).
- Runtime wrapper: only `code: 'CANCELLED'` or a message containing `cancel` / `取消` is treated
  as cancellation. The host reports dialog cancel as `data: ""` with `status: "error"`, so an
  exported-page dialog may reject instead of returning `null`; see the host doc.

## Host methods not wrapped by Sia Script

The host exposes more than the 8 project APIs. They are reachable through `系统`, but are
not part of the default script API or completion:

| Method | Result / caveat |
| --- | --- |
| `fs.deleteFile` | moves to Trash; `"deleted"` |
| `fs.cmp` / `fs.decmp` | archive helpers; `"已执行"` |
| `fs.get` | HTTP(S) text; non-http/network failure = `""` with success |
| `fs.run` | `{ run: boolean }`; `status` always success; `admin` must be the string `'true'` |
| `dialog.selectFile` | file path, or `""` on cancel |
| `dialog.alert` | `"已执行"`; `window.alert` is rewritten to this and is not awaitable |
| `dialog.download` | stub; returns `"started"` but does not download |
| `info.os` | **JSON string**, not an object |
| `info.filePath` | last completed download path; empty before any download |
| `info.uuid` | 64-char uppercase machine code |
| `sia.pro` | no RPC response; Promise times out; fire-and-forget |
| `SiaAPI.on/off/emit` | page-local event bus; host does not push events currently |

Read the host reference before using these from a script.

## Save/open/export timeouts

| Operation | Timeout |
| --- | --- |
| resolve `info.appPath` | 3 s |
| save project | 7 s |
| autosave | 6 s |
| list folder when opening | 4 s |
| read project file | 6 s |
| export HTML | 500 ms response, then verify up to 15 s |
| export CSS | 500 ms response, then verify up to 15 s |
| `dialog.selectFolder` / `dialog.saveFile` (editor) | 0 (no timer) |

Export order: write HTML first, then `sia-script.css`, so a CSS failure still leaves the main page.
Browser mode does not call native APIs; it downloads HTML/CSS and loads files via `<input type=file>`.

## Authorization model

- System API authorization is off by default in Sia.
- `SiaBridge` checks `systemAPIEnabled` before dispatching any RPC.
- If authorization is off, the page receives **no response** and a native Toast is shown.
- Non-dialog calls then time out after 15 s.
- `dialog.*` defaults to no timeout in the host. Both the editor wrapper and exported runtime pass
  timeout 0 for dialogs, so a missing authorization can leave a dialog Promise waiting until cancel.
- Sia Script does not use `info.appPath` as an authorization probe.
- After enabling authorization, retry the save/open/export action; the wrapper does not cache a
  “denied” state.

## Preview bridging

`buildHtml({ preview: true })` adds:

```js
window.__SIA_PREVIEW__ = true;
window.SiaAPI = window.parent.SiaAPI; // when available
```

`PreviewModal.vue` renders the iframe with **no `sandbox`**, same-origin.
Consequences:

- Native responses are evaluated in the main frame, so the parent bridge is required.
- Preview code can call real native APIs when the editor runs in Sia.
- Preview code can also access parent localStorage/DOM. Only run trusted projects.
- This is an intentional exception to the host doc's general rule “do not expose SiaAPI to
  untrusted iframes”; treat the project as code.

## Security

- Native APIs are powerful; treat `.siaproj` / exported HTML as code, not data.
- Do not call native APIs at startup just to “probe authorization”.
- `系统` can reach any host method, including `fs.run`; the project does not wrap `fs.run`
  directly, but do not expose the escape hatch to untrusted users.
- `fs.run admin` executes as root via AppleScript; only use it with explicit user intent.
- Paths come from user/project input: use `joinPath` / `safeFileName`; don't concatenate blindly.
- `platform/sia.js` normalizes `file://` URLs and Windows drive/UNC paths before `fs.*` calls.
- A Windows client may perform `fs.writeFile` but fail to build the RPC response; export
  verifies the file via `fs.exists` / `fs.listDir` instead of trusting the response alone.
- `info.appPath` is a download directory, not a trusted install location.
- Exported HTML does not inject SiaAPI calls, but if the host exposes `SiaAPI`, user code can use it.
- Do not load untrusted HTML into the preview iframe.

## Debugging checklist

1. Is the editor/exported page actually running in Sia (`window.SiaAPI` present)?
2. Is the toolbar “系统功能已授权” enabled? (Unanswered RPCs are the usual cause.)
3. Is the method name exactly correct (`fs.readFile`, not `fs.read`)?
4. Is the result a JSON string (`fs.listDir`, `info.os`)?
5. Did a dialog hang (timeout 0, host default) or did the user cancel (`""`)?
6. For `fs.run`, check `result.run`; `status` is always success.
7. For saves, which candidate directory was tried? Check `ui.lastSavePath` / `ui.lastSaveError`.
8. For preview, is the parent `SiaAPI` bridge present and the iframe still unsandboxed?
9. Reproduce with a minimal project before changing the editor or runtime.
