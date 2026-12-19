/**
 * 「Sia Script」语言关键字表 —— 全项目唯一权威来源。
 * 词法、补全、悬停、文档都从这里取，避免多处定义漂移。
 */
import { BUILTIN_DOCS, API_WORDS } from './apiConfig.js'

export const KEYWORDS = {
  布: { js: 'let', kind: '声明', desc: '声明一个可变的量', example: '布 计数 = 0；' },
  帛: { js: 'const', kind: '声明', desc: '声明一个不可变的量（帛书不可涂改）', example: '帛 圆周率 = 3.14159；' },
  术: { js: 'function', kind: '声明', desc: '定义一个可重复使用的术（函数）', example: '术 加法(甲, 乙) { 归 甲 + 乙； }' },
  异步术: { js: 'async function', kind: '声明', desc: '定义一个可以「等」异步结果的术', example: '异步术 读取() { 布 文 = 等 文件@读文本("a.txt")； }' },
  读: { js: '读', kind: '组件', desc: '读取组件的主值或属性', example: '布 名 = 读("输入框")；布 字体 = 读("标题")@字体；' },
  写: { js: '写', kind: '组件', desc: '写入组件的属性', example: '写("输入框")@值("新数据")；写("标题")@颜色("默认")；' },
  归: { js: 'return', kind: '语句', desc: '带着结果回到调用处', example: '归 结果；' },
  等: { js: 'await', kind: '运算', desc: '等异步结果；只能写在「异步术」里', example: '布 文 = 等 文件@读文本("a.txt")；' },
  如: { js: 'if', kind: '分支', desc: '如果条件成立，就执行这一段', example: '如 (甲 > 0) { 观("正数")； }' },
  若: { js: 'else if', kind: '分支', desc: '否则如果，接着上一个「如」继续判断', example: '若 (甲 < 0) { 观("负数")； }' },
  否: { js: 'else', kind: '分支', desc: '否则，以上都不成立时执行', example: '否 { 观("零")； }' },
  逐: { js: 'for', kind: '循环', desc: '计数循环；写成「逐 (子 于 列)」则遍历', example: '逐 (布 甲 = 0； 甲 < 3； 甲++) { 观(甲)； }' },
  恒: { js: 'while / while (true)', kind: '循环', desc: '有括号时当条件循环；直接「恒 { }」是无限循环', example: '恒 (计数 < 3) { 计数++； }' },
  出恒: { js: 'break', kind: '循环', desc: '立即离开当前循环', example: '如 (甲 == 3) { 出恒； }' },
  跳恒: { js: 'continue', kind: '循环', desc: '跳过本轮，直接开始下一轮', example: '如 (甲 == 3) { 跳恒； }' },
  当: { js: 'switch', kind: '分支', desc: '按一个值分情况处理', example: '当 (等级) { 为 1 { 观("一")； } 余 { 观("其他")； } }' },
  为: { js: 'case', kind: '分支', desc: '「当」中的一个情况', example: '为 1 { 观("一")； }' },
  余: { js: 'default', kind: '分支', desc: '「当」中其余情况', example: '余 { 观("其他")； }' },
  于: { js: 'of', kind: '循环', desc: '在「逐」中表示逐个取出', example: '逐 (人 于 名单) { 观(人)； }' },
  试: { js: 'try', kind: '异常', desc: '尝试执行一段代码，出错时进入「捕」', example: '试 { 等 文件@写文本("a.txt", "hi")； } 捕 (错误) { 宣(错误)； }' },
  捕: { js: 'catch', kind: '异常', desc: '接住「试」里抛出的错误', example: '捕 (错误) { 观(错误)； }' },
  终: { js: 'finally', kind: '异常', desc: '无论成功失败都会执行', example: '终 { 观("完成")； }' },
  观: { js: 'console.log', kind: '输出', desc: '把内容输出到控制台', example: '观("你好")；' },
  真: { js: 'true', kind: '取值', desc: '真', example: '布 已读 = 真；' },
  假: { js: 'false', kind: '取值', desc: '假', example: '布 已读 = 假；' },
  空: { js: 'null', kind: '取值', desc: '空，什么都没有', example: '布 结果 = 空；' },
  无: { js: 'undefined', kind: '取值', desc: '未定义', example: '归 无；' },
  且: { js: '&&', kind: '运算', desc: '两边都成立', example: '如 (甲 > 0 且 乙 > 0) { }' },
  或: { js: '||', kind: '运算', desc: '任一边成立', example: '如 (甲 == 0 或 乙 == 0) { }' },
  非: { js: '!', kind: '运算', desc: '取反', example: '如 (非 完成) { }' },
}

/** 多字关键字，按长度倒序，保证最长匹配 */
export const WORD_KEYWORDS = Object.keys(KEYWORDS)
  .filter((w) => w.length > 1)
  .sort((a, b) => b.length - a.length)

export const RESERVED = new Set(Object.keys(KEYWORDS))

/**
 * 内置函数：名称和说明全部来自 apiConfig.js。
 * 这样改中文名时，运行时、补全和文档会一起变化。
 */
export const BUILTINS_ZH = BUILTIN_DOCS

export const COMPLETION_ITEMS = [
  ...Object.entries(KEYWORDS).map(([word, meta]) => ({ word, ...meta, type: 'keyword' })),
  ...Object.entries(BUILTINS_ZH).map(([word, meta]) => ({ word, ...meta, type: 'function' })),
]

/** 供 Monaco 语法高亮使用的关键字列表（最长优先） */
export const HIGHLIGHT_WORDS = Object.keys(KEYWORDS).sort((a, b) => b.length - a.length)
export const WORD_BOUNDARY = '(?![\\u4e00-\\u9fa5A-Za-z0-9_])'

export { API_WORDS }
