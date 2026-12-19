# Sia Web API 文档

> 适用范围：Sia 桌面客户端暴露给页面的 `window.SiaAPI`。
>
> Sia 会向页面注入 `sia.js`，由宿主完成 JSON-RPC 分发。本仓库只通过
> `src/platform/sia.js` 与 `src/language/runtime.js` 使用其中一部分接口；
> 其余接口可通过 `系统` 触达。
>
> 本文档描述的是当前桥接协议的实际行为，包括一些兼容语义。具体平台差异以对应
> Sia 客户端为准。

---

## 目录

1. [运行环境与调用方式](#1-运行环境与调用方式)
2. [统一响应与错误语义](#2-统一响应与错误语义)
3. [系统功能授权门禁](#3-系统功能授权门禁)
4. [通用约定](#4-通用约定)
5. [API 快速索引](#5-api-快速索引)
6. [文件 API（fs.*）](#6-文件-apifs)
7. [对话框 API（dialog.*）](#7-对话框-apidialog)
8. [信息与专业版 API（info.* / sia.pro）](#8-信息与专业版-apiinfo--siapro)
9. [事件 API（SiaAPI.on / off / emit）](#9-事件-apisiaapion--off--emit)
10. [完整调用示例](#10-完整调用示例)
11. [TypeScript 类型参考](#11-typescript-类型参考)
12. [常见问题与兼容性陷阱](#12-常见问题与兼容性陷阱)
13. [安全模型](#13-安全模型)

---

## 1. 运行环境与调用方式

`SiaAPI` 由 `sia.js` 在文档开始阶段注入：

```js
window.SiaAPI
```

页面必须运行在 Sia 的 WKWebView 内。用普通 Chrome/Safari 打开同一页面时，`window.SiaAPI` 不存在。

### 1.1 基础调用

```js
const data = await window.SiaAPI.call(method, params, options)
```

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `method` | `string` | 是 | API 方法名，例如 `fs.readFile` |
| `params` | `object` | 否 | 方法参数，默认 `{}` |
| `options.timeout` | `number` | 否 | 超时毫秒数；`0` 表示不超时 |

返回值是一个 `Promise`：

- 原生 `status: "success"`：`resolve(data)`；
- 原生 `status: "error"`：`reject(data)`；
- 超时：`reject("SiaAPI timeout")`。

### 1.2 默认超时

`sia.js` 的默认值：

- `dialog.*`：**0，不超时**（等用户操作）；
- 其他所有 API：**15000ms**。

可以通过第三个参数覆盖：

```js
// 3 秒超时
await SiaAPI.call('info.os', {}, { timeout: 3000 })

// 完全不超时
await SiaAPI.call('dialog.selectFile', {}, { timeout: 0 })
```

### 1.3 底层协议

网页调用 `SiaAPI.call` 后，实际发送的 JSON 为：

```json
{
  "type": "rpc",
  "id": "0d3f...",
  "method": "fs.readFile",
  "params": { "path": "~/Documents/Sia/index.html" }
}
```

macOS 使用：

```js
window.webkit.messageHandlers.SiaBridge.postMessage(raw)
```

原生响应：

```json
{
  "type": "rpc",
  "id": "0d3f...",
  "method": "fs.readFile",
  "status": "success",
  "data": "<!doctype html>..."
}
```

`SiaAPI.handleResponse` 根据 `id` 找到 Promise，并解包 `data`。

> 页面代码通常不需要直接操作 `window.webkit.messageHandlers` 或 `handleResponse`。

### 1.4 `window.alert` 已被重写

`sia.js` 会把：

```js
window.alert(message)
```

重写为：

```js
SiaAPI.call('dialog.alert', { message })
```

它不会返回 Promise，也不会等用户点击。需要等用户确认时，请直接使用 `dialog.alert`。

---

## 2. 统一响应与错误语义

### 2.1 原生响应信封

```ts
type SiaRPCResponse = {
  type: 'rpc'
  id: string
  method: string
  status: 'success' | 'error'
  data: unknown
}
```

`SiaAPI.call` 已经把信封拆开：

```js
try {
  const data = await SiaAPI.call('fs.exists', { path: '~/Documents/Sia' })
  // data = { exists: true }
} catch (data) {
  // data 是原生回传的 data，不一定是 Error 对象
}
```

### 2.2 错误值不一定是 `Error`

例如：

```js
try {
  await SiaAPI.call('fs.readFile', { path: '/not/exist' })
} catch (data) {
  console.log(data) // "FILE_NOT_FOUND"
}
```

因此建议统一转换：

```js
function errorText(value) {
  if (typeof value === 'string') return value
  if (value?.message) return value.message
  return String(value)
}
```

### 2.3 注意 `status` 与业务失败

部分方法即使业务失败，原生 `status` 仍为 `success`：

- `fs.run`：永远返回 `status: "success"`、`data: { run: boolean }`；
- `fs.readFile`：文件存在但内容不是 UTF-8 时，data 为 `"READ_ERROR"` 且 `status: "success"`；
- `fs.get`：非 http(s) URL 或网络失败可能返回空字符串，仍为 `status: "success"`；
- `fs.exists`：文件不存在也返回 `status: "success"`，通过 `exists` 字段判断。

调用方必须同时检查 `data`。

---

## 3. 系统功能授权门禁

这是最容易导致“页面没有反应”的原因。

`SiaBridge.handle` 在解析任何 RPC 之前先检查：

```swift
guard state.systemAPIEnabled else {
    // 显示 Toast
    // 直接 return，不发送 RPC 响应
}
```

意味着：

- `fs.*`、`dialog.*`、`info.*`、`sia.pro` 全部被拦截；
- 页面不会收到错误响应；
- 非 `dialog.*` 调用会在 15 秒后 `reject("SiaAPI timeout")`；
- `dialog.*` 默认 0 超时，如果页面等 Promise，会**一直等**；
- 系统会显示“系统功能调用失败”的 Toast。

因此调用前应确认窗口工具栏的系统功能授权已开启。对于 `dialog.*`，建议在业务代码中传入有限超时：

```js
const path = await SiaAPI.call('dialog.selectFile', {}, { timeout: 120000 })
```

未授权时，`dialog.selectFile` 不会打开面板。

---

## 4. 通用约定

### 4.1 路径

文件 API 的 `path` 支持：

- 绝对路径：`/Users/me/Documents/Sia/...`
- `~` 和 `~/...`：会展开到当前用户 Home；
- `file://` URL：会转成 POSIX 路径；
- 反斜杠 `\`：统一替换为 `/`；
- NUL 字符会被移除。

`fs.listDir` 还会去掉路径末尾多余 `/`。

### 4.2 官方页面与远程页面

Sia 区分：

- **官方内置页面**：`file://.../Sia/Resources/index.html` 等；
- **远程/普通页面**：`http(s)://`、localhost、用户页面等。

影响：

- 非官方页面执行 `fs.run` 会先弹“执行确认”；
- 非官方页面读写/删除敏感路径会弹“安全提示”；
- 官方页面跳过这些确认；
- 系统功能授权门禁对所有页面生效。

敏感路径包括系统目录 `/System`、`/Library`、`/Applications`、`/usr`、`/bin`、`/sbin`、`/etc`，以及 `.app`、`.sh`、`.command`、`.dmg` 等扩展名。

### 4.3 执行确认与管理员授权

`fs.run` 的参数 `admin`：

```js
{ admin: 'true' }
```

必须传**非空字符串**。原生实现是：

```swift
let admin = !(params["admin"] as? String ?? "").isEmpty
```

传 `true`（布尔值）会被忽略，按非管理员执行。

管理员模式通过：

```applescript
do shell script "..." with administrator privileges
```

弹出 macOS 管理员授权。

---

## 5. API 快速索引

| 方法 | 参数 | 成功 data | 说明 |
| --- | --- | --- | --- |
| `fs.readFile` | `path` | `string` | 读取 UTF-8 文本 |
| `fs.writeFile` | `path`, `content` | `"已执行"` | 写入 UTF-8 文本 |
| `fs.deleteFile` | `path` | `"deleted"` | 移到废纸篓 |
| `fs.exists` | `path` | `{ exists: boolean }` | 路径是否存在 |
| `fs.listDir` | `path` | `string`（JSON 数组字符串） | 目录列表 |
| `fs.cmp` | `path`, `name` | `"已执行"` | 压缩 |
| `fs.decmp` | `path`, `name` | `"已执行"` | 解压 |
| `fs.get` | `path`（URL） | `string` | HTTP(S) GET 文本 |
| `fs.run` | `path`, `admin?` | `{ run: boolean }` | 执行命令 |
| `dialog.selectFolder` | — | `string` | 选择目录 |
| `dialog.selectFile` | — | `string` | 选择文件 |
| `dialog.saveFile` | — | `string` | 保存路径 |
| `dialog.alert` | `message` | `"已执行"` | 系统提示框 |
| `dialog.download` | `url` | `"started"` | 仅 stub，不实际下载 |
| `info.os` | — | `string`（JSON 字符串） | 系统信息 |
| `info.filePath` | — | `string` | 最近下载路径 |
| `info.appPath` | — | `string` | 当前应用下载目录 |
| `info.uuid` | — | `string` | 机器码 |
| `sia.pro` | — | 无响应 | 触发专业版刷新 |

---

## 6. 文件 API（fs.*）

所有 `fs.*` 都需要系统功能授权。`path` 缺失时会返回：

```json
{
  "status": "error",
  "data": "missing path"
}
```

### 6.1 `fs.readFile`

读取 UTF-8 文本文件。

```js
const text = await SiaAPI.call('fs.readFile', {
  path: '~/Documents/Sia/app/index.html'
})
```

参数：

| 参数 | 类型 | 必填 |
| --- | --- | --- |
| `path` | `string` | 是 |

返回：

- 成功：`data` 为文件文本，`status: "success"`；
- 文件不存在：`status: "error"`，`data: "FILE_NOT_FOUND"`；
- 文件存在但读取失败：`status: "success"`，`data: "READ_ERROR"`。

示例：

```js
try {
  const text = await SiaAPI.call('fs.readFile', { path: '~/Documents/Sia/key' })
  if (text === 'READ_ERROR') {
    // 存在但无法按 UTF-8 读取
  }
} catch (data) {
  // "FILE_NOT_FOUND"
}
```

### 6.2 `fs.writeFile`

以 UTF-8 覆盖写入文件。**不会自动创建父目录。**

```js
await SiaAPI.call('fs.writeFile', {
  path: '~/Documents/Sia/hello.txt',
  content: 'hello'
})
```

参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `path` | `string` | 是 | 目标路径 |
| `content` | `string` | 否 | 默认空字符串 |

返回：

```json
{ "status": "success", "data": "已执行" }
```

失败时通常仍是 `data: "已执行"`，但 `status: "error"`，例如父目录不存在、路径不可写、用户在安全提示中拒绝。

### 6.3 `fs.deleteFile`

将文件或目录移动到**废纸篓**，不是永久删除。

```js
await SiaAPI.call('fs.deleteFile', {
  path: '~/Documents/Sia/old.txt'
})
```

返回：

- 成功：`data: "deleted"`，`status: "success"`；
- 文件不存在、不可删除、用户拒绝：`data: "deleted"`，`status: "error"`。

### 6.4 `fs.exists`

只判断路径是否存在。

```js
const result = await SiaAPI.call('fs.exists', {
  path: '~/Documents/Sia/index.html'
})
console.log(result.exists)
```

返回：

```json
{ "exists": true }
```

`status` 恒为 `success`。空路径返回 `{ "exists": false }`。

### 6.5 `fs.listDir`

列出目录内容。

```js
const raw = await SiaAPI.call('fs.listDir', {
  path: '~/Documents/Sia'
})
const names = JSON.parse(raw)
console.log(names) // ["APP", "key", "index.html"]
```

参数：

| 参数 | 类型 | 必填 |
| --- | --- | --- |
| `path` | `string` | 是 |

返回：

- **`data` 是 JSON 数组字符串，不是数组对象**；
- 空路径或目录不存在：`"[]"`；
- `status` 恒为 `success`。

### 6.6 `fs.cmp`

压缩目录。

```js
await SiaAPI.call('fs.cmp', {
  path: '~/Documents/Sia/MyApp',
  name: '~/Documents/Sia/MyApp.zip'
})
```

参数：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `path` | `string` | 源目录 |
| `name` | `string` | 目标归档路径 |

返回：

- 成功：`data: "已执行"`，`status: "success"`；
- 失败：`data: "已执行"`，`status: "error"`。

### 6.7 `fs.decmp`

解压归档。

```js
await SiaAPI.call('fs.decmp', {
  path: '~/Documents/Sia/Output',
  name: '~/Documents/Sia/MyApp.zip'
})
```

参数：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `path` | `string` | 输出目录 |
| `name` | `string` | 归档文件路径 |

返回同 `fs.cmp`：`data: "已执行"`。

### 6.8 `fs.get`

通过原生 `URLSession` 读取 HTTP(S) 文本。

```js
const body = await SiaAPI.call('fs.get', {
  path: 'https://api.siass.cn/apps/list'
})
```

参数：

| 参数 | 类型 | 必填 |
| --- | --- | --- |
| `path` | `string` | 是 |

返回：

- `http://` / `https://`：响应正文文本，`status: "success"`；
- 非 http(s)：`""`，`status: "success"`；
- 网络失败/超时：通常返回 `""`，仍为 `success`。

### 6.9 `fs.run`

执行 shell 命令或打开路径。

```js
const result = await SiaAPI.call('fs.run', {
  path: 'open -a Calculator',
  admin: 'true'
})

if (!result.run) {
  // 命令没有成功发起
}
```

参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `path` | `string` | 是 | 命令或已存在文件路径 |
| `admin` | `string` | 否 | 非空字符串表示管理员执行，推荐 `'true'` |

返回：

```json
{ "run": true }
```

注意：

- `status` **恒为 `success`**，即使 `run` 为 `false`；
- 必须检查 `result.run`；
- 非官方页面会先弹“执行确认”，管理员模式还会再弹 macOS 管理员授权；
- 传布尔值 `admin: true` 不会启用管理员模式，必须传字符串；
- 已存在路径会通过 `open` 打开；其他输入按命令行解析；
- 子进程输出不会回传。

---

## 7. 对话框 API（dialog.*）

所有 `dialog.*` 都需要系统功能授权。

### 7.1 `dialog.selectFolder`

```js
const dir = await SiaAPI.call('dialog.selectFolder')
```

返回：

- 选择目录：`data` 为 POSIX 路径，`status: "success"`；
- 取消：`data: ""`，`status: "error"`。

### 7.2 `dialog.selectFile`

```js
try {
  const file = await SiaAPI.call('dialog.selectFile')
} catch (data) {
  // 用户取消
}
```

返回：

- 选择文件：路径字符串，成功；
- 取消：`""`，失败；
- 文件面板可选所有文件，不可选目录；
- `.app` 在 Finder 中作为包/文件出现，是否可选取决于 NSOpenPanel 的包处理方式。

### 7.3 `dialog.saveFile`

```js
const destination = await SiaAPI.call('dialog.saveFile')
```

返回：

- 选择保存位置：路径字符串，成功；
- 取消：`""`，失败。

### 7.4 `dialog.alert`

```js
await SiaAPI.call('dialog.alert', {
  message: '操作完成'
})
```

参数：

| 参数 | 类型 | 必填 |
| --- | --- | --- |
| `message` | `string` | 否 |

返回：

```json
{ "status": "success", "data": "已执行" }
```

注意：`window.alert(message)` 已被重写为这个 API，但不会返回 Promise。

### 7.5 `dialog.download`

```js
await SiaAPI.call('dialog.download', {
  url: 'https://example.com/file.zip'
})
```

参数：

| 参数 | 类型 | 必填 |
| --- | --- | --- |
| `url` | `string` | 是 |

返回：

- URL 非空：`data: "started"`，成功；
- URL 为空：`data: "missing url"`，失败。

**重要：这个 API 不会真正开始下载。** 它只是历史兼容 stub。真实下载由 WebView 的导航/下载事件接管，例如：

```js
window.location.assign('https://example.com/file.zip')
```

或 `<a href="...">` / `<a download>`。

---

## 8. 信息与专业版 API（info.* / sia.pro）

### 8.1 `info.os`

```js
const raw = await SiaAPI.call('info.os')
const info = JSON.parse(raw)
```

返回的 `data` 是**JSON 字符串**，不是对象：

```json
"{\"os\":{\"name\":\"macOS\",\"version\":\"15.7.3\",\"build\":0,\"buildString\":\"24G419\"},\"system\":{\"architecture\":\"ARM64\"}}"
```

解析后：

```json
{
  "os": {
    "name": "macOS",
    "version": "15.7.3",
    "build": 0,
    "buildString": "24G419"
  },
  "system": {
    "architecture": "ARM64"
  }
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `os.name` | `string` | 固定 `macOS` |
| `os.version` | `string` | 系统版本 |
| `os.build` | `number` | Windows 兼容字段，macOS 当前恒为 `0` |
| `os.buildString` | `string` | 实际 build，例如 `24G419` |
| `system.architecture` | `string` | `ARM64` / `x64` / `Unknown` |

### 8.2 `info.filePath`

```js
const path = await SiaAPI.call('info.filePath')
```

返回最近一次下载完成的本机路径字符串。尚未下载过时为空字符串，`status` 始终为 `success`。

### 8.3 `info.appPath`

```js
const appPath = await SiaAPI.call('info.appPath')
```

返回当前应用的下载目录：

```text
/Users/<user>/Documents/Sia/<应用名>/
```

注意：

- 这是**下载目录**，不是安装目录；
- 目录不存在时会创建；
- 返回值带末尾 `/`；
- 当前应用名为空时返回 `Documents/Sia/`；
- 创建失败时 `status: "error"`，`data: "无法创建应用目录"`。

### 8.4 `info.uuid`

```js
const uuid = await SiaAPI.call('info.uuid')
```

返回 64 位大写十六进制机器码（设备序列号规范化后 SHA-256）。读不到设备序列号时为空字符串。

### 8.5 `sia.pro`

```js
SiaAPI.call('sia.pro').catch(() => {})
```

该 API：

- 触发一次专业版状态刷新；
- **不返回 RPC 响应**；
- 因此 Promise 会在 15 秒后超时，建议不要 `await`，或捕获超时；
- 刷新结果更新原生 UI，不会通过该 Promise 回传。

---

## 9. 事件 API（SiaAPI.on / off / emit）

`sia.js` 提供了一个**页面内本地事件总线**：

```js
function onEvent(data) {
  console.log(data)
}

SiaAPI.on('my-event', onEvent)
SiaAPI.emit('my-event', { hello: 'world' })
SiaAPI.off('my-event', onEvent)
```

| 方法 | 说明 |
| --- | --- |
| `on(event, handler)` | 添加本地监听器 |
| `off(event, handler)` | 移除监听器 |
| `emit(event, data)` | 同步触发本地监听器 |

`handleResponse` 也支持原生推送：

```json
{ "event": "some-event", "data": ... }
```

但当前 macOS `SiaBridge` **没有主动发送任何事件**，所以不要依赖原生事件。事件 API 目前只适合页面内部通信。

---

## 10. 完整调用示例

### 10.1 读取、解析 JSON

```js
async function readJSON(path) {
  const text = await SiaAPI.call('fs.readFile', { path })
  return JSON.parse(text)
}
```

### 10.2 写入临时脚本并执行

```js
const appPath = await SiaAPI.call('info.appPath')
const scriptPath = `${appPath}sia-task.sh`

await SiaAPI.call('fs.writeFile', {
  path: scriptPath,
  content: '#!/bin/sh\necho hello\n'
})

const result = await SiaAPI.call('fs.run', {
  path: `/bin/sh ${scriptPath}`,
  admin: 'true'
})

if (!result.run) {
  throw new Error('命令没有成功发起')
}
```

### 10.3 列目录

```js
const raw = await SiaAPI.call('fs.listDir', { path: '.' })
const entries = JSON.parse(raw)
```

### 10.4 选择文件并处理取消

```js
async function chooseFile() {
  try {
    return await SiaAPI.call('dialog.selectFile')
  } catch (data) {
    if (data === '') return null // 用户取消
    throw new Error(errorText(data))
  }
}
```

### 10.5 获取系统信息

```js
const osInfo = JSON.parse(await SiaAPI.call('info.os'))
console.log(osInfo.os.version)
```

### 10.6 打开外部网址

```js
if (window.SiaAPI) {
  await SiaAPI.call('fs.run', {
    path: 'open https://www.siass.cn/'
  })
} else {
  window.open('https://www.siass.cn/', '_blank', 'noopener')
}
```

---

## 11. TypeScript 类型参考

```ts
type SiaCallOptions = {
  timeout?: number
}

type SiaSuccess<T> = {
  type: 'rpc'
  id: string
  method: string
  status: 'success'
  data: T
}

type SiaError = {
  type: 'rpc'
  id: string
  method: string
  status: 'error'
  data: unknown
}

interface SiaAPI {
  call<T = unknown>(
    method: string,
    params?: Record<string, unknown>,
    options?: SiaCallOptions
  ): Promise<T>

  on(event: string, handler: (data: unknown) => void): void
  off(event: string, handler: (data: unknown) => void): void
  emit(event: string, data?: unknown): void
  handleResponse(response: SiaSuccess<unknown> | SiaError): void
}

interface FSExistsResult {
  exists: boolean
}

interface FSRunResult {
  run: boolean
}
```

---

## 12. 常见问题与兼容性陷阱

### 12.1 `dialog.selectFile` 一直不返回

最常见原因是系统功能授权没有开启。`SiaBridge` 会丢弃请求且不发送响应，而 `dialog.*` 默认无超时。

### 12.2 `fs.run` 返回成功但命令没有执行

`fs.run` 的 `status` 恒为 `success`，真正结果在：

```js
result.run === true
```

### 12.3 `fs.listDir` 不是数组

它是 JSON 数组字符串：

```js
const list = JSON.parse(await SiaAPI.call('fs.listDir', { path }))
```

### 12.4 `info.os` 不是对象

它是 JSON 字符串，需要 `JSON.parse`。

### 12.5 `admin` 不生效

必须传字符串：

```js
{ admin: 'true' }
```

不能传布尔值 `true`。

### 12.6 `sia.pro` 总是超时

它本来就不返回响应；不要 `await`，或者捕获超时。

### 12.7 `dialog.download` 没有下载

它只是 stub，真实下载由 WebView 导航事件处理。

### 12.8 普通浏览器中不存在 `SiaAPI`

用 Chrome/Safari 直接打开页面时，`window.SiaAPI` 是 `undefined`，需要先判断：

```js
if (!window.SiaAPI) {
  // 普通浏览器降级逻辑
}
```

---

## 13. 安全模型

- 所有 `SiaAPI` 调用都受系统功能授权门禁；
- 非官方页面的敏感文件操作会弹安全确认；
- 非官方页面的 `fs.run` 会弹执行确认；
- `fs.run admin` 通过 AppleScript 请求管理员权限；
- `fs.deleteFile` 只移到废纸篓；
- 没有实现 App Sandbox，文件 API 可以访问用户有权限的任意路径；
- 页面应只加载可信内容，不要把 `SiaAPI` 暴露给不可信 iframe。
