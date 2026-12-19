import test from 'node:test'
import assert from 'node:assert/strict'
import { tokenize } from '../src/language/lexer.js'
import { parse } from '../src/language/parser.js'
import { compile } from '../src/language/compile.js'
import { CompileError } from '../src/language/errors.js'

test('词法：全角标点与中文分号', () => {
  const { tokens } = tokenize('布 甲 ＝ 1；观（"好"）；')
  const kinds = tokens.map((t) => t.type)
  assert.deepEqual(kinds, ['keyword', 'ident', 'punct', 'number', 'punct', 'keyword', 'punct', 'string', 'punct', 'punct', 'eof'])
})

test('词法：· 与 // 注释被跳过', () => {
  const { tokens, comments } = tokenize('· 说明\n布 甲 = 1； // 尾注\n')
  assert.equal(tokens[0].value, '布')
  assert.equal(comments.length, 2)
})

test('词法：字符串支持中文引号与转义', () => {
  const { tokens } = tokenize('观("他说：\\"你好\\"")；观(“引号”)；')
  assert.equal(tokens[2].value, '他说："你好"')
  assert.equal(tokens[7].value, '引号')
  assert.throws(() => tokenize('观(「引号」)；'), /无法识别的字符/)
  assert.throws(() => tokenize('布 甲 = 列("x")；观(甲[0])；'), /【】/)
})

test('语法：编译一个完整程序', () => {
  const src = [
    '· 问候',
    '术 问候(名) {',
    '  归 "你好，" + 名 + "！"；',
    '}',
    '布 称呼 = "世界"；',
    '观(问候(称呼))；',
    '布 文字 = "{\\"名\\":\\"张三\\"}"；',
    '布 数据 = 文字@解；',
    '观(数据@编)；',
    '布 名单 = 列("甲", "乙")；',
    '观(名单【0】)；',
    '逐 (布 甲 = 1； 甲 <= 3； 甲++) {',
    '  如 (甲 == 2) { 跳恒； }',
    '  观("第 " + 甲 + " 次")；',
    '}',
  ].join('\n')
  const out = compile(src)
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /function 问候\(名\)/)
  assert.match(out.js, /return "你好，" \+ 名 \+ "！";/)
  assert.match(out.js, /let 称呼 = "世界";/)
  assert.match(out.js, /console\.log\(问候\(称呼\)\);/)
  assert.match(out.js, /JSON\.parse\(/)
  assert.match(out.js, /JSON\.stringify\(/)
  assert.match(out.js, /console\.log\(名单\[0\]\);/)
  assert.match(out.js, /for \(let 甲 = 1; 甲 <= 3; 甲\+\+\)/)
  assert.match(out.js, /if \(甲 == 2\) \{\s*continue;\s*\}/)
  assert.match(out.js, /globalThis\.SiaProgram = \{ 问候 \};/)
})

test('语法：逐 (项 于 表) 与 当/为/余', () => {
  const src = `
帛 名单 = 【"甲", "乙"】；
逐 (人 于 名单) {
  当 (人) {
    为 "甲" { 观("一")； }
    余 { 观("其他")； }
  }
}
布 计数 = 0；
恒 (计数 < 3) { 计数++； }
恒 { 出恒； }
`
  const out = compile(src)
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /for \(const 人 of 名单\)/)
  assert.match(out.js, /switch \(人\)/)
  assert.match(out.js, /case "甲":/)
  assert.match(out.js, /default:/)
  assert.match(out.js, /break;/)
  assert.match(out.js, /while \(计数 < 3\)/)
  assert.match(out.js, /while \(true\)/)
})

test('语法：且/或/非 与 真/假/空/无', () => {
  const out = compile('布 行 = 真 且 非 假；布 缺 = 空；布 未 = 无；')
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /let 行 = true && !false;/)
  assert.match(out.js, /let 缺 = null;/)
  assert.match(out.js, /let 未 = undefined;/)
})

test('语法：若/否 链', () => {
  const out = compile('如 (甲 > 0) { 观("正")； } 若 (甲 < 0) { 观("负")； } 否 { 观("零")； }')
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /else if \(甲 < 0\)/)
  assert.match(out.js, /else \{/)
})

test('语法：对象与数组字面量、成员、下标', () => {
  const out = compile('布 人 = { 名： "张三"， 龄： 18 }；观(人.名)；观(【1, 2】【0】)；')
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /let 人 = \{ 名: "张三", 龄: 18 \};/)
  assert.match(out.js, /console\.log\(人\.名\);/)
  assert.match(out.js, /console\.log\(\[1, 2\]\[0\]\);/)
})

test('报错：缺少右括号时给出行列与提示', () => {
  let error
  try {
    parse('如 (甲 > 0 {\n  观("好")；\n}')
  } catch (e) {
    error = e
  }
  assert.ok(error instanceof CompileError)
  assert.equal(error.line, 1)
  assert.match(error.message, /）/)
  assert.ok(error.hint.length > 0)
})

test('报错：未闭合字符串', () => {
  const out = compile('观("没有结束)；')
  assert.equal(out.ok, false)
  assert.match(out.error.message, /字符串/)
})

test('报错：中文句号可以结束语句', () => {
  const out = compile('布 甲 = 1。\n布 乙 = 2。')
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /let 乙 = 2;/)
})

test('行映射：产物行能回到源码行', () => {
  const out = compile('布 甲 = 1；\n布 乙 = 2；')
  assert.equal(out.ok, true)
  const idx = out.js.split('\n').findIndex((l) => l.includes('let 乙'))
  assert.equal(out.map[idx], 2)
})

test('安全：字符串里的 </script> 和 <script> 会转成 \\u003c，不破坏 HTML', () => {
  const out = compile('观("</script><script>alert(1)</script>")；')
  assert.equal(out.ok, true, out.error?.message)
  assert.ok(out.js.includes('\\u003c/script>'))
  assert.ok(out.js.includes('\\u003cscript>'))
  assert.doesNotMatch(out.js, /<\/script>/)
})

test('容错扫描：源码有错时仍能列出函数名', () => {
  const out = compile('术 提交() { 归 1； }\n术 取消( {')
  assert.equal(out.ok, false)
  assert.deepEqual(out.functions, ['提交', '取消'])
})

test('异步：异步术、等、试捕终编译为 async/await/try', () => {
  const out = compile(`异步术 保存() {
  试 {
    布 名 = 读("姓名框")；
    等 文件@写文本("a.txt", 名)；
  } 捕 (错误) {
    宣("失败：" + 错误)；
  } 终 {
    观("结束")；
  }
}`)
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /async function 保存\(\)/)
  assert.match(out.js, /await 文件\.写文本\("a\.txt", 名\)/)
  assert.match(out.js, /try \{/)
  assert.match(out.js, /catch \(错误\)/)
  assert.match(out.js, /finally \{/)
})

test('语法：读/写组件与 @ 分隔符', () => {
  const out = compile(`术 演示() {
  布 名 = 读("输入框")；
  布 进度 = 读("进度条")@进度；
  布 字体 = 读("标题")@字体；
  写("输入框")@值("新数据")；
  写("标题")@颜色("默认")；
  写("输入框")@值("另一条")。
  观(名 + 进度 + 字体)；
}`)
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /读值\("输入框"\)/)
  assert.match(out.js, /读属性\("进度条", "进度"\)/)
  assert.match(out.js, /读属性\("标题", "字体"\)/)
  assert.match(out.js, /写属性\("输入框", "值", "新数据"\)/)
  assert.match(out.js, /写属性\("标题", "颜色", "默认"\)/)
})

test('语法：中文句号仍可作为语句结束符', () => {
  const out = compile('布 甲 = 1。布 乙 = 2。')
  assert.equal(out.ok, true, out.error?.message)
  assert.match(out.js, /let 甲 = 1;/)
  assert.match(out.js, /let 乙 = 2;/)
})

test('语法：写缺少属性、读属性赋值都会给出中文错误', () => {
  const missing = compile('术 演示() { 写("输入框")； }')
  assert.equal(missing.ok, false)
  assert.match(missing.error.message, /写.*属性/)

  const assigned = compile('术 演示() { 读("输入框")@值 = 1； }')
  assert.equal(assigned.ok, false)
  assert.match(assigned.error.message, /赋值/)
})

test('异步：普通术里使用等会给出中文错误和修复提示', () => {
  const out = compile('术 读取() { 布 文 = 等 文件@读文本("a.txt")； }')
  assert.equal(out.ok, false)
  assert.match(out.error.message, /等/)
  assert.match(out.error.hint, /异步术/)
})

test('异步：试后面必须有捕或终', () => {
  const out = compile('异步术 读取() { 试 { 观("a")； } }')
  assert.equal(out.ok, false)
  assert.match(out.error.message, /捕|终/)
})

test('容错扫描：异步术也会出现在补全和事件列表里', () => {
  const out = compile('异步术 读取() {\n  等 延时(1)；\n}\n术 提交() { }')
  assert.equal(out.ok, true, out.error?.message)
  assert.deepEqual(out.functions, ['读取', '提交'])
})
