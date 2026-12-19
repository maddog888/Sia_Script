/**
 * 中文 API 名称配置 —— 工具函数与原生 API 的唯一名称来源。
 *
 * 为什么要单独放在这里？
 * 1. 运行时注册、Monaco 补全、悬停提示、文档和测试都从这份配置生成，
 *    改一个名字，只需要改这一处，不会出现「文档里有、运行时没有」。
 * 2. 用户也可以直接修改这里，把方法名换成自己习惯的叫法。
 *
 * 字段说明：
 * - impl：运行时实现 ID，对应 runtime.js 里的 OPS 键名；不要随便改。
 * - name：推荐名称。
 * - namespace / method：原生 API 的命名空间与方法名；有这两个字段时不会注册成全局函数。
 * - args / returns / desc / example：补全、悬停、文档共用。
 * - async：调用后返回 Promise；在 Sia Script 里用「等」取值。
 *
 * 命名约定（与 README / 开发文档一致）：
 * - 组件读写统一用 读/写 语法，见 componentProps.js。
 * - 本文件只保留工具函数和 Sia 原生 API。
 * - 原生 API 用命名空间：文件@读文本、对话框@选文件夹、应用@目录。
 * - 不提供别名；每个 API 只有一个规范名称。
 */

/**
 * @typedef {object} ApiDefinition
 * @property {string} impl 运行时实现 ID
 * @property {string} name 推荐中文名
 * @property {string} args 参数说明
 * @property {string} returns 返回值说明
 * @property {string} desc 一句话说明
 * @property {string} example 示例代码
 * @property {'utility'|'native'} kind API 类别
 * @property {string} group 文档分组
 * @property {string} [namespace] 原生 API 命名空间
 * @property {string} [method] 原生 API 方法名
 * @property {boolean} [async] 是否返回 Promise
 */

/** @type {ApiDefinition[]} */
const ALL_API_DEFINITIONS = [
  /* ================= 基础工具 ================= */
  {
    impl: 'textLength',
    name: '取长度',
    args: '值',
    returns: '数字',
    desc: '取文字长度。',
    example: '观(取长度("你好"))；',
    kind: 'utility',
    group: '工具',
  },
  {
    impl: 'toNumber',
    name: '转数字',
    args: '值',
    returns: '数字',
    desc: '把值转成数字；无法转换时返回 0。',
    example: '布 年龄 = 转数字("18")；',
    kind: 'utility',
    group: '工具',
  },
  {
    impl: 'toText',
    name: '转文本',
    args: '值',
    returns: '文字',
    desc: '把任意值转成文字。',
    example: '写("结果")@字(转文本(42))；',
    kind: 'utility',
    group: '工具',
  },
  {
    impl: 'makeArray',
    name: '列',
    args: '若干值',
    returns: '列',
    desc: '创建一个列（数组）。',
    example: '布 名单 = 列("甲", "乙")；',
    kind: 'utility',
    group: '工具',
  },
  {
    impl: 'makeObject',
    name: '阵',
    args: '键, 值, …',
    returns: '阵',
    desc: '创建一个阵（对象），参数成对出现。',
    example: '布 人 = 阵("名", "张三", "年龄", 18)；',
    kind: 'utility',
    group: '工具',
  },
  {
    impl: 'alert',
    name: '宣',
    args: '消息',
    returns: '空',
    desc: '弹出原生提示框。',
    example: '宣("保存成功")；',
    kind: 'utility',
    group: '对话框',
  },
  {
    impl: 'prompt',
    name: '问',
    args: '提示, 默认值',
    returns: '文字',
    desc: '请求用户输入，取消时返回空文字。',
    example: '布 名 = 问("你的名字？", "无名")；',
    kind: 'utility',
    group: '对话框',
  },
  {
    impl: 'confirm',
    name: '确认框',
    args: '消息',
    returns: '真/假',
    desc: '弹出确认框，返回真或假。',
    example: '如 (确认框("确定删除？")) { }',
    kind: 'utility',
    group: '对话框',
  },
  {
    impl: 'isSia',
    name: 'sia',
    args: '',
    returns: '真/假',
    desc: '判断当前是否运行在 Sia 宿主中。',
    example: '如 (sia()) { 文件@写文本("a.txt", "hi")； }',
    kind: 'utility',
    group: '环境',
  },
  {
    impl: 'delay',
    name: '延时',
    args: '毫秒',
    returns: '空',
    desc: '等指定毫秒数，通常配合「等」使用。',
    example: '等 延时(500)；',
    kind: 'utility',
    group: '环境',
    async: true,
  },

  /* ================= Sia 原生 API ================= */
  {
    impl: 'appPath',
    name: '应用@目录',
    namespace: '应用',
    method: '目录',
    args: '',
    returns: '文字',
    desc: '读取 Sia 应用的所在目录。',
    example: '布 目录 = 等 应用@目录()；',
    kind: 'native',
    group: '原生',
    async: true,
  },
  {
    impl: 'fileReadText',
    name: '文件@读文本',
    namespace: '文件',
    method: '读文本',
    args: '路径',
    returns: '文字',
    desc: '读取文本文件内容（需要 Sia 系统功能授权）。',
    example: '布 内容 = 等 文件@读文本("资料.txt")；',
    kind: 'native',
    group: '原生',
    async: true,
  },
  {
    impl: 'fileWriteText',
    name: '文件@写文本',
    namespace: '文件',
    method: '写文本',
    args: '路径, 内容',
    returns: '真',
    desc: '把文字写入文件，文件不存在时创建（需要 Sia 系统功能授权）。',
    example: '等 文件@写文本("资料.txt", "你好")；',
    kind: 'native',
    group: '原生',
    async: true,
  },
  {
    impl: 'fileExists',
    name: '文件@存在',
    namespace: '文件',
    method: '存在',
    args: '路径',
    returns: '真/假',
    desc: '判断文件是否存在。',
    example: '如 (等 文件@存在("资料.txt")) { }',
    kind: 'native',
    group: '原生',
    async: true,
  },
  {
    impl: 'fileListDir',
    name: '文件@列目录',
    namespace: '文件',
    method: '列目录',
    args: '路径',
    returns: '表',
    desc: '列出目录中的文件名。',
    example: '布 文件表 = 等 文件@列目录(等 应用@目录())；',
    kind: 'native',
    group: '原生',
    async: true,
  },
  {
    impl: 'selectFolder',
    name: '对话框@选文件夹',
    namespace: '对话框',
    method: '选文件夹',
    args: '',
    returns: '文字/空',
    desc: '让用户选择文件夹；取消时返回空。',
    example: '布 目录 = 等 对话框@选文件夹()；',
    kind: 'native',
    group: '原生',
    async: true,
  },
  {
    impl: 'selectSave',
    name: '对话框@选保存',
    namespace: '对话框',
    method: '选保存',
    args: '默认文件名, 过滤器',
    returns: '文字/空',
    desc: '让用户选择保存路径；取消时返回空。',
    example: '布 路径 = 等 对话框@选保存("资料.txt", "文本文件|*.txt")；',
    kind: 'native',
    group: '原生',
    async: true,
  },
  {
    impl: 'nativeCall',
    name: '系统',
    args: '接口, 参数',
    returns: '任意',
    desc: '直接调用 SiaAPI.call 的逃生口；参数用「阵」构造。',
    example: '布 结果 = 等 系统("fs.readFile", 阵("path", "a.txt"))；',
    kind: 'native',
    group: '原生',
    async: true,
  },
]

/**
 * 公开 API 只保留工具函数与原生 API。
 * 组件读写使用 读/写 语法；名称、补全、悬停和文档都从这里生成。
 */
export const API_DEFINITIONS = ALL_API_DEFINITIONS.filter((api) => api.kind !== 'component')

/**
 * JSON 后缀方法：写在任意值后面，例如 文字@解、值@编。
 * 它们不是全局函数，也不进入 native/utility 计数。
 */
export const JSON_METHODS = {
  解: {
    name: '@解',
    args: '',
    returns: '任意',
    desc: '把前面的 JSON 文字解析成值。',
    example: '布 人 = 文字@解；',
  },
  编: {
    name: '@编',
    args: '',
    returns: '文字',
    desc: '把前面的值编码成 JSON 文字。',
    example: '布 文字 = 人@编；',
  },
}

/* ================= 以下是生成结果，通常不需要修改 ================= */

/** 全局函数名 → 运行时实现 ID */
export const API_ALIASES = {}
/** 命名空间 → 方法名 → 运行时实现 ID */
export const API_NAMESPACES = {}
/** 规范名 → 文档信息，供补全、悬停、签名帮助使用 */
export const BUILTIN_DOCS = {}
/** 推荐名 → 定义，便于查询 */
export const API_BY_NAME = new Map()

for (const api of API_DEFINITIONS) {
  const provider = api.namespace ? `${api.namespace}@${api.method}` : api.name
  if (provider !== api.name) {
    throw new Error(`API 配置不一致：${api.name} 与 ${provider} 不匹配`)
  }
  if (API_BY_NAME.has(api.name)) {
    throw new Error(`API 推荐名重复：${api.name}`)
  }
  API_BY_NAME.set(api.name, api)

  if (BUILTIN_DOCS[api.name]) {
    throw new Error(`API 名称冲突：${api.name}`)
  }
  BUILTIN_DOCS[api.name] = {
    args: api.args,
    desc: api.desc,
    example: api.example,
    returns: api.returns,
    group: api.group,
    kind: api.kind,
    async: !!api.async,
  }

  if (api.namespace) {
    if (!API_NAMESPACES[api.namespace]) API_NAMESPACES[api.namespace] = {}
    if (API_NAMESPACES[api.namespace][api.method]) {
      throw new Error(`命名空间方法重复：${api.name}`)
    }
    API_NAMESPACES[api.namespace][api.method] = api.impl
  } else {
    if (API_ALIASES[api.name]) throw new Error(`全局函数名冲突：${api.name}`)
    API_ALIASES[api.name] = api.impl
  }
}

/** 所有可用于补全的规范名 */
export const API_WORDS = Object.keys(BUILTIN_DOCS)
