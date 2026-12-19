/**
 * 组件规格：同一份声明同时驱动「画布渲染」「属性面板」「导出 HTML」，
 * 避免两套实现走样。
 *
 * 每个组件都必须声明：
 * - defaults：全部属性及默认值（新建 / 重置 / 属性归一化都靠它）
 * - fields：属性面板字段（支持 text / textarea / number / range / select / switch）
 * - events：该组件真正有意义的绑定事件（不同组件显示不同事件）
 * - render：画布（Vue）渲染
 * - toHtml：预览 / 导出（静态 HTML）渲染，必须与 render 输出等价
 */

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

export function styleStr(style) {
  return Object.entries(style || {})
    .filter(([, v]) => v !== '' && v != null)
    .map(([k, v]) => `${k}:${v}`)
    .join(';')
}

export function cls(...parts) {
  return parts.filter(Boolean).join(' ')
}

export function num(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function clampNum(value, min, max) {
  return Math.min(max, Math.max(min, num(value, min)))
}

export function px(value, unit = 4) {
  return `${Math.max(0, num(value, 0)) * unit}px`
}

export function splitList(text) {
  return String(text ?? '')
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * 导出/预览时把图片地址收敛到安全协议。
 * 运行时「置图片」也会做同样检查；这里再挡一次，避免工程数据直接带 javascript:。
 */
export function safeUrl(value) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  const compact = text.replace(/[\u0000-\u0020\u007f]/g, '').toLowerCase()
  if (/^(javascript|vbscript|data:text\/html|data:application\/javascript)/.test(compact)) return ''
  if (/^data:/.test(compact) && !/^data:image\//.test(compact)) return ''
  return text
}

const PLACEHOLDER_IMG =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320"><rect width="100%" height="100%" fill="#d4d4d4"/><text x="50%" y="50%" font-size="24" fill="#808080" text-anchor="middle" dominant-baseline="middle">图片</text></svg>')

const SELECT = (options) => options.map(([value, label]) => ({ value, label }))

/* ============ 属性字段构造器 ============ */

const textField = (key, label, extra = {}) => ({ key, label, type: 'text', ...extra })
const areaField = (key, label, extra = {}) => ({ key, label, type: 'textarea', ...extra })
const numberField = (key, label, extra = {}) => ({ key, label, type: 'number', ...extra })
const rangeField = (key, label, extra = {}) => ({ key, label, type: 'range', ...extra })
const selectField = (key, label, options, extra = {}) => ({ key, label, type: 'select', options: SELECT(options), ...extra })
const switchField = (key, label, extra = {}) => ({ key, label, type: 'switch', ...extra })

function groupFields(title, fields) {
  return fields.map((field) => ({ ...field, group: title }))
}

/* ============ 公共选项 ============ */

const BG_OPTIONS = [
  ['bg-base-100', '默认'],
  ['bg-base-200', '浅灰'],
  ['bg-base-300', '深灰'],
  ['bg-transparent', '透明'],
]

const RADIUS_OPTIONS = [
  ['rounded-none', '直角'],
  ['rounded-box', '圆角'],
  ['rounded-xl', '大圆角'],
  ['rounded-full', '胶囊'],
]

const SHADOW_OPTIONS = [
  ['shadow-none', '无'],
  ['shadow-sm', '小'],
  ['shadow-md', '中'],
  ['shadow-lg', '大'],
]

const TEXT_ALIGN_OPTIONS = [
  ['text-left', '左对齐'],
  ['text-center', '居中'],
  ['text-right', '右对齐'],
]

const TEXT_COLOR_OPTIONS = [
  ['text-base-content', '默认'],
  ['text-primary', '主色'],
  ['text-secondary', '次色'],
  ['text-accent', '强调'],
  ['text-neutral', '中性'],
  ['text-info', '信息'],
  ['text-success', '成功'],
  ['text-warning', '警告'],
  ['text-error', '错误'],
]

const TEXT_SIZE_OPTIONS = [
  ['text-xs', '特小'],
  ['text-sm', '小'],
  ['text-base', '常规'],
  ['text-lg', '大'],
  ['text-xl', '特大'],
  ['text-2xl', '标题'],
  ['text-3xl', '大标题'],
  ['text-4xl', '特大标题'],
]

const INPUT_SIZE_OPTIONS = [
  ['input-sm', '小'],
  ['input-md', '中'],
  ['input-lg', '大'],
]

const SELECT_SIZE_OPTIONS = [
  ['select-sm', '小'],
  ['select-md', '中'],
  ['select-lg', '大'],
]

const TEXTAREA_SIZE_OPTIONS = [
  ['textarea-sm', '小'],
  ['textarea-md', '中'],
  ['textarea-lg', '大'],
]

const BUTTON_SIZE_OPTIONS = [
  ['btn-xs', '特小'],
  ['btn-sm', '小'],
  ['btn-md', '中'],
  ['btn-lg', '大'],
]

const BUTTON_VARIANT_OPTIONS = [
  ['btn-primary', '主色'],
  ['btn-secondary', '次色'],
  ['btn-accent', '强调'],
  ['btn-neutral', '中性'],
  ['btn-info', '信息'],
  ['btn-success', '成功'],
  ['btn-warning', '警告'],
  ['btn-error', '错误'],
  ['btn-ghost', '幽灵'],
  ['btn-outline', '描边'],
  ['btn-soft', '柔和'],
  ['btn-link', '链接'],
]

const CHECKBOX_KIND_OPTIONS = [
  ['checkbox-primary', '主色'],
  ['checkbox-secondary', '次色'],
  ['checkbox-accent', '强调'],
  ['checkbox-neutral', '中性'],
  ['checkbox-success', '成功'],
  ['checkbox-warning', '警告'],
  ['checkbox-error', '错误'],
]

const TOGGLE_KIND_OPTIONS = [
  ['toggle-primary', '主色'],
  ['toggle-secondary', '次色'],
  ['toggle-accent', '强调'],
  ['toggle-neutral', '中性'],
  ['toggle-success', '成功'],
  ['toggle-warning', '警告'],
  ['toggle-error', '错误'],
]

const TOGGLE_SIZE_OPTIONS = [
  ['toggle-sm', '小'],
  ['toggle-md', '中'],
  ['toggle-lg', '大'],
]

const CHECKBOX_SIZE_OPTIONS = [
  ['checkbox-sm', '小'],
  ['checkbox-md', '中'],
  ['checkbox-lg', '大'],
]

const ALERT_KIND_OPTIONS = [
  ['alert-info', '信息'],
  ['alert-success', '成功'],
  ['alert-warning', '警告'],
  ['alert-error', '错误'],
]

const BADGE_KIND_OPTIONS = [
  ['badge-primary', '主色'],
  ['badge-secondary', '次色'],
  ['badge-accent', '强调'],
  ['badge-neutral', '中性'],
  ['badge-info', '信息'],
  ['badge-success', '成功'],
  ['badge-warning', '警告'],
  ['badge-error', '错误'],
]

const BADGE_VARIANT_OPTIONS = [
  ['', '实心'],
  ['badge-outline', '描边'],
  ['badge-soft', '柔和'],
  ['badge-ghost', '幽灵'],
  ['badge-dash', '虚线'],
]

const BADGE_SIZE_OPTIONS = [
  ['badge-xs', '特小'],
  ['badge-sm', '小'],
  ['badge-md', '中'],
  ['badge-lg', '大'],
  ['badge-xl', '特大'],
]

const PROGRESS_KIND_OPTIONS = [
  ['progress-primary', '主色'],
  ['progress-secondary', '次色'],
  ['progress-accent', '强调'],
  ['progress-neutral', '中性'],
  ['progress-info', '信息'],
  ['progress-success', '成功'],
  ['progress-warning', '警告'],
  ['progress-error', '错误'],
]

const TABLE_SIZE_OPTIONS = [
  ['', '默认'],
  ['table-xs', '特小'],
  ['table-sm', '小'],
  ['table-md', '中'],
  ['table-lg', '大'],
]

const DIVIDER_COLOR_OPTIONS = [
  ['', '默认'],
  ['divider-neutral', '中性'],
  ['divider-primary', '主色'],
  ['divider-secondary', '次色'],
  ['divider-accent', '强调'],
  ['divider-info', '信息'],
  ['divider-success', '成功'],
  ['divider-warning', '警告'],
  ['divider-error', '错误'],
]

const COMMON_EXTRA = { key: 'extra', label: '额外类名', type: 'text', placeholder: '如 mt-4 text-center', hint: '直接追加到组件的 class 上' }

/* ============ 事件 ============ */

const EVENTS_POINTER = ['点击', '双击']
const EVENTS_INPUT = ['输入', '改变', '回车']
const EVENTS_CHANGE = ['改变', '点击']
const EVENTS_FIELD = ['输入', '改变', '回车', '点击']

/* ============ 渲染辅助 ============ */

function designCls(node, ctx) {
  if (!ctx?.isDesign) return ''
  return cls('sia-hoverable', ctx.selectedId === node.id && 'sia-selected')
}

function click(node, ctx) {
  if (!ctx?.isDesign) return {}
  return {
    onClick: (event) => {
      event.stopPropagation()
      ctx.select(node.id)
    },
  }
}

function root(h, tag, node, ctx, attrs, children) {
  // data-sia-id 同时服务画布拖拽命中与导出后的运行时查找。
  return h(
    tag,
    { ...attrs, 'data-sia-id': node.id, class: cls(attrs.class, designCls(node, ctx)), ...click(node, ctx) },
    children,
  )
}

function hintVue(h, p) {
  return p.hint ? h('span', { class: 'block text-[11px] opacity-60 mt-1', 'data-sia-slot': 'hint' }, p.hint) : null
}

function hintHtml(p) {
  return p.hint ? `<span class="block text-[11px] opacity-60 mt-1" data-sia-slot="hint">${esc(p.hint)}</span>` : ''
}

function attr(name, value) {
  return value === undefined || value === null || value === '' || value === false ? '' : ` ${name}="${esc(value)}"`
}

function boolAttr(name, value) {
  return value ? ` ${name}` : ''
}

export const SPECS = {
  container: {
    label: '容器',
    icon: '▢',
    category: '布局',
    description: '纵向或横向排列子组件的布局容器。',
    children: true,
    events: EVENTS_POINTER,
    defaults: {
      direction: 'column',
      gap: 4,
      padding: 6,
      minHeight: 64,
      align: 'items-stretch',
      justify: 'justify-start',
      bg: 'bg-base-100',
      radius: 'rounded-box',
      border: false,
    },
    fields: [
      ...groupFields('布局', [
        selectField('direction', '排列方向', [
          ['column', '纵向'],
          ['row', '横向'],
        ]),
        numberField('gap', '子元素间距', { min: 0, max: 12, hint: '1 = 4px' }),
        numberField('padding', '内边距', { min: 0, max: 12, hint: '1 = 4px' }),
        numberField('minHeight', '最小高度', { min: 0, max: 800, hint: '像素' }),
        selectField('align', '交叉轴对齐', [
          ['items-stretch', '拉伸'],
          ['items-start', '起点'],
          ['items-center', '居中'],
          ['items-end', '终点'],
        ]),
        selectField('justify', '主轴对齐', [
          ['justify-start', '起点'],
          ['justify-center', '居中'],
          ['justify-end', '终点'],
          ['justify-between', '两端'],
          ['justify-around', '环绕'],
        ]),
      ]),
      ...groupFields('外观', [
        selectField('bg', '背景', BG_OPTIONS),
        selectField('radius', '圆角', RADIUS_OPTIONS),
        switchField('border', '显示边框'),
      ]),
    ],
    classes(p) {
      return cls(
        'flex',
        p.direction === 'row' ? 'flex-row' : 'flex-col',
        p.align,
        p.justify,
        p.bg,
        p.radius,
        p.border && 'border border-base-300',
        p.extra,
      )
    },
    style(p) {
      return { gap: px(p.gap), padding: px(p.padding), 'min-height': `${Math.max(0, num(p.minHeight, 64))}px` }
    },
    render(h, node, children, ctx) {
      const p = node.props
      const kids = children.length
        ? children
        : ctx?.isDesign
          ? [h('span', { class: 'text-xs opacity-40 select-none' }, '拖入组件')]
          : []
      return root(h, 'div', node, ctx, { class: this.classes(p), style: this.style(p) }, kids)
    },
    toHtml(node, inner) {
      const p = node.props
      return `<div class="${esc(this.classes(p))}" style="${esc(styleStr(this.style(p)))}" data-sia-id="${esc(node.id)}">${inner || ''}</div>`
    },
  },

  grid: {
    label: '栅格',
    icon: '▦',
    category: '布局',
    description: '等宽栅格，适合并排排列卡片或表单项。',
    children: true,
    events: EVENTS_POINTER,
    defaults: { columns: 2, gap: 4, padding: 0, bg: 'bg-transparent', radius: 'rounded-none', border: false },
    fields: [
      ...groupFields('布局', [
        numberField('columns', '列数', { min: 1, max: 6 }),
        numberField('gap', '间距', { min: 0, max: 12, hint: '1 = 4px' }),
        numberField('padding', '内边距', { min: 0, max: 12, hint: '1 = 4px' }),
      ]),
      ...groupFields('外观', [
        selectField('bg', '背景', BG_OPTIONS),
        selectField('radius', '圆角', RADIUS_OPTIONS),
        switchField('border', '显示边框'),
      ]),
    ],
    classes(p) {
      return cls('grid', p.bg, p.radius, p.border && 'border border-base-300', p.extra)
    },
    style(p) {
      return {
        'grid-template-columns': `repeat(${Math.round(clampNum(num(p.columns, 2), 1, 6))}, minmax(0, 1fr))`,
        gap: px(p.gap),
        padding: px(p.padding),
      }
    },
    render(h, node, children, ctx) {
      return root(h, 'div', node, ctx, { class: this.classes(node.props), style: this.style(node.props) }, children)
    },
    toHtml(node, inner) {
      return `<div class="${esc(this.classes(node.props))}" style="${esc(styleStr(this.style(node.props)))}" data-sia-id="${esc(node.id)}">${inner || ''}</div>`
    },
  },

  heading: {
    label: '标题',
    icon: '题',
    category: '基础',
    description: '页面标题，可设置级别、字号、字重与颜色。',
    events: EVENTS_POINTER,
    defaults: {
      text: '标题',
      level: 'h2',
      size: 'text-2xl',
      weight: 'font-bold',
      family: 'font-song',
      align: 'text-left',
      color: 'text-base-content',
    },
    fields: [
      ...groupFields('内容', [
        textField('text', '字'),
        selectField('level', '级别', [
          ['h1', '一级'],
          ['h2', '二级'],
          ['h3', '三级'],
          ['h4', '四级'],
        ]),
      ]),
      ...groupFields('样式', [
        selectField('size', '字号', TEXT_SIZE_OPTIONS),
        selectField('weight', '字重', [
          ['font-light', '细'],
          ['font-normal', '常规'],
          ['font-semibold', '半粗'],
          ['font-bold', '粗'],
          ['font-black', '特粗'],
        ]),
        selectField('family', '字体', [
          ['font-song', '宋体'],
          ['font-sans', '无衬线'],
          ['font-mono', '等宽'],
        ]),
        selectField('align', '对齐', TEXT_ALIGN_OPTIONS),
        selectField('color', '颜色', TEXT_COLOR_OPTIONS),
      ]),
    ],
    classes(p) {
      return cls(p.family, p.weight, p.size, p.align, p.color, p.extra)
    },
    render(h, node, children, ctx) {
      return root(h, node.props.level || 'h2', node, ctx, { class: this.classes(node.props), 'data-sia-slot': 'text' }, node.props.text)
    },
    toHtml(node) {
      const tag = esc(node.props.level || 'h2')
      return `<${tag} class="${esc(this.classes(node.props))}" data-sia-slot="text" data-sia-id="${esc(node.id)}">${esc(node.props.text)}</${tag}>`
    },
  },

  text: {
    label: '文本',
    icon: '文',
    category: '基础',
    description: '一段说明文字，可弱化、对齐与换色。',
    events: EVENTS_POINTER,
    defaults: { text: '这里是一段说明文字。', size: 'text-base', align: 'text-left', color: 'text-base-content', muted: false },
    fields: [
      ...groupFields('内容', [areaField('text', '字')]),
      ...groupFields('样式', [
        selectField('size', '字号', TEXT_SIZE_OPTIONS),
        selectField('align', '对齐', TEXT_ALIGN_OPTIONS),
        selectField('color', '颜色', TEXT_COLOR_OPTIONS),
        switchField('muted', '弱化'),
      ]),
    ],
    classes(p) {
      return cls(p.size, p.align, p.color, p.muted && 'opacity-60', p.extra)
    },
    render(h, node, children, ctx) {
      return root(h, 'p', node, ctx, { class: this.classes(node.props), 'data-sia-slot': 'text' }, node.props.text)
    },
    toHtml(node) {
      return `<p class="${esc(this.classes(node.props))}" data-sia-slot="text" data-sia-id="${esc(node.id)}">${esc(node.props.text)}</p>`
    },
  },

  button: {
    label: '按钮',
    icon: '钮',
    category: '交互',
    description: '可点击的操作按钮，通常绑定「点击」事件。',
    events: ['点击', '双击'],
    defaults: {
      text: '按钮',
      icon: '',
      variant: 'btn-primary',
      size: 'btn-md',
      shape: '',
      block: false,
      disabled: false,
      loading: false,
    },
    fields: [
      ...groupFields('内容', [
        textField('text', '字'),
        textField('icon', '图标字符', { placeholder: '可留空，如 ＋ ✓', hint: '显示在文字前的小图标' }),
      ]),
      ...groupFields('样式', [
        selectField('variant', '样式', BUTTON_VARIANT_OPTIONS),
        selectField('size', '尺寸', BUTTON_SIZE_OPTIONS),
        selectField('shape', '形状', [
          ['', '默认'],
          ['btn-wide', '加宽'],
          ['btn-square', '方形'],
          ['btn-circle', '圆形'],
        ]),
        switchField('block', '占满整行'),
      ]),
      ...groupFields('状态', [
        switchField('disabled', '禁用'),
        switchField('loading', '加载中'),
      ]),
    ],
    classes(p) {
      return cls('btn', p.variant, p.size, p.shape, p.block && 'btn-block', p.loading && 'loading', p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      const text = h('span', { 'data-sia-slot': 'text' }, p.text)
      const kids = p.icon ? [h('span', { class: 'mr-1', 'data-sia-slot': 'icon' }, p.icon), text] : text
      return root(h, 'button', node, ctx, { class: this.classes(p), type: 'button', disabled: !!p.disabled }, kids)
    },
    toHtml(node) {
      const p = node.props
      const icon = p.icon ? `<span class="mr-1" data-sia-slot="icon">${esc(p.icon)}</span>` : ''
      return `<button type="button" class="${esc(this.classes(p))}"${boolAttr('disabled', p.disabled)} data-sia-id="${esc(node.id)}">${icon}<span data-sia-slot="text">${esc(p.text)}</span></button>`
    },
  },

  input: {
    label: '输入框',
    icon: '入',
    category: '表单',
    description: '单行文本输入；可用 读("输入框") 读值，写("输入框")@值(...) 写值。',
    events: EVENTS_FIELD,
    defaults: {
      label: '姓名',
      placeholder: '请输入',
      type: 'text',
      value: '',
      name: '',
      size: 'input-md',
      required: false,
      disabled: false,
      readonly: false,
      hint: '',
    },
    fields: [
      ...groupFields('内容', [
        textField('label', '标签'),
        textField('placeholder', '占位提示'),
        selectField('type', '类型', [
          ['text', '文本'],
          ['password', '密码'],
          ['number', '数字'],
          ['date', '日期'],
          ['email', '邮箱'],
          ['tel', '电话'],
        ]),
        textField('value', '默认值'),
      ]),
      ...groupFields('表单', [
        textField('name', '表单名称', { placeholder: '可留空，对应 name' }),
        selectField('size', '尺寸', INPUT_SIZE_OPTIONS),
        switchField('required', '必填'),
        switchField('disabled', '禁用'),
        switchField('readonly', '只读'),
        textField('hint', '说明文字', { placeholder: '显示在输入框下方' }),
      ]),
    ],
    classes(p) {
      return cls('block', p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      return root(h, 'label', node, ctx, { class: this.classes(p) }, [
        h('span', { class: 'label-text text-sm opacity-80', 'data-sia-slot': 'label' }, p.label),
        h('input', {
          class: cls('input input-bordered w-full mt-1', p.size),
          type: p.type,
          placeholder: p.placeholder,
          value: p.value,
          name: p.name || undefined,
          required: !!p.required,
          disabled: !!p.disabled,
          readonly: !!p.readonly,
          'data-sia-slot': 'value',
        }),
        hintVue(h, p),
      ])
    },
    toHtml(node) {
      const p = node.props
      return `<label class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}"><span class="label-text text-sm opacity-80" data-sia-slot="label">${esc(p.label)}</span><input class="${esc(cls('input input-bordered w-full mt-1', p.size))}" data-sia-slot="value"${attr('type', p.type)}${attr('placeholder', p.placeholder)}${attr('value', p.value)}${attr('name', p.name)}${boolAttr('required', p.required)}${boolAttr('disabled', p.disabled)}${boolAttr('readonly', p.readonly)} />${hintHtml(p)}</label>`
    },
  },

  textarea: {
    label: '文本域',
    icon: '域',
    category: '表单',
    description: '多行文本输入，可设置行数与最大长度。',
    events: EVENTS_INPUT,
    defaults: {
      label: '备注',
      placeholder: '请输入内容',
      value: '',
      rows: 3,
      maxlength: 0,
      name: '',
      size: 'textarea-md',
      disabled: false,
      readonly: false,
      hint: '',
    },
    fields: [
      ...groupFields('内容', [
        textField('label', '标签'),
        textField('placeholder', '占位提示'),
        areaField('value', '默认内容'),
      ]),
      ...groupFields('表单', [
        numberField('rows', '行数', { min: 2, max: 12 }),
        numberField('maxlength', '最大字数', { min: 0, max: 5000, hint: '0 = 不限制' }),
        textField('name', '表单名称', { placeholder: '可留空，对应 name' }),
        selectField('size', '尺寸', TEXTAREA_SIZE_OPTIONS),
        switchField('disabled', '禁用'),
        switchField('readonly', '只读'),
        textField('hint', '说明文字', { placeholder: '显示在文本域下方' }),
      ]),
    ],
    classes(p) {
      return cls('block', p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      const limit = Math.round(num(p.maxlength, 0))
      return root(h, 'label', node, ctx, { class: this.classes(p) }, [
        h('span', { class: 'label-text text-sm opacity-80', 'data-sia-slot': 'label' }, p.label),
        h('textarea', {
          class: cls('textarea textarea-bordered w-full mt-1', p.size),
          placeholder: p.placeholder,
          rows: Math.round(clampNum(num(p.rows, 3), 2, 12)),
          maxlength: limit > 0 ? limit : undefined,
          value: p.value,
          name: p.name || undefined,
          disabled: !!p.disabled,
          readonly: !!p.readonly,
          'data-sia-slot': 'value',
        }),
        hintVue(h, p),
      ])
    },
    toHtml(node) {
      const p = node.props
      const limit = Math.round(num(p.maxlength, 0))
      return `<label class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}"><span class="label-text text-sm opacity-80" data-sia-slot="label">${esc(p.label)}</span><textarea class="${esc(cls('textarea textarea-bordered w-full mt-1', p.size))}" data-sia-slot="value"${attr('placeholder', p.placeholder)} rows="${Math.round(clampNum(num(p.rows, 3), 2, 12))}"${limit > 0 ? ` maxlength="${limit}"` : ''}${attr('name', p.name)}${boolAttr('disabled', p.disabled)}${boolAttr('readonly', p.readonly)}>${esc(p.value)}</textarea>${hintHtml(p)}</label>`
    },
  },

  select: {
    label: '下拉框',
    icon: '选',
    category: '表单',
    description: '下拉选项；选项用逗号分隔。',
    events: EVENTS_CHANGE,
    defaults: {
      label: '选项',
      options: '甲, 乙, 丙',
      value: '甲',
      name: '',
      size: 'select-md',
      disabled: false,
      hint: '',
    },
    fields: [
      ...groupFields('内容', [
        textField('label', '标签'),
        textField('options', '选项（逗号分隔）'),
        textField('value', '默认选中', { hint: '必须是选项之一' }),
      ]),
      ...groupFields('表单', [
        textField('name', '表单名称', { placeholder: '可留空，对应 name' }),
        selectField('size', '尺寸', SELECT_SIZE_OPTIONS),
        switchField('disabled', '禁用'),
        textField('hint', '说明文字', { placeholder: '显示在下拉框下方' }),
      ]),
    ],
    classes(p) {
      return cls('block', p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      const opts = splitList(p.options)
      return root(h, 'label', node, ctx, { class: this.classes(p) }, [
        h('span', { class: 'label-text text-sm opacity-80', 'data-sia-slot': 'label' }, p.label),
        h(
          'select',
          { class: cls('select select-bordered w-full mt-1', p.size), value: p.value, name: p.name || undefined, disabled: !!p.disabled, 'data-sia-slot': 'value' },
          opts.map((option) => h('option', { value: option, selected: option === p.value }, option)),
        ),
        hintVue(h, p),
      ])
    },
    toHtml(node) {
      const p = node.props
      const opts = splitList(p.options)
        .map((option) => `<option value="${esc(option)}"${option === p.value ? ' selected' : ''}>${esc(option)}</option>`)
        .join('')
      return `<label class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}"><span class="label-text text-sm opacity-80" data-sia-slot="label">${esc(p.label)}</span><select class="${esc(cls('select select-bordered w-full mt-1', p.size))}" data-sia-slot="value"${attr('name', p.name)}${boolAttr('disabled', p.disabled)}>${opts}</select>${hintHtml(p)}</label>`
    },
  },

  checkbox: {
    label: '勾选',
    icon: '☑',
    category: '表单',
    description: '多选框；可用 读("勾选")@选中 / 写("勾选")@选中(真/假)。',
    events: EVENTS_CHANGE,
    defaults: { label: '我已阅读并同意', checked: false, name: '', kind: 'checkbox-primary', size: 'checkbox-md', disabled: false, hint: '' },
    fields: [
      ...groupFields('内容', [textField('label', '字')]),
      ...groupFields('表单', [
        switchField('checked', '默认勾选'),
        textField('name', '表单名称', { placeholder: '可留空，对应 name' }),
        selectField('kind', '颜色', CHECKBOX_KIND_OPTIONS),
        selectField('size', '尺寸', CHECKBOX_SIZE_OPTIONS),
        switchField('disabled', '禁用'),
        textField('hint', '说明文字', { placeholder: '显示在勾选后' }),
      ]),
    ],
    classes(p) {
      return cls('label cursor-pointer justify-start gap-2', p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      return root(h, 'label', node, ctx, { class: this.classes(p) }, [
        h('input', {
          class: cls('checkbox', p.kind, p.size),
          type: 'checkbox',
          checked: !!p.checked,
          name: p.name || undefined,
          disabled: !!p.disabled,
        }),
        h('span', { class: 'label-text', 'data-sia-slot': 'text' }, p.label),
        p.hint ? h('span', { class: 'text-[11px] opacity-60', 'data-sia-slot': 'hint' }, p.hint) : null,
      ])
    },
    toHtml(node) {
      const p = node.props
      return `<label class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}"><input class="${esc(cls('checkbox', p.kind, p.size))}" type="checkbox"${boolAttr('checked', p.checked)}${attr('name', p.name)}${boolAttr('disabled', p.disabled)} /><span class="label-text" data-sia-slot="text">${esc(p.label)}</span>${p.hint ? `<span class="text-[11px] opacity-60" data-sia-slot="hint">${esc(p.hint)}</span>` : ''}</label>`
    },
  },

  switch: {
    label: '开关',
    icon: '⏻',
    category: '表单',
    description: '开关；可用 读("开关")@选中 / 写("开关")@选中(真/假)。',
    events: EVENTS_CHANGE,
    defaults: { label: '启用通知', checked: true, name: '', kind: 'toggle-primary', size: 'toggle-md', disabled: false, hint: '' },
    fields: [
      ...groupFields('内容', [textField('label', '字')]),
      ...groupFields('表单', [
        switchField('checked', '默认打开'),
        textField('name', '表单名称', { placeholder: '可留空，对应 name' }),
        selectField('kind', '颜色', TOGGLE_KIND_OPTIONS),
        selectField('size', '尺寸', TOGGLE_SIZE_OPTIONS),
        switchField('disabled', '禁用'),
        textField('hint', '说明文字', { placeholder: '显示在开关后' }),
      ]),
    ],
    classes(p) {
      return cls('label cursor-pointer justify-start gap-3', p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      return root(h, 'label', node, ctx, { class: this.classes(p) }, [
        h('input', {
          class: cls('toggle', p.kind, p.size),
          type: 'checkbox',
          checked: !!p.checked,
          name: p.name || undefined,
          disabled: !!p.disabled,
        }),
        h('span', { class: 'label-text', 'data-sia-slot': 'text' }, p.label),
        p.hint ? h('span', { class: 'text-[11px] opacity-60', 'data-sia-slot': 'hint' }, p.hint) : null,
      ])
    },
    toHtml(node) {
      const p = node.props
      return `<label class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}"><input class="${esc(cls('toggle', p.kind, p.size))}" type="checkbox"${boolAttr('checked', p.checked)}${attr('name', p.name)}${boolAttr('disabled', p.disabled)} /><span class="label-text" data-sia-slot="text">${esc(p.label)}</span>${p.hint ? `<span class="text-[11px] opacity-60" data-sia-slot="hint">${esc(p.hint)}</span>` : ''}</label>`
    },
  },

  card: {
    label: '卡片',
    icon: '卡',
    category: '容器',
    description: '带标题、正文和子组件的卡片容器。',
    children: true,
    events: EVENTS_POINTER,
    defaults: { title: '卡片标题', body: '这里是卡片的说明内容。', bg: 'bg-base-100', radius: 'rounded-box', shadow: 'shadow-sm', bordered: true },
    fields: [
      ...groupFields('内容', [textField('title', '标题'), areaField('body', '正文')]),
      ...groupFields('外观', [
        selectField('bg', '背景', BG_OPTIONS),
        selectField('radius', '圆角', RADIUS_OPTIONS),
        selectField('shadow', '阴影', SHADOW_OPTIONS),
        switchField('bordered', '显示边框'),
      ]),
    ],
    classes(p) {
      return cls('card', p.bg, p.radius, p.shadow, p.bordered && 'border border-base-300', p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      return root(h, 'div', node, ctx, { class: this.classes(p) }, [
        h('div', { class: 'card-body gap-2' }, [
          h('h2', { class: 'card-title font-song', 'data-sia-slot': 'title' }, p.title),
          h('p', { class: 'opacity-80', 'data-sia-slot': 'body' }, p.body),
          ...children,
        ]),
      ])
    },
    toHtml(node, inner) {
      const p = node.props
      return `<div class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}"><div class="card-body gap-2"><h2 class="card-title font-song" data-sia-slot="title">${esc(p.title)}</h2><p class="opacity-80" data-sia-slot="body">${esc(p.body)}</p>${inner || ''}</div></div>`
    },
  },

  alert: {
    label: '提示',
    icon: '!',
    category: '反馈',
    description: '信息 / 成功 / 警告 / 错误提示条。',
    events: EVENTS_POINTER,
    defaults: { title: '', text: '这是一条提示信息。', kind: 'alert-info', variant: '' },
    fields: [
      ...groupFields('内容', [textField('title', '标题', { placeholder: '可留空' }), areaField('text', '字')]),
      ...groupFields('样式', [
        selectField('kind', '类型', ALERT_KIND_OPTIONS),
        selectField('variant', '风格', [
          ['', '实心'],
          ['alert-soft', '柔和'],
          ['alert-outline', '描边'],
          ['alert-dash', '虚线'],
        ]),
      ]),
    ],
    classes(p) {
      return cls('alert', p.kind, p.variant, p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      return root(h, 'div', node, ctx, { class: this.classes(p) }, [
        p.title ? h('strong', { class: 'font-bold', 'data-sia-slot': 'title' }, p.title) : null,
        h('span', { 'data-sia-slot': 'text' }, p.text),
      ])
    },
    toHtml(node) {
      const p = node.props
      return `<div class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}">${p.title ? `<strong class="font-bold" data-sia-slot="title">${esc(p.title)}</strong>` : ''}<span data-sia-slot="text">${esc(p.text)}</span></div>`
    },
  },

  badge: {
    label: '徽章',
    icon: '●',
    category: '反馈',
    description: '简短状态标签，可加圆点。',
    events: EVENTS_POINTER,
    defaults: { text: '新', kind: 'badge-primary', variant: '', size: 'badge-md', dot: false },
    fields: [
      ...groupFields('内容', [textField('text', '字')]),
      ...groupFields('样式', [
        selectField('kind', '颜色', BADGE_KIND_OPTIONS),
        selectField('variant', '风格', BADGE_VARIANT_OPTIONS),
        selectField('size', '尺寸', BADGE_SIZE_OPTIONS),
        switchField('dot', '显示圆点'),
      ]),
    ],
    classes(p) {
      return cls('badge', p.kind, p.variant, p.size, p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      const text = h('span', { 'data-sia-slot': 'text' }, p.text)
      const kids = p.dot
        ? [h('span', { class: 'inline-block w-1.5 h-1.5 rounded-full bg-current mr-1', 'aria-hidden': 'true', 'data-sia-dot': '1' }), text]
        : text
      return root(h, 'span', node, ctx, { class: this.classes(p) }, kids)
    },
    toHtml(node) {
      const p = node.props
      const dot = p.dot ? '<span class="inline-block w-1.5 h-1.5 rounded-full bg-current mr-1" aria-hidden="true" data-sia-dot="1"></span>' : ''
      return `<span class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}">${dot}<span data-sia-slot="text">${esc(p.text)}</span></span>`
    },
  },

  table: {
    label: '表格',
    icon: '▤',
    category: '数据',
    description: '简单数据表格；表头与行都按逗号分列。',
    events: EVENTS_POINTER,
    defaults: { headers: '姓名, 年龄', rows: '张三, 18\n李四, 20', caption: '', zebra: true, size: '' },
    fields: [
      ...groupFields('内容', [
        textField('headers', '表头（逗号分隔）'),
        areaField('rows', '行（每行一条，逗号分列）'),
        textField('caption', '表格说明', { placeholder: '可留空' }),
      ]),
      ...groupFields('样式', [
        switchField('zebra', '斑马纹'),
        selectField('size', '尺寸', TABLE_SIZE_OPTIONS),
      ]),
    ],
    parse(p) {
      const headers = splitList(p.headers)
      const rows = String(p.rows ?? '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => splitList(line))
      return { headers, rows }
    },
    tableClass(p) {
      return cls('table', p.zebra && 'table-zebra', p.size)
    },
    render(h, node, children, ctx) {
      const p = node.props
      const { headers, rows } = this.parse(p)
      return root(h, 'div', node, ctx, { class: cls('overflow-x-auto', p.extra) }, [
        h('table', { class: this.tableClass(p), 'data-sia-slot': 'table' }, [
          p.caption ? h('caption', { class: 'text-xs opacity-60', 'data-sia-slot': 'caption' }, p.caption) : null,
          h('thead', [h('tr', headers.map((text) => h('th', { 'data-sia-slot': 'header' }, text)))]),
          h('tbody', rows.map((row) => h('tr', row.map((cell) => h('td', { 'data-sia-slot': 'cell' }, cell))))),
        ]),
      ])
    },
    toHtml(node) {
      const p = node.props
      const { headers, rows } = this.parse(p)
      const head = headers.map((text) => `<th data-sia-slot="header">${esc(text)}</th>`).join('')
      const body = rows.map((row) => `<tr>${row.map((cell) => `<td data-sia-slot="cell">${esc(cell)}</td>`).join('')}</tr>`).join('')
      const caption = p.caption ? `<caption class="text-xs opacity-60" data-sia-slot="caption">${esc(p.caption)}</caption>` : ''
      return `<div class="${esc(cls('overflow-x-auto', p.extra))}" data-sia-id="${esc(node.id)}"><table class="${esc(this.tableClass(p))}" data-sia-slot="table">${caption}<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`
    },
  },

  divider: {
    label: '分割线',
    icon: '—',
    category: '布局',
    description: '水平或垂直分割线，可带文字。',
    events: EVENTS_POINTER,
    defaults: { text: '', orientation: '', color: '', position: '' },
    fields: [
      ...groupFields('内容', [textField('text', '字（可留空）')]),
      ...groupFields('样式', [
        selectField('orientation', '方向', [
          ['', '水平'],
          ['divider-horizontal', '垂直'],
        ]),
        selectField('color', '颜色', DIVIDER_COLOR_OPTIONS),
        selectField('position', '文字位置', [
          ['', '居中'],
          ['divider-start', '靠前'],
          ['divider-end', '靠后'],
        ]),
      ]),
    ],
    classes(p) {
      return cls('divider', p.orientation, p.color, p.position, p.extra)
    },
    render(h, node, children, ctx) {
      return root(h, 'div', node, ctx, { class: this.classes(node.props), 'data-sia-slot': 'text' }, node.props.text || undefined)
    },
    toHtml(node) {
      return `<div class="${esc(this.classes(node.props))}" data-sia-slot="text" data-sia-id="${esc(node.id)}">${esc(node.props.text)}</div>`
    },
  },

  image: {
    label: '图片',
    icon: '🖼',
    category: '基础',
    description: '图片组件；地址留空时显示占位图。',
    events: EVENTS_POINTER,
    defaults: { src: '', alt: '图片', height: 240, fit: 'object-cover', radius: 'rounded-box', lazy: false },
    fields: [
      ...groupFields('内容', [
        textField('src', '地址（可留空）', { placeholder: 'https://… 或 data:' }),
        textField('alt', '替代文字'),
        numberField('height', '高度', { min: 60, max: 800, hint: '像素' }),
      ]),
      ...groupFields('样式', [
        selectField('fit', '填充方式', [
          ['object-cover', '裁剪填满'],
          ['object-contain', '完整显示'],
          ['object-fill', '拉伸'],
          ['object-none', '原始尺寸'],
        ]),
        selectField('radius', '圆角', RADIUS_OPTIONS),
        switchField('lazy', '懒加载'),
      ]),
    ],
    classes(p) {
      return cls('w-full', p.fit, p.radius, p.extra)
    },
    style(p) {
      return { height: `${Math.round(clampNum(num(p.height, 240), 60, 800))}px` }
    },
    render(h, node, children, ctx) {
      const p = node.props
      return root(h, 'img', node, ctx, {
        class: this.classes(p),
        src: safeUrl(p.src) || PLACEHOLDER_IMG,
        alt: p.alt,
        style: this.style(p),
        loading: p.lazy ? 'lazy' : undefined,
        'data-sia-slot': 'image',
      })
    },
    toHtml(node) {
      const p = node.props
      return `<img class="${esc(this.classes(p))}" src="${esc(safeUrl(p.src) || PLACEHOLDER_IMG)}" alt="${esc(p.alt)}" style="${esc(styleStr(this.style(p)))}"${attr('loading', p.lazy ? 'lazy' : '')} data-sia-slot="image" data-sia-id="${esc(node.id)}" />`
    },
  },

  progress: {
    label: '进度条',
    icon: '▰',
    category: '反馈',
    description: '进度条，可显示百分比。',
    events: EVENTS_POINTER,
    defaults: { value: 60, max: 100, kind: 'progress-primary', showLabel: false },
    fields: [
      ...groupFields('数值', [
        rangeField('value', '当前值', { min: 0, max: 100, step: 1 }),
        numberField('max', '最大值', { min: 1, max: 100 }),
      ]),
      ...groupFields('外观', [
        selectField('kind', '颜色', PROGRESS_KIND_OPTIONS),
        switchField('showLabel', '显示百分比'),
      ]),
    ],
    clamped(p) {
      const max = Math.max(1, num(p.max, 100))
      const value = clampNum(p.value, 0, max)
      return { value, max, percent: Math.round((value / max) * 100) }
    },
    classes(p) {
      return cls('progress w-full', p.kind, p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      const { value, max, percent } = this.clamped(p)
      if (!p.showLabel) {
        return root(h, 'progress', node, ctx, { class: this.classes(p), value, max, 'data-sia-slot': 'progress' })
      }
      return root(h, 'div', node, ctx, { class: cls('flex items-center gap-2 w-full', p.extra) }, [
        h('progress', { class: cls('progress flex-1', p.kind), value, max, 'data-sia-slot': 'progress' }),
        h('span', { class: 'text-xs tabular-nums opacity-70', 'data-sia-slot': 'text' }, `${percent}%`),
      ])
    },
    toHtml(node) {
      const p = node.props
      const { value, max, percent } = this.clamped(p)
      if (!p.showLabel) {
        return `<progress class="${esc(this.classes(p))}" value="${value}" max="${max}" data-sia-slot="progress" data-sia-id="${esc(node.id)}"></progress>`
      }
      return `<div class="${esc(cls('flex items-center gap-2 w-full', p.extra))}" data-sia-id="${esc(node.id)}"><progress class="${esc(cls('progress flex-1', p.kind))}" value="${value}" max="${max}" data-sia-slot="progress"></progress><span class="text-xs tabular-nums opacity-70" data-sia-slot="text">${percent}%</span></div>`
    },
  },

  navbar: {
    label: '导航栏',
    icon: '☰',
    category: '导航',
    description: '顶部导航栏，可带副标题并吸顶。',
    events: EVENTS_POINTER,
    defaults: { title: '我的应用', subtitle: '', bg: 'bg-base-200', shadow: false, sticky: false },
    fields: [
      ...groupFields('内容', [textField('title', '标题'), textField('subtitle', '副标题', { placeholder: '可留空' })]),
      ...groupFields('外观', [
        selectField('bg', '背景', BG_OPTIONS),
        switchField('shadow', '显示阴影'),
        switchField('sticky', '滚动时吸顶'),
      ]),
    ],
    classes(p) {
      return cls('navbar', p.bg, 'rounded-box px-4', p.shadow && 'shadow-md', p.sticky && 'sticky top-0 z-10', p.extra)
    },
    render(h, node, children, ctx) {
      const p = node.props
      return root(h, 'div', node, ctx, { class: this.classes(p) }, [
        h('div', { class: 'flex flex-col' }, [
          h('span', { class: 'text-lg font-bold font-song', 'data-sia-slot': 'title' }, p.title),
          h('span', { class: 'text-xs opacity-60', 'data-sia-slot': 'subtitle' }, p.subtitle),
        ]),
      ])
    },
    toHtml(node) {
      const p = node.props
      return `<div class="${esc(this.classes(p))}" data-sia-id="${esc(node.id)}"><div class="flex flex-col"><span class="text-lg font-bold font-song" data-sia-slot="title">${esc(p.title)}</span><span class="text-xs opacity-60" data-sia-slot="subtitle">${esc(p.subtitle)}</span></div></div>`
    },
  },

  spacer: {
    label: '留白',
    icon: '␣',
    category: '布局',
    description: '固定高度留白，或在弹性布局中撑开剩余空间。',
    events: EVENTS_POINTER,
    defaults: { height: 24, mode: 'fixed' },
    fields: [
      ...groupFields('布局', [
        selectField('mode', '模式', [
          ['fixed', '固定高度'],
          ['grow', '撑满剩余空间'],
        ]),
        numberField('height', '高度', { min: 0, max: 400, hint: '像素；撑满模式只作为最小高度' }),
      ]),
    ],
    classes(p) {
      return cls(p.mode === 'grow' ? 'flex-1 self-stretch' : 'w-full', p.extra)
    },
    style(p) {
      return p.mode === 'grow' ? { 'min-height': `${Math.max(0, num(p.height, 0))}px` } : { height: `${Math.max(0, num(p.height, 24))}px` }
    },
    render(h, node, children, ctx) {
      return root(h, 'div', node, ctx, { class: this.classes(node.props), style: this.style(node.props) })
    },
    toHtml(node) {
      return `<div class="${esc(this.classes(node.props))}" style="${esc(styleStr(this.style(node.props)))}" data-sia-id="${esc(node.id)}"></div>`
    },
  },
}

export const PALETTE = Object.entries(SPECS).map(([type, spec]) => ({ type, ...spec }))

export const CATEGORIES = [...new Set(PALETTE.map((s) => s.category))]

export function defaultProps(type) {
  return { ...(SPECS[type]?.defaults || {}), extra: '' }
}

/** 生成唯一的中文组件名称；名称只用于代码引用与图层显示，不参与 HTML id。 */
export function makeNodeName(type, requested = '', used = new Set()) {
  const fallback = SPECS[type]?.label || type || '组件'
  const base = String(requested ?? '').trim().slice(0, 40) || fallback
  let name = base
  let index = 2
  while (used.has(name)) {
    name = `${base}${index}`
    index += 1
  }
  return name
}

function createId(type) {
  return `${type}-${Math.random().toString(36).slice(2, 7)}`
}

export function createNode(type) {
  return {
    id: createId(type),
    type,
    name: '',
    props: defaultProps(type),
    children: [],
  }
}

/**
 * 把任意来源的属性收敛到当前组件规格：
 * - 缺失字段补默认值
 * - 已删除 / 不属于该组件的字段会被丢弃（组件之间不串属性）
 */
export function normalizeProps(type, props = {}) {
  const spec = SPECS[type]
  if (!spec) return {}
  const source = props && typeof props === 'object' ? props : {}
  const next = { ...spec.defaults, extra: '' }
  const known = new Set([...Object.keys(spec.defaults), ...(spec.fields || []).map((field) => field.key), 'extra'])
  for (const key of known) {
    if (Object.prototype.hasOwnProperty.call(source, key)) next[key] = source[key]
  }
  return next
}

/** 递归归一化节点树；未知组件类型会被丢弃 */
export function normalizeNode(node, usedNames = new Set()) {
  if (!node || typeof node !== 'object' || !SPECS[node.type]) return null
  const name = makeNodeName(node.type, node.name, usedNames)
  usedNames.add(name)
  const children = Array.isArray(node.children)
    ? node.children.map((child) => normalizeNode(child, usedNames)).filter(Boolean)
    : []
  return {
    id: typeof node.id === 'string' && node.id ? node.id : createId(node.type),
    type: node.type,
    name,
    props: normalizeProps(node.type, node.props),
    children,
  }
}

export { COMMON_EXTRA }
