import { computed, reactive, watch } from 'vue'

/** 沿用官方模板的键名，保证整个 Sia 生态主题一致 */
export const THEME_KEY = 'sia_theme'

export const THEME_GROUPS = [
  { title: '浅色', themes: ['light', 'cupcake', 'emerald', 'nord', 'lofi', 'winter', 'pastel', 'wireframe'] },
  { title: '深色', themes: ['dark', 'business', 'dim', 'dracula', 'night', 'black', 'luxury', 'coffee', 'sunset'] },
  { title: '炫彩', themes: ['synthwave', 'cyberpunk', 'retro', 'valentine', 'halloween', 'garden', 'forest', 'aqua', 'fantasy', 'cmyk', 'autumn', 'acid', 'lemonade', 'caramellatte', 'silk'] },
]

export const DARK_THEMES = new Set(['dark', 'business', 'dim', 'dracula', 'night', 'black', 'luxury', 'coffee', 'sunset', 'synthwave', 'cyberpunk', 'halloween', 'forest', 'aqua', 'fantasy', 'autumn', 'acid'])

function readStored() {
  try {
    return localStorage.getItem(THEME_KEY) || 'auto'
  } catch {
    return 'auto'
  }
}

function prefersDark() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

export const themeState = reactive({
  mode: readStored(),
  systemDark: prefersDark(),
})

export const currentTheme = computed(() => {
  if (themeState.mode === 'auto') return themeState.systemDark ? 'dark' : 'light'
  return themeState.mode
})

export const isDark = computed(() => DARK_THEMES.has(currentTheme.value))
export const editorTheme = computed(() => (isDark.value ? 'sia-xuanmo' : 'sia-wenmo'))

export function setTheme(mode) {
  themeState.mode = mode
  try {
    localStorage.setItem(THEME_KEY, mode)
  } catch {
    /* 忽略存储失败 */
  }
}

function applyTheme(theme) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = DARK_THEMES.has(theme) ? 'dark' : 'light'
}

watch(currentTheme, applyTheme, { immediate: true })

if (typeof window !== 'undefined' && window.matchMedia) {
  try {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (event) => {
      themeState.systemDark = event.matches
    }
    if (query.addEventListener) query.addEventListener('change', handler)
    else if (query.addListener) query.addListener(handler)
  } catch {
    /* 忽略 */
  }
}

export const themeLabel = computed(() => (themeState.mode === 'auto' ? '跟随系统' : themeState.mode))
