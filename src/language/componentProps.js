/**
 * 组件属性表 —— 「读/写」语法和运行时的唯一属性来源。
 *
 * 与 apiConfig.js 的分工：
 * - apiConfig.js 管「中文方法名」，例如文件、对话框、工具函数。
 * - 本文件管「组件能读写的属性」，例如 读("输入框")@值、写("标题")@颜色("默认")。
 *
 * 每个组件：
 * - primary：读(组件) 不带属性时读什么；没有主值就写 null。
 * - props：属性名 → 描述符。
 *
 * 描述符 kind 说明：
 * - value          表单当前值
 * - slot           data-sia-slot 文本槽
 * - attr           普通 HTML 属性
 * - enumAttr       带中文标签映射的 HTML 属性
 * - numberAttr     数字属性（rows、maxlength 等）
 * - boolAttr       布尔属性（required、readonly、disabled）
 * - checked        勾选状态
 * - classGroup     一组互斥的 daisyUI class
 * - boolClass      某个 class 或一组 class 是否存在
 * - icon           按钮图标槽
 * - stylePx        像素样式
 * - gridColumns    栅格列数
 * - spacerHeight   留白高度（区分固定/撑满）
 * - tag            替换 h1–h4 标签
 * - table          二维表格
 * - tableHeaders   表头行
 * - tableRows      表体行
 * - options        下拉选项
 * - selectedIndex  下拉选中项
 * - dot            徽章圆点
 * - progress       进度值
 * - progressMax    进度最大值
 * - progressLabel  进度百分比标签
 * - image          图片地址
 * - visible        是否可见
 * - disabled       是否禁用
 *
 * 描述符里的 values 是「中文标签 → 内部值/class」。
 * 读取时返回中文标签；写入时中文标签和内部值都接受。
 */

const slot = (name, options = {}) => ({ kind: 'slot', slot: name, ...options })
const attr = (name) => ({ kind: 'attr', attr: name })
const enumAttr = (name, values) => ({ kind: 'enumAttr', attr: name, values })
const numberAttr = (name, options = {}) => ({ kind: 'numberAttr', attr: name, ...options })
const boolAttr = (name) => ({ kind: 'boolAttr', attr: name })
const classGroup = (group, values, options = {}) => ({ kind: 'classGroup', group, values, ...options })
const boolClass = (tokens, options = {}) => ({ kind: 'boolClass', tokens: Array.isArray(tokens) ? tokens : [tokens], ...options })
const stylePx = (style) => ({ kind: 'stylePx', style })

const visible = { kind: 'visible' }
const disabled = { kind: 'disabled' }
const checked = { kind: 'checked' }
const value = { kind: 'value' }
const text = slot('text')

const BG = {
  默认: 'bg-base-100',
  浅灰: 'bg-base-200',
  深灰: 'bg-base-300',
  透明: 'bg-transparent',
}
const BG_NAVBAR = {
  默认: 'bg-base-200',
  浅灰: 'bg-base-100',
  深灰: 'bg-base-300',
  透明: 'bg-transparent',
}
const RADIUS = {
  直角: 'rounded-none',
  圆角: 'rounded-box',
  大圆角: 'rounded-xl',
  胶囊: 'rounded-full',
}
const SHADOW = {
  无: 'shadow-none',
  小: 'shadow-sm',
  中: 'shadow-md',
  大: 'shadow-lg',
}
const ALIGN = { 左: 'text-left', 中: 'text-center', 右: 'text-right' }
const COLOR = {
  默认: 'text-base-content',
  主色: 'text-primary',
  次色: 'text-secondary',
  强调: 'text-accent',
  中性: 'text-neutral',
  信息: 'text-info',
  成功: 'text-success',
  警告: 'text-warning',
  错误: 'text-error',
}

/* ---------- 布局组件 ---------- */
export const COMPONENT_PROPS = {
  container: {
    primary: null,
    props: {
      方向: classGroup('direction', { 纵向: 'flex-col', 横向: 'flex-row' }),
      间距: stylePx('gap'),
      内边距: stylePx('padding'),
      最小高度: stylePx('min-height'),
      对齐: classGroup('align', { 拉伸: 'items-stretch', 起点: 'items-start', 居中: 'items-center', 终点: 'items-end' }),
      主轴对齐: classGroup('justify', {
        起点: 'justify-start',
        居中: 'justify-center',
        终点: 'justify-end',
        两端: 'justify-between',
        环绕: 'justify-around',
      }),
      背景: classGroup('bg', BG),
      圆角: classGroup('radius', RADIUS),
      边框: boolClass(['border', 'border-base-300']),
      可见: visible,
    },
  },

  grid: {
    primary: null,
    props: {
      列数: { kind: 'gridColumns' },
      间距: stylePx('gap'),
      内边距: stylePx('padding'),
      背景: classGroup('bg', BG),
      圆角: classGroup('radius', RADIUS),
      边框: boolClass(['border', 'border-base-300']),
      可见: visible,
    },
  },

  /* ---------- 基础展示组件 ---------- */
  heading: {
    primary: '字',
    props: {
      字: text,
      级别: {
        kind: 'tag',
        values: { 一级: 'h1', 二级: 'h2', 三级: 'h3', 四级: 'h4' },
      },
      字号: classGroup('size', { 小: 'text-xl', 中: 'text-2xl', 大: 'text-3xl', 特大: 'text-4xl' }),
      字重: classGroup('weight', {
        细: 'font-light',
        常规: 'font-normal',
        半粗: 'font-semibold',
        粗: 'font-bold',
        特粗: 'font-black',
      }),
      字体: classGroup('font', { 宋体: 'font-song', 无衬线: 'font-sans', 等宽: 'font-mono' }),
      对齐: classGroup('align', ALIGN),
      颜色: classGroup('color', COLOR),
      可见: visible,
    },
  },

  text: {
    primary: '字',
    props: {
      字: text,
      字号: classGroup('size', {
        特小: 'text-xs',
        小: 'text-sm',
        常规: 'text-base',
        大: 'text-lg',
        特大: 'text-xl',
        标题: 'text-2xl',
        大标题: 'text-3xl',
        特大标题: 'text-4xl',
      }),
      对齐: classGroup('align', ALIGN),
      颜色: classGroup('color', COLOR),
      弱化: boolClass('opacity-60'),
      可见: visible,
    },
  },

  /* ---------- 交互与表单组件 ---------- */
  button: {
    primary: '字',
    props: {
      字: text,
      图标: slot('icon', {
        create: { tag: 'span', className: 'mr-1', position: 'before', beforeSlot: 'text' },
      }),
      样式: classGroup('variant', {
        主色: 'btn-primary',
        次色: 'btn-secondary',
        强调: 'btn-accent',
        中性: 'btn-neutral',
        信息: 'btn-info',
        成功: 'btn-success',
        警告: 'btn-warning',
        错误: 'btn-error',
        幽灵: 'btn-ghost',
        描边: 'btn-outline',
        柔和: 'btn-soft',
        链接: 'btn-link',
      }),
      尺寸: classGroup('size', { 特小: 'btn-xs', 小: 'btn-sm', 中: 'btn-md', 大: 'btn-lg' }),
      形状: classGroup('shape', { 默认: '', 加宽: 'btn-wide', 方形: 'btn-square', 圆形: 'btn-circle' }),
      整行: boolClass('btn-block'),
      禁用: disabled,
      加载中: boolClass('loading'),
      可见: visible,
    },
  },

  /* ---------- 表单输入组件 ---------- */
  input: {
    primary: '值',
    props: {
      值: value,
      标签: slot('label', { create: { tag: 'span', className: 'label-text text-sm opacity-80', position: 'first' } }),
      占位: attr('placeholder'),
      类型: enumAttr('type', { 文本: 'text', 密码: 'password', 数字: 'number', 日期: 'date', 邮箱: 'email', 电话: 'tel' }),
      表单名称: attr('name'),
      尺寸: classGroup('size', { 小: 'input-sm', 中: 'input-md', 大: 'input-lg' }),
      必填: boolAttr('required'),
      禁用: disabled,
      只读: boolAttr('readonly'),
      说明: slot('hint', { create: { tag: 'span', className: 'block text-[11px] opacity-60 mt-1', position: 'last' } }),
      可见: visible,
    },
  },

  textarea: {
    primary: '值',
    props: {
      值: value,
      标签: slot('label', { create: { tag: 'span', className: 'label-text text-sm opacity-80', position: 'first' } }),
      占位: attr('placeholder'),
      行数: numberAttr('rows', { min: 2, max: 12 }),
      最大字数: numberAttr('maxlength', { min: 0, max: 5000, zeroRemoves: true }),
      表单名称: attr('name'),
      尺寸: classGroup('size', { 小: 'textarea-sm', 中: 'textarea-md', 大: 'textarea-lg' }),
      禁用: disabled,
      只读: boolAttr('readonly'),
      说明: slot('hint', { create: { tag: 'span', className: 'block text-[11px] opacity-60 mt-1', position: 'last' } }),
      可见: visible,
    },
  },

  select: {
    primary: '值',
    props: {
      值: value,
      标签: slot('label', { create: { tag: 'span', className: 'label-text text-sm opacity-80', position: 'first' } }),
      选项: { kind: 'options' },
      选中项: { kind: 'selectedIndex' },
      表单名称: attr('name'),
      尺寸: classGroup('size', { 小: 'select-sm', 中: 'select-md', 大: 'select-lg' }),
      禁用: disabled,
      说明: slot('hint', { create: { tag: 'span', className: 'block text-[11px] opacity-60 mt-1', position: 'last' } }),
      可见: visible,
    },
  },

  checkbox: {
    primary: '选中',
    props: {
      选中: checked,
      字: text,
      表单名称: attr('name'),
      颜色: classGroup('kind', {
        主色: 'checkbox-primary',
        次色: 'checkbox-secondary',
        强调: 'checkbox-accent',
        中性: 'checkbox-neutral',
        成功: 'checkbox-success',
        警告: 'checkbox-warning',
        错误: 'checkbox-error',
      }),
      尺寸: classGroup('size', { 小: 'checkbox-sm', 中: 'checkbox-md', 大: 'checkbox-lg' }),
      禁用: disabled,
      说明: slot('hint', { create: { tag: 'span', className: 'text-[11px] opacity-60', position: 'last' } }),
      可见: visible,
    },
  },

  switch: {
    primary: '选中',
    props: {
      选中: checked,
      字: text,
      表单名称: attr('name'),
      颜色: classGroup('kind', {
        主色: 'toggle-primary',
        次色: 'toggle-secondary',
        强调: 'toggle-accent',
        中性: 'toggle-neutral',
        成功: 'toggle-success',
        警告: 'toggle-warning',
        错误: 'toggle-error',
      }),
      尺寸: classGroup('size', { 小: 'toggle-sm', 中: 'toggle-md', 大: 'toggle-lg' }),
      禁用: disabled,
      说明: slot('hint', { create: { tag: 'span', className: 'text-[11px] opacity-60', position: 'last' } }),
      可见: visible,
    },
  },

  /* ---------- 容器与反馈组件 ---------- */
  card: {
    primary: '标题',
    props: {
      标题: slot('title', { create: { tag: 'h2', className: 'card-title font-song', position: 'first' } }),
      正文: slot('body', { create: { tag: 'p', className: 'opacity-80', position: 'last' } }),
      背景: classGroup('bg', BG),
      圆角: classGroup('radius', RADIUS),
      阴影: classGroup('shadow', SHADOW),
      边框: boolClass(['border', 'border-base-300']),
      可见: visible,
    },
  },

  alert: {
    primary: '字',
    props: {
      字: text,
      标题: slot('title', { create: { tag: 'strong', className: 'font-bold', position: 'first' } }),
      类型: classGroup('kind', { 信息: 'alert-info', 成功: 'alert-success', 警告: 'alert-warning', 错误: 'alert-error' }),
      风格: classGroup('style', { 实心: '', 柔和: 'alert-soft', 描边: 'alert-outline', 虚线: 'alert-dash' }),
      可见: visible,
    },
  },

  badge: {
    primary: '字',
    props: {
      字: text,
      颜色: classGroup('kind', {
        主色: 'badge-primary',
        次色: 'badge-secondary',
        强调: 'badge-accent',
        中性: 'badge-neutral',
        信息: 'badge-info',
        成功: 'badge-success',
        警告: 'badge-warning',
        错误: 'badge-error',
      }),
      风格: classGroup('style', { 实心: '', 描边: 'badge-outline', 柔和: 'badge-soft', 幽灵: 'badge-ghost', 虚线: 'badge-dash' }),
      尺寸: classGroup('size', { 特小: 'badge-xs', 小: 'badge-sm', 中: 'badge-md', 大: 'badge-lg', 特大: 'badge-xl' }),
      圆点: { kind: 'dot' },
      可见: visible,
    },
  },

  /* ---------- 数据与媒体组件 ---------- */
  table: {
    primary: '表格',
    props: {
      表格: { kind: 'table' },
      表头: { kind: 'tableHeaders' },
      行: { kind: 'tableRows' },
      说明: slot('caption', { target: 'table', create: { tag: 'caption', className: 'text-xs opacity-60', position: 'first' } }),
      斑马纹: boolClass('table-zebra', { target: 'table' }),
      尺寸: classGroup('size', { 默认: '', 特小: 'table-xs', 小: 'table-sm', 中: 'table-md', 大: 'table-lg' }, { target: 'table' }),
      可见: visible,
    },
  },

  divider: {
    primary: '字',
    props: {
      字: text,
      方向: classGroup('orientation', { 水平: '', 垂直: 'divider-horizontal' }),
      颜色: classGroup('color', {
        默认: '',
        中性: 'divider-neutral',
        主色: 'divider-primary',
        次色: 'divider-secondary',
        强调: 'divider-accent',
        信息: 'divider-info',
        成功: 'divider-success',
        警告: 'divider-warning',
        错误: 'divider-error',
      }),
      文字位置: classGroup('position', { 居中: '', 靠前: 'divider-start', 靠后: 'divider-end' }),
      可见: visible,
    },
  },

  image: {
    primary: '地址',
    props: {
      地址: { kind: 'image' },
      替代文字: attr('alt'),
      高度: stylePx('height'),
      填充方式: classGroup('fit', {
        裁剪填满: 'object-cover',
        完整显示: 'object-contain',
        拉伸: 'object-fill',
        原始尺寸: 'object-none',
      }),
      圆角: classGroup('radius', RADIUS),
      懒加载: { kind: 'attrToggle', attr: 'loading', on: 'lazy' },
      可见: visible,
    },
  },

  progress: {
    primary: '进度',
    props: {
      进度: { kind: 'progress' },
      最大值: { kind: 'progressMax' },
      颜色: classGroup('kind', {
        主色: 'progress-primary',
        次色: 'progress-secondary',
        强调: 'progress-accent',
        中性: 'progress-neutral',
        信息: 'progress-info',
        成功: 'progress-success',
        警告: 'progress-warning',
        错误: 'progress-error',
      }),
      显示百分比: { kind: 'progressLabel' },
      可见: visible,
    },
  },

  /* ---------- 导航与留白组件 ---------- */
  navbar: {
    primary: '标题',
    props: {
      标题: slot('title', { create: { tag: 'span', className: 'text-lg font-bold font-song', position: 'first' } }),
      副标题: slot('subtitle', { create: { tag: 'span', className: 'text-xs opacity-60', position: 'last' } }),
      背景: classGroup('bg', BG_NAVBAR),
      阴影: boolClass('shadow-md'),
      吸顶: boolClass(['sticky', 'top-0', 'z-10']),
      可见: visible,
    },
  },

  spacer: {
    primary: null,
    props: {
      模式: classGroup('mode', { 固定高度: 'w-full', 撑满剩余空间: 'flex-1 self-stretch' }),
      高度: { kind: 'spacerHeight' },
      可见: visible,
    },
  },
}

/** 全部可用属性名；解析器用它在「。」后判断是不是属性。 */
export const PROPERTY_WORDS = new Set()
for (const spec of Object.values(COMPONENT_PROPS)) {
  for (const [name, def] of Object.entries(spec.props)) {
    PROPERTY_WORDS.add(name)
  }
}

/** 某个组件的主值属性名；没有主值返回 null。 */
export function primaryProperty(type) {
  return COMPONENT_PROPS[type]?.primary || null
}

/** 把属性名收敛成该组件的规范属性名。 */
export function resolveProperty(type, name) {
  const spec = COMPONENT_PROPS[type]
  if (!spec) return ''
  const key = String(name ?? '').trim()
  if (spec.props[key]) return key
  return ''
}

/** 列出某个组件可用的属性名，用于错误提示和补全。 */
export function propertyNames(type) {
  return Object.keys(COMPONENT_PROPS[type]?.props || {})
}
