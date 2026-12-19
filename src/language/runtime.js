/**
 * 导出页 / 预览页运行时。
 *
 * 设计原则：
 * 1. 中文函数名不写死在这里，而是从 apiConfig.js 生成；改名字只改配置。
 * 2. 所有写入 DOM 文本的地方一律用 textContent，绝不拼接 innerHTML，防止用户字符串变成代码。
 * 3. 组件先用中文名称查，再用编号查；名称表由导出 HTML 里的 __SIA_NAMES__ 提供。
 * 4. 原生 SiaAPI 统一走 callSia()，带超时、取消和中文错误提示。
 * 5. 组件属性由 componentProps.js 的描述符驱动，读/写 只负责分派。
 * 6. 这里刻意使用 ES5 写法（var / function / Promise），兼容 WebView2 与 WKWebView。
 */
import { API_ALIASES, API_NAMESPACES } from './apiConfig.js'
import { COMPONENT_PROPS } from './componentProps.js'

const ALIAS_JSON = JSON.stringify(API_ALIASES)
const NAMESPACE_JSON = JSON.stringify(API_NAMESPACES)
const PROPS_JSON = JSON.stringify(COMPONENT_PROPS)

export const RUNTIME_SOURCE = String.raw`(function () {
  'use strict';

  /* ================= 配置生成的名字表 ================= */
  var ALIASES = ${ALIAS_JSON};
  var NAMESPACES = ${NAMESPACE_JSON};
  var PROPS = ${PROPS_JSON};

  var EVENT_MAP = { '点击': 'click', '双击': 'dblclick', '输入': 'input', '改变': 'change', '提交': 'submit', '回车': 'keydown' };

  /* ================= 基础工具 ================= */

  function toText(value) {
    if (typeof value === 'string') return value;
    if (value === null) return '空';
    if (value === undefined) return '无';
    if (value instanceof Error) return value.message || String(value);
    if (typeof value === 'object') {
      try { return JSON.stringify(value); } catch (e) { return String(value); }
    }
    return String(value);
  }

  function fail(message) {
    throw new Error(message);
  }

  function isSiaHost() {
    return !!window.SiaAPI && typeof window.SiaAPI.call === 'function';
  }

  /**
   * 按属性值查找元素。
   * 不用选择器拼接，避免组件名里的引号/反斜杠破坏 CSS 选择器。
   */
  function byAttr(attr, value) {
    var list = document.querySelectorAll('[' + attr + ']');
    for (var i = 0; i < list.length; i++) {
      if (list[i].getAttribute(attr) === value) return list[i];
    }
    return null;
  }

  function byId(id) {
    return byAttr('data-sia-id', String(id));
  }

  /** 中文名称 -> 编号 -> DOM；名称表由导出 HTML 注入 */
  function resolve(ref) {
    if (!ref) return null;
    var key = String(ref);
    var names = window.__SIA_NAMES__ || {};
    var id = Object.prototype.hasOwnProperty.call(names, key) ? names[key] : key;
    return byId(id);
  }

  function findRef(ref) {
    var el = resolve(ref);
    if (!el) fail('找不到组件：' + toText(ref));
    return el;
  }

  function tagOf(el) {
    return el && el.tagName ? String(el.tagName).toLowerCase() : '';
  }

  /** 找到组件里真正承载值的表单控件 */
  function fieldOf(el) {
    if (!el) return null;
    var tag = tagOf(el);
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'progress') return el;
    if (tag === 'label' && el.querySelector) {
      return el.querySelector('input') || el.querySelector('textarea') || el.querySelector('select');
    }
    if (el.querySelector) {
      var inside = el.querySelector('[data-sia-slot="value"]');
      if (inside && (tagOf(inside) === 'input' || tagOf(inside) === 'textarea' || tagOf(inside) === 'select')) return inside;
    }
    return null;
  }

  /** 需要操作 disabled / focus / click 时，优先真实控件，否则用组件根节点 */
  function actionEl(el) {
    return fieldOf(el) || el;
  }

  /**
   * 在组件自己的范围内找文本槽。
   * 遇到嵌套组件的 data-sia-id 就停止，避免 写(...)@标题 写到子组件里。
   */
  function slotOf(root, slot) {
    if (!root) return null;
    if (root.getAttribute && root.getAttribute('data-sia-slot') === slot) return root;
    var list = root.querySelectorAll ? root.querySelectorAll('[data-sia-slot="' + slot + '"]') : [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var node = el;
      var nested = false;
      while (node && node !== root) {
        if (node.getAttribute && node.getAttribute('data-sia-id')) { nested = true; break; }
        node = node.parentElement;
      }
      if (!nested) return el;
    }
    return null;
  }

  function readSlot(root, slot) {
    var el = slotOf(root, slot);
    return el ? (el.textContent || '') : '';
  }

  /**
   * 找文本槽；找不到时按描述符的 create 配置补一个。
   * create 形如 { tag:'span', className:'...', position:'first|last|before', beforeSlot:'text' }
   */
  function ensureSlot(root, slot, create) {
    var el = slotOf(root, slot);
    if (el) return el;
    if (!create || !document.createElement) return null;
    el = document.createElement(create.tag || 'span');
    if (create.className) el.className = create.className;
    el.setAttribute('data-sia-slot', slot);
    if (create.position === 'first' && root.insertBefore) {
      root.insertBefore(el, root.firstChild);
    } else if (create.position === 'before' && create.beforeSlot) {
      var before = slotOf(root, create.beforeSlot);
      if (before && before.parentElement && before.parentElement.insertBefore) {
        before.parentElement.insertBefore(el, before);
      } else {
        root.appendChild(el);
      }
    } else {
      root.appendChild(el);
    }
    return el;
  }

  function writeSlot(root, slot, value, create) {
    // 说明文字允许从无到有：没有 create 时也保持补 hint 行为。
    if (!create && slot === 'hint') {
      create = { tag: 'span', className: 'block text-[11px] opacity-60 mt-1', position: 'last' };
    }
    var el = ensureSlot(root, slot, create);
    if (!el) fail('组件「' + toText(root.getAttribute('data-sia-id')) + '」没有「' + slot + '」文本槽');
    el.textContent = toText(value);
    return true;
  }

  /* ================= 安全工具 ================= */

  /**
   * 阻止 javascript:、vbscript:、data:text/html 等可执行地址。
   * 允许相对地址、http(s)、file、blob 和 data:image。
   */
  function sanitizeUrl(value) {
    var text = String(value == null ? '' : value).trim();
    if (!text) return '';
    var compact = text.replace(/[\u0000-\u0020\u007f]/g, '').toLowerCase();
    if (/^(javascript|vbscript|data:text\/html|data:application\/javascript)/.test(compact)) {
      fail('不安全的地址，已拒绝写入：' + text);
    }
    if (/^data:/.test(compact) && !/^data:image\//.test(compact)) {
      fail('不安全的 data: 地址，已拒绝写入');
    }
    return text;
  }

  /** 拒绝可执行 CSS 表达式；允许颜色、尺寸、字体等普通值 */
  function sanitizeStyleValue(value) {
    var text = String(value == null ? '' : value);
    if (/url\s*\(|expression|javascript:|@import|behavior|-moz-binding/i.test(text)) {
      fail('不安全的样式值，已拒绝写入');
    }
    return text;
  }

  var ATTR_ALIASES = {
    '值': 'value', '文本': 'text', '标题': 'title', '占位': 'placeholder',
    '说明': 'hint', '名称': 'name', '类型': 'type', '地址': 'src', '图片': 'src',
    '最大': 'max', '最大值': 'max', '最小': 'min', '最小值': 'min', '步长': 'step',
    '禁用': 'disabled', '只读': 'readonly', '必填': 'required', '选中': 'checked',
  };

  var SAFE_ATTRS = {
    value: 1, placeholder: 1, title: 1, alt: 1, name: 1, type: 1, src: 1, href: 1,
    disabled: 1, readonly: 1, required: 1, checked: 1, selected: 1,
    max: 1, min: 1, step: 1, role: 1, 'aria-label': 1,
  };

  /** 把中文属性名翻译成 DOM 属性名；非法属性返回空 */
  function safeAttrName(name) {
    var key = String(name == null ? '' : name).trim();
    if (ATTR_ALIASES[key]) key = ATTR_ALIASES[key];
    var lower = key.toLowerCase();
    if (/^on/.test(lower)) return '';
    if (lower === 'innerhtml' || lower === 'outerhtml' || lower === 'srcdoc' || lower === 'style') return '';
    if (SAFE_ATTRS[lower]) return lower;
    // 允许自定义 data-*，但禁止改运行时要用的 data-sia-*。
    if (/^data-[a-z0-9_-]+$/.test(lower) && lower.indexOf('data-sia-') !== 0) return lower;
    return '';
  }

  function attrTarget(root, attr) {
    if (attr === 'value' || attr === 'placeholder' || attr === 'name' || attr === 'type' ||
        attr === 'disabled' || attr === 'readonly' || attr === 'required' ||
        attr === 'checked' || attr === 'selected' || attr === 'max' || attr === 'min' || attr === 'step') {
      return fieldOf(root) || root;
    }
    return root;
  }

  function setBoolean(el, attr, value) {
    if (attr === 'checked' || attr === 'selected') {
      el[attr] = !!value;
      return;
    }
    if (attr === 'disabled' || attr === 'readonly' || attr === 'required') {
      el[attr] = !!value;
      if (value) el.setAttribute(attr, attr);
      else el.removeAttribute(attr);
      return;
    }
    if (value) el.setAttribute(attr, attr);
    else el.removeAttribute(attr);
  }

  /* ================= Sia 调用 ================= */

  function isCancelled(error) {
    if (!error) return false;
    if (error.code === 'CANCELLED') return true;
    return /cancel|取消/i.test(String(error.message || error));
  }

  /** 把宿主抛出的字符串/对象错误统一成带 code 的 Error，保留取消状态 */
  function normalizeSiaError(error) {
    if (error instanceof Error) return error;
    var wrapped = new Error(error && error.message ? error.message : String(error));
    if (error && error.code) wrapped.code = error.code;
    if (!wrapped.code && wrapped.message === 'SiaAPI timeout') wrapped.code = 'TIMEOUT';
    return wrapped;
  }

  function isTimeout(error) {
    if (!error) return false;
    if (error.code === 'TIMEOUT') return true;
    return /SiaAPI timeout|Sia \d+ 秒未响应/i.test(String(error.message || error));
  }

  /** 某些客户端写完文件但响应丢失；用 exists，失败再列目录确认。 */
  function fileExistsValue(path) {
    var target = toText(path);
    return callSia('fs.exists', { path: target }, 5000).then(function (value) {
      return value === true || !!(value && value.exists === true);
    }, function () {
      var cut = Math.max(target.lastIndexOf('/'), target.lastIndexOf('\\'));
      var dir = cut > 0 ? target.slice(0, cut) : '';
      var name = cut >= 0 ? target.slice(cut + 1) : target;
      if (!dir || !name) return false;
      return callSia('fs.listDir', { path: dir }, 5000).then(function (raw) {
        var list = raw;
        if (typeof raw === 'string') {
          try { list = JSON.parse(raw); } catch (e) { return false; }
        }
        if (!Array.isArray(list)) return false;
        for (var i = 0; i < list.length; i++) {
          var item = list[i];
          var itemName = typeof item === 'string' ? item : (item && item.name ? item.name : '');
          if (itemName === name) return true;
        }
        return false;
      }, function () { return false; });
    });
  }

  function waitForFile(path, maxMs) {
    var deadline = Date.now() + maxMs;
    function check() {
      return fileExistsValue(path).then(function (exists) {
        if (exists) return true;
        if (Date.now() >= deadline) return false;
        return new Promise(function (resolve) { setTimeout(resolve, 200); }).then(check);
      });
    }
    return check();
  }

  /**
   * 统一包装 SiaAPI.call：超时、中文错误、取消。
   * 返回 Promise；在 Sia Script 里用「等」获取结果。
   */
  function callSia(method, params, timeout) {
    return new Promise(function (resolvePromise, rejectPromise) {
      if (!isSiaHost()) {
        rejectPromise(new Error('当前不在 Sia 中运行，无法调用系统功能'));
        return;
      }
      var settled = false;
      var timeoutMs = timeout === 0 ? 0 : (timeout > 0 ? timeout : 15000);
      var timer = null;
      if (timeoutMs > 0) {
        timer = setTimeout(function () {
          if (settled) return;
          settled = true;
          rejectPromise(new Error('Sia ' + Math.max(1, Math.round(timeoutMs / 1000)) + ' 秒未响应：请确认已开启「系统功能」授权'));
        }, timeoutMs);
      }

      var result;
      try {
        result = window.SiaAPI.call(method, params || {}, { timeout: timeoutMs });
      } catch (error) {
        settled = true;
        if (timer) clearTimeout(timer);
        rejectPromise(normalizeSiaError(error));
        return;
      }
      Promise.resolve(result).then(function (value) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolvePromise(value);
      }, function (error) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        rejectPromise(normalizeSiaError(error));
      });
    });
  }

  /* ================= 组件属性引擎 ================= */

  var TYPE_LABELS = {
    container: '容器', grid: '栅格', heading: '标题', text: '文本', button: '按钮',
    input: '输入框', textarea: '文本域', select: '下拉框', checkbox: '勾选', switch: '开关',
    card: '卡片', alert: '提示', badge: '徽章', table: '表格',
    divider: '分割线', image: '图片', progress: '进度条', navbar: '导航栏', spacer: '留白',
  };

  /** 读取导出时注入的组件类型；没有类型表时做有限兜底 */
  function componentInfo(root) {
    var id = root.getAttribute ? root.getAttribute('data-sia-id') || '' : '';
    var map = window.__SIA_COMPONENTS__ || {};
    var info = map[id] || {};
    var type = info.type || (root.getAttribute ? root.getAttribute('data-sia-type') : '') || '';
    if (!type) {
      var tag = tagOf(root);
      if (tag === 'input') type = 'input';
      else if (tag === 'textarea') type = 'textarea';
      else if (tag === 'select') type = 'select';
      else if (tag === 'progress') type = 'progress';
      else if (tag === 'img') type = 'image';
      else if (tag === 'table') type = 'table';
      else if (tag === 'button') type = 'button';
      else if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') type = 'heading';
      else if (tag === 'p') type = 'text';
      else if (tag === 'label') {
        if (root.querySelector('input[type="checkbox"]')) type = 'checkbox';
        else if (root.querySelector('select')) type = 'select';
        else if (root.querySelector('textarea')) type = 'textarea';
        else type = 'input';
      }
    }
    return {
      type: type,
      name: info.name || '',
      label: info.name || TYPE_LABELS[type] || type || '组件',
    };
  }

  function propertyDefinition(type, name) {
    var spec = PROPS[type];
    if (!spec) fail('无法识别的组件类型：' + toText(type));
    var key = String(name == null ? '' : name).trim();
    if (spec.props[key]) return { key: key, def: spec.props[key] };
    fail('组件「' + (TYPE_LABELS[type] || type) + '」没有属性「' + key + '」；可用：' + Object.keys(spec.props).join('、'));
  }

  function propertyTarget(root, def) {
    if (def.target === 'table') {
      return tagOf(root) === 'table' ? root : (root.querySelector ? root.querySelector('table') : null);
    }
    if (def.target === 'img') {
      return tagOf(root) === 'img' ? root : (root.querySelector ? root.querySelector('img') : null);
    }
    return root;
  }

  function classTokens(value) {
    return String(value == null ? '' : value).split(/\s+/).filter(Boolean);
  }

  function hasAllClasses(el, tokens) {
    for (var i = 0; i < tokens.length; i++) {
      if (!el.classList || !el.classList.contains(tokens[i])) return false;
    }
    return true;
  }

  function addClasses(el, tokens) {
    if (!el.classList) return;
    for (var i = 0; i < tokens.length; i++) el.classList.add(tokens[i]);
  }

  function removeClasses(el, tokens) {
    if (!el.classList) return;
    for (var i = 0; i < tokens.length; i++) el.classList.remove(tokens[i]);
  }

  function groupTokens(def) {
    var out = [];
    for (var label in def.values) {
      if (!Object.prototype.hasOwnProperty.call(def.values, label)) continue;
      var tokens = classTokens(def.values[label]);
      for (var i = 0; i < tokens.length; i++) out.push(tokens[i]);
    }
    return out;
  }

  /** 读一个 class 组：返回匹配到的中文标签；没有命中时返回空标签对应的项 */
  function readClassGroup(root, def) {
    var el = propertyTarget(root, def);
    if (!el) return '';
    var labels = Object.keys(def.values);
    var allTokens = groupTokens(def);
    for (var i = 0; i < labels.length; i++) {
      var label = labels[i];
      var tokens = classTokens(def.values[label]);
      if (!tokens.length) {
        var hasOther = false;
        for (var j = 0; j < allTokens.length; j++) {
          if (el.classList && el.classList.contains(allTokens[j])) { hasOther = true; break; }
        }
        if (!hasOther) return label;
      } else if (hasAllClasses(el, tokens)) {
        return label;
      }
    }
    return '';
  }

  function groupValue(def, value) {
    var key = String(value == null ? '' : value);
    if (Object.prototype.hasOwnProperty.call(def.values, key)) return def.values[key];
    for (var label in def.values) {
      if (!Object.prototype.hasOwnProperty.call(def.values, label)) continue;
      if (String(def.values[label]) === key) return key;
    }
    fail('属性值不支持「' + key + '」；可用：' + Object.keys(def.values).join('、'));
  }

  function writeClassGroup(root, def, value) {
    var el = propertyTarget(root, def);
    if (!el) fail('找不到要修改样式的元素');
    removeClasses(el, groupTokens(def));
    addClasses(el, classTokens(groupValue(def, value)));
    return true;
  }

  function readBoolClass(root, def) {
    var el = propertyTarget(root, def);
    return !!(el && hasAllClasses(el, def.tokens));
  }

  function writeBoolClass(root, def, value) {
    var el = propertyTarget(root, def);
    if (!el) fail('找不到要修改样式的元素');
    if (toBool(value)) addClasses(el, def.tokens);
    else removeClasses(el, def.tokens);
    return true;
  }

  function toBool(value) {
    if (value === '真' || value === '是') return true;
    if (value === '假' || value === '否') return false;
    return !!value;
  }

  function attrElement(root, attr) {
    if (attr === 'value' || attr === 'placeholder' || attr === 'name' || attr === 'type' ||
        attr === 'disabled' || attr === 'readonly' || attr === 'required' ||
        attr === 'checked' || attr === 'selected' || attr === 'max' || attr === 'min' ||
        attr === 'step' || attr === 'rows' || attr === 'maxlength') {
      return fieldOf(root) || root;
    }
    return root;
  }

  function readRawAttr(el, attr) {
    if (attr === 'value' || attr === 'checked' || attr === 'disabled' ||
        attr === 'readonly' || attr === 'required' || attr === 'selected' ||
        attr === 'rows' || attr === 'maxlength' || attr === 'max' || attr === 'min' || attr === 'step') {
      return el[attr];
    }
    var value = el.getAttribute ? el.getAttribute(attr) : null;
    return value == null ? '' : value;
  }

  function writeRawAttr(el, attr, value) {
    if (attr === 'checked' || attr === 'selected' || attr === 'disabled' || attr === 'readonly' || attr === 'required') {
      setBoolean(el, attr, toBool(value));
      return;
    }
    if (attr === 'value') {
      el.value = toText(value);
      return;
    }
    if (attr === 'src' || attr === 'href') {
      el.setAttribute(attr, sanitizeUrl(value));
      return;
    }
    el.setAttribute(attr, toText(value));
  }

  function readEnumAttr(root, def) {    var el = attrElement(root, def.attr);
    var raw = String(readRawAttr(el, def.attr));
    for (var label in def.values) {
      if (Object.prototype.hasOwnProperty.call(def.values, label) && String(def.values[label]) === raw) return label;
    }
    if (!raw) {
      for (var emptyLabel in def.values) {
        if (Object.prototype.hasOwnProperty.call(def.values, emptyLabel) && def.values[emptyLabel] === '') return emptyLabel;
      }
    }
    return raw;
  }

  function writeEnumAttr(root, def, value) {
    var key = String(value == null ? '' : value);
    var internal = null;
    if (Object.prototype.hasOwnProperty.call(def.values, key)) internal = def.values[key];
    else {
      for (var label in def.values) {
        if (Object.prototype.hasOwnProperty.call(def.values, label) && String(def.values[label]) === key) {
          internal = key;
          break;
        }
      }
    }
    if (internal == null) {
      fail('属性值不支持「' + key + '」；可用：' + Object.keys(def.values).join('、'));
    }
    writeRawAttr(attrElement(root, def.attr), def.attr, internal);
    return true;
  }

  function readBoolAttr(root, def) {
    var el = attrElement(root, def.attr);
    if (def.attr in el) return !!el[def.attr];
    return !!(el.hasAttribute && el.hasAttribute(def.attr));
  }

  function writeBoolAttr(root, def, value) {
    var el = attrElement(root, def.attr);
    if (def.attr in el) {
      el[def.attr] = toBool(value);
      if (toBool(value)) el.setAttribute(def.attr, def.attr);
      else el.removeAttribute(def.attr);
    } else {
      setBoolean(el, def.attr, toBool(value));
    }
    return true;
  }

  /** 形如 loading="lazy" 的属性：有值表示开，移除表示关 */
  function readAttrToggle(root, def) {
    var el = propertyTarget(root, def);
    if (!el || !el.getAttribute) return false;
    return el.getAttribute(def.attr) === (def.on || def.attr);
  }

  function writeAttrToggle(root, def, value) {
    var el = propertyTarget(root, def);
    if (!el) fail('找不到要修改属性的元素');
    if (toBool(value)) el.setAttribute(def.attr, def.on || def.attr);
    else el.removeAttribute(def.attr);
    return true;
  }

  function readNumberAttr(root, def) {
    var el = attrElement(root, def.attr);
    var value = Number(readRawAttr(el, def.attr));
    return isFinite(value) ? value : 0;
  }

  function writeNumberAttr(root, def, value) {
    var el = attrElement(root, def.attr);
    var number = Number(value);
    if (!isFinite(number)) fail('「' + def.attr + '」需要数字');
    if (def.min != null) number = Math.max(def.min, number);
    if (def.max != null) number = Math.min(def.max, number);
    number = Math.floor(number);
    if (def.zeroRemoves && number === 0) {
      el.removeAttribute(def.attr);
      if (def.attr in el) el[def.attr] = 0;
    } else {
      el.setAttribute(def.attr, String(number));
      if (def.attr in el) el[def.attr] = number;
    }
    return true;
  }

  function readStylePx(root, def) {
    var raw = '';
    if (root.style && root.style.getPropertyValue) raw = root.style.getPropertyValue(def.style);
    if (!raw && window.getComputedStyle) {
      var computed = window.getComputedStyle(root);
      if (computed) raw = computed.getPropertyValue(def.style);
    }
    var value = parseFloat(raw);
    return isFinite(value) ? value : 0;
  }

  function writeStylePx(root, def, value) {
    var number = Number(value);
    if (!isFinite(number)) fail('「' + def.style + '」需要数字');
    if (!root.style || !root.style.setProperty) fail('当前环境不支持样式修改');
    root.style.setProperty(def.style, Math.max(0, number) + 'px');
    return true;
  }

  function readGridColumns(root) {
    var raw = '';
    if (root.style && root.style.getPropertyValue) raw = root.style.getPropertyValue('grid-template-columns');
    if (!raw && window.getComputedStyle) {
      var computed = window.getComputedStyle(root);
      if (computed) raw = computed.getPropertyValue('grid-template-columns');
    }
    var match = /repeat\(\s*(\d+)/i.exec(raw);
    if (match) return Number(match[1]);
    var split = String(raw).trim().split(/\s+/).filter(Boolean);
    return split.length || 2;
  }

  function writeGridColumns(root, value) {
    var number = Math.max(1, Math.min(6, Math.floor(Number(value) || 1)));
    root.style.setProperty('grid-template-columns', 'repeat(' + number + ', minmax(0, 1fr))');
    return true;
  }

  function readSpacerHeight(root) {
    var raw = '';
    if (root.style && root.style.getPropertyValue) raw = root.style.getPropertyValue('height') || root.style.getPropertyValue('min-height');
    var value = parseFloat(raw);
    return isFinite(value) ? value : 0;
  }

  function writeSpacerHeight(root, value) {
    var number = Math.max(0, Number(value) || 0);
    if (root.classList && root.classList.contains('flex-1')) root.style.setProperty('min-height', number + 'px');
    else root.style.setProperty('height', number + 'px');
    return true;
  }

  function readTag(root, def) {
    var tag = tagOf(root);
    for (var label in def.values) {
      if (Object.prototype.hasOwnProperty.call(def.values, label) && def.values[label] === tag) return label;
    }
    return tag;
  }

  /** 替换 h1–h4，保留属性、class、style、子节点 */
  function replaceTag(root, tag) {
    if (!root.parentElement || !document.createElement) fail('当前元素无法替换标签');
    var next = document.createElement(tag);
    var text = root.textContent || '';
    var hadChildren = !!root.firstChild;
    var names = root.getAttributeNames ? root.getAttributeNames() : [];
    if (names.length) {
      for (var i = 0; i < names.length; i++) {
        if (/^on/i.test(names[i])) continue;
        next.setAttribute(names[i], root.getAttribute(names[i]));
      }
    } else if (root.attributes && root.attributes.length) {
      for (var j = 0; j < root.attributes.length; j++) {
        var attr = root.attributes[j];
        if (/^on/i.test(attr.name)) continue;
        next.setAttribute(attr.name, attr.value);
      }
    }
    while (root.firstChild) next.appendChild(root.firstChild);
    if (!hadChildren && text) next.textContent = text;
    root.parentElement.replaceChild(next, root);
    return next;
  }

  function writeTag(root, def, value) {
    var key = String(value == null ? '' : value);
    var tag = def.values[key];
    if (!tag) {
      for (var label in def.values) {
        if (Object.prototype.hasOwnProperty.call(def.values, label) && def.values[label] === key) { tag = key; break; }
      }
    }
    if (!tag) fail('级别不支持「' + key + '」；可用：' + Object.keys(def.values).join('、'));
    replaceTag(root, tag);
    return true;
  }

  function tableElement(root) {
    return tagOf(root) === 'table' ? root : (root.querySelector ? root.querySelector('table') : null);
  }

  function readTableData(root) {
    var table = tableElement(root);
    if (!table) fail('不是表格组件');
    var out = [];
    var heads = table.querySelectorAll('thead th');
    if (heads.length) {
      var headRow = [];
      for (var i = 0; i < heads.length; i++) headRow.push(heads[i].textContent || '');
      out.push(headRow);
    }
    var rows = table.querySelectorAll('tbody tr');
    for (var r = 0; r < rows.length; r++) {
      var cells = rows[r].querySelectorAll('td');
      var row = [];
      for (var c = 0; c < cells.length; c++) row.push(cells[c].textContent || '');
      out.push(row);
    }
    return out;
  }

  function writeTableData(root, headers, rows) {
    var table = tableElement(root);
    if (!table) fail('不是表格组件');
    var bodyRows = Array.isArray(rows) ? rows : [];
    var caption = table.querySelector ? table.querySelector('caption') : null;
    while (table.firstChild) table.removeChild(table.firstChild);
    if (caption) table.appendChild(caption);
    var thead = document.createElement('thead');
    var headTr = document.createElement('tr');
    for (var i = 0; i < headers.length; i++) {
      var th = document.createElement('th');
      th.setAttribute('data-sia-slot', 'header');
      th.textContent = toText(headers[i]);
      headTr.appendChild(th);
    }
    thead.appendChild(headTr);
    table.appendChild(thead);
    var tbody = document.createElement('tbody');
    for (var r = 0; r < bodyRows.length; r++) {
      var source = Array.isArray(bodyRows[r]) ? bodyRows[r] : [bodyRows[r]];
      var tr = document.createElement('tr');
      for (var c = 0; c < source.length; c++) {
        var td = document.createElement('td');
        td.setAttribute('data-sia-slot', 'cell');
        td.textContent = toText(source[c]);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    return true;
  }

  function readTableHeaders(root) {
    var data = readTableData(root);
    return data.length ? data[0] : [];
  }

  function writeTableHeaders(root, value) {
    var data = readTableData(root);
    var rows = data.slice(1);
    return writeTableData(root, Array.isArray(value) ? value : [], rows);
  }

  function readTableRows(root) {
    var data = readTableData(root);
    return data.length ? data.slice(1) : [];
  }

  function writeTableRows(root, value) {
    var headers = readTableHeaders(root);
    return writeTableData(root, headers, Array.isArray(value) ? value : []);
  }

  function selectElement(root) {
    var el = fieldOf(root);
    return el && tagOf(el) === 'select' ? el : null;
  }

  function readOptions(root) {
    var el = selectElement(root);
    if (!el) fail('不是下拉框组件');
    var out = [];
    for (var i = 0; i < el.options.length; i++) out.push(el.options[i].value);
    return out;
  }

  function writeOptions(root, list) {
    var el = selectElement(root);
    if (!el) fail('不是下拉框组件');
    var items = Array.isArray(list) ? list : String(list == null ? '' : list).split(/[,，]/);
    while (el.firstChild) el.removeChild(el.firstChild);
    for (var i = 0; i < items.length; i++) {
      var text = toText(items[i]).trim();
      if (!text) continue;
      var option = document.createElement('option');
      option.value = text;
      option.textContent = text;
      el.appendChild(option);
    }
    if (el.options.length) el.selectedIndex = 0;
    return true;
  }

  function readSelectedIndex(root) {
    var el = selectElement(root);
    if (!el) fail('不是下拉框组件');
    return typeof el.selectedIndex === 'number' ? el.selectedIndex : -1;
  }

  function writeSelectedIndex(root, value) {
    var el = selectElement(root);
    if (!el) fail('不是下拉框组件');
    var at = Math.floor(Number(value) || 0);
    el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, at));
    return true;
  }

  function readDot(root) {
    return !!(root.querySelector && root.querySelector('[data-sia-dot]'));
  }

  function writeDot(root, value) {
    var dot = root.querySelector ? root.querySelector('[data-sia-dot]') : null;
    if (toBool(value)) {
      if (!dot) {
        dot = document.createElement('span');
        dot.className = 'inline-block w-1.5 h-1.5 rounded-full bg-current mr-1';
        dot.setAttribute('data-sia-dot', '1');
        dot.setAttribute('aria-hidden', 'true');
        root.insertBefore(dot, root.firstChild);
      }
    } else if (dot && dot.parentElement) {
      dot.parentElement.removeChild(dot);
    }
    return true;
  }

  function progressElement(root) {
    return tagOf(root) === 'progress' ? root : (root.querySelector ? root.querySelector('progress') : null);
  }

  function readProgress(root) {
    var el = progressElement(root);
    return el ? Number(el.value) || 0 : 0;
  }

  function writeProgress(root, value) {
    var el = progressElement(root);
    if (!el) fail('不是进度条组件');
    var max = Number(el.max) || 100;
    el.value = Math.max(0, Math.min(max, Number(value) || 0));
    var label = slotOf(root, 'text');
    if (label) label.textContent = Math.round((Number(el.value) / max) * 100) + '%';
    return true;
  }

  function readProgressMax(root) {
    var el = progressElement(root);
    return el ? Number(el.max) || 100 : 100;
  }

  function writeProgressMax(root, value) {
    var el = progressElement(root);
    if (!el) fail('不是进度条组件');
    el.max = Math.max(1, Number(value) || 100);
    if (Number(el.value) > Number(el.max)) el.value = el.max;
    var label = slotOf(root, 'text');
    if (label) label.textContent = Math.round((Number(el.value) / (Number(el.max) || 100)) * 100) + '%';
    return true;
  }

  function readProgressLabel(root) {
    return !!slotOf(root, 'text');
  }

  function writeProgressLabel(root, value) {
    var label = slotOf(root, 'text');
    if (toBool(value)) {
      if (!label) {
        // 原来的进度条没有百分比标签时，用一个 flex 容器把 progress 和标签包起来，
        // 并把 data-sia-id 移到容器上，后续按 id 仍能找到这个组件。
        if (tagOf(root) === 'progress') {
          var parent = root.parentElement;
          if (!parent) fail('进度条没有父节点，无法添加百分比');
          var wrapper = document.createElement('div');
          wrapper.className = 'flex items-center gap-2 w-full';
          var id = root.getAttribute('data-sia-id');
          if (id) {
            wrapper.setAttribute('data-sia-id', id);
            root.removeAttribute('data-sia-id');
          }
          parent.replaceChild(wrapper, root);
          wrapper.appendChild(root);
          label = document.createElement('span');
          label.className = 'text-xs tabular-nums opacity-70';
          label.setAttribute('data-sia-slot', 'text');
          wrapper.appendChild(label);
        } else {
          label = document.createElement('span');
          label.className = 'text-xs tabular-nums opacity-70';
          label.setAttribute('data-sia-slot', 'text');
          root.appendChild(label);
        }
      }
      var el = progressElement(root);
      var max = el ? Number(el.max) || 100 : 100;
      label.textContent = Math.round(((el ? Number(el.value) || 0 : 0) / max) * 100) + '%';
    } else if (label && label.parentElement) {
      label.parentElement.removeChild(label);
    }
    return true;
  }

  function imageElement(root) {
    return tagOf(root) === 'img' ? root : (root.querySelector ? root.querySelector('img') : null);
  }

  function readImage(root) {
    var el = imageElement(root);
    return el ? el.getAttribute('src') || '' : '';
  }

  function writeImage(root, value) {
    var el = imageElement(root);
    if (!el) fail('不是图片组件');
    el.setAttribute('src', sanitizeUrl(value));
    return true;
  }

  function readVisible(root) {
    return root.style.display !== 'none' && !root.hidden;
  }

  function writeVisible(root, value) {
    root.style.display = toBool(value) ? '' : 'none';
    return true;
  }

  function readDisabled(root) {
    var el = actionEl(root);
    if ('disabled' in el) return !!el.disabled;
    return el.getAttribute && el.getAttribute('aria-disabled') === 'true';
  }

  function writeDisabled(root, value) {
    var el = actionEl(root);
    if ('disabled' in el) el.disabled = toBool(value);
    else {
      if (toBool(value)) {
        el.setAttribute('aria-disabled', 'true');
        addClasses(el, ['opacity-50', 'pointer-events-none']);
      } else {
        el.removeAttribute('aria-disabled');
        removeClasses(el, ['opacity-50', 'pointer-events-none']);
      }
    }
    return true;
  }

  function readChecked(root) {
    var el = fieldOf(root);
    return !!(el && el.checked);
  }

  function writeChecked(root, value) {
    var el = fieldOf(root);
    if (!el || !('checked' in el)) fail('组件不支持选中状态');
    el.checked = toBool(value);
    return true;
  }

  function readValueProp(root) {
    var el = fieldOf(root);
    if (!el || !('value' in el)) fail('组件不是输入类组件');
    return el.value;
  }

  function writeValueProp(root, value) {
    var el = fieldOf(root);
    if (!el || !('value' in el)) fail('组件不是输入类组件');
    var text = toText(value);
    if (tagOf(el) === 'select') {
      el.value = text;
      if (el.value !== text) {
        for (var i = 0; i < el.options.length; i++) {
          if (String(el.options[i].value) === text) { el.selectedIndex = i; break; }
        }
      }
    } else {
      el.value = text;
    }
    return true;
  }

  /** 属性读取总入口：按描述符 kind 分派，返回值统一转成中文标签/原始类型 */
  function readPropertyOn(root, type, prop) {
    var resolved = propertyDefinition(type, prop);
    var def = resolved.def;
    switch (def.kind) {
      case 'value': return readValueProp(root);
      case 'slot': {
        var slotRoot = def.target ? propertyTarget(root, def) : root;
        return readSlot(slotRoot, def.slot);
      }
      case 'attr': return readRawAttr(attrElement(root, def.attr), def.attr);
      case 'enumAttr': return readEnumAttr(root, def);
      case 'numberAttr': return readNumberAttr(root, def);
      case 'boolAttr': return readBoolAttr(root, def);
      case 'attrToggle': return readAttrToggle(root, def);
      case 'checked': return readChecked(root);
      case 'classGroup': return readClassGroup(root, def);
      case 'boolClass': return readBoolClass(root, def);
      case 'stylePx': return readStylePx(root, def);
      case 'gridColumns': return readGridColumns(root);
      case 'spacerHeight': return readSpacerHeight(root);
      case 'tag': return readTag(root, def);
      case 'table': return readTableData(root);
      case 'tableHeaders': return readTableHeaders(root);
      case 'tableRows': return readTableRows(root);
      case 'options': return readOptions(root);
      case 'selectedIndex': return readSelectedIndex(root);
      case 'dot': return readDot(root);
      case 'progress': return readProgress(root);
      case 'progressMax': return readProgressMax(root);
      case 'progressLabel': return readProgressLabel(root);
      case 'image': return readImage(root);
      case 'visible': return readVisible(root);
      case 'disabled': return readDisabled(root);
      default: fail('属性「' + resolved.key + '」暂不支持读取');
    }
  }

  /** 属性写入总入口：按描述符 kind 分派，返回值统一为 true 或抛中文错误 */
  function writePropertyOn(root, type, prop, value) {
    var resolved = propertyDefinition(type, prop);
    var def = resolved.def;
    switch (def.kind) {
      case 'value': return writeValueProp(root, value);
      case 'slot': {
        var slotRoot = def.target ? propertyTarget(root, def) : root;
        return writeSlot(slotRoot, def.slot, value, def.create);
      }
      case 'attr': writeRawAttr(attrElement(root, def.attr), def.attr, value); return true;
      case 'enumAttr': return writeEnumAttr(root, def, value);
      case 'numberAttr': return writeNumberAttr(root, def, value);
      case 'boolAttr': return writeBoolAttr(root, def, value);
      case 'attrToggle': return writeAttrToggle(root, def, value);
      case 'checked': return writeChecked(root, value);
      case 'classGroup': return writeClassGroup(root, def, value);
      case 'boolClass': return writeBoolClass(root, def, value);
      case 'stylePx': return writeStylePx(root, def, value);
      case 'gridColumns': return writeGridColumns(root, value);
      case 'spacerHeight': return writeSpacerHeight(root, value);
      case 'tag': return writeTag(root, def, value);
      case 'table': {
        var data = Array.isArray(value) ? value : [];
        return writeTableData(root, data[0] || [], data.slice(1));
      }
      case 'tableHeaders': return writeTableHeaders(root, value);
      case 'tableRows': return writeTableRows(root, value);
      case 'options': return writeOptions(root, value);
      case 'selectedIndex': return writeSelectedIndex(root, value);
      case 'dot': return writeDot(root, value);
      case 'progress': return writeProgress(root, value);
      case 'progressMax': return writeProgressMax(root, value);
      case 'progressLabel': return writeProgressLabel(root, value);
      case 'image': return writeImage(root, value);
      case 'visible': return writeVisible(root, value);
      case 'disabled': return writeDisabled(root, value);
      default: fail('属性「' + resolved.key + '」暂不支持写入');
    }
  }

  /** 读组件主值；容器/栅格/留白没有主值 */
  function readPrimary(root) {
    var info = componentInfo(root);
    var spec = PROPS[info.type];
    if (!spec) fail('无法识别组件「' + info.label + '」的类型');
    if (!spec.primary) fail('组件「' + info.label + '」没有主值，请指定属性，例如：读("' + info.label + '")@' + Object.keys(spec.props)[0]);
    return readPropertyOn(root, info.type, spec.primary);
  }

  /* ================= 运行时实现表 ================= */

  var OPS = {
    /* ---------- 读/写 组件语法 ---------- */
    readValue: function (ref) {
      return readPrimary(findRef(ref));
    },
    readProp: function (ref, prop) {
      var root = findRef(ref);
      var info = componentInfo(root);
      return readPropertyOn(root, info.type, prop);
    },
    writeProp: function (ref, prop, value) {
      var root = findRef(ref);
      var info = componentInfo(root);
      return writePropertyOn(root, info.type, prop, value);
    },

    /* ---------- 基础工具 ---------- */
    textLength: function (value) { return String(value == null ? '' : value).length; },
    toNumber: function (value) { var n = Number(value); return isFinite(n) ? n : 0; },
    toText: function (value) { return toText(value); },
    makeArray: function () { return Array.prototype.slice.call(arguments); },
    makeObject: function () {
      var out = {};
      for (var i = 0; i + 1 < arguments.length; i += 2) out[toText(arguments[i])] = arguments[i + 1];
      return out;
    },
    alert: function (message) { try { window.alert(toText(message)); } catch (e) {} },
    prompt: function (message, fallback) {
      try {
        var result = window.prompt(toText(message), fallback == null ? '' : toText(fallback));
        return result == null ? '' : result;
      } catch (e) { return ''; }
    },
    confirm: function (message) { try { return !!window.confirm(toText(message)); } catch (e) { return false; } },
    isSia: function () { return isSiaHost(); },
    delay: function (ms) {
      return new Promise(function (resolvePromise) {
        setTimeout(resolvePromise, Math.max(0, Number(ms) || 0));
      });
    },

    /* ---------- 原生 API ---------- */
    appPath: function () {
      return callSia('info.appPath').then(function (value) {
        return typeof value === 'string' ? value : toText(value);
      });
    },
    fileReadText: function (path) {
      return callSia('fs.readFile', { path: toText(path) }).then(function (value) {
        return typeof value === 'string' ? value : toText(value);
      });
    },
    fileWriteText: function (path, content) {
      var target = toText(path);
      return callSia('fs.writeFile', { path: target, content: toText(content) }, 5000).then(function () {
        return true;
      }, function (error) {
        if (!isTimeout(error)) throw error;
        return waitForFile(target, 10000).then(function (exists) {
          if (exists) return true;
          throw error;
        });
      });
    },
    fileExists: function (path) {
      return fileExistsValue(path);
    },
    fileListDir: function (path) {
      return callSia('fs.listDir', { path: toText(path) }).then(function (raw) {
        var list = raw;
        if (typeof raw === 'string') {
          try { list = JSON.parse(raw); } catch (e) { fail('目录列表格式异常'); }
        }
        if (!Array.isArray(list)) fail('目录列表格式异常');
        var out = [];
        for (var i = 0; i < list.length; i++) {
          var item = list[i];
          var name = typeof item === 'string' ? item : (item && item.name ? item.name : '');
          if (name) out.push(name);
        }
        return out;
      });
    },
    selectFolder: function () {
      return callSia('dialog.selectFolder', {}, 0).then(function (value) {
        return value || null;
      }, function (error) {
        if (isCancelled(error)) return null;
        throw error;
      });
    },
    selectSave: function (defaultName, filters) {
      // 不同 Sia 版本对参数支持不一，统一传常见字段，宿主会忽略不认识的字段。
      return callSia('dialog.saveFile', { defaultName: toText(defaultName || ''), filters: toText(filters || '') }, 0).then(function (value) {
        return value || null;
      }, function (error) {
        if (isCancelled(error)) return null;
        throw error;
      });
    },
    nativeCall: function (method, params) {
      return callSia(toText(method), params || {});
    },
  };

  /* ================= 把配置里的名字挂到 window ================= */
  var UI = {};
  Object.keys(ALIASES).forEach(function (name) {
    var fn = OPS[ALIASES[name]];
    if (typeof fn !== 'function') return;
    window[name] = fn;
    UI[name] = fn;
  });
  window['界面'] = UI;
  // 读/写 语法生成的内部函数；它们不是公开 API，不进入补全和文档。
  window['读值'] = OPS.readValue;
  window['读属性'] = OPS.readProp;
  window['写属性'] = OPS.writeProp;

  Object.keys(NAMESPACES).forEach(function (namespace) {
    var bag = window[namespace] || {};
    var methods = NAMESPACES[namespace];
    Object.keys(methods).forEach(function (method) {
      var fn = OPS[methods[method]];
      if (typeof fn === 'function') bag[method] = fn;
    });
    window[namespace] = bag;
  });

  /* ================= 预览控制台 ================= */
  if (window['__SIA_PREVIEW__']) {
    var send = function (level, text, line) {
      try { parent.postMessage({ __sia_console: true, level: level, text: text, line: line || 0 }, '*'); } catch (e) {}
    };
    var levels = ['log', 'info', 'warn', 'error'];
    for (var i = 0; i < levels.length; i++) {
      (function (level) {
        var original = console[level] ? console[level].bind(console) : function () {};
        console[level] = function () {
          var parts = [];
          for (var j = 0; j < arguments.length; j++) parts.push(toText(arguments[j]));
          var text = parts.join(' ');
          original.apply(null, arguments);
          send(level, text, 0);
        };
      })(levels[i]);
    }
    window.addEventListener('error', function (event) {
      send('error', event.message + '（运行第 ' + (event.lineno || '?') + ' 行）', event.lineno);
    });
    window.addEventListener('unhandledrejection', function (event) {
      var reason = event.reason && event.reason.message ? event.reason.message : event.reason;
      send('error', '未处理的异步错误：' + toText(reason), 0);
    });
  }

  /* ================= 事件绑定 ================= */
  function reportError(name, error) {
    var text = '执行「' + name + '」出错：' + toText(error && error.message ? error.message : error);
    try { console.error(text, error); } catch (e) {}
    if (typeof send === 'function') send('error', text, 0);
  }

  function invoke(name, event) {
    var bag = window['SiaProgram'];
    var fn = bag && bag[name];
    if (typeof fn !== 'function') {
      console.warn('事件「' + name + '」没有对应的术，请在逻辑代码中定义：术 ' + name + '() { … }');
      return;
    }
    try {
      var result = fn(event);
      // 异步术返回 Promise：接住错误，避免变成未处理的 Promise。
      if (result && typeof result.then === 'function') {
        result.catch(function (error) { reportError(name, error); });
      }
    } catch (error) {
      reportError(name, error);
    }
  }

  function bindAll() {
    var map = window['__SIA_BINDINGS__'] || {};
    Object.keys(map).forEach(function (id) {
      // 绑定表的键一定是节点 id；这里不要走名称解析，避免名称恰好等于别人的 id。
      var el = byId(id);
      if (!el) return;
      var events = map[id] || {};
      Object.keys(events).forEach(function (eventName) {
        var fnName = events[eventName];
        if (!fnName) return;
        var type = EVENT_MAP[eventName] || eventName;
        el.addEventListener(type, function (event) {
          if (eventName === '回车' && event.key !== 'Enter') return;
          invoke(fnName, event);
        });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindAll);
  } else {
    bindAll();
  }
})();
`
