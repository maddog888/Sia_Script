# Sia 项目 Agent Skills

本目录提供可直接交给 AI 编码代理使用的项目技能，采用通用 `SKILL.md` 格式。

```text
skills/
  sia-script/SKILL.md            编辑器工程：Vue 架构、状态、拖拽、Monaco、预览/导出、构建
  sia-script-language/SKILL.md   中文语言：词法、语法、代码生成、运行时、组件属性、API 配置
  sia-web-api/SKILL.md           SiaAPI 封装：调用、超时、取消、授权、路径与文件
```

每个 `SKILL.md` 都有 YAML frontmatter：

```yaml
---
name: ...
description: ...
---
```

## 使用方式

- 支持 Agent Skills 的工具：把对应目录加入技能目录，或把整个 `skills/` 作为项目技能根目录。
- 不支持自动加载的工具：在任务开始时把匹配的 `SKILL.md` 内容加入上下文即可。
- 任务跨多个领域时，先读 `sia-script`，再按需读 `sia-script-language` / `sia-web-api`。

## 选择哪个技能

| 任务 | 技能 |
| --- | --- |
| 改 Vue 编辑器、属性面板、组件面板、图层、拖拽、保存/打开/导出、预览、Monaco、构建 | `sia-script` |
| 改词法/语法/代码生成/运行时/组件属性/中文 API/错误 | `sia-script-language` |
| 改 `SiaAPI` 调用、超时、取消、授权、路径、文件读写、导出落盘 | `sia-web-api` |

## 当前事实

- 19 个 daisyUI 组件；规格在 `src/designer/specs.js`，可读写属性在 `src/language/componentProps.js`。
- 10 个工具函数 + 8 个原生 API；规范名在 `src/language/apiConfig.js`，不提供别名。
- 编译链：`lexer.js` → `parser.js` → `codegen.js`；运行时以源码字符串注入导出页。
- 构建产物：单文件 `dist/index.html`，约 6.5 MB。
- 初始演示工程覆盖全部 19 个组件与 18 个 API，脚本使用 4 空格缩进和全角中文符号。
- 测试：`npm test`，当前 80 个。
- 预览：同源 iframe，没有 `sandbox`，会桥接父页面 `SiaAPI`。

## 项目级权威文档

- [文档地图](../README.md)
- [语法与 API 速查](../语法.md)
- [语言开发文档](../LANGUAGE.md)
- [组件属性参考](../COMPONENTS.md)
- [编辑器实现文档](../EDITOR.md)
- [Sia Web API](../WebAPI.md)
- [用户快速开始](../../README.md)

## 维护规则

1. 代码行为改变时，同步更新对应 `SKILL.md` 与 `docs/`。
2. 技能只写当前仓库能验证的事实；不引用外部工程或不存在的文档。
3. 不把临时调试命令、一次性环境 workaround 写成长期契约。
4. 技能中的路径均相对于仓库根目录；命令默认在仓库根目录执行。
