# Sia Script 文档

Sia Script 是一个运行在 Sia 桌面壳里的中文低代码编辑器：
用 daisyUI 组件拼界面，用中文脚本写逻辑，最终编译成 JavaScript 并导出为可直接运行的 HTML。

## 文档地图

| 文档 | 内容 | 适合谁 |
|---|---|---|
| [新手入门](../guides/全中文可视化开发入门.md) | 从打开编辑器到做出第一个应用，面向电脑小白 | 第一次使用 Sia Script |
| [语法.md](语法.md) | 当前语法、关键字、内置函数、原生 API、组件属性速查 | 写脚本 / 查调用 |
| [LANGUAGE.md](LANGUAGE.md) | 词法、语法、代码生成、内置 API、运行时、安全、扩展与测试 | 改编译器 / 语言行为 |
| [COMPONENTS.md](COMPONENTS.md) | 19 个组件的主值、读/写属性、枚举值与错误 | 写 `读/写` 或加组件属性 |
| [EDITOR.md](EDITOR.md) | 架构、数据模型、状态、拖拽、Monaco、预览/导出、平台层、排障 | 二次开发编辑器 |
| [WebAPI.md](WebAPI.md) | Sia 宿主 `window.SiaAPI` 的契约：fs/dialog/info、授权、事件与兼容说明 | 排查宿主调用 / 使用 `系统` |
| [skills/README.md](skills/README.md) | 交给 AI 编码代理使用的项目技能 | 配置 Agent Skills |

用户向的快速开始、构建和已知限制见根目录 [README.md](../README.md)。

## 当前事实

- 19 个 daisyUI 组件；属性面板由 `src/designer/specs.js` 单份声明驱动。
- 语言实现：`lexer.js` → `parser.js` → `codegen.js`，运行时以源码字符串注入导出页。
- 10 个工具函数 + 8 个原生 Sia API，集中在 `src/language/apiConfig.js`；不提供别名，
  原生 API 用 `应用@目录` 这种 `命名空间@方法` 写法。
- 项目只封装实际用到的 8 个原生 API；完整宿主契约见 [WebAPI.md](WebAPI.md)。
- 工程文件 `.siaproj`；导出为 `<应用名称>.html` + `sia-script.css`。
- 构建产物是单文件 `dist/index.html`（约 6.5 MB）。
- 初始演示工程包含全部 19 个组件、10 个工具函数和 8 个原生 API，并演示 `列` / `阵` 下标读取、分支、循环、异常和 JSON 方法；源码使用 4 空格缩进和全角中文符号。
- 演示前端按功能分区：表单、语法、工具函数和原生 API 各自成组，每个模块的按钮集中在一张卡片内，结果分栏显示。
- 系统 info.os 模块会读取 `info.os`，用 `@解` 解析 JSON 字符串，并读取 `os.name`、`os.version`、`system.architecture`。
- `npm test` 当前 80 个测试。
- 许可证：MIT。

## 维护约定

1. 代码行为改变时，同步更新对应文档和相关 `SKILL.md`。
2. 文档中的路径、命令、数量（组件数、API 数、测试数、体积）要能被源码或命令复核。
3. 不把临时调试命令、一次性环境 workaround 写成长期契约。
4. 不在文档里保留已删除模块或外部工程的路径。
