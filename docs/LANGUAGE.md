# Sia Script 语言开发文档

> 本文面向想修改编译器、增加关键字/内置函数、或排查语言行为的人。
> 用户向的快速入门见根目录 [README.md](../README.md)。
> 当前语法和 API 速查见 [语法.md](语法.md)。
>
> 代码位置：
> - 词法：[`src/language/lexer.js`](../src/language/lexer.js)
> - 语法：[`src/language/parser.js`](../src/language/parser.js)
> - 生成器：[`src/language/codegen.js`](../src/language/codegen.js)
> - 错误：[`src/language/errors.js`](../src/language/errors.js)
> - 关键字：[`src/language/keywords.js`](../src/language/keywords.js)
> - 中文 API 配置：[`src/language/apiConfig.js`](../src/language/apiConfig.js)
> - 组件属性配置：[`src/language/componentProps.js`](../src/language/componentProps.js)
> - 运行时：[`src/language/runtime.js`](../src/language/runtime.js)
> - 编辑器集成：[`src/language/monaco.js`](../src/language/monaco.js)

## 1. 定位

Sia Script 不是完整的通用编程语言，而是「中文低代码界面 + 中文逻辑脚本」：

- 中文标识符原样保留到 JavaScript，生成物可读、可调试。
- 语法只覆盖界面逻辑常用的部分：变量、函数、分支、循环、异常、异步等。
- 界面操作通过一组中文内置函数完成，名称集中在 `apiConfig.js`，可随时改。
- 最终产物是浏览器可直接执行的 HTML + JavaScript，不依赖编译器运行时。
- 初始工程使用全角中文符号与 4 空格缩进；语言本身同时接受 ASCII 标点，但数组/对象下标必须用中文 `【】`，本文示例为简洁可能使用 ASCII。

设计原则：

1. **中文优先**：关键字、错误、内置函数都用中文；全角标点自动兼容。
2. **可读生成物**：不做混淆，不把中文名转拼音。
3. **单一配置源**：内置函数名、补全、文档、运行时注册都来自 `apiConfig.js`；
   组件属性来自 `componentProps.js`。
4. **安全默认**：用户字符串只当文本，不拼 HTML，不执行代码。
5. **渐进增强**：简单逻辑不需要异步；需要文件/对话框时再写「异步术」。

## 2. 工具链

```text
源码 .sia
  → tokenize()       词法，返回 { tokens, comments }
  → parse()          递归下降 + 优先级爬升，返回 AST
  → generate()       JavaScript 文本 + 行映射
  → buildHtml()      注入运行时、编译产物、名称/类型/绑定表和工程数据
```

编译入口：

```js
import { compile } from './src/language/compile.js'
const result = compile(source)
// { ok, js, map, functions, ast, error }
```

- `ok=false` 时 `error` 是 `CompileError`，带 `line`、`column`、`length`、`message`、`hint`。
- `functions` 即使源码有错也会尽量扫描出来，供事件绑定下拉和补全使用。
- `map[i]` 是生成文件第 `i+1` 行对应的源码行，用于运行时错误定位。
- `tolerantFunctions()` / `tolerantIdentifiers()` 是容错扫描工具；前者用于事件下拉，
  后者可用于补全。

## 3. 词法

### 3.1 标识符

- 支持 Unicode 字母、数字、下划线、`$`（由 `\p{L}` / `\p{N}` 判断）。
- 首字符不能是数字。
- 中文标识符会原样进入 JavaScript。
- 关键字不能作为变量名/函数名；关键字表来自 `keywords.js` 的 `KEYWORDS`。

### 3.2 关键字

| 关键字 | 含义 | JavaScript |
|---|---|---|
| `布` / `帛` | 可变 / 不可变声明 | `let` / `const` |
| `术` | 普通函数 | `function` |
| `异步术` | 异步函数 | `async function` |
| `读` / `写` | 读 / 写组件主值或属性 | 运行时函数 |
| `归` | 返回 | `return` |
| `等` | 等异步结果 | `await` |
| `如` / `若` / `否` | 如果 / 否则如果 / 否则 | `if` / `else if` / `else` |
| `逐` | 计数循环；`逐 (项 于 表)` 遍历 | `for` / `for…of` |
| `于` | 在 `逐` 中表示逐个取出 | `of` |
| `恒` | `恒 (条件) { }` 当条件循环；`恒 { }` 无限循环 | `while` / `while (true)` |
| `出恒` / `跳恒` | 跳出 / 继续 | `break` / `continue` |
| `当` / `为` / `余` | 多分支 / 情况 / 默认 | `switch` / `case` / `default` |
| `试` / `捕` / `终` | 尝试 / 捕获 / 最终 | `try` / `catch` / `finally` |
| `观` | 控制台输出（可多参数） | `console.log` |
| `真` `假` `空` `无` | 字面量 | `true` `false` `null` `undefined` |
| `且` `或` `非` | 逻辑 | `&&` `\|\|` `!` |

多字关键字按最长匹配，所以 `异步术` 不会被拆成 `异步` + `术`。

### 3.3 标点与全角兼容

全角 ASCII（`！` 到 `～`）会先折算成半角；中文标点再做映射：

```text
（），；【】｛｝：、！？＝＋－＊／％＜＞＆｜～
```

其中：

- `。` 不会被折算，它保留为语句结束符。
- `；`、`，`、`：` 分别折算成 `;`、`,`、`:`。
- 下标统一写成 `名单【0】`、`记录【"名"】`。
- 字符串里的全角字符不会被折算。

### 3.4 字符串

支持引号：

- `"..."`、`'...'`
- `“...”`、`‘...’`

转义：

- `\n`、`\t`、`\r`
- `\\`、`\"`、`\'`
- 对中文引号也支持 `\”`、`\’`

字符串不能跨行；需要换行时用 `+` 拼接或 `\n`。

生成 JavaScript 时使用 `JSON.stringify`，所以引号、反斜杠、换行、Unicode 都会安全转义。
生成器还会把字符串里的 `<` 写成 `\u003c`，避免 `</script>` 提前结束页面脚本。

### 3.5 注释

- `·` 行注释
- `//` 行注释

暂不支持块注释。

注释不会进入生成物。

### 3.6 数字

支持整数和小数，例如 `0`、`42`、`3.14`。暂不支持科学计数法、十六进制、二进制字面量。

## 4. 语法

### 4.1 程序与代码块

```sia
布 名字 = "世界"；
术 问候(名) {
  归 "你好，" + 名 + "！"；
}
```

- 顶层可以写声明、函数、语句。
- 代码块用 `{ }`。
- 语句之间用 `；`、`;` 或 `。` 分隔；代码块末尾的 `；` 可省略。
- 顶层和代码块里多余的 `；` / `。` 会被跳过。

### 4.2 函数与异步函数

普通函数：

```sia
术 加法(甲, 乙) {
  归 甲 + 乙；
}
```

异步函数：

```sia
异步术 保存资料() {
  布 名 = 读("姓名框")；
  等 文件@写文本("资料.txt", 名)；
  写("结果文字")@字("已保存")；
  归 真；
}
```

规则：

- `等` 只能出现在 `异步术` 内部；普通 `术` 里使用会得到中文错误和修复提示。
- 嵌套在异步术里的普通术不会继承异步上下文；在普通术里仍然不能直接写 `等`。
- `异步术` 编译成 `async function`，调用后返回 Promise。
- 事件绑定调用异步术时，运行时会接住 Promise 的错误，避免「未处理的 Promise」。
- 普通术调用异步术时，需要自己用 `等`（因此调用方也必须是异步术），否则拿到的是 Promise。

### 4.3 分支

```sia
如 (分数 >= 90) {
  观("优秀")；
} 若 (分数 >= 60) {
  观("及格")；
} 否 {
  观("不及格")；
}
```

`当`：

```sia
当 (等级) {
    为 1 { 观("一")； }
    为 2 { 观("二")； }
    余 { 观("其他")； }
}
```

`为` 分支体以 `{ }` 包住；如果分支体最后一条不是 `出恒` / `归`，生成器会自动补 `break;`。
`余` 分支不会自动补 `break;`。

### 4.4 循环

```sia
逐 (布 甲 = 0； 甲 < 3； 甲++) {
  观(甲)；
}

逐 (项 于 名单) {
  观(项)；
}

恒 (计数 < 3) {
  计数++；
}

恒 {
  出恒；
}
```

- 计数循环的三段都可以省略；`逐 (;;)` 生成 `for (;;)`。
- 遍历循环只接受一个标识符 + `于` + 表达式。
- `恒 (条件) { }` 当条件循环；`恒 { }` 是无限循环。
- `++` / `--` 只作为后缀运算符。

### 4.5 异常

```sia
异步术 读取文件() {
  试 {
    布 内容 = 等 文件@读文本("资料.txt")；
    写("结果")@字(内容)；
  } 捕 (错误) {
    宣("读取失败：" + 错误)；
  } 终 {
    观("读取流程结束")；
  }
}
```

- `捕` 和 `终` 至少出现一个。
- `捕` 必须写错误变量名；错误对象会被 `转文本` / `宣` 转成可读文字。
- `终` 无论成功失败都会执行。
- 块后的 `；` / `。` 会被容忍。

### 4.6 表达式与优先级

从低到高：

```text
= += -= *= /=
||
&&
== !=
< > <= >=
+ -
* / %
一元 + - ! 非
等（与一元同优先级）
调用 / 成员 / 下标 / 后缀 ++ --
```

支持：

- 函数调用 `名字(...)`
- 成员 `对象.属性`
- 下标 `表【0】`
- 数组字面量 `【...】`
- 对象字面量 `{ 键: 值, ... }`
- 赋值 `=`、`+=`、`-=`、`*=`、`/=`
- 后缀自增/自减 `++`、`--`
- 逻辑 `且` / `或` / `非`，分别生成 `&&` / `||` / `!`

对象字面量的键可以用标识符、字符串或数字。`读/写` 表达式不能作为赋值目标。

## 5. 代码生成

生成器逐条输出语句，并维护缩进与行映射；缩进统一为 4 个空格，与编辑器的 `tabSize: 4` 对齐。

| Sia Script | JavaScript |
|---|---|
| `布 甲 = 1；` | `let 甲 = 1;` |
| `帛 甲 = 1；` | `const 甲 = 1;` |
| `术 问候(名) { ... }` | `function 问候(名) { ... }` |
| `异步术 保存() { ... }` | `async function 保存() { ... }` |
| `等 表达式` | `await 表达式` |
| `试 { } 捕 (错误) { } 终 { }` | `try { } catch (错误) { } finally { }` |
| `观(...)` | `console.log(...)` |
| `文字@解` / `值@编` | `JSON.parse(...)` / `JSON.stringify(...)` |
| `真/假/空/无` | `true/false/null/undefined` |
| `读(组件)` | `读值(组件)` |
| `读(组件)@属性` | `读属性(组件, "属性")` |
| `写(组件)@属性(值)` | `写属性(组件, "属性", 值)` |

文件末尾会生成：

```js
;globalThis.SiaProgram = { 函数名1, 函数名2 };
```

事件绑定时，运行时通过 `window.SiaProgram[函数名]` 调用。

## 6. 内置 API 与组件模型

### 6.1 两套配置

- [`src/language/apiConfig.js`](../src/language/apiConfig.js)：10 个工具函数和 8 个 Sia 原生 API
  的名称、参数、示例；不提供别名。
- [`src/language/componentProps.js`](../src/language/componentProps.js)：每个组件的主值、
  可读写属性、中文标签与内部值映射。

组件读写统一使用 `读 / 写` 语法。

### 6.2 组件名称与编号

每个节点都有：

```js
{ id: 'input-name', type: 'input', name: '姓名框', props: {...}, children: [] }
```

- `id` 是稳定的 HTML 标记，绑定和导出使用它。
- `name` 是用户可读的中文名称，自动生成且保证唯一。
- 导出 HTML 会注入名称表和类型表：

```html
<script>window.__SIA_NAMES__ = JSON.parse("{\"姓名框\":\"input-name\"}");</script>
<script>window.__SIA_COMPONENTS__ = JSON.parse("{\"input-name\":{\"type\":\"input\",\"name\":\"姓名框\"}}");</script>
```

运行时先按 `name` 找，再按 `id` 找；类型表决定主值和属性表。名称重复时会自动追加序号。

### 6.3 读 / 写 语法

```sia
读("输入框")              · 主值：值
读("进度条")@进度         · @ 分隔属性
读("标题")@字体
读("标题")@颜色

写("输入框")@值("新数据")
写("标题")@颜色("默认")
写("进度条")@进度(80)
```

规则：

- `读(组件)`：读主值。
- `读(组件)@属性`：读属性。
- `写(组件)@属性(值)`：写属性，返回 `真`。
- `读/写` 是保留语法词，不能再定义同名的术。
- 组件属性统一用 `@` 分隔；`。` 只用于结束语句。
- 读属性可以写空括号，例如 `读("标题")@字体()`，但推荐不带括号。
- 属性名只接受标识符；写入的值可以是任意表达式。
- 原生 API 也用 `@` 连接命名空间：`应用@目录`、`文件@读文本`、`对话框@选保存`。

组件主值：

| 组件 | 主值 |
|---|---|
| 输入框 / 文本域 / 下拉框 | 值 |
| 勾选 / 开关 | 选中 |
| 进度条 | 进度 |
| 表格 | 表格 |
| 图片 | 地址 |
| 标题 / 文本 / 按钮 / 徽章 / 提示 / 分割线 | 字 |
| 卡片 / 导航栏 | 标题 |
| 容器 / 栅格 / 留白 | 无，必须指定属性 |

### 6.4 组件属性

完整属性定义在 `componentProps.js`，逐组件说明见 [COMPONENTS.md](COMPONENTS.md)。常用属性：

| 组件 | 主要属性 |
|---|---|
| 容器 | 方向、间距、内边距、最小高度、对齐、主轴对齐、背景、圆角、边框、可见 |
| 栅格 | 列数、间距、内边距、背景、圆角、边框、可见 |
| 标题 | 字、级别、字号、字重、字体、对齐、颜色、可见 |
| 文本 | 字、字号、对齐、颜色、弱化、可见 |
| 按钮 | 字、图标、样式、尺寸、形状、整行、禁用、加载中、可见 |
| 输入框 | 值、标签、占位、类型、表单名称、尺寸、必填、禁用、只读、说明、可见 |
| 文本域 | 值、标签、占位、行数、最大字数、表单名称、尺寸、禁用、只读、说明、可见 |
| 下拉框 | 值、标签、选项、选中项、表单名称、尺寸、禁用、说明、可见 |
| 勾选 / 开关 | 选中、字、表单名称、颜色、尺寸、禁用、说明、可见 |
| 卡片 | 标题、正文、背景、圆角、阴影、边框、可见 |
| 提示 | 字、标题、类型、风格、可见 |
| 徽章 | 字、颜色、风格、尺寸、圆点、可见 |
| 表格 | 表格、表头、行、说明、斑马纹、尺寸、可见 |
| 分割线 | 字、方向、颜色、文字位置、可见 |
| 图片 | 地址、替代文字、高度、填充方式、圆角、懒加载、可见 |
| 进度条 | 进度、最大值、颜色、显示百分比、可见 |
| 导航栏 | 标题、副标题、背景、阴影、吸顶、可见 |
| 留白 | 模式、高度、可见 |

说明：

- `可见` 是运行时属性，可以读/写，但属性面板没有对应字段；`禁用` 只对按钮和表单组件存在
  （面板也有对应字段）。
- `额外类名`（`extra`）只属于属性面板，不是 `读/写` 属性。
- 标题的 `字号` 在属性面板有 8 档，但 `@字号` 目前只映射「小 / 中 / 大 / 特大」四档；
  其余档位的 `@字号` 会返回空字符串。

复杂属性的实现：

- `标题.级别`：替换 `h1–h4` 标签，保留 class、style、属性和子节点。
- `表格 / 表头 / 行`：重建 `thead/tbody`，单元格只用 `textContent`。
- `容器 / 栅格`：直接改 class 或像素样式。
- `进度条.显示百分比`：没有标签时自动包一层 flex 容器。
- `徽章.圆点`、`按钮.图标`：按需创建/移除子元素。

### 6.5 属性值约定

- 枚举/class 属性读写都用中文标签：`宋体`、`默认`、`主色`、`小`、`中`。
- 写入时也接受内部 token：`写("标题")@字体("font-song")`。
- 读取 classGroup 返回中文标签；没有命中映射时返回空字符串。
- 读取 enumAttr 返回中文标签；没有命中映射时返回原始属性值。
- 自由文本、值、选项、表格按原类型返回。
- 布尔属性接受 `真/假`，也接受 `是/否` 和普通 truthy/falsy；返回 `真/假`。
- 数字属性返回数字，写入时按像素或下标处理。

错误示例：

```text
读("输入框")@字体
→ 组件「输入框」没有属性「字体」；可用：值、标签、占位、类型、表单名称、尺寸、必填、禁用、只读、说明、可见

写("标题")@颜色("紫色")
→ 属性值不支持「紫色」；可用：默认、主色、次色、强调、中性、信息、成功、警告、错误

读("容器")
→ 组件「容器」没有主值，请指定属性，例如：读("容器")@方向
```

### 6.6 基础工具

| 名称 | 说明 |
|---|---|
| `取长度` | 文字长度（UTF-16 长度） |
| `转数字` | 转数字，失败返回 0 |
| `转文本` | 转文字；`空` → `"空"`、`无` → `"无"`、Error → message |
| `列` | 创建数组，参数逐个放入 |
| `阵` | 创建对象，参数成对 |
| `宣` | 原生提示框（`window.alert`） |
| `问` | 原生输入框（`window.prompt`），取消返回空文字 |
| `确认框` | 原生确认框（`window.confirm`） |
| `sia` | 是否运行在 Sia 宿主 |
| `延时` | 返回 Promise，配合 `等` |

`@解` / `@编` 是 JSON 的后缀方法，写在值后面，编译成 `JSON.parse` / `JSON.stringify`：

```sia
布 人 = "{\"名\":\"张三\"}"@解；
布 文字 = 人@编；
观(文字)；
```

`值@解()` 和 `值@编()` 的空括号也可以省略；`@解` / `@编` 不需要参数。

### 6.7 原生 Sia API

原生 API 是异步的，必须用 `等`：

```sia
异步术 保存() {
  布 目录 = 等 应用@目录()；
  等 文件@写文本(目录 + "\\资料.txt", 读("姓名框"))；
}
```

| 方法 | SiaAPI |
|---|---|
| `应用@目录()` | `info.appPath` |
| `文件@读文本(路径)` | `fs.readFile` |
| `文件@写文本(路径, 内容)` | `fs.writeFile` |
| `文件@存在(路径)` | `fs.exists` |
| `文件@列目录(路径)` | `fs.listDir` |
| `对话框@选文件夹()` | `dialog.selectFolder` |
| `对话框@选保存(默认名, 过滤器)` | `dialog.saveFile` |
| `系统(接口, 参数)` | `SiaAPI.call` |

约定：

- 原生 API 用 `@` 连接命名空间（全角 `＠` 等价，例如 `应用＠目录`），编译成 JavaScript 的 `应用.目录()`。
- 不提供扁平别名。
- 编辑器封装会把取消（包括宿主返回空字符串错误）归一化为 `空`，不抛错；
  导出页运行时只把 `CANCELLED` 或含 cancel/取消 的错误视为取消，
  宿主若用空字符串表示取消，可能会抛出该错误（见 [WebAPI.md](WebAPI.md) 的 dialog 取消语义）。
- `文件@列目录` 会把宿主返回的 JSON 字符串解析成文件名数组。
- `文件@存在` 返回布尔值；`文件@读文本` 返回文字；`文件@写文本` 成功返回 `真`。
- 权限不足、超时、宿主错误会抛出中文 `Error`，可用 `试/捕` 接住。
- 浏览器模式下调用原生 API 会抛出「当前不在 Sia 中运行，无法调用系统功能」。
- `系统` 是逃生口，参数用 `阵` 构造；它不会执行字符串里的代码。

更完整的宿主契约见 [WebAPI.md](WebAPI.md)：`fs.deleteFile`、`fs.cmp` / `fs.decmp`、
`fs.get`、`fs.run`、`dialog.selectFile` / `dialog.alert` / `dialog.download`、
`info.os` / `info.filePath` / `info.uuid`、`sia.pro` 以及 `SiaAPI.on/off/emit` 都在那里说明。
本项目只封装了上表中的 8 个；其余接口需要时用 `系统` 触达。

### 6.8 事件绑定

规格里每个组件声明自己的事件，例如：

- 按钮：点击 / 双击
- 输入框：输入 / 改变 / 回车 / 点击
- 文本域：输入 / 改变 / 回车
- 下拉框、勾选、开关：改变 / 点击
- 容器、栅格、标题、文本、卡片、提示、徽章、表格、分割线、图片、进度条、导航栏、留白：点击 / 双击

导出时写入：

```js
window.__SIA_BINDINGS__ = { 'btn-submit': { 点击: '提交' } };
```

运行时按事件名找 `window.SiaProgram` 里的函数并调用；`回车` 会过滤非 Enter 键。
异步术返回的 Promise 会被接住，错误显示在预览控制台。

## 7. 错误与诊断

错误类型：`CompileError`，字段：

```js
{ message, line, column, length, hint }
```

示例：

```text
第 3 行第 12 列：「等」只能写在「异步术」里
提示：请把外层的「术」改成「异步术」
```

Monaco 会把错误画成红色波浪线，并显示提示。运行时错误会：

- 在预览控制台显示「执行「函数名」出错：…」
- 在浏览器控制台打印原始错误
- 异步函数返回的 Promise 也会被接住

## 8. 安全模型

### 8.1 HTML 转义

- 所有导出 HTML 的文本与属性都经过 `esc()`：`& < > " '`。
- 组件名称、绑定、工程数据进入 `<script>` 时经过 `safeJson()`：把 `<` 转成 `\u003c`，
  并转义 U+2028/U+2029。
- 生成 JavaScript 时，字符串字面量里的 `<` 也会写成 `\u003c`，所以 `</script>`、`<script>`、
  `<!--` 不会和 HTML 的脚本标签产生解析歧义。
- 编译产物的 `</script>` 会变成 `<\/script>`，防止提前结束脚本标签。
- 名称表/类型表/绑定表统一用 `JSON.parse(...)` 注入，避免 `__proto__` 之类的键污染原型。

### 8.2 运行时写入

- `写(组件)@字/标题/正文/标签/说明` 以及表格、选项全部使用 `textContent`。
- `写(组件)@属性(值)` 只接受 `componentProps.js` 里声明的属性；事件属性、`innerHTML`、
  `srcdoc` 没有入口。
- 图片地址（`地址`）和任何写入 `src` / `href` 的路径都会经过 `sanitizeUrl()`：
  拒绝 `javascript:`、`vbscript:`、`data:text/html`、`data:application/javascript` 等地址；
  非图片 `data:` 也会被拒绝。
- 像素样式只接受数字，不接受任意 CSS 字符串。
- 没有提供 `置HTML` / `eval` / `Function` 这类入口。
- `系统` 是逃生口，能触达任意 SiaAPI 方法；示例和模板不要用它执行高危系统命令。

### 8.3 预览与导出边界

预览不是沙箱。`runPreview()` 生成同源 iframe，`buildHtml({ preview: true })` 会：

- 写入 `window.__SIA_PREVIEW__ = true`，让运行时把 `观()` / 报错通过 `postMessage` 回传；
- 把父页面的 `SiaAPI` 对象复制到预览 iframe 的 `window.SiaAPI`，让预览里的原生 API 调用真正可用。

因此预览 iframe：

- **没有 `sandbox` 属性**；
- 与编辑器同源，可以访问父页面的 localStorage 和 DOM；
- 在 Sia 中运行时，原生 API 调用会落到真实的宿主。

这是有意为之。只运行可信项目；不要打开来源不明的 `.siaproj` / HTML 后立即点「运行」。

导出的 HTML 本身不会注入 `SiaAPI` 调用，但用户在 Sia 中打开它时，宿主可能提供 `SiaAPI`；
用户脚本仍然可以按自己的代码调用原生能力。安全目标是「数据不能变成代码」，而不是阻止用户写代码。

### 8.4 用户代码边界

用户脚本本身是可信任的（就是用户自己写的），但用户输入、文件内容、组件文字是不可信数据。
所有来自界面的数据只能作为文本或白名单属性写入，不能拼接成 HTML 或代码。

## 9. 扩展指南

### 9.1 增加关键字

1. 在 `keywords.js` 的 `KEYWORDS` 加条目。
2. 在 `lexer.js` 确认自动识别（`RESERVED` 来自 `KEYWORDS`）。
3. 在 `parser.js` 的 `parseStatement` / `parsePrimary` / `parseUnary` 加语法。
4. 在 `codegen.js` 加生成规则。
5. 在 `monaco.js` 补高亮/片段（关键字高亮已从 `KEYWORDS` 生成，通常不用改）。
6. 加语言测试。

### 9.2 增加内置 API

1. 在 `apiConfig.js` 加定义，指定 `impl`、`name`、`args`、`returns`、`desc`、`example`。
2. 在 `runtime.js` 的 `OPS` 加同名 `impl` 函数。
3. 若原生 API，加 `namespace` / `method` 并让实现返回 Promise。
4. 补运行时测试和安全测试；`apiConfig.test.mjs` 会校验每个 `impl` 都存在于运行时。
5. 不需要手动改补全/悬停/签名帮助。

### 9.3 增加组件

1. 在 `specs.js` 的 `SPECS` 加组件声明：`defaults`、`fields`、`events`、`render`、`toHtml`。
2. 在 `componentProps.js` 加主值和属性描述符；新 `kind` 同步加运行时处理。
3. 需要逻辑写入的文本位置加 `data-sia-slot`。
4. 在 `icons.js` 加图标。
5. 加规格测试、属性配置测试、运行时读写测试。

## 10. 测试

```bash
npm test
npm run build
npm run smoke
```

`npm run smoke` 依赖构建产物；如果只想跑测试，前两步不是必需的。

关键测试：

- `tests/language.test.mjs`：词法/语法/异步/错误
- `tests/apiConfig.test.mjs`：工具/原生 API 配置完整性
- `tests/componentProps.test.mjs`：19 个组件的属性配置
- `tests/runtime.test.mjs`：读/写、名称查找、槽位、原生 API、注入防护
- `tests/specs.test.mjs`：组件规格、槽位、名称
- `tests/html.test.mjs`：导出、转义、安全
- `tests/drag.test.mjs`：拖拽、图层、名称
- `tests/appStorage.test.mjs`：路径、文件名、写入回退
- `tests/autosave.test.mjs`：自动保存防抖、失败暂停

当前仓库共 80 个测试。如果运行环境禁止测试运行器派生子进程，可改用：

```bash
node --test --test-isolation=none "tests/*.test.mjs"
```

## 11. 当前限制

- 没有模块/导入、类、泛型、闭包捕获规则等高级语言特性。
- 没有同步原生文件 API；通过 `系统` 发起的调用必须 `等`。
- `读/写` 只支持文本槽和属性，不能写 HTML。
- 名称表在导出时生成；手动改导出 HTML 的组件结构后，名称映射可能失效。
- 原生 API 的中文名只覆盖项目实际用到的 8 个；完整 SiaAPI 需要继续补 `apiConfig.js`。
- 标题的 `字号` 面板选项与 `@字号` 的映射没有完全对齐（`@字号` 只识别 4 档）。
- `额外类名` 不参与 `读/写`，且 Tailwind 必须能在构建时扫描到对应 class。
- 暂不支持 `try` 表达式、`switch` 表达式、可选链、空值合并、前缀 `++/--`。

## 附录 A：语法速查（近似 EBNF）

> 这是帮助理解的近似语法，实际实现以 `parser.js` 为准。

```text
Program      = { Statement } EOF ;
Statement    = VarDecl | FuncDecl | Return | If | For | While | Loop
             | Break | Continue | Switch | Try | Block | ExprStmt | ";" | "。" ;

VarDecl      = ("布" | "帛") Ident [ "=" Expression ] Semi ;
FuncDecl     = ("术" | "异步术") Ident "(" [ Ident { "," Ident } ] ")" Block ;
Return       = "归" [ Expression ] Semi ;

If           = "如" "(" Expression ")" Block
               [ ("若" "(" Expression ")" Block) | ("否" Block) ] ;
For          = "逐" "(" [ Init ] Semi [ Expression ] Semi [ Expression ] ")" Block
             | "逐" "(" Ident "于" Expression ")" Block ;
While        = "恒" "(" Expression ")" Block ;
Loop         = "恒" Block ;
Break        = "出恒" Semi ;
Continue     = "跳恒" Semi ;
Switch       = "当" "(" Expression ")" "{" { "为" Expression Block } [ "余" Block ] "}" ;
Try          = "试" Block [ Semi ] [ "捕" "(" Ident ")" Block [ Semi ] ] [ "终" Block ] ;

Block        = "{" { Statement } "}" ;
ExprStmt     = Expression Semi ;
Init         = ("布" | "帛") Ident [ "=" Expression ] | Expression ;

Expression   = Assignment ;
Assignment   = LogicOr [ AssignOp Assignment ] ;
AssignOp     = "=" | "+=" | "-=" | "*=" | "/=" ;
LogicOr      = LogicAnd { "或" LogicAnd } ;
LogicAnd     = Equality { "且" Equality } ;
Equality     = Compare { ("==" | "!=") Compare } ;
Compare      = Add { ("<" | ">" | "<=" | ">=") Add } ;
Add          = Multiply { ("+" | "-") Multiply } ;
Multiply     = Unary { ("*" | "/" | "%") Unary } ;
Unary        = ("!" | "-" | "+" | "非") Unary | Await | Postfix ;
Await        = "等" Unary ;
Postfix      = Primary { Call | Member | ApiMember | JsonMethod | Index | "++" | "--" } ;
Call         = "(" [ Expression { "," Expression } ] ")" ;
Member       = "." Ident ;
ApiMember    = "@" Ident ;
JsonMethod   = "@" ("解" | "编") [ "(" ")" ] ;
Index        = "【" Expression "】" ;

Primary      = Number | String | "真" | "假" | "空" | "无" | "观"
             | Ident | "(" Expression ")" | ArrayLit | ObjectLit
             | ComponentRead | ComponentWrite ;
ComponentRead  = "读" "(" Expression ")" [ "@" Ident ] [ "(" ")" ] ;
ComponentWrite = "写" "(" Expression ")" "@" Ident "(" Expression ")" ;
ArrayLit     = "【" [ Expression { "," Expression } ] "】" ;
ObjectLit    = "{" [ Key ":" Expression { "," Key ":" Expression } ] "}" ;
Key          = Ident | String | Number ;
Semi         = "；" | ";" | "。" ;
```

注意：

- `。` 只在语句结束位置使用；组件属性分隔符是 `@`。
- `.` 只用于普通对象成员访问，不用于组件属性。
- `@` 在 `读/写` 后是组件属性；在 `应用` / `文件` / `对话框` 后是原生 API 命名空间方法。
- 值后面的 `@解` / `@编` 是 JSON 解析 / 编码。
- `读/写` 放在表达式里时，优先级与调用表达式相同。
- `观` 作为标识符参与调用，编译成 `console.log`。

## 附录 B：编译错误与运行时错误目录

### 编译期错误

| 场景 | 示例消息 | 修复 |
|---|---|---|
| 缺括号 | `这里应当是「）」` | 补全括号 |
| 缺语句结束 | `这里缺少「；」` | 补 `；` / `。` |
| 字符串跨行 | `字符串不能跨行` | 用 `+` 拼接或 `\n` |
| 未闭合字符串 | `字符串没有结束` | 补结束引号 |
| 等位置错误 | `「等」只能写在「异步术」里` | 改成 `异步术` |
| 试缺捕/终 | `「试」后面需要接「捕」或「终」` | 补 `捕` 或 `终` |
| 读属性赋值 | `读/写表达式不能作为赋值目标` | 用 `写(...)@属性(...)` |
| 写缺属性 | `写(...)后面要跟属性` | 写 `写("x")@值(...)` |
| 读属性带参数 | `读属性不需要参数` | 写成 `读("x")@属性` |
| 未知原生 API | `未知的 API：应用@不存在` | 用 `应用@目录`、`文件@读文本` 等 |
| 关键字位置错误 | `「如」不能出现在这里` | 检查是否把语句写进了表达式 |
| 无法识别字符 | `无法识别的字符「\」` | 检查键盘符号或不可见字符 |

### 运行时错误

| 场景 | 示例消息 |
|---|---|
| 找不到组件 | `找不到组件：姓名框` |
| 无主值 | `组件「容器」没有主值，请指定属性，例如：读("容器")@方向` |
| 未知属性 | `组件「输入框」没有属性「字体」；可用：…` |
| 非法枚举值 | `属性值不支持「紫色」；可用：…` |
| 不是对应组件 | `不是下拉框组件` / `不是进度条组件` |
| 组件不支持选中 | `组件不支持选中状态` |
| 组件不是输入类 | `组件不是输入类组件` |
| 原生 API 未授权/超时 | `Sia N 秒未响应：请确认已开启「系统功能」授权`（按调用超时不同） |
| 浏览器模式调用原生 | `当前不在 Sia 中运行，无法调用系统功能` |
| 危险 URL | `不安全的地址，已拒绝写入：…` |
| 危险 data URL | `不安全的 data: 地址，已拒绝写入` |

运行时错误在预览控制台显示为「执行「函数名」出错：…」；异步错误会被 Promise 捕获并显示。

## 附录 C：测试矩阵

| 文件 | 测试数 | 覆盖内容 |
|---|---|---|
| `tests/language.test.mjs` | 21 | 词法、语法、读/写、异步、错误、行映射 |
| `tests/runtime.test.mjs` | 14 | 读/写、名称、槽位、表格、进度、原生、安全 |
| `tests/specs.test.mjs` | 11 | 组件规格、默认渲染、槽位、名称生成 |
| `tests/html.test.mjs` | 11 | 导出、转义、名称/类型表、安全 |
| `tests/drag.test.mjs` | 6 | 拖拽、图层、名称、示例编译 |
| `tests/appStorage.test.mjs` | 7 | 路径、文件名、写入回退 |
| `tests/autosave.test.mjs` | 3 | 自动保存防抖、失败暂停 |
| `tests/componentProps.test.mjs` | 3 | 19 个组件的主值与属性描述符 |
| `tests/apiConfig.test.mjs` | 4 | 工具/原生 API 配置完整性 |
| **合计** | **80** | |

## 附录 D：安全核对清单

- [ ] 用户文字进入 HTML 时经过 `esc()`。
- [ ] 用户文字进入 `<script>` 时经过 `safeJson()` 或 `quoteString()`。
- [ ] 文本写入使用 `textContent`。
- [ ] 属性写入只走 `componentProps.js` 白名单。
- [ ] 图片/链接地址经过 `sanitizeUrl()`。
- [ ] 像素样式只接受数字。
- [ ] 预览是同源 iframe，没有 `sandbox`；只运行可信项目。
- [ ] 新增组件属性有运行时读写测试和安全测试。

## 附录 E：文档地图

- [README.md](../README.md)：用户快速开始。
- [docs/README.md](README.md)：文档地图。
- [LANGUAGE.md](LANGUAGE.md)：语言、语法、运行时、扩展。
- [COMPONENTS.md](COMPONENTS.md)：19 个组件的完整属性参考。
- [EDITOR.md](EDITOR.md)：编辑器架构、数据流、二次开发。
- [skills/README.md](skills/README.md)：Agent Skills。
