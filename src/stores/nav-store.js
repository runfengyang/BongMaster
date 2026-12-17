import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

const STORAGE_KEY = 'bongmaster-nav-config'

export const navCatalog = [
  { path: '/', name: '首页', glyph: 'overview' },
  { path: '/projects', name: '项目', glyph: 'projects' },
  { path: '/ai', name: 'AI 对话', glyph: 'ai' },
  { path: '/calendar', name: '日历', glyph: 'calendar' },
  { path: '/finance', name: '财务', glyph: 'finance' },
  { path: '/expenses', name: '报销', glyph: 'expenses' },
  { path: '/tasks', name: '任务', glyph: 'tasks' },
  { path: '/reminders', name: '提醒', glyph: 'reminders' },
  { path: '/habits', name: '习惯', glyph: 'habits' },
  { path: '/notepad', name: '便签', glyph: 'notepad' },
  { path: '/entertainment', name: '娱乐', glyph: 'entertainment' }
]

const catalogPaths = navCatalog.map(item => item.path)
const catalogByPath = new Map(navCatalog.map(item => [item.path, item]))

const normalizeOrder = saved => {
  const list = Array.isArray(saved) ? saved : []
  const valid = list.filter((path, index) => catalogByPath.has(path) && list.indexOf(path) === index)
  return [...valid, ...catalogPaths.filter(path => !valid.includes(path))]
}

const readConfig = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    return {
      order: normalizeOrder(raw?.order),
      hidden: Array.isArray(raw?.hidden) ? raw.hidden.filter(path => catalogByPath.has(path)) : []
    }
  } catch {
    return { order: normalizeOrder([]), hidden: [] }
  }
}

export const useNavStore = defineStore('nav', () => {
  const initial = readConfig()
  const order = ref(initial.order)
  const hidden = ref(initial.hidden)

  const persist = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ order: order.value, hidden: hidden.value }))
    } catch {
      // 存储受限时本次会话仍生效
    }
  }

  const all = computed(() => order.value.map(path => ({
    ...catalogByPath.get(path),
    hidden: hidden.value.includes(path)
  })))

  const items = computed(() => all.value.filter(item => !item.hidden))

  const moveTo = (from, to) => {
    const list = order.value.slice()
    const fromIndex = list.indexOf(from)
    if (fromIndex < 0 || !catalogByPath.has(to) || from === to) return
    list.splice(fromIndex, 1)
    const targetIndex = list.indexOf(to)
    list.splice(targetIndex < 0 ? list.length : targetIndex, 0, from)
    order.value = list
    persist()
  }

  const moveBy = (path, delta) => {
    const list = order.value.slice()
    const index = list.indexOf(path)
    const next = index + delta
    if (index < 0 || next < 0 || next >= list.length) return
    list.splice(index, 1)
    list.splice(next, 0, path)
    order.value = list
    persist()
  }

  const setHidden = (path, value) => {
    if (!catalogByPath.has(path)) return
    const next = new Set(hidden.value)
    if (value) next.add(path)
    else next.delete(path)
    hidden.value = [...next]
    persist()
  }

  const toggleHidden = path => setHidden(path, !hidden.value.includes(path))

  const reset = () => {
    order.value = normalizeOrder([])
    hidden.value = []
    persist()
  }

  return { order, hidden, all, items, moveTo, moveBy, toggleHidden, setHidden, reset }
})
