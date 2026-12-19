# Sia Script 编辑器实现与维护

> 本文面向想二次开发、改造 UI、增加组件或接入 Sia 的人。
> 语言本身见 [LANGUAGE.md](LANGUAGE.md)，用户向说明见 [README.md](../README.md)。

## 1. 项目概览

Sia Script 是一个运行在 Sia 桌面壳（Windows WebView2 / macOS WKWebView）里的中文低代码编辑器：

- 左侧：属性面板
- 中间：设计画布 / 逻辑编辑器
- 右侧：组件面板 + 图层
- 顶栏：应用名称、新建、打开、保存、导出、撤销/重做、主题、GitHub 仓库、运行
- 底部：状态栏

技术栈：

- Vue 3（`<script setup>`）
- Vite + `vite-plugin-singlefile`
- Tailwind CSS 4 + daisyUI 5
- Monaco Editor
- 浏览器原生 DOM / localStorage
- Sia 提供 `window.SiaAPI`

最终构建产物是单文件 `dist/index.html`，Monaco、CSS、运行时全部内联，约 6.5 MB。

## 2. 目录结构

```text
src/
  language/          Sia Script 语言、API 配置、运行时、Monaco
  designer/          组件规格、状态、画布、属性、图层、拖拽、图标
  editor/            Monaco 封装
  export/            HTML 生成
  platform/          SiaAPI 封装、目录读写、项目读写、本地存储
  components/        顶栏、状态栏、主题、预览、打开对话框、Toast
  views/             设计视图 / 逻辑视图
  App.vue            应用骨架、快捷键、文件拖入、自动保存接线
  style.css          Tailwind/daisyUI 与自定义样式
tests/               node:test
scripts/e2e-export.mjs  冒烟导出
docs/                语言、组件、编辑器文档与 Agent Skills
```

## 3. 启动与运行模型

启动时**不调用任何 SiaAPI**：

- 从 localStorage（`sia_script_project_v1`）恢复工程，没有就用示例工程。
- 示例工程覆盖全部 19 个组件、10 个工具函数和 8 个原生 API，包含 `列` / `阵` 下标读取、全部语法结构和 `info.os` 解析演示；脚本使用 4 空格缩进、全角中文符号和 `·` 注释。
- 演示前端按语法、工具函数、原生 API 分区，每个模块一个卡片，按钮集中在按钮组中，结果文字分栏显示。
- 系统 info.os 模块包含 `info.os` → `@解` → 读取 `os.name` / `os.version` / `system.architecture` 的完整流程。
- 不探测授权、不读文件、不写文件。
- 浏览器模式下完全使用 localStorage 和下载。
- `location.hash === '#logic'` 时直接进入逻辑视图。

SiaAPI 只在用户操作时出现：

- 保存 / 自动保存
- 打开
- 导出
- 预览中的系统（仅当父页面在 Sia 中且暴露了 `SiaAPI`）

这样避免「启动就弹授权」「没授权就白屏」。

### 3.1 快捷键

| 快捷键 | 行为 |
|---|---|
| `Ctrl/Cmd + S` | 保存工程 |
| `Ctrl/Cmd + Enter` | 运行预览 |
| `Ctrl/Cmd + E` | 导出 |
| `Ctrl/Cmd + Z` | 撤销 |
| `Ctrl/Cmd + Shift + Z` / `Ctrl/Cmd + Y` | 重做 |
| `Delete` / `Backspace` | 删除选中组件（设计视图，且不在输入控件里） |
| `Esc` | 关闭预览 |

`isTyping()` 会跳过 input / textarea / select / contentEditable / Monaco，
避免在输入时误触删除或撤销。

### 3.2 文件拖入

`App.vue` 监听 `dragenter / dragover / dragleave / drop`：

- 只接受 `.siaproj`、`.json`、`.html` / `.htm`。
- 拖入时显示「松开以打开 Sia Script 项目」提示层。
- 无条件 `preventDefault`，防止 WebView 把 `.siaproj` 当网页打开。
- `importFromText()` 根据文件名和内容判断是 JSON 工程还是导出 HTML。

## 4. 数据模型

工程对象：

```js
{
  version: 1,
  title: '未命名应用',
  meta: { width: 0, height: 0 },   // 0 = 未设置，导出时回退到 1000×800
  page: { root: Node },
  script: '术 提交() { ... }',
  bindings: { 'btn-submit': { 点击: '提交' } }
}
```

节点：

```js
{
  id: 'input-name',        // 稳定 id，用于 HTML / 绑定 / 导出
  type: 'input',           // 组件类型
  name: '姓名框',           // 中文名称，用于逻辑代码引用
  props: { ... },          // 组件属性
  children: []             // 子节点
}
```

规则：

- `id` 由 `createNode` 生成，格式 `${type}-${随机 5 位}`；复制节点时重新生成。
- `name` 由 `makeNodeName` 生成，保证整棵树唯一；重名自动追加序号。
- `props` 必须收敛到 `SPECS[type].defaults`；`normalizeNode` 负责节点归一化。
- `bindings` 只保留仍存在、且组件声明过的事件。
- `normalizeProps` 负责补齐默认值并丢弃不属于该组件的字段。

`meta.width` / `meta.height` 在导出时会被夹到 360–1600 / 240–1200；
值为 0 或非数字时使用 1000×800。

## 5. 组件规格：`specs.js`

一份声明同时驱动三件事：

1. 画布 Vue 渲染（`render`）
2. 属性面板字段（`fields`）
3. 导出 HTML（`toHtml`）

每个组件必须声明：

```js
{
  label, icon, category, description,
  children: true|false,
  events: ['点击', '双击'],
  defaults: { ... },
  fields: [ ... ],
  render(h, node, children, ctx) { ... },
  toHtml(node, inner) { ... }
}
```

`fields` 类型：

- `text`
- `textarea`
- `number`
- `range`
- `select`
- `switch`

字段可带：

- `min` / `max` / `step`
- `placeholder`
- `hint`（属性面板说明）
- `group`（分组标题）
- `options`（`select` 必填）

`fields` 必须覆盖 `defaults` 的所有键，否则规格测试会失败。
`Inspector.vue` 还会追加 `额外类名`（`extra`，分组「高级」），
`defaultProps()` 也会给每个组件补 `extra: ''`。

### 5.1 文本槽

多文本组件不能靠 `textContent` 一把梭。`toHtml` / `render` 给可写文本位置加：

```html
data-sia-slot="title|text|body|subtitle|label|hint|caption|header|cell|value|image|progress|icon"
```

运行时 `slotOf` 只在该组件自己的范围内查找，遇到嵌套组件的 `data-sia-id` 就停止，
避免写进子组件。

### 5.2 增加组件

1. 在 `SPECS` 加声明。
2. 在 `icons.js` 加图标名。
3. 在 `componentProps.js` 加主值与属性描述符。
4. 加测试：默认渲染、`data-sia-slot`、导出。
5. 如需逻辑写入，确保对应槽位存在。

## 6. 状态管理：`store.js`

使用 Vue `reactive`：

- `project`：工程数据
- `ui`：选中项、模式、保存状态、预览、控制台、Toast、忙碌状态、打开对话框等
- `selectedNode` / `selectedParent`：计算属性
- `historyState`：撤销/重做可用性
- `compileResult` / `availableFunctions` / `errorCount`：编译派生状态

主要操作：

| 函数 | 作用 |
|---|---|
| `addNode` / `insertNode` | 新增组件并自动命名 |
| `removeNode` | 删除（根节点不可删） |
| `duplicateNode` | 复制并重新生成 id/name |
| `moveNode` / `moveNodeSibling` / `moveNodeInto` | 图层排序/移入容器 |
| `updateProps` | 改属性，带节流历史 |
| `renameNode` | 改中文名称，自动避让 |
| `resetProps` | 恢复默认属性 |
| `setBinding` | 设置事件绑定 |
| `undo` / `redo` | 历史 |
| `loadProject` / `newProject` | 载入工程 / 示例工程 |
| `projectData` | 导出可序列化快照 |

### 6.1 历史

- `commit()` 在变更前把工程快照压入 `past`，最多保留 80 条。
- `updateProps` / `updateScript` 用 800ms 节流：同一个 key 在 800ms 内只记一次历史。
- 撤销/重做会恢复整棵页面树、脚本、绑定、标题、窗口尺寸。
- 选中项在撤销后失效时会被清空。

### 6.2 自动保存

`autosave.js` 负责：

- 1.2 秒防抖
- 写盘进行中又有修改时，完成后补一次
- 文件名 `<应用名称>.siaproj`
- 连续失败两次暂停并提示
- 手动保存成功后恢复

localStorage 另有一份 500ms 防抖兜底，见 `store.js` 底部 `watch`。

## 7. 属性面板：`Inspector.vue`

- 未选中：应用名称、窗口宽高、逻辑绑定说明。
- 选中：组件名称、类型、说明、分组字段、事件、生成的 class/style。
- 字段按 `group` 自动插入分组标题。
- 切换组件时字段 key 带 `selected.id`，强制重建控件，避免旧值残留。
- 数字字段在 `change` 时收敛到上下限；输入过程中不强制跳值。
- 名称输入调用 `renameNode`，重名自动加序号。
- 「重置」调用 `resetProps`，恢复该组件默认属性（可撤销）。
- 「生成的类名 / 样式」折叠区直接显示 `spec.classes()` / `spec.style()` 的结果。

## 8. 画布、拖拽与图层

### 8.1 画布

`Canvas.vue` 渲染 `NodeRenderer`。每个组件根节点都带 `data-sia-id`，用于：

- 点击选中
- 拖拽命中
- 运行时查找

画布本身是点阵网格；点击空白处取消选中。

### 8.2 组件面板拖拽

`usePaletteDrag.js`：

- 使用 Pointer 事件，不依赖 HTML5 `dataTransfer`
- 移动超过 5px 才进入拖拽，避免普通点击被当成拖拽
- `elementFromPoint` 找目标
- 目标不是容器时，高亮父容器；`addNode` 的 `pickParent` 也会落到父容器
- 拖到逻辑区也落到根节点，并切回设计视图
- 拖拽结束后 350ms 内抑制 click，避免误加

### 8.3 图层拖拽

`useLayerDrag.js`：

- 上下拖动排序
- 按落点比例：上 30% = 前面，下 30% = 后面，中间 = 放进容器
- 目标不是容器时，中间区域退化为前面/后面
- 禁止拖进自己的子树
- 根节点不可拖
- 用 `data-layer-id` 命中行

### 8.4 图层

`LayerTree.vue` 展示名称 + 内容摘要 + id，底部工具栏支持复制、上移、下移、删除。
摘要优先取 `text / title / label / body / placeholder`，截断到 10 个字符。

## 9. 编译器与 Monaco

### 9.1 编译流程

```text
tokenize → parse → generate
```

生成器使用 4 个空格缩进，与编辑器的 `tabSize: 4` 保持一致。

细节见 [LANGUAGE.md](LANGUAGE.md)。

### 9.2 Monaco

`monaco.js` 注册：

- 语言 id `sia`
- 注释/括号/自动闭合
- Monarch 高亮（关键字从 `KEYWORDS` 生成；内置函数/API、常量、逻辑运算符、JSON 方法和用户术名单独着色）
- 只有 `@` 会触发自动补全：组件属性，或 `应用@` / `文件@` / `对话框@` 下的方法
- 关键字、`BUILTINS_ZH`、用户定义的术和片段通过 `Ctrl+Space` 手动补全
- 悬停
- 签名帮助
- 文档符号
- 两套主题：`sia-wenmo` / `sia-xuanmo`（参考 Xcode / 主流 JavaScript 编辑器的配色）
- 编辑器 `tabSize` 为 4

中文 UI 依赖：

```js
import 'monaco-editor/nls/lang/zh-cn.js'
import * as monaco from 'monaco-editor/editor/editor.main.js'
```

`zh-cn` 必须在 `editor.main.js` 之前导入。

右键菜单被 Monaco portal 到 `body`，不在 `.monaco-editor` 内，主题变量不会继承；
`style.css` 保留了 `.context-view.monaco-menu-container` 的不透明背景规则。
Monaco 0.58 默认 `useShadowDOM: true`，会把菜单放进 shadow DOM，外部主题规则进不去；
`CodeEditor.vue` 显式设置 `useShadowDOM: false`，让菜单回到 `body`，上述规则才能生效。

新增关键字或 API 后，通常不需要手改高亮/补全，因为它们从配置读取。

## 10. 预览与导出

### 10.1 预览

`runPreview()`：

1. 编译当前脚本；失败则切到逻辑视图并提示。
2. `buildHtml({ preview: true })` 注入：
   - 主题引导脚本
   - `window.__SIA_PREVIEW__ = true`
   - 父页面 `SiaAPI` 到 iframe 的桥接
   - `__SIA_NAMES__` 名称表
   - `__SIA_COMPONENTS__` 组件类型表（读/写 用来决定主值和属性）
   - `__SIA_BINDINGS__` 绑定
   - 运行时
   - 编译后的 JS
   - 内嵌工程数据
3. 放进 `PreviewModal.vue` 的 iframe。

**预览 iframe 没有 `sandbox`**，与编辑器同源，并且会复用父页面的 `SiaAPI`。
这是为了让预览里的原生 API 调用真正可用；只运行可信项目。

预览控制台通过 `postMessage` 回传，消息带 `__sia_console` 标记；
`PreviewModal` 会校验 `event.source` 是当前 iframe。错误行号用 `map` 回查源码行。

### 10.2 导出

`exportProject()`：

- 先编译；失败直接切逻辑视图，不进入保存流程。
- Sia 模式：`dialog.saveFile`（无超时）选路径，自动补 `.html`。
- 写选中的 `.html`，再写同目录 `sia-script.css`；每次写入先等 500 毫秒 RPC 响应，随后用 `fs.exists` / `fs.listDir` 最多确认 15 秒。
- 路径会先经过 `normalizePath()`；Windows 分隔符写入失败时自动换分隔符重试，
  仍失败则把 CSS 内联进 HTML，避免其他客户端只拿到一半导出。
- `fs.writeFile` 超时后会用 `fs.exists` / `fs.listDir` 轮询确认文件，兼容“文件已写入但 RPC 响应构建失败”的客户端。
- 导出期间右下角 `ExportProgress.vue` 显示阶段、百分比和已用时间。
- JavaScript 内联进 HTML。
- 浏览器模式下改为下载两个文件，先 CSS 后 HTML（间隔 300ms）。

HTML 内嵌：

```html
<script type="application/json" id="sia-source">{...}</script>
```

`extractProject()` 可把它读回编辑器。

## 11. 平台层

宿主 `window.SiaAPI` 的完整契约见 [WebAPI.md](WebAPI.md)；本节只列本项目的封装与调用流程。

### 11.1 `sia.js`

这是**项目内的封装**，不是 Sia 宿主注入的桥接脚本。
宿主的 `sia.js` 在页面载入后注入 `window.SiaAPI`，Windows / macOS 共用这一份协议；
本项目只负责调用它：

- 默认 15 秒超时；`timeout = 0` 表示不设计时器
- 调用宿主 `SiaAPI.call` 时显式传 `{ timeout }`；否则宿主会把非对话框调用限制在 15 秒
- `NO_SIA`：不在 Sia 中
- `TIMEOUT`：超时
- `CANCELLED`：取消
- `SIA_ERROR`：宿主错误
- 中文错误文本 `errorText()`
- 路径拼接/目录/文件名工具
- 浏览器下载/本地文件选择

### 11.2 `appStorage.js`

- `pageDir()`：从 `file://` 的 index.html 推出目录
- `resolveAppDir()`：只在用户操作时解析 `info.appPath`（3 秒）
- `candidateDirs()`：`info.appPath` 在前，页面目录在后，忽略大小写去重
- `writeProject()`：直接 `fs.writeFile`，候选目录依次尝试；不检查文件是否存在
- 文件名清理非法字符；默认 `<应用名称>.siaproj`

### 11.3 `projectIO.js`

- 保存（浏览器模式写 localStorage）
- 打开（浏览器模式选本地文件；Sia 模式列目录）
- 导出
- 文件拖入 / `.siaproj` / 导出 HTML 导入
- 打开对话框的列目录、切换文件夹、读取文件

## 12. 文件格式

### 12.1 `.siaproj`

```json
{
  "version": 1,
  "title": "应用",
  "meta": { "width": 1000, "height": 800 },
  "page": { "root": { "id": "root", "type": "container", "name": "主容器", "props": {}, "children": [] } },
  "script": "术 提交() { }",
  "bindings": {}
}
```

### 12.2 导出 HTML

- 静态结构
- 运行时
- 编译后的 JS
- 主题引导
- 名称表 / 类型表 / 绑定表
- `sia-source` 工程数据
- 外链 `sia-script.css`
- `<meta name="width">` / `<meta name="height">`
- `<meta name="application-name">`

## 13. 安全

编辑器侧：

- 导出 HTML 的所有文本/属性转义。
- `safeJson` 转义 `<`、U+2028/U+2029。
- `safeScript` 转义 `</script>`。
- 图片地址在规格层和运行时都做协议检查。
- 名称表/类型表/绑定表用 `JSON.parse(...)` 注入，避免原型污染。

运行时侧：

- 文本写入用 `textContent`。
- 属性白名单由 `componentProps.js` 驱动。
- 拒绝 `javascript:` / `vbscript:` / `data:text/html` / 非图片 `data:`。
- 像素样式只接受数字。
- 预览 iframe 没有 `sandbox`，与编辑器同源；这是有意的取舍，见 [LANGUAGE.md](LANGUAGE.md) 第 8 节。

## 14. 开发、构建与测试

```bash
npm install
npm run dev      # 浏览器开发（自动降级，无文件系统）
npm run build    # dist/index.html
npm test         # node:test，80 个测试
npm run smoke    # 需先 build；生成 dist/e2e 冒烟文件
```

如果运行环境禁止测试运行器派生子进程，可改用：

```bash
node --test --test-isolation=none "tests/*.test.mjs"
```

构建产物：

- `dist/index.html`：单文件，Monaco/CSS/运行时内联，约 6.5 MB。
- 仅构建时自动删除无用的 Monaco worker，`dist` 里只有 `index.html`。
- `npm run smoke` 会额外生成 `dist/e2e/`（page.html、sia-script.css、harness.html）。
- `vite.config.js` 使用 `base: './'`、`viteSingleFile()`、内联动态导入和
  `pruneUnusedWorkers` 插件；不要手改 `dist/index.html`，重新构建即可。

## 15. 二次开发指南

### 15.1 改中文方法名

工具函数和原生 API 改 [`src/language/apiConfig.js`](../src/language/apiConfig.js)：

- `name`：推荐名
- `impl`：不要改，除非同步改运行时 `OPS`
- `namespace` / `method`：原生 API 命名空间

原生 API 的 `name` 用 `应用@目录` 这种 `命名空间@方法` 形式；本项目不再提供别名。

组件属性名和值映射改 [`src/language/componentProps.js`](../src/language/componentProps.js)：

- `primary`：读(组件) 的主值
- `props`：属性名、`kind`、中文标签映射
- 属性名会被 `读("组件")@属性` / `写("组件")@属性(值)` 使用

`读/写` 本身是语法词，不在这两份配置里。改完运行 `tests/apiConfig.test.mjs`、
`tests/componentProps.test.mjs` 和 `tests/runtime.test.mjs`。

### 15.2 加一个内置函数

1. `apiConfig.js` 加定义。
2. `runtime.js` 的 `OPS` 加实现。
3. 需要 DOM 的，用 `findRef` / `slotOf` / `fieldOf`。
4. 写测试，尤其是注入/缺失组件。

### 15.3 改组件属性

1. `specs.js` 加 `defaults` 和 `fields`。
2. `componentProps.js` 加属性描述符（主值、`kind`、中文值映射）。
3. 新 `kind` 需要在 `runtime.js` 的 `readPropertyOn` / `writePropertyOn` 里加处理。
4. `render` / `toHtml` 同步处理，必要时补 `data-sia-slot`。
5. 字段归一化写进 `normalizeProps`。
6. 加规格测试和运行时读写测试。

### 15.4 改 UI

- 布局：`App.vue`
- 属性：`Inspector.vue`
- 画布：`Canvas.vue` / `NodeRenderer.js`
- 图层：`LayerTree.vue`
- 顶栏：`TopBar.vue`
- 主题：`theme.js` / `ThemeMenu.vue`

## 16. 已知问题与路线

- Monaco 全量打进单文件约 6.5 MB；Sia Script 语言服务未接入，只有自定义高亮/补全。
- 导出 CSS 包含全部 daisyUI 内置主题（主题菜单暴露 32 套），约 810 KB。
- 原生 API 只封装了项目实际用到的 8 个，完整 SiaAPI 需要继续补。
- 标题的「字号」面板有 8 档，`@字号` 只映射 4 档（`componentProps.js` 与 `specs.js`
  的选项没有完全对齐）；其余档位读取时返回空字符串。
- 组件属性中的 `extra` 类名需要构建时已被 Tailwind 扫描到，任意自定义类可能没有样式。
- 预览与 Sia 页面同源且无 sandbox，原生 API 调用会真实执行；只适合可信项目。
- 导出页运行时对宿主空字符串取消的识别不完整：编辑器封装会把空错误归一化为 `CANCELLED`，
  运行时只认 `CANCELLED` / cancel 文本；见 [WebAPI.md](WebAPI.md) 的 dialog 取消语义。
- 手动改导出 HTML 结构后，内嵌工程数据、名称表可能与 DOM 不同步。

## 17. 模块责任表

| 文件 | 责任 |
|---|---|
| `src/main.js` | 创建 Vue 应用，挂载 `App.vue` |
| `src/App.vue` | 应用骨架、快捷键、文件拖入、自动保存接线 |
| `src/style.css` | Tailwind/daisyUI、画布选中、拖拽高亮、滚动条、Monaco 菜单 |
| `src/theme.js` | `sia_theme` 读取/写入，Monaco 主题映射 |
| `src/components/TopBar.vue` | 新建、打开、保存、导出、运行、主题、撤销/重做 |
| `src/components/StatusBar.vue` | Sia 模式、编译状态、光标、保存状态、术数量 |
| `src/components/ThemeMenu.vue` | 32 套 daisyUI 主题 + 跟随系统 |
| `src/components/PreviewModal.vue` | 同源 iframe、控制台、错误行映射 |
| `src/components/ExportProgress.vue` | 导出阶段、百分比、已用时间 |
| `src/components/OpenDialog.vue` | 文件列表、目录选择 |
| `src/components/Toast.vue` | 轻提示 |
| `src/views/DesignView.vue` | 设计视图布局 |
| `src/views/LogicView.vue` | 逻辑编辑器 + 编译输出/问题/控制台 |
| `src/editor/CodeEditor.vue` | Monaco 实例、模型、标记、光标 |
| `src/designer/specs.js` | 组件默认值、字段、事件、画布渲染、导出 HTML |
| `src/designer/store.js` | 工程状态、选中、历史、树操作、名称、localStorage 兜底 |
| `src/designer/Inspector.vue` | 属性面板、名称、重置、事件绑定 |
| `src/designer/Canvas.vue` | 画布容器、选中背景 |
| `src/designer/NodeRenderer.js` | 递归渲染组件树 |
| `src/designer/Palette.vue` | 组件面板、搜索、点击/拖拽添加 |
| `src/designer/LayerTree.vue` | 图层树、排序、复制、删除 |
| `src/designer/usePaletteDrag.js` | 面板 → 画布 Pointer 拖拽 |
| `src/designer/useLayerDrag.js` | 图层排序/移入容器 |
| `src/designer/autosave.js` | 自动保存防抖与失败暂停 |
| `src/designer/icons.js` / `Icon.vue` | 组件和 UI 图标 |
| `src/language/apiConfig.js` | 工具/原生 API 名称、文档 |
| `src/language/componentProps.js` | 组件主值、属性、值映射 |
| `src/language/keywords.js` | 关键字、内置 API 文档、补全项 |
| `src/language/lexer.js` | 词法：字符串、注释、`@`、全角标点 |
| `src/language/parser.js` | 递归下降、读/写语法、`@` API 命名空间、异步、异常 |
| `src/language/codegen.js` | JavaScript 生成、行映射、字符串转义 |
| `src/language/compile.js` | 编译入口、容错函数/标识符扫描 |
| `src/language/errors.js` | `CompileError`、代码片段 |
| `src/language/runtime.js` | 导出页运行时、属性引擎、原生 API |
| `src/language/monaco.js` | 语言注册、高亮、补全、悬停、主题 |
| `src/export/html.js` | 静态 HTML、名称/类型/绑定表、工程数据 |
| `src/export/buildHtml.js` | 预览/导出注入 CSS、运行时、编译产物 |
| `src/platform/sia.js` | SiaAPI 调用、超时、错误、路径工具 |
| `src/platform/appStorage.js` | 应用目录、项目文件写入、回退 |
| `src/platform/projectIO.js` | 保存/打开/导出/导入流程 |

## 18. 关键流程

### 18.1 改属性

```text
Inspector @input
  → updateProps(id, patch)
  → commitThrottled 记历史
  → project reactive 更新
  → NodeRenderer 重新渲染
  → 500ms 后 localStorage 兜底
  → 1.2s 后 autosave 写 .siaproj
```

### 18.2 读/写组件

```text
源码 读("标题")@字体
  → lexer: 读 / ( / string / ) / @ / ident
  → parser: Read { target, property }
  → codegen: 读属性("标题", "字体")
  → runtime: findRef → componentInfo → componentProps
  → readPropertyOn: classGroup 反查中文标签
```

写入：

```text
写("标题")@颜色("默认")
  → parser: Write { target, property, value }
  → codegen: 写属性("标题", "颜色", "默认")
  → runtime: propertyDefinition → writeClassGroup
  → 移除同组 class，加入目标 class
```

### 18.3 导出

```text
compile(project.script)
  → renderNodeHtml(project.page.root)
  → collectNodeNames / collectComponentInfo
  → buildHtml: 名称表 + 类型表 + 绑定 + 运行时 + 编译 JS + 工程 JSON
  → 写 HTML + sia-script.css
```

### 18.4 打开

```text
文件文本 / 拖入
  → JSON.parse 或 extractProject
  → loadProject
  → normalizeNode：补属性、补名称、丢弃未知字段
  → normalizeBindings：只保留当前组件支持的事件
```

### 18.5 自动保存

```text
project deep watch
  → 1.2s 防抖
  → currentProjectText()
  → writeProject()
  → 成功：lastSavePath；失败：autoSaveFailures++，两次后暂停
```

### 18.6 预览

```text
runPreview()
  → compile 当前脚本
  → buildHtml({ preview: true })
  → ui.previewHtml
  → PreviewModal iframe srcdoc
  → postMessage 控制台 → ui.consoleLines
```

## 19. 排障

### 19.1 `读("姓名框")` 找不到组件

1. 确认属性面板里的「名称」是 `姓名框`。
2. 确认导出 HTML 里有：

```html
window.__SIA_NAMES__ = JSON.parse("{\"姓名框\":\"input-name\"}");
```

3. 确认组件的 `data-sia-id` 没被手动改掉。

### 19.2 写属性没有效果

1. 确认属性名在 `componentProps.js` 里存在。
2. 确认组件类型表 `__SIA_COMPONENTS__` 有该 id。
3. 如果是 class 属性，确认值在 `values` 里，而不是随便写 CSS class。
4. 如果是 `标题.级别`，确认组件是 `heading`。

### 19.3 导出页面没有样式

1. 确认同目录有 `sia-script.css`。
2. 确认 HTML 里的 `<link rel="stylesheet" href="./sia-script.css">` 路径正确。
3. 浏览器直开时，CSS 首行 `@import url("daisyui.css")` 可能不存在；文件内已内联完整规则，通常不影响。

### 19.4 预览里的原生 API 调用不生效

1. 确认编辑器本身在 Sia 中打开，且父页面有 `window.SiaAPI`。
2. 确认预览 iframe 没有被重新加上 `sandbox`。
3. 确认导出/预览 HTML 里的父页面桥接脚本还在。
4. 如果是授权问题，按保存/打开流程的提示开启系统功能授权。

### 19.5 Monaco 很慢/包很大

Monaco 全量打进单文件约 6.5 MB。可接受的话保持现状；要减小体积需要自定义构建，
只保留编辑器核心。

### 19.6 右键菜单透明

确认 `style.css` 里 `.context-view.monaco-menu-container` / `.monaco-menu-container`
的不透明背景规则还在；Monaco 菜单挂在 `body` 下，拿不到编辑器主题变量。

### 19.7 Monaco 显示英文

确认 `monaco.js` 里 `monaco-editor/nls/lang/zh-cn.js` 在 `editor.main.js` 之前导入。

## 20. 测试与发布检查清单

发布前执行：

```bash
npm test
npm run build
npm run smoke
```

然后用无头浏览器打开 `dist/e2e/harness.html`，确认标题为：

```text
你好，小明！
```

再检查：

- [ ] `dist/index.html` 能启动编辑器。
- [ ] 设计视图能选中组件。
- [ ] 属性面板能改名、重置。
- [ ] 逻辑视图能编译、运行。
- [ ] 导出 HTML + CSS 能独立打开。
- [ ] 预览 iframe 没有 `sandbox`，原生 API 调用按预期工作（或在浏览器模式下报「不在 Sia 中」）。
- [ ] 文档链接没有死链。
- [ ] 根目录 `LICENSE` 与 `package.json` 的许可证一致（MIT）。

## 21. 协作与代码风格

### 21.1 贡献流程

1. Fork / 建分支。
2. 改代码，补测试。
3. 运行 `npm test`、`npm run build`、`npm run smoke`。
4. 提交 PR，说明改了哪个语言特性/组件/API。
5. UI 改动附截图或录屏。

### 21.2 代码风格

- Vue 3 `<script setup>`。
- 中文注释，关键函数写 JSDoc。
- 不引入 `eval` / `new Function` 执行用户数据。
- 用户字符串一律 `textContent` / `esc`。
- 工具/原生 API 走 `apiConfig.js`；组件属性走 `componentProps.js`，不要只在运行时手写名字。

### 21.3 许可证

本项目采用 MIT License。详见根目录 [LICENSE](../LICENSE)。

### 21.4 安全问题

如果发现 XSS、路径穿越、权限绕过等问题，请不要公开提交利用细节；先联系维护者，修复后再公开。

## 22. 文档地图

- [README.md](../README.md)：用户快速开始。
- [docs/README.md](README.md)：文档地图。
- [LANGUAGE.md](LANGUAGE.md)：语言、语法、运行时、扩展、错误目录。
- [COMPONENTS.md](COMPONENTS.md)：19 个组件的完整属性 API。
- [EDITOR.md](EDITOR.md)：本文，编辑器实现与维护。
- [skills/README.md](skills/README.md)：Agent Skills。
