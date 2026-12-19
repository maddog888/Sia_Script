/**
 * 编辑器状态中心。
 *
 * 负责：
 * - 工程树（页面对应 project.page.root）
 * - 当前选中、模式、Toast、预览、控制台等 UI 状态
 * - 新增/删除/复制/移动/改名
 * - 撤销重做历史
 * - 编译结果、可用事件函数
 * - localStorage 兜底保存
 *
 * 这里不直接操作 DOM；画布渲染由 NodeRenderer 负责，导出由 export/ 负责。
 */
import { computed, reactive, watch } from 'vue'
import { compile } from '../language/compile.js'
import { SPECS, createNode, defaultProps, makeNodeName, normalizeNode } from './specs.js'

export const STORAGE_KEY = 'sia_script_project_v1'

const DEMO_SCRIPT = `· Sia Script 初始演示
· 本示例统一使用 4 个空格缩进、全角中文符号和中文方法名。
· 点击右上角「运行」查看页面；在「逻辑」里可以看到编译后的 JavaScript。

· ── 表单提交 ─────────────────────────────
· 提交：读取表单组件，组装摘要并写回结果区域。
术 提交（）｛
    布 姓名 ＝ 读（“姓名框”）；
    如 （姓名 ＝＝ “”）｛
        写（“表单结果”）＠字（“请先填写姓名。”）；
        归；
    ｝

    布 城市 ＝ 读（“城市选择”）；
    布 同意 ＝ 读（“同意勾选”）；
    布 通知 ＝ 读（“通知开关”）；
    布 备注长度 ＝ 取长度（读（“备注框”））；
    布 摘要 ＝ 阵（
        “姓名”， 姓名，
        “城市”， 城市，
        “同意”， 同意，
        “通知”， 通知，
        “备注长度”， 备注长度
    ）；

    写（“上传进度”）＠进度（备注长度 ＊ 10）；
    写（“表单结果”）＠字（“你好，” ＋ 姓名 ＋ “！已提交：” ＋ 转文本（摘要））；
    观（“提交成功”， 摘要）；
｝

· ── 工具函数（逐个演示） ───────────────
· 取长度：把值转成文字后取长度。
术 取长度演示（）｛
    写（“取长度结果”）＠字（“长度＝” ＋ 转文本（取长度（“你好，Sia”）））；
｝

· 转数字：把文字转成数字；失败时返回 0。
术 转数字演示（）｛
    写（“转数字结果”）＠字（“数字＝” ＋ 转文本（转数字（“42”）））；
｝

· 转文本：把数字转成文字。
术 转文本演示（）｛
    写（“转文本结果”）＠字（“文本＝” ＋ 转文本（42））；
｝

· 列：创建数组并按下标读取。
术 列演示（）｛
    布 名单 ＝ 列（“甲”， “乙”， “丙”）；
    写（“列结果”）＠字（“列：” ＋ 名单【0】 ＋ “ / ” ＋ 名单【2】）；
｝

· 阵：创建对象并按键读取。
术 阵演示（）｛
    布 记录 ＝ 阵（“名”， “张三”， “年龄”， 18）；
    写（“阵结果”）＠字（“阵：” ＋ 记录【“名”】 ＋ “ / ” ＋ 转文本（记录【“年龄”】））；
｝

· JSON 解析：用 值@解 把文字解析成对象。
术 JSON解析演示（）｛
    布 原始 ＝ “{"名":"张三","年龄":18}”；
    布 数据 ＝ 原始@解；
    写（“JSON解析结果”）＠字（“解析：” ＋ 数据【“名”】 ＋ “ / ” ＋ 转文本（数据【“年龄”】））；
｝

· JSON 编码：用 值@编 把对象编码成文字。
术 JSON编码演示（）｛
    布 人 ＝ 阵（“名”， “张三”， “年龄”， 18）；
    布 编码 ＝ 人@编；
    写（“JSON编码结果”）＠字（“编码：” ＋ 编码）；
｝

· sia：判断当前是否运行在 Sia 宿主中。
术 sia演示（）｛
    写（“sia结果”）＠字（“sia＝” ＋ 转文本（sia（）））；
｝

· 延时：等 200 毫秒后继续。
异步术 延时演示（）｛
    等 延时（200）；
    写（“延时结果”）＠字（“延时结束”）；
｝

· 宣：弹出原生提示框 alert。
术 宣演示（）｛
    宣（“你好，Sia”）；
    写（“宣结果”）＠字（“已弹出提示框”）；
｝

· 问：弹出原生输入框 prompt。
术 问演示（）｛
    布 名字 ＝ 问（“请输入演示名称”， “Sia Script”）；
    写（“问结果”）＠字（“问：” ＋ 名字）；
｝

· 确认框：弹出原生确认框 confirm。
术 确认框演示（）｛
    布 确认 ＝ 确认框（“要显示提示框吗？”）；
    写（“确认框结果”）＠字（“确认框：” ＋ 转文本（确认））；
｝

· ── 语法模块（逐个演示） ───────────────
· 分类：演示 如 / 若 / 否 三种分支。
术 分类（值）｛
    如 （值 ＞ 0）｛
        归 “正数”；
    ｝ 若 （值 ＜ 0）｛
        归 “负数”；
    ｝ 否 ｛
        归 “零”；
    ｝
｝

· 变量与字面量：演示 布、帛、真、假、空、无、且、或、非。
术 变量演示（）｛
    帛 上限 ＝ 3；
    布 数字 ＝ 5；
    布 空值 ＝ 空；
    布 无值 ＝ 无；
    布 真假 ＝ 真 且 非 假；
    布 或值 ＝ 假 或 真；
    写（“变量结果”）＠字（“上限＝” ＋ 转文本（上限） ＋ “，数字＝” ＋ 转文本（数字） ＋ “，真假＝” ＋ 转文本（真假） ＋ “，或＝” ＋ 转文本（或值） ＋ “，空＝” ＋ 转文本（空值） ＋ “，无＝” ＋ 转文本（无值））；
｝

· 条件分支：用 分类 函数分别测试负数、零和正数。
术 条件演示（）｛
    写（“条件结果”）＠字（“分类：” ＋ 分类（-1） ＋ “ / ” ＋ 分类（0） ＋ “ / ” ＋ 分类（5））；
｝

· 逐循环：演示计数循环、遍历和 跳恒。
术 逐演示（）｛
    布 名单 ＝ 列（“甲”， “乙”， “丙”）；
    布 计数 ＝ 0；
    · 计数循环：遇到 1 就跳出本轮循环。
    逐 （布 甲 ＝ 0； 甲 ＜ 3； 甲++）｛
        如 （甲 ＝＝ 1）｛
            跳恒；
        ｝
        计数 ＝ 计数 ＋ 甲；
    ｝
    · 遍历：遇到 “乙” 就停止遍历。
    逐 （项 于 名单）｛
        如 （项 ＝＝ “乙”）｛
            跳恒；
        ｝
        计数 ＝ 计数 ＋ 1；
    ｝
    写（“逐结果”）＠字（“逐：” ＋ 转文本（计数））；
｝

· 恒循环：演示条件循环、无限循环和 出恒。
术 恒演示（）｛
    布 计数 ＝ 0；
    · 条件循环：计数大于 5 时退出。
    恒 （计数 ＜ 10）｛
        计数 ＝ 计数 ＋ 1；
        如 （计数 ＞ 5）｛
            出恒；
        ｝
    ｝
    · 无限循环：第一轮就退出。
    恒 ｛
        计数 ＝ 计数 ＋ 1；
        出恒；
    ｝
    写（“恒结果”）＠字（“恒：” ＋ 转文本（计数））；
｝

· 多分支：演示 当 / 为 / 余。
术 多分支演示（）｛
    布 等级 ＝ 2；
    布 文本 ＝ “”；
    · 等级 2 会命中第二个 为 分支。
    当 （等级）｛
        为 1 ｛
            文本 ＝ “一”；
        ｝
        为 2 ｛
            文本 ＝ “二”；
        ｝
        余 ｛
            文本 ＝ “其他”；
        ｝
    ｝
    写（“多分支结果”）＠字（“等级＝” ＋ 转文本（等级） ＋ “，结果＝” ＋ 文本）；
｝

· 异常：故意解析错误文本，演示 试 / 捕 / 终。
术 异常演示（）｛
    布 结果 ＝ “”；
    · 故意传入非 JSON 文字，让 捕 收到解析错误。
    试 ｛
        布 数据 ＝ “不是 JSON”@解；
        结果 ＝ “解析成功”；
    ｝ 捕 （错误）｛
        结果 ＝ “捕获：” ＋ 错误；
    ｝ 终 ｛
        结果 ＝ 结果 ＋ “；结束”；
    ｝
    写（“异常结果”）＠字（结果）；
｝

· ── 原生 API（逐个演示） ──────────────
· 浏览器提示：浏览器模式下原生 API 的提示文字。
术 浏览器提示（结果名）｛
    写（结果名）＠字（“浏览器模式：原生 API 需要 Sia 环境。”）；
｝

· 应用目录：读取 Sia 应用的所在目录。
异步术 应用目录演示（）｛
    如 （非 sia（））｛
        浏览器提示（“应用目录结果”）；
        归；
    ｝
    布 目录 ＝ 等 应用＠目录（）；
    写（“应用目录结果”）＠字（目录）；
｝

· 文件写文本：选择保存路径并写入演示文件。
异步术 文件写演示（）｛
    如 （非 sia（））｛
        浏览器提示（“文件写结果”）；
        归；
    ｝
    布 路径 ＝ 等 对话框＠选保存（“演示.txt”， “文本文件”）；
    如 （路径 ＝＝ 空 或 路径 ＝＝ “”）｛
        写（“文件写结果”）＠字（“已取消”）；
        归；
    ｝
    等 文件＠写文本（路径， “Sia Script 演示”）；
    写（“文件写结果”）＠字（“已写入：” ＋ 路径）；
｝

· 文件存在：选择一个文件并判断是否存在。
异步术 文件存在演示（）｛
    如 （非 sia（））｛
        浏览器提示（“文件存在结果”）；
        归；
    ｝
    布 路径 ＝ 等 系统（“dialog.selectFile”， 阵（））；
    如 （路径 ＝＝ 空 或 路径 ＝＝ “”）｛
        写（“文件存在结果”）＠字（“已取消”）；
        归；
    ｝
    布 存在 ＝ 等 文件＠存在（路径）；
    写（“文件存在结果”）＠字（“存在＝” ＋ 转文本（存在） ＋ “：” ＋ 路径）；
｝

· 文件读文本：选择一个文件并读取内容。
异步术 文件读演示（）｛
    如 （非 sia（））｛
        浏览器提示（“文件读结果”）；
        归；
    ｝
    布 路径 ＝ 等 系统（“dialog.selectFile”， 阵（））；
    如 （路径 ＝＝ 空 或 路径 ＝＝ “”）｛
        写（“文件读结果”）＠字（“已取消”）；
        归；
    ｝
    布 内容 ＝ 等 文件＠读文本（路径）；
    写（“文件读结果”）＠字（“读到：” ＋ 内容）；
｝

· 文件列目录：选择一个文件夹并列出文件名。
异步术 文件列目录演示（）｛
    如 （非 sia（））｛
        浏览器提示（“文件列目录结果”）；
        归；
    ｝
    布 目录 ＝ 等 对话框＠选文件夹（）；
    如 （目录 ＝＝ 空 或 目录 ＝＝ “”）｛
        写（“文件列目录结果”）＠字（“已取消”）；
        归；
    ｝
    布 名单 ＝ 等 文件＠列目录（目录）；
    写（“文件列目录结果”）＠字（“目录：” ＋ 转文本（名单））；
｝

· 选文件夹：调用系统文件夹选择框。
异步术 选文件夹演示（）｛
    如 （非 sia（））｛
        浏览器提示（“选文件夹结果”）；
        归；
    ｝
    布 目录 ＝ 等 对话框＠选文件夹（）；
    写（“选文件夹结果”）＠字（“选文件夹：” ＋ 转文本（目录））；
｝

· 选保存：调用系统保存路径选择框。
异步术 选保存演示（）｛
    如 （非 sia（））｛
        浏览器提示（“选保存结果”）；
        归；
    ｝
    布 路径 ＝ 等 对话框＠选保存（“演示.txt”， “文本文件”）；
    写（“选保存结果”）＠字（“选保存：” ＋ 转文本（路径））；
｝

· 系统：读取 info.os，解析 JSON 并输出系统摘要。
异步术 系统演示（）｛
    如 （非 sia（））｛
        浏览器提示（“系统结果”）；
        归；
    ｝
    布 原始 ＝ 等 系统（“info.os”， 阵（））；
    · info.os 返回 JSON 字符串，先解析再读取字段。
    布 信息 ＝ 原始@解；
    布 摘要 ＝ 信息【“os”】【“name”】 ＋ “ ” ＋ 信息【“os”】【“version”】 ＋ “ / ” ＋ 信息【“system”】【“architecture”】；
    写（“系统结果”）＠字（“info.os：” ＋ 摘要）；
｝
`

function node(type, id, name, props = {}, children = []) {
  return { id, type, name, props: { ...defaultProps(type), ...props }, children }
}

/** 每个演示项对应一个按钮和一个独立结果区域。 */
const DEMO_MODULES = [
  // 语法区域
  { id: 'vars', title: '变量与字面量', body: '布、帛、真、假、空、无、且、或、非。', button: '运行变量演示', fn: '变量演示', result: '变量结果', variant: 'btn-info' },
  { id: 'if', title: '条件分支', body: '如、若、否。', button: '运行条件演示', fn: '条件演示', result: '条件结果', variant: 'btn-info' },
  { id: 'for', title: '逐循环', body: '计数循环、遍历、跳恒。', button: '运行逐循环', fn: '逐演示', result: '逐结果', variant: 'btn-info' },
  { id: 'while', title: '恒循环', body: '条件循环、无限循环、出恒。', button: '运行恒循环', fn: '恒演示', result: '恒结果', variant: 'btn-info' },
  { id: 'switch', title: '多分支', body: '当、为、余。', button: '运行多分支', fn: '多分支演示', result: '多分支结果', variant: 'btn-info' },
  { id: 'try', title: '异常', body: '试、捕、终。', button: '运行异常演示', fn: '异常演示', result: '异常结果', variant: 'btn-info' },
  // 工具函数区域
  { id: 'len', title: '取长度', body: '取文字长度。', button: '运行取长度', fn: '取长度演示', result: '取长度结果', variant: 'btn-secondary' },
  { id: 'num', title: '转数字', body: '把文字转成数字。', button: '运行转数字', fn: '转数字演示', result: '转数字结果', variant: 'btn-secondary' },
  { id: 'text', title: '转文本', body: '把值转成文字。', button: '运行转文本', fn: '转文本演示', result: '转文本结果', variant: 'btn-secondary' },
  { id: 'list', title: '列', body: '创建数组并读取下标。', button: '运行列', fn: '列演示', result: '列结果', variant: 'btn-secondary' },
  { id: 'map', title: '阵', body: '创建对象并读取键。', button: '运行阵', fn: '阵演示', result: '阵结果', variant: 'btn-secondary' },
  { id: 'jsonparse', title: 'JSON 解析', body: '使用 值@解 解析 JSON 字符串。', button: '运行 JSON 解析', fn: 'JSON解析演示', result: 'JSON解析结果', variant: 'btn-secondary' },
  { id: 'jsonencode', title: 'JSON 编码', body: '使用 值@编 编码 JSON 字符串。', button: '运行 JSON 编码', fn: 'JSON编码演示', result: 'JSON编码结果', variant: 'btn-secondary' },
  { id: 'sia', title: 'sia', body: '判断当前是否运行在 Sia 宿主中。', button: '运行 sia', fn: 'sia演示', result: 'sia结果', variant: 'btn-info' },
  { id: 'delay', title: '延时', body: '等指定毫秒数。', button: '运行延时', fn: '延时演示', result: '延时结果', variant: 'btn-secondary' },
  { id: 'alert', title: '宣', body: '弹出提示框 alert。', button: '运行宣', fn: '宣演示', result: '宣结果', variant: 'btn-accent' },
  { id: 'prompt', title: '问', body: '请求用户输入 prompt。', button: '运行问', fn: '问演示', result: '问结果', variant: 'btn-accent' },
  { id: 'confirm', title: '确认框', body: '弹出确认框 confirm。', button: '运行确认框', fn: '确认框演示', result: '确认框结果', variant: 'btn-accent' },
  // 原生 API 区域
  { id: 'appdir', title: '应用@目录', body: '读取应用目录。', button: '运行应用@目录', fn: '应用目录演示', result: '应用目录结果', variant: 'btn-warning' },
  { id: 'filewrite', title: '文件@写文本', body: '选择保存路径并写入文本。', button: '运行文件@写文本', fn: '文件写演示', result: '文件写结果', variant: 'btn-warning' },
  { id: 'fileexists', title: '文件@存在', body: '选择文件并判断是否存在。', button: '运行文件@存在', fn: '文件存在演示', result: '文件存在结果', variant: 'btn-warning' },
  { id: 'fileread', title: '文件@读文本', body: '选择文件并读取文本。', button: '运行文件@读文本', fn: '文件读演示', result: '文件读结果', variant: 'btn-warning' },
  { id: 'filelist', title: '文件@列目录', body: '选择文件夹并列出内容。', button: '运行文件@列目录', fn: '文件列目录演示', result: '文件列目录结果', variant: 'btn-warning' },
  { id: 'selectfolder', title: '对话框@选文件夹', body: '打开文件夹选择框。', button: '运行选文件夹', fn: '选文件夹演示', result: '选文件夹结果', variant: 'btn-warning' },
  { id: 'selectsave', title: '对话框@选保存', body: '打开保存路径选择框。', button: '运行选保存', fn: '选保存演示', result: '选保存结果', variant: 'btn-warning' },
  { id: 'system', title: '系统 info.os', body: '读取 info.os，用 @解 解析并输出。', button: '运行系统 info.os', fn: '系统演示', result: '系统结果', variant: 'btn-warning' },
]

/** 演示模块按区域分组：前 6 个是语法，中间 12 个是工具函数，最后 8 个是原生 API。 */
const DEMO_GROUPS = [
  { id: 'syntax', title: '语法模块', items: DEMO_MODULES.slice(0, 6) },
  { id: 'tools', title: '工具函数模块', items: DEMO_MODULES.slice(6, 18) },
  { id: 'native', title: '原生 API 模块', items: DEMO_MODULES.slice(18) },
]

/** 一个模块区域：按钮集中成一组，结果区域仍按方法分开。 */
function demoGroupCard(group) {
  return node('card', `card-group-${group.id}`, `${group.title}卡片`, {
    title: group.title,
    body: '点击模块按钮运行对应方法，结果在下方分栏显示。',
  }, [
    // 按钮组：当前模块的全部按钮放在同一块。
    node('grid', `grid-buttons-${group.id}`, `${group.title}按钮组`, { columns: 3, gap: 2 },
      group.items.map((item) => node('button', `button-demo-${item.id}`, `${item.title}按钮`, {
        text: item.button,
        variant: item.variant,
      }))),
    // 结果区：每个方法仍保留自己的结果文字。
    node('grid', `grid-results-${group.id}`, `${group.title}结果区`, { columns: 2, gap: 2 },
      group.items.map((item) => node('text', `text-demo-${item.id}-result`, item.result, {
        text: `${item.title}：等运行…`,
        size: 'text-sm',
      }))),
  ])
}

/** 只保留仍然存在、且该组件真正声明过的事件绑定 */
function normalizeBindings(input, root) {
  const types = new Map()
  walk(root, (item) => types.set(item.id, item.type))
  const out = Object.create(null)
  if (!input || typeof input !== 'object') return out
  for (const [id, map] of Object.entries(input)) {
    if (!types.has(id) || !map || typeof map !== 'object') continue
    const allowed = new Set(SPECS[types.get(id)]?.events || [])
    const events = {}
    for (const [eventName, fnName] of Object.entries(map)) {
      if (typeof fnName === 'string' && fnName && allowed.has(eventName)) events[eventName] = fnName
    }
    if (Object.keys(events).length) out[id] = events
  }
  return out
}

function demoProject() {
  const root = node('container', 'root', '主容器', { direction: 'column', gap: 5, padding: 8, minHeight: 96, bg: 'bg-base-100', radius: 'rounded-box' }, [
    node('navbar', 'navbar-main', '顶部导航', { title: 'Sia Script 演示', subtitle: '19 个组件 · 10 个工具函数 · 8 个原生 API' }),
    node('heading', 'heading-title', '主标题', { text: '中文低代码 · 功能演示', level: 'h1', size: 'text-4xl' }),
    node('text', 'text-intro', '说明文字', {
      text: '这是一个可直接运行的初始工程：左侧改属性，右侧拖组件，逻辑里写中文代码。',
      muted: true,
    }),
    // 表单与反馈区域
    node('divider', 'divider-main', '分隔线', { text: '表单与反馈' }),
    node('grid', 'grid-main', '演示栅格', { columns: 2, gap: 4 }, [
      node('card', 'card-form', '表单卡片', {
        title: '表单演示',
        body: '输入框、文本域、下拉框、勾选、开关和按钮。',
      }, [
        node('input', 'input-name', '姓名框', {
          label: '姓名',
          placeholder: '请输入姓名',
          hint: '输入框：读（“姓名框”）',
        }),
        node('textarea', 'textarea-note', '备注框', {
          label: '备注',
          placeholder: '随便写点什么',
          hint: '文本域：读（“备注框”）',
        }),
        node('select', 'select-city', '城市选择', {
          label: '城市',
          options: '北京, 上海, 广州',
          value: '北京',
        }),
        node('checkbox', 'checkbox-agree', '同意勾选', { label: '我已阅读演示说明', checked: true }),
        node('switch', 'switch-notify', '通知开关', { label: '接收通知', checked: true }),
        node('button', 'button-submit', '提交按钮', { text: '提交表单', variant: 'btn-primary' }),
        node('text', 'text-form-result', '表单结果', { text: '等提交…', size: 'text-base' }),
      ]),
      node('card', 'card-feedback', '反馈卡片', {
        title: '反馈与媒体',
        body: '提示、徽章、进度条和图片。',
      }, [
        node('alert', 'alert-info', '提示条', {
          title: '提示',
          text: '这是一条柔和的信息提示。',
          kind: 'alert-info',
          variant: 'alert-soft',
        }),
        node('badge', 'badge-demo', '状态徽章', { text: '演示', kind: 'badge-success', dot: true }),
        node('progress', 'progress-upload', '上传进度', { value: 65, max: 100, showLabel: true }),
        node('image', 'image-demo', '示例图片', {
          src: '',
          alt: '示例图片',
          height: 160,
          fit: 'object-cover',
          radius: 'rounded-box',
        }),
      ]),
    ]),
    // 数据展示区域
    node('card', 'card-data', '数据卡片', {
      title: '数据演示',
      body: '表格与数据展示。',
    }, [
      node('table', 'table-members', '成员表格', {
        headers: '姓名, 角色, 状态',
        rows: '小明, 管理员, 启用\n小红, 编辑, 停用\n小刚, 访客, 启用',
        zebra: true,
      }),
    ]),
    // 按模块分组：语法、工具函数、原生 API 各自独立成区，按钮只在各自区域内排列。
    ...DEMO_GROUPS.flatMap((group) => [
      node('divider', `divider-demo-${group.id}`, group.title),
      demoGroupCard(group),
    ]),
    node('spacer', 'spacer-bottom', '底部留白', { mode: 'fixed', height: 24 }),
    node('text', 'text-footer', '页脚文字', {
      text: '演示结束 · 继续修改属性或切换主题。',
      size: 'text-sm',
      muted: true,
    }),
  ])

  return {
    version: 1,
    title: 'Sia Script 演示',
    meta: { width: 0, height: 0 },
    page: { root },
    script: DEMO_SCRIPT,
    bindings: {
      'button-submit': { 点击: '提交' },
      ...Object.fromEntries(DEMO_MODULES.map((item) => [`button-demo-${item.id}`, { 点击: item.fn }])),
      'input-name': { 回车: '提交' },
    },
  }
}

function normalize(input) {
  const base = demoProject()
  const data = input && typeof input === 'object' ? input : {}
  const root = normalizeNode(data.page?.root)
  if (!root) return base
  return {
    version: 1,
    title: typeof data.title === 'string' && data.title.trim() ? data.title : '未命名应用',
    meta: { width: Number(data.meta?.width) || 0, height: Number(data.meta?.height) || 0 },
    page: { root },
    script: typeof data.script === 'string' ? data.script : '',
    bindings: normalizeBindings(data.bindings, root),
  }
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return normalize(JSON.parse(raw))
  } catch {
    return null
  }
}

export const project = reactive(loadLocal() || demoProject())

export const ui = reactive({
  mode: typeof location !== 'undefined' && location.hash === '#logic' ? 'logic' : 'design',
  selectedId: null,
  cursor: { line: 1, column: 1 },
  saving: false,
  savedAt: 0,
  toast: null,
  preview: false,
  previewHtml: '',
  consoleLines: [],
  busy: '',
  exportProgress: {
    active: false,
    percent: 0,
    title: '',
    detail: '',
    startedAt: 0,
  },
  openDialog: null,
  lastExport: null,
  fileDrag: false,
  lastSync: 0,
  lastSavePath: '',
  lastSaveError: '',
  autoSavePaused: false,
  autoSaveFailures: 0,
})

let toastTimer = null
export function notify(text, type = 'info') {
  ui.toast = { text, type, id: Date.now() }
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    ui.toast = null
  }, 3000)
}

export function pushConsole(level, text) {
  ui.consoleLines.push({ level, text, at: Date.now() })
  if (ui.consoleLines.length > 300) ui.consoleLines.splice(0, ui.consoleLines.length - 300)
}

/* ============ 树操作 ============ */

export function walk(node, fn) {
  if (!node) return
  fn(node)
  for (const child of node.children || []) walk(child, fn)
}

export function findNode(id, node = project.page.root) {
  if (!id || !node) return null
  if (node.id === id) return node
  for (const child of node.children || []) {
    const found = findNode(id, child)
    if (found) return found
  }
  return null
}

/** 按组件编号或中文名称查找节点；供编辑器按当前组件补全属性。 */
export function findNodeByRef(ref, node = project.page.root) {
  if (!ref || !node) return null
  if (node.id === ref || node.name === ref) return node
  for (const child of node.children || []) {
    const found = findNodeByRef(ref, child)
    if (found) return found
  }
  return null
}

export function findParent(id, node = project.page.root) {
  if (!node) return null
  for (const child of node.children || []) {
    if (child.id === id) return node
    const found = findParent(id, child)
    if (found) return found
  }
  return null
}

export function acceptsChildren(type) {
  return !!SPECS[type]?.children
}

/** 收集当前工程已使用的组件名称，用于生成不重名的中文名 */
function usedNodeNames(excludeId = '') {
  const used = new Set()
  walk(project.page.root, (item) => {
    if (item.id !== excludeId && item.name) used.add(item.name)
  })
  return used
}

/** 修改组件中文名称；重名会自动追加序号，返回最终名称 */
export function renameNode(id, requested) {
  const target = findNode(id)
  if (!target) return ''
  const name = makeNodeName(target.type, requested, usedNodeNames(id))
  if (name === target.name) return name
  commit()
  target.name = name
  return name
}

export const selectedNode = computed(() => (ui.selectedId ? findNode(ui.selectedId) : null))
export const selectedParent = computed(() => (ui.selectedId ? findParent(ui.selectedId) : null))

/* ============ 历史 ============ */

const past = []
const future = []
export const historyState = reactive({ canUndo: false, canRedo: false })

function snapshot() {
  return JSON.parse(
    JSON.stringify({
      title: project.title,
      meta: project.meta,
      page: project.page,
      script: project.script,
      bindings: project.bindings,
    }),
  )
}

function applySnapshot(snap) {
  project.title = snap.title
  project.meta = snap.meta
  project.page = snap.page
  project.script = snap.script
  project.bindings = snap.bindings
}

function syncHistory() {
  historyState.canUndo = past.length > 0
  historyState.canRedo = future.length > 0
}

export function commit() {
  past.push(snapshot())
  if (past.length > 80) past.shift()
  future.length = 0
  syncHistory()
}

let lastKey = ''
let lastAt = 0
function commitThrottled(key) {
  const now = Date.now()
  if (key === lastKey && now - lastAt < 800) {
    lastAt = now
    return
  }
  lastKey = key
  lastAt = now
  commit()
}

export function undo() {
  if (!past.length) return
  future.push(snapshot())
  applySnapshot(past.pop())
  ensureSelection()
  syncHistory()
}

export function redo() {
  if (!future.length) return
  past.push(snapshot())
  applySnapshot(future.pop())
  ensureSelection()
  syncHistory()
}

function ensureSelection() {
  if (ui.selectedId && !findNode(ui.selectedId)) ui.selectedId = null
}

/* ============ 变更 ============ */

function pickParent(parentId) {
  if (parentId) {
    const node = findNode(parentId)
    if (node && acceptsChildren(node.type)) return node
    const parent = node ? findParent(node.id) : null
    if (parent) return parent
  }
  const selected = selectedNode.value
  if (selected && acceptsChildren(selected.type)) return selected
  if (selected && selectedParent.value) return selectedParent.value
  return project.page.root
}

export function addNode(type, parentId = null) {
  const parent = pickParent(parentId)
  if (!parent) return null
  commit()
  const created = createNode(type)
  created.name = makeNodeName(type, '', usedNodeNames())
  parent.children = parent.children || []
  parent.children.push(created)
  ui.selectedId = created.id
  return created
}

export function insertNode(type, parentId = null, index = null) {
  const parent = pickParent(parentId)
  if (!parent) return null
  commit()
  const created = createNode(type)
  created.name = makeNodeName(type, '', usedNodeNames())
  parent.children = parent.children || []
  const at = index == null ? parent.children.length : Math.max(0, Math.min(index, parent.children.length))
  parent.children.splice(at, 0, created)
  ui.selectedId = created.id
  return created
}

export function removeNode(id) {
  if (!id || id === project.page.root.id) return
  const parent = findParent(id)
  if (!parent) return
  commit()
  const index = parent.children.findIndex((child) => child.id === id)
  if (index >= 0) parent.children.splice(index, 1)
  if (ui.selectedId === id) ui.selectedId = parent.id === project.page.root.id ? null : parent.id
}

export function duplicateNode(id) {
  const source = findNode(id)
  const parent = findParent(id)
  if (!source || !parent) return
  commit()
  const copy = JSON.parse(JSON.stringify(source))
  const used = usedNodeNames()
  const regen = (target, first = false) => {
    target.id = `${target.type}-${Math.random().toString(36).slice(2, 7)}`
    target.name = makeNodeName(target.type, first && source.name ? `${source.name}副本` : '', used)
    used.add(target.name)
    for (const child of target.children || []) regen(child)
  }
  regen(copy, true)
  const index = parent.children.findIndex((child) => child.id === id)
  parent.children.splice(index + 1, 0, copy)
  ui.selectedId = copy.id
}

export function moveNode(id, delta) {
  const parent = findParent(id)
  if (!parent) return false
  const index = parent.children.findIndex((child) => child.id === id)
  const targetIndex = index + delta
  if (index < 0 || targetIndex < 0 || targetIndex >= parent.children.length) return false
  const target = parent.children[targetIndex]
  return moveNodeSibling(id, target.id, delta > 0 ? 'after' : 'before')
}

/** 节点 nodeId 是否在 ancestorId 的子树里（含自身） */
export function containsNode(ancestorId, nodeId) {
  const ancestor = findNode(ancestorId)
  if (!ancestor) return false
  let found = false
  walk(ancestor, (node) => {
    if (node.id === nodeId) found = true
  })
  return found
}

/** 把节点插到同一父级里目标节点的前面/后面（用于图层拖拽） */
export function moveNodeSibling(id, targetId, position = 'before') {
  if (!id || id === project.page.root.id || id === targetId) return false
  const target = findNode(targetId)
  const targetParent = findParent(targetId)
  if (!target || !targetParent) return false
  if (containsNode(id, targetId)) return false
  const sourceParent = findParent(id)
  if (!sourceParent) return false

  commit()
  const from = sourceParent.children.findIndex((child) => child.id === id)
  if (from < 0) return false
  const [moved] = sourceParent.children.splice(from, 1)
  const targetIndex = targetParent.children.findIndex((child) => child.id === targetId)
  const insertAt = targetIndex < 0 ? targetParent.children.length : targetIndex + (position === 'after' ? 1 : 0)
  targetParent.children.splice(insertAt, 0, moved)
  ui.selectedId = id
  return true
}

/** 把节点拖进某个容器（追加到末尾） */
export function moveNodeInto(id, parentId) {
  if (!id || id === project.page.root.id) return false
  const parent = findNode(parentId)
  if (!parent || !acceptsChildren(parent.type)) return false
  if (containsNode(id, parentId)) return false
  const sourceParent = findParent(id)
  if (!sourceParent) return false

  commit()
  const from = sourceParent.children.findIndex((child) => child.id === id)
  if (from < 0) return false
  const [moved] = sourceParent.children.splice(from, 1)
  parent.children.push(moved)
  ui.selectedId = id
  return true
}

export function updateProps(id, patch, throttleKey = `props:${id}`) {
  const target = findNode(id)
  if (!target) return
  commitThrottled(throttleKey)
  Object.assign(target.props, patch)
}

export function setBinding(id, eventName, fnName) {
  if (!id) return
  const target = findNode(id)
  if (!target) return
  const allowed = SPECS[target.type]?.events || []
  if (fnName && !allowed.includes(eventName)) return
  commit()
  const map = project.bindings[id] || {}
  if (fnName) map[eventName] = fnName
  else delete map[eventName]
  if (Object.keys(map).length) project.bindings[id] = map
  else delete project.bindings[id]
}

/** 把某个组件的属性恢复到规格里的默认值（可撤销） */
export function resetProps(id) {
  const target = findNode(id)
  if (!target) return
  commit()
  target.props = defaultProps(target.type)
}

export function bindingsOf(id) {
  return project.bindings[id] || {}
}

export function updateScript(value) {
  if (value === project.script) return
  commitThrottled('script')
  project.script = value
}

/* ============ 编译 ============ */

export const compileResult = computed(() => compile(project.script))
export const availableFunctions = computed(() => compileResult.value.functions || [])
export const errorCount = computed(() => (compileResult.value.ok ? 0 : 1))

/* ============ 项目存取 ============ */

export function projectData() {
  return {
    version: 1,
    title: project.title,
    meta: { ...project.meta },
    page: JSON.parse(JSON.stringify(project.page)),
    script: project.script,
    bindings: JSON.parse(JSON.stringify(project.bindings)),
  }
}

/** 浏览器模式：立即把工程写入 localStorage */
export function saveLocalNow() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projectData()))
    ui.savedAt = Date.now()
    ui.saving = false
  } catch {
    /* 忽略空间不足 */
  }
}

export function loadProject(data) {
  const normalized = normalize(data)
  past.length = 0
  future.length = 0
  applySnapshot({
    title: normalized.title,
    meta: normalized.meta,
    page: normalized.page,
    script: normalized.script,
    bindings: normalized.bindings,
  })
  ui.selectedId = null
  syncHistory()
}

export function newProject() {
  loadProject(demoProject())
  ui.selectedId = null
}

/* ============ 自动保存 ============ */

let saveTimer = null
watch(
  project,
  () => {
    ui.saving = true
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(projectData()))
        ui.savedAt = Date.now()
      } catch {
        /* 空间不足时静默 */
      }
      ui.saving = false
    }, 500)
  },
  { deep: true },
)
