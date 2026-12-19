# Sia Script

> 用中文写逻辑，用 daisyUI 拼界面，在 Sia 桌面壳中直接预览、运行和导出。

[GitHub 仓库](https://github.com/maddog888/Sia_Script) · [问题反馈](https://github.com/maddog888/Sia_Script/issues) · [新手入门](guides/全中文可视化开发入门.md) · [文档地图](docs/README.md)

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)
![Vue 3](https://img.shields.io/badge/Vue-3-42b883?style=flat-square&logo=vue.js&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Monaco](https://img.shields.io/badge/Monaco-0.58-007ACC?style=flat-square)
![daisyUI](https://img.shields.io/badge/daisyUI-5-5A67D8?style=flat-square)

Sia Script 是一款完全开源的中文编程工具，我们致力于实现从关键字到符号体系的全面中文化，让编程表达贴合中文母语者的思维直觉。

项目始终以「易理解、易识记、低输入量」为核心设计原则，打磨每一处语法命名，力求用更简洁的书写成本，完成更清晰的逻辑表达。

我们以完全开放的心态面向社区：欢迎所有同好参与优化、贡献代码，也支持基于本项目衍生创作更优秀的方案。愿与诸君一道，探索中文编程的更多可能。

当前：
- 用拖拽方式拼装 daisyUI 组件；
- 用中文脚本编写交互逻辑；
- 在编辑器内预览运行；
- 直接导出为可独立打开的 HTML + CSS + JavaScript；
- 通过 Sia 提供的 `SiaAPI` 使用文件、对话框和系统信息能力。

应用同时兼容 鸿蒙OS、Windows（WebView2）和 macOS（WKWebView），不需要维护多套编辑器代码。


## 功能

- **可视化设计**
  - 19 个常用 daisyUI 组件：容器、栅格、标题、文本、按钮、输入框、文本域、下拉框、勾选、开关、卡片、提示、徽章、表格、分割线、图片、进度条、导航栏、留白
  - 拖拽布局、图层排序、组件复制/删除/改名
  - 属性面板、事件绑定、窗口尺寸设置
  - 32 套 daisyUI 主题，支持跟随系统

- **中文编程**
  - 中文标识符、中文关键字、中文内置函数
  - `行 = 值` 风格变量：`布` / `帛`
  - 函数：`术` / `异步术` / `归` / `等`
  - 循环：`逐` / `恒` / `出恒` / `跳恒`
  - 分支：`如` / `若` / `否` / `当` / `为` / `余`
  - 异常：`试` / `捕` / `终`
  - 组件读写：`读("组件")`、`读("组件")@属性`、`写("组件")@属性(值)`
  - JSON 后缀方法：`值@解`、`值@编`
  - 多文本组件支持标题、正文、标签等槽位

- **Monaco 编辑器**
  - 自定义语言高亮
  - `@` 触发组件属性和 API 补全
  - 悬停说明、签名帮助、文档符号、片段补全
  - 中文编译错误与行内标记
  - `sia-wenmo` / `sia-xuanmo` 两套主题

- **预览与导出**
  - 编辑器内同源预览，带运行时控制台
  - 导出 `<应用名称>.html` + `sia-script.css`
  - JavaScript、工程数据和运行提示内联进 HTML
  - 导出的 HTML 可以重新拖入编辑器打开
  - 导出默认不触发原生权限；文件能力只由用户脚本主动调用

- **Sia 原生能力**
  - 应用目录：`应用@目录`
  - 文件：`文件@读文本`、`文件@写文本`、`文件@存在`、`文件@列目录`
  - 对话框：`对话框@选文件夹`、`对话框@选保存`
  - 系统信息：`系统("info.os", 阵())`
  - 浏览器模式下自动降级为本地编辑和下载，不调用 Native API

- **本地保存**
  - 编辑内容自动保存到 localStorage
  - Sia 模式下通过 `fs.writeFile` 保存 `.siaproj`
  - 支持拖入 `.siaproj` 或导出的 `.html` 打开

## 快速开始

要求 Node.js：

```text
^20.19.0 || >=22.12.0
```

安装依赖并启动浏览器开发模式：

```bash
npm install
npm run dev
```

构建单文件编辑器：

```bash
npm run build
# 产物：dist/index.html
```

测试：

```bash
npm test        # node:test，当前 80 个测试
npm run smoke   # 需要先 npm run build
```

冒烟脚本会从 `dist/index.html` 取出真实样式，生成 `dist/e2e/` 下的导出页面和测试 harness，用来验证真实 CSS、导出和运行时。

## 在 Sia 中运行

1. 执行 `npm run build`。
2. 用 Sia 打开 `dist/index.html`。
3. 如果需要保存工程、读写文件或使用对话框，在 Sia 中开启「系统功能」授权。

本项目不包含 Sia 客户端，也不生成 `Sia.exe`。Sia 会在页面加载后自动注入 `window.SiaAPI`，Windows 和 macOS 使用同一套协议。

浏览器开发模式下没有文件系统和系统对话框，其他编辑、编译、预览和下载功能仍然可用。

## 语言示例

```sia
· 中文函数
术 问候(名) {
    归 "你好，" + 名 + "！";
}

· 数组、对象和 JSON
术 演示() {
    布 名单 = 列("甲", "乙", "丙");
    布 人 = 阵("名", "张三", "年龄", 18);
    布 文本 = "{\"名\":\"李四\"}";
    布 数据 = 文本@解;

    观(名单【0】);
    观(人【"名"】);
    观(数据@编);
}
```

需要异步能力时：

```sia
异步术 读取资料() {
    布 目录 = 等 应用@目录();
    布 内容 = 等 文件@读文本(目录 + "/资料.txt");
    写("结果文字")@字(内容);
}
```

关键字和 API 的完整速查见 [docs/语法.md](docs/语法.md)。

## 内置能力一览

### 工具函数

`取长度`、`转数字`、`转文本`、`列`、`阵`、`宣`、`问`、`确认框`、`sia`、`延时`

### 原生 API

| 调用 | 作用 |
|---|---|
| `应用@目录()` | 获取应用目录 |
| `文件@读文本(路径)` | 读取文本文件 |
| `文件@写文本(路径, 内容)` | 写入文本文件 |
| `文件@存在(路径)` | 判断文件是否存在 |
| `文件@列目录(路径)` | 列出目录内容 |
| `对话框@选文件夹()` | 选择文件夹 |
| `对话框@选保存(默认文件名, 过滤器)` | 选择保存路径 |
| `系统(接口, 参数)` | 直接调用任意 `SiaAPI` 方法 |

`系统` 是底层调用入口，例如：

```sia
布 原始 = 等 系统("info.os", 阵());
布 信息 = 原始@解;
观(信息【"os"】【"name"】);
```

### JSON

```sia
布 数据 = 文本@解;
布 文本 = 数据@编;
```

## 项目结构

```text
src/
  language/     词法、语法、代码生成、运行时、API 配置、Monaco 集成
  designer/     组件规格、状态、画布、属性、图层、拖拽、自动保存
  editor/       Monaco 编辑器封装
  export/       预览与导出 HTML 生成
  platform/     SiaAPI、项目读写、路径与本地存储
  components/   顶栏、状态栏、主题菜单、预览、打开对话框、导出进度
  views/        设计视图、逻辑视图

docs/
  README.md     文档地图
  语法.md       语法与 API 速查
  LANGUAGE.md   编译器与语言实现
  COMPONENTS.md 组件属性参考
  EDITOR.md     编辑器实现与排障
  WebAPI.md     Sia 宿主 API 契约
  skills/       Agent Skills
guides/         新手入门指南

tests/          语言、运行时、组件、导出、拖拽、存储测试
scripts/        端到端导出检查
```

## 文档

- [文档地图](docs/README.md)
- [新手入门：全中文可视化开发](guides/全中文可视化开发入门.md)
- [语法与 API 速查](docs/语法.md)
- [语言开发文档](docs/LANGUAGE.md)
- [组件属性参考](docs/COMPONENTS.md)
- [编辑器实现文档](docs/EDITOR.md)
- [Sia Web API 契约](docs/WebAPI.md)
- [Agent Skills](docs/skills/README.md)

## 开发与测试

```bash
npm run dev
npm test
npm run build
npm run smoke
```

当前测试覆盖：

- 词法、语法、代码生成和中文错误
- 运行时组件读写、名称解析、槽位与安全
- 19 个组件规格、默认渲染和表单属性
- HTML 导出、转义、工程往返
- 拖拽、图层、保存路径、自动保存
- API 配置与工具函数

## 安全与信任

- 编辑器启动时不调用 `SiaAPI`，不主动探测授权，不读写文件。
- 预览是**同源、无 sandbox** 的 iframe，会复用父页面的 `SiaAPI`；只运行可信项目。
- 用户输入、文件内容、组件文字是不可信数据；导出文本通过 `textContent` 和转义处理。
- 图片地址拒绝 `javascript:` 等危险协议。
- `系统` 和 `fs.*` 可触达 Sia 原生能力，请把 `.siaproj` 和导出的 HTML 当作可执行代码对待。
- 导出 HTML 不主动注入 `SiaAPI` 调用；只有用户脚本显式调用原生 API 时才执行。

## 贡献

欢迎提交 Issue 和 Pull Request：

1. Fork 仓库并创建分支。
2. 修改代码时同步更新相关文档和测试。
3. 提交前至少运行 `npm test` 和 `npm run build`。
4. 涉及导出或运行时的改动，额外运行 `npm run smoke`。

## 许可证

本项目采用 [MIT License](LICENSE) 开源。

Copyright (c) 2026 maddog888
