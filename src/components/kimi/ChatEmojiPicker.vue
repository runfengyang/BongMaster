<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { WECHAT_EMOJI, WECHAT_EMOJI_GROUPS, parseWechatEmoji, wechatEmojiById, wechatEmojiSrc } from '../../utils/wechat-emoji.mjs'

const props = defineProps({
  x: { type: Number, default: 8 },
  y: { type: Number, default: 8 },
  current: { type: String, default: '' }
})
const emit = defineEmits(['pick', 'remove', 'close'])

const RECENT_KEY = 'bong:wechat-emoji:recent'
const query = ref('')
const root = ref(null)
const input = ref(null)
const recent = ref(readRecent())

const currentId = computed(() => parseWechatEmoji(props.current))
const searching = computed(() => Boolean(query.value.trim()))

function readRecent() {
  try {
    const rows = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(rows) ? rows.filter(id => wechatEmojiById(id)).slice(0, 12) : []
  } catch { return [] }
}

function remember(id) {
  try {
    const rows = readRecent().filter(item => item !== id)
    localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...rows].slice(0, 12)))
  } catch { /* ignore */ }
}

const recentItems = computed(() => recent.value.map(id => wechatEmojiById(id)).filter(Boolean))

const groups = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return WECHAT_EMOJI_GROUPS
  const numeric = /^\d+$/.test(needle) ? Number(needle) : 0
  return WECHAT_EMOJI_GROUPS.map(group => ({
    ...group,
    items: group.items.filter(item => item.name.toLowerCase().includes(needle) || (numeric && item.id === numeric))
  })).filter(group => group.items.length)
})

function pick(item) {
  remember(item.id)
  emit('pick', item.value)
}

function randomPick() {
  const pool = WECHAT_EMOJI.filter(item => item.id !== currentId.value)
  const item = pool[Math.floor(Math.random() * pool.length)]
  if (item) pick(item)
}

function onDocumentPointerDown(event) {
  if (root.value && !root.value.contains(event.target)) emit('close')
}

function onDocumentKeydown(event) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  emit('close')
}

onMounted(() => {
  nextTick(() => input.value?.focus())
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  window.addEventListener('keydown', onDocumentKeydown, true)
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  window.removeEventListener('keydown', onDocumentKeydown, true)
})
</script>

<template>
  <Teleport to="body">
    <div ref="root" class="bp-emoji-picker" :style="{ left: `${x}px`, top: `${y}px` }" role="dialog" aria-label="选择 Emoji" @contextmenu.prevent>
      <label class="bp-emoji-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
        <input ref="input" v-model="query" type="search" placeholder="搜索 Emoji" aria-label="搜索 Emoji">
      </label>
      <div class="bp-emoji-scroll">
        <template v-if="!searching && recentItems.length">
          <p class="bp-emoji-heading">最近使用</p>
          <div class="bp-emoji-grid">
            <button v-for="item in recentItems" :key="`recent-${item.id}`" type="button" class="bp-emoji-cell" :class="{ active: item.id === currentId }" :title="item.name" :aria-label="item.name" @click="pick(item)">
              <img :src="wechatEmojiSrc(item.id)" alt="" draggable="false">
            </button>
          </div>
        </template>
        <template v-for="group in groups" :key="group.id">
          <p class="bp-emoji-heading">{{ group.name }}</p>
          <div class="bp-emoji-grid">
            <button v-for="item in group.items" :key="item.id" type="button" class="bp-emoji-cell" :class="{ active: item.id === currentId }" :title="item.name" :aria-label="item.name" @click="pick(item)">
              <img :src="wechatEmojiSrc(item.id)" alt="" draggable="false">
            </button>
          </div>
        </template>
        <p v-if="searching && !groups.length" class="bp-emoji-empty">没有匹配的 Emoji</p>
      </div>
      <div class="bp-emoji-actions">
        <button type="button" class="bp-emoji-action" :disabled="!current" @click="emit('remove')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          <span>移除 Emoji</span>
        </button>
        <button type="button" class="bp-emoji-action" @click="randomPick">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.2"/><circle cx="9" cy="9" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1" fill="currentColor" stroke="none"/></svg>
          <span>随机</span>
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.bp-emoji-picker { position: fixed; z-index: 1600; display: flex; flex-direction: column; width: min(324px, calc(100vw - 16px)); max-height: min(520px, calc(100vh - 16px)); border: 1px solid rgb(0 0 0 / .08); border-radius: 14px; background: var(--bm-bg-card); color: var(--bm-text-primary); box-shadow: 0 1px 2px rgb(0 0 0 / .05), 0 14px 38px rgb(0 0 0 / .16); overflow: hidden; animation: bp-emoji-in 130ms cubic-bezier(.22, 1, .36, 1); }
@keyframes bp-emoji-in { from { opacity: 0; transform: scale(.97) translateY(4px); } to { opacity: 1; transform: none; } }
.bp-emoji-search { display: flex; align-items: center; gap: 8px; height: 38px; flex: none; padding: 0 12px; color: var(--bm-text-muted); }
.bp-emoji-search svg { width: 14px; height: 14px; flex: none; }
.bp-emoji-search input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: 0; background: transparent; color: var(--bm-text-primary); font-size: 12.5px; }
.bp-emoji-search input::placeholder { color: var(--bm-text-muted); }
.bp-emoji-search input::-webkit-search-cancel-button { display: none; }
.bp-emoji-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 8px 6px; scrollbar-width: thin; }
.bp-emoji-heading { margin: 7px 4px 4px; color: var(--bm-text-muted); font-size: 11px; line-height: 1.35; }
.bp-emoji-grid { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 2px; }
.bp-emoji-cell { display: grid; place-items: center; width: 100%; aspect-ratio: 1; padding: 0; border: 0; border-radius: 7px; background: transparent; transition: background 100ms ease, transform 100ms ease; }
.bp-emoji-cell:hover { background: var(--bm-bg-hover); transform: scale(1.06); }
.bp-emoji-cell.active { background: color-mix(in srgb, var(--bm-accent-blue) 14%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bm-accent-blue) 45%, transparent); }
.bp-emoji-cell img { width: 30px; height: 30px; pointer-events: none; user-select: none; -webkit-user-drag: none; }
.bp-emoji-empty { margin: 18px 4px; color: var(--bm-text-muted); font-size: 11.5px; text-align: center; }
.bp-emoji-actions { flex: none; display: flex; flex-direction: column; padding: 4px; border-top: 1px solid var(--bm-border-subtle); background: var(--bm-bg-card); }
.bp-emoji-action { display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 8px; border: 0; border-radius: 7px; background: transparent; color: var(--bm-text-primary); font-size: 12.5px; text-align: left; }
.bp-emoji-action:hover:not(:disabled) { background: var(--bm-bg-hover); }
.bp-emoji-action:disabled { opacity: .42; }
.bp-emoji-action svg { width: 14px; height: 14px; flex: none; color: var(--bm-text-secondary); }
@media (prefers-reduced-motion: reduce) { .bp-emoji-picker { animation: none; } .bp-emoji-cell { transition: none; } }
</style>
