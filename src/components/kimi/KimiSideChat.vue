<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useKimiLiveStore } from '../../stores/kimi-live-store'
import { renderChatMarkdown } from '../../utils/chat-markdown.mjs'
import { buildChatTranscript } from '../../utils/chat-transcript.mjs'
import { htmlToMarkdown } from '../../utils/chat-copy.mjs'
import { toolTitle, toolSubtitle, toolIcon, todoItemsOf, toolResult, summarizeFileChanges, formatDuration } from '../../utils/chat-tool-display.mjs'
import { errorMessage, openExternal } from '../../host/env'
import KimiInteractionCards from './KimiInteractionCards.vue'
import KimiWorkingIndicator from './KimiWorkingIndicator.vue'

const emit = defineEmits(['open-file', 'open-web'])
const store = useKimiLiveStore()
const text = ref('')
const thread = ref(null)
const composerInput = ref(null)
const stickToBottom = ref(true)
const localError = ref('')
const sending = ref(false)
const historyOpen = ref(false)
const copiedKey = ref('')
const sideRef = ref(null)
const sideResizing = ref(false)
let resizeCleanup = null
const SIDE_WIDTH_KEY = 'bongmaster:side-chat-width'
const DEFAULT_SIDE_WIDTH = 340
const MIN_SIDE_WIDTH = 240
const sideWidth = ref((() => {
  try {
    const saved = Number(localStorage.getItem(SIDE_WIDTH_KEY))
    return Number.isFinite(saved) && saved > 0 ? saved : DEFAULT_SIDE_WIDTH
  } catch {
    return DEFAULT_SIDE_WIDTH
  }
})())
function maxSideWidth() {
  const host = sideRef.value?.parentElement
  const total = host?.clientWidth || window.innerWidth
  return Math.max(MIN_SIDE_WIDTH, Math.min(Math.round(total * 0.7), total - 220))
}
function clampSideWidth(value) {
  const numeric = Number(value)
  const base = Number.isFinite(numeric) && numeric > 0 ? numeric : DEFAULT_SIDE_WIDTH
  return Math.round(Math.min(maxSideWidth(), Math.max(MIN_SIDE_WIDTH, base)))
}
function persistSideWidth() {
  try { localStorage.setItem(SIDE_WIDTH_KEY, String(sideWidth.value)) } catch { /* ignore storage errors */ }
}
function applySideWidthClamp() {
  const next = clampSideWidth(sideWidth.value)
  if (next !== sideWidth.value) sideWidth.value = next
}
function startSideResize(event) {
  if (event.button !== 0) return
  event.preventDefault()
  resizeCleanup?.()
  const startX = event.clientX
  const startWidth = sideWidth.value
  sideResizing.value = true
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
  const move = moveEvent => {
    sideWidth.value = clampSideWidth(startWidth + startX - moveEvent.clientX)
  }
  const cleanup = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    if (resizeCleanup === cleanup) resizeCleanup = null
  }
  const up = () => {
    sideResizing.value = false
    persistSideWidth()
    cleanup()
  }
  resizeCleanup = cleanup
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}
function resetSideWidth() {
  sideWidth.value = clampSideWidth(DEFAULT_SIDE_WIDTH)
  persistSideWidth()
}

const messages = computed(() => store.sideMessages || [])
const transcript = computed(() => buildChatTranscript(messages.value))
const openGroups = reactive({})
function isGroupOpen(item) {
  return Boolean(item && openGroups[item.key])
}
function onGroupToggle(item, event) {
  if (!item) return
  const open = Boolean(event?.target?.open)
  if (open) openGroups[item.key] = true
  else delete openGroups[item.key]
  store.setGroupOpen('side', item.key, open)
}
watch(() => [store.side.sessionId, store.side.agentId], () => {
  for (const key of Object.keys(openGroups)) delete openGroups[key]
  store.clearGroupOpen('side')
})
onBeforeUnmount(() => store.clearGroupOpen('side'))
const sideFileChanges = computed(() => {
  const map = new Map()
  let pending = []
  let lastKey = ''
  const flush = () => {
    if (!pending.length || !lastKey) { pending = []; lastKey = ''; return }
    const merged = new Map()
    for (const change of pending) {
      const entry = merged.get(change.path) || { ...change, additions: 0, deletions: 0 }
      entry.additions += change.additions
      entry.deletions += change.deletions
      merged.set(change.path, entry)
    }
    const changes = [...merged.values()]
    map.set(lastKey, {
      changes,
      additions: changes.reduce((sum, change) => sum + change.additions, 0),
      deletions: changes.reduce((sum, change) => sum + change.deletions, 0)
    })
    pending = []
    lastKey = ''
  }
  for (const item of transcript.value) {
    if (item.type === 'user') { flush(); continue }
    if (item.type === 'activity') pending.push(...summarizeFileChanges(item.items))
    if (item.type !== 'error') lastKey = item.key
  }
  flush()
  return map
})
const pendingBaseline = ref(0)
function userMessageCount(value) {
  return messages.value.filter(message => message.role === 'user' && String(message.content || '').trim() === value).length
}
const pendingVisible = computed(() => {
  const value = String(store.side.pending || '').trim()
  if (!value) return false
  return userMessageCount(value) <= pendingBaseline.value
})
const busy = computed(() => Boolean(store.sideBusy) || sending.value)
const sideStreamingKey = computed(() => {
  if (!busy.value) return ''
  const list = transcript.value
  const last = list[list.length - 1]
  if (last?.type !== 'assistant') return ''
  const lastUser = list.findLastIndex(item => item.type === 'user')
  return lastUser !== -1 && list.length - 1 > lastUser ? last.key : ''
})
const sessionModelLabel = computed(() => {
  const id = store.sideState?.agent?.model || ''
  if (!id) return '默认'
  return store.models.find(model => model.model === id)?.display_name || id
})

const sideSession = computed(() => store.side.sessionId || store.sessionId)
const history = computed(() => store.sideHistoryFor(sideSession.value))
const historyLabel = computed(() => history.value.find(entry => entry.id === store.side.agentId)?.label || '侧边对话')
const userTint = 'color-mix(in srgb, var(--bm-accent-blue) 18%, var(--bm-bg-card))'
const linkTint = 'color-mix(in srgb, var(--bm-accent-blue) 74%, var(--bm-text-primary))'

function relativeTime(value) {
  const time = Number(value) || 0
  if (!time) return ''
  const diff = Math.max(0, Date.now() - time)
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
  return `${Math.floor(diff / 86400000)} 天前`
}

function formatStamp(value) {
  const stamp = Number(value) || 0
  if (!stamp) return ''
  const date = new Date(stamp)
  if (Number.isNaN(date.getTime())) return ''
  const time = `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
  const now = new Date()
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) return time
  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`
  return date.getFullYear() === now.getFullYear() ? `${monthDay} ${time}` : `${date.getFullYear()}年${monthDay} ${time}`
}

const endTimeLabel = computed(() => {
  const last = [...transcript.value].reverse().find(item => item.message)
  return formatStamp(last?.message?.created_at || last?.message?.metadata?.startedAt)
})

function groupDuration(item) {
  const items = item?.items || []
  const total = items.reduce((sum, entry) => sum + (Number(entry.metadata?.durationMs) || 0), 0)
  if (total > 0) return formatDuration(total)
  const times = items.map(entry => Number(entry.created_at || entry.metadata?.createdAt)).filter(Boolean)
  if (times.length > 1) return formatDuration(Math.max(...times) - Math.min(...times))
  return ''
}

function activityRunning(item) {
  return (item?.items || []).some(tool => tool.metadata?.status === 'running')
}
function activityIcon(summary) {
  const value = String(summary || '')
  if (value.includes('命令')) return 'bash'
  if (value.includes('编辑') || value.includes('写入')) return 'edit'
  if (value.includes('读取')) return 'read'
  if (value.includes('搜索')) return 'search'
  if (value.includes('代理')) return 'agent'
  return 'tool'
}

function compactSummary(message) {
  const before = Number(message.metadata?.tokensBefore) || 0
  const after = Number(message.metadata?.tokensAfter) || 0
  if (!before || !after) return ''
  const format = value => value >= 1000 ? `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(value)
  return `${format(before)} → ${format(after)} tokens · -${format(Math.max(0, before - after))}`
}

function removeHistory(entry) {
  store.deleteSideAgent(sideSession.value, entry.id)
  if (!history.value.length) historyOpen.value = false
}

async function pickHistory(entry) {
  historyOpen.value = false
  localError.value = ''
  try {
    await store.switchSideChat(entry.id)
    scrollBottom(true)
  } catch (failure) {
    localError.value = errorMessage(failure)
  }
}

function onThreadScroll() {
  hideSelectionBubble()
  const element = thread.value
  if (!element) return
  stickToBottom.value = element.scrollHeight - element.scrollTop - element.clientHeight <= 80
}

function resizeComposer() {
  const element = composerInput.value
  if (!element) return
  element.style.height = 'auto'
  element.style.height = `${Math.min(100, Math.max(34, element.scrollHeight))}px`
}

function setCaret(position) {
  const element = composerInput.value
  if (!element) return
  const at = Math.min(Math.max(0, position), text.value.length)
  try { element.setSelectionRange(at, at) } catch { /* 忽略不支持选区的输入框 */ }
  element.focus()
}

function scrollBottom(force = false) {
  nextTick(() => {
    const element = thread.value
    if (!element || (!force && !stickToBottom.value)) return
    element.scrollTo({ top: element.scrollHeight, behavior: 'auto' })
    stickToBottom.value = true
  })
}

watch(() => messages.value.map(message => String(message.content || '').length).join(':'), () => scrollBottom())
watch(text, resizeComposer)

async function send() {
  const value = text.value.trim()
  if (!value || sending.value) return
  pendingBaseline.value = userMessageCount(value)
  sending.value = true
  localError.value = ''
  text.value = ''
  try {
    await store.sendSide(value)
    scrollBottom(true)
  } catch (failure) {
    if (!text.value.trim()) text.value = value
    localError.value = errorMessage(failure)
  } finally {
    sending.value = false
  }
}

async function stop() {
  try { await store.stopSide() } catch (failure) { localError.value = errorMessage(failure) }
}

async function close() {
  try { await store.closeSide() } catch { /* 关闭失败时仍收起面板 */ }
}

async function newSideChat() {
  localError.value = ''
  copiedKey.value = ''
  try {
    await store.startNewSideChat()
    scrollBottom(true)
  } catch (failure) {
    localError.value = errorMessage(failure)
  }
}

function onKeydown(event) {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    send()
  }
}

function handleClick(event) {
  const copyButton = event.target?.closest?.('[data-copy-code]')
  if (copyButton) {
    event.preventDefault()
    const code = copyButton.closest('.bp-chat-code')?.querySelector('code')?.textContent || ''
    if (code) writeClipboard(code)
    return
  }
  const fileLink = event.target?.closest?.('[data-chat-file]')
  if (fileLink) {
    event.preventDefault()
    emit('open-file', decodeURIComponent(fileLink.getAttribute('data-chat-file') || ''))
    return
  }
  const anchor = event.target?.closest?.('a[href]')
  if (!anchor) return
  const href = anchor.getAttribute('href') || ''
  if (!href || href.startsWith('#')) return
  event.preventDefault()
  if (/^https?:/i.test(href)) emit('open-web', href)
  else if (/^mailto:/i.test(href)) openExternal(href)
}

function handleCopy(event) {
  if (event.defaultPrevented) return
  const markdown = selectedMarkdown()
  if (!markdown) return
  event.clipboardData?.setData('text/plain', markdown)
  event.preventDefault()
}

function selectedMarkdown() {
  const selection = window.getSelection?.()
  if (!selection || selection.isCollapsed || !selection.rangeCount) return ''
  if (!thread.value?.contains(selection.anchorNode) || !thread.value?.contains(selection.focusNode)) return ''
  try {
    const container = document.createElement('div')
    for (let index = 0; index < selection.rangeCount; index += 1) container.appendChild(selection.getRangeAt(index).cloneContents())
    return htmlToMarkdown(container) || selection.toString()
  } catch {
    return selection.toString()
  }
}

async function writeClipboard(value) {
  if (!value) return false
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch { /* 回退到兼容路径 */ }
  try { return document.execCommand('copy') } catch { return false }
}

function onCopyKey(event) {
  if (event.key === 'Escape' && menu.value.visible) {
    event.preventDefault()
    closeMenu()
    return
  }
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return
  if (String(event.key).toLowerCase() !== 'c') return
  const markdown = selectedMarkdown()
  if (!markdown) return
  event.preventDefault()
  writeClipboard(markdown)
}

const menu = ref({ visible: false, x: 0, y: 0, hasSelection: false, selectionText: '', selectionMd: '' })
const bubble = ref({ visible: false, x: 0, y: 0, text: '' })

function hasThreadSelection() {
  const selection = window.getSelection?.()
  return Boolean(selection && !selection.isCollapsed && selection.rangeCount && selection.toString().trim() &&
    thread.value?.contains(selection.anchorNode) && thread.value?.contains(selection.focusNode))
}

function openMenu(event) {
  const selected = hasThreadSelection()
  menu.value = {
    visible: true,
    x: Math.max(8, Math.min(event.clientX, window.innerWidth - 232)),
    y: Math.max(8, Math.min(event.clientY, window.innerHeight - 84)),
    hasSelection: selected,
    selectionText: selected ? window.getSelection().toString().trim() : '',
    selectionMd: selected ? selectedMarkdown() : ''
  }
  event.preventDefault()
}

function closeMenu() {
  menu.value.visible = false
}

async function copyFromMenu() {
  const markdown = menu.value.selectionMd || selectedMarkdown()
  closeMenu()
  await writeClipboard(markdown)
}

async function searchFromMenu() {
  const value = String(menu.value.selectionText || selectedMarkdown() || bubble.value.text || '').trim()
  closeMenu()
  if (!value) return
  const url = `https://www.bing.com/search?q=${encodeURIComponent(value)}`
  emit('open-web', url)
  hideSelectionBubble()
}

function selectAllFromMenu() {
  if (!thread.value) return
  const range = document.createRange()
  range.selectNodeContents(thread.value)
  const selection = window.getSelection?.()
  selection?.removeAllRanges()
  selection?.addRange(range)
  closeMenu()
}

function onDocumentPointerDown(event) {
  if (menu.value.visible && !(event.target instanceof Element && event.target.closest('.bp-side-menu'))) closeMenu()
}

function appendText(value) {
  const piece = String(value || '').trim()
  if (!piece) return
  text.value = text.value ? `${text.value.replace(/\s*$/, '')}\n\n${piece}\n` : `${piece}\n`
  nextTick(() => {
    resizeComposer()
    setCaret(text.value.length)
  })
}

function hideSelectionBubble() {
  if (bubble.value.visible) bubble.value = { visible: false, x: 0, y: 0, text: '' }
}

function onThreadSelectionChange() {
  const selection = window.getSelection?.()
  if (!selection || selection.isCollapsed || !selection.rangeCount || !thread.value) { hideSelectionBubble(); return }
  if (!thread.value.contains(selection.anchorNode) || !thread.value.contains(selection.focusNode)) { hideSelectionBubble(); return }
  const value = selection.toString().trim()
  if (!value) { hideSelectionBubble(); return }
  const rect = selection.getRangeAt(0).getBoundingClientRect()
  if (!rect || (!rect.width && !rect.height)) { hideSelectionBubble(); return }
  const x = Math.max(96, Math.min(rect.left + rect.width / 2, window.innerWidth - 96))
  const y = Math.max(44, rect.top - 8)
  bubble.value = { visible: true, x, y, text: value }
}

function quoteSelection(prefix = '', suffix = '') {
  const value = bubble.value.text
  if (!value) return
  const quoted = value.split('\n').map(line => `> ${line}`).join('\n')
  appendText(`${prefix}${quoted}${suffix}`)
  window.getSelection()?.removeAllRanges()
  hideSelectionBubble()
}

function addSelectionToChat() {
  quoteSelection()
}

function commentSelection() {
  quoteSelection('', '\n\n评论：')
}

function conversationMarkdown() {
  const lines = [`# ${historyLabel.value}`]
  for (const item of transcript.value) {
    if (item.type === 'user' && item.message?.content) lines.push(`\n## 我\n\n${item.message.content}`)
    else if (item.type === 'assistant' && item.message?.content) lines.push(`\n## ${store.kernelLabel}\n\n${item.message.content}`)
    else if (item.type === 'activity' && item.summary) lines.push(`\n> ${item.summary}`)
  }
  return lines.join('\n')
}

async function copyConversation() {
  const markdown = conversationMarkdown()
  if (!markdown.trim()) return
  await writeClipboard(markdown)
  copiedKey.value = 'conversation'
  setTimeout(() => { if (copiedKey.value === 'conversation') copiedKey.value = '' }, 1400)
}

onMounted(() => {
  resizeComposer()
  applySideWidthClamp()
  scrollBottom(true)
  document.addEventListener('keydown', onCopyKey)
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('selectionchange', onThreadSelectionChange)
  window.addEventListener('resize', applySideWidthClamp)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onCopyKey)
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('selectionchange', onThreadSelectionChange)
  window.removeEventListener('resize', applySideWidthClamp)
  resizeCleanup?.()
  sideResizing.value = false
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
})
</script>

<template>
  <aside ref="sideRef" class="bp-kimi-side" :class="{ 'is-resizing': sideResizing }" aria-label="侧边聊天" :style="{ width: `${sideWidth}px`, '--bp-side-user-tint': userTint, '--bp-side-link': linkTint }">
    <span class="bp-kimi-side-resizer" role="separator" aria-orientation="vertical" aria-label="拖动调整侧边聊天宽度" title="拖动调整宽度 · 双击恢复默认" @pointerdown.stop="startSideResize" @dblclick.stop="resetSideWidth"></span>
    <header class="bp-kimi-side-head">
      <div>
        <div class="bp-kimi-side-title">
          <strong>侧边聊天</strong>
          <span v-if="busy" class="bp-kimi-side-run" title="侧边聊天运行中" aria-label="侧边聊天运行中"><i aria-hidden="true"></i>进行中</span>
        </div>
        <span>不打断主对话的旁支问题</span>
      </div>
      <div class="bp-kimi-side-head-actions">
        <button type="button" class="bp-kimi-side-new" title="侧边对话历史" aria-label="侧边对话历史" @click="historyOpen = !historyOpen">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>
        </button>
        <button type="button" class="bp-kimi-side-new" title="新建侧边对话" aria-label="新建侧边对话" @click="newSideChat">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>
        </button>
        <button type="button" class="bp-kimi-side-close" title="收起侧边聊天（保留历史）" @click="close">×</button>
      </div>
    </header>
    <div v-if="historyOpen" class="bp-kimi-side-history-mask" @click="historyOpen = false"></div>
    <div v-if="historyOpen" class="bp-kimi-side-history" role="menu" aria-label="侧边对话历史">
      <p v-if="!history.length">还没有侧边对话记录</p>
      <div v-for="entry in history" :key="entry.id" class="bp-kimi-side-history-row" :class="{ active: entry.id === store.side.agentId }">
        <button type="button" role="menuitem" class="bp-kimi-side-history-pick" @click="pickHistory(entry)">
          <span class="bp-kimi-side-history-label">{{ entry.label || '侧边对话' }}</span>
          <time>{{ relativeTime(entry.at) }}</time>
        </button>
        <button type="button" class="bp-kimi-side-history-delete" title="删除这条历史" aria-label="删除这条历史" @click="removeHistory(entry)">×</button>
      </div>
    </div>
    <div class="bp-kimi-side-modelbar">
      <span>模型</span>
      <select :value="store.side.model" aria-label="侧边聊天模型" @change="store.setSideModel($event.target.value)">
        <option value="">跟随会话 · {{ sessionModelLabel }}</option>
        <option v-for="model in store.models" :key="model.model" :value="model.model">{{ model.display_name || model.model }}</option>
      </select>
    </div>
    <div ref="thread" class="bp-kimi-side-thread" @scroll.passive="onThreadScroll" @click="handleClick" @copy="handleCopy" @contextmenu="openMenu">
      <div v-if="!transcript.length && !store.side.pending" class="bp-kimi-side-empty">问一个不会打断主对话的问题。</div>
      <template v-for="item in transcript" :key="item.key">
        <article v-if="item.type === 'user'" class="bp-kimi-side-msg is-user">
          <p>{{ item.message.content }}</p>
        </article>
        <article v-else-if="item.type === 'assistant'" class="bp-kimi-side-msg is-assistant" :class="{ 'is-streaming': item.key === sideStreamingKey }">
          <div class="bp-kimi-side-markdown" v-html="renderChatMarkdown(item.message.content)"></div>
        </article>
        <details v-else-if="item.type === 'commentary-group'" class="bp-side-row" @toggle="onGroupToggle(item, $event)">
          <summary>
            <span class="bp-side-row-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 11.5a8 8 0 0 1-8 8H4l2.2-2.7A8 8 0 1 1 21 11.5Z"/><path d="M8.4 11.5h.01M12 11.5h.01M15.6 11.5h.01"/></svg></span>
            <span class="bp-side-row-main">{{ item.summary }}</span>
            <span v-if="groupDuration(item)" class="bp-side-row-time">{{ groupDuration(item) }}</span>
            <svg class="bp-side-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
          </summary>
          <div v-if="isGroupOpen(item)" class="bp-side-row-body">
            <p v-for="part in item.items" :key="part.seq" class="bp-side-row-part">{{ part.content }}</p>
          </div>
        </details>
        <details v-else-if="item.type === 'reasoning-group'" class="bp-side-row" @toggle="onGroupToggle(item, $event)">
          <summary>
            <span class="bp-side-row-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9.5 18h5"/><path d="M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.5.4.9 1 .9 1.6V17h5.4v-1.6c0-.6.4-1.2.9-1.6A6 6 0 0 0 12 3Z"/></svg></span>
            <span class="bp-side-row-main">{{ item.summary }}</span>
            <span v-if="groupDuration(item)" class="bp-side-row-time">{{ groupDuration(item) }}</span>
            <svg class="bp-side-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
          </summary>
          <div v-if="isGroupOpen(item)" class="bp-side-row-body">
            <p v-for="part in item.items" :key="part.seq" class="bp-side-row-part">{{ part.content }}</p>
          </div>
        </details>
        <details v-else-if="item.type === 'compaction'" class="bp-side-compaction" @toggle="onGroupToggle(item, $event)">
          <summary>
            <span class="bp-side-compaction-copy">
              <span class="bp-side-compaction-title">已自动压缩上下文</span>
              <span v-if="compactSummary(item.message)" class="bp-side-compaction-meta">{{ compactSummary(item.message) }}</span>
            </span>
            <svg class="bp-side-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
          </summary>
          <div v-if="isGroupOpen(item)" class="bp-side-compaction-body bp-kimi-side-markdown" v-html="renderChatMarkdown(item.message.content)"></div>
        </details>
        <div v-else-if="item.type === 'error'" class="bp-side-error-card">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5m0 3h.01"/></svg>
          <div>
            <strong>模型请求失败，本轮对话已中断</strong>
            <p>{{ item.message.content }}<span v-if="item.message.metadata?.code"> · {{ item.message.metadata.code }}</span></p>
          </div>
        </div>
        <details v-else-if="item.type === 'activity'" class="bp-side-row" :class="{ 'is-running': activityRunning(item) }" @toggle="onGroupToggle(item, $event)">
          <summary>
            <span class="bp-side-row-icon" aria-hidden="true">
              <svg v-if="activityIcon(item.summary) === 'bash'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/></svg>
              <svg v-else-if="activityIcon(item.summary) === 'edit'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/></svg>
              <svg v-else-if="activityIcon(item.summary) === 'read'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/></svg>
              <svg v-else-if="activityIcon(item.summary) === 'search'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
              <svg v-else-if="activityIcon(item.summary) === 'agent'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m13 2-9 12h7l-1 8 9-12h-7z"/></svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2.5"/></svg>
            </span>
            <span class="bp-side-row-main">{{ item.summary }}</span>
            <span v-if="groupDuration(item)" class="bp-side-row-time">{{ groupDuration(item) }}</span>
            <svg class="bp-side-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
          </summary>
          <div v-if="isGroupOpen(item)" class="bp-side-tools">
            <details v-for="tool in item.items" :key="tool.seq" class="bp-side-tool">
              <summary>
                <span class="bp-side-tool-icon" aria-hidden="true">
                  <svg v-if="toolIcon(tool) === 'bash'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/></svg>
                  <svg v-else-if="toolIcon(tool) === 'read'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/></svg>
                  <svg v-else-if="toolIcon(tool) === 'edit'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/></svg>
                  <svg v-else-if="toolIcon(tool) === 'search'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
                  <svg v-else-if="toolIcon(tool) === 'todo'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/></svg>
                  <svg v-else-if="toolIcon(tool) === 'agent'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m13 2-9 12h7l-1 8 9-12h-7z"/></svg>
                  <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2.5"/></svg>
                </span>
                <span class="bp-side-tool-title">{{ toolTitle(tool) }}</span>
                <span v-if="toolSubtitle(tool)" class="bp-side-tool-sub" :title="toolSubtitle(tool)">{{ toolSubtitle(tool) }}</span>
                <span v-if="tool.metadata.status" class="bp-side-tool-state" :data-state="tool.metadata.status === 'error' ? 'error' : tool.metadata.status === 'done' ? 'done' : 'running'" aria-hidden="true">
                  <span class="st-run">运行中<i></i></span>
                  <span class="st-done">已完成</span>
                  <span class="st-error">失败</span>
                </span>
                <svg class="bp-side-tool-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
              </summary>
              <div class="bp-side-tool-payload">
                <template v-if="todoItemsOf(tool).length">
                  <p>清单</p>
                  <ul class="bp-side-todos">
                    <li v-for="(todo, todoIndex) in todoItemsOf(tool)" :key="todoIndex" :class="`is-${todo.status || 'pending'}`">
                      <span class="bp-side-todo-mark">{{ ['done', 'completed'].includes(todo.status) ? '✓' : todo.status === 'in_progress' ? '●' : '○' }}</span>
                      <span>{{ todo.title || todo.content || todo.text || '' }}</span>
                    </li>
                  </ul>
                </template>
                <template v-else-if="tool.content"><p>参数</p><pre>{{ tool.content }}</pre></template>
                <template v-if="toolResult(tool)"><p>输出</p><pre>{{ toolResult(tool) }}</pre></template>
              </div>
            </details>
          </div>
        </details>
        <details v-if="sideFileChanges.get(item.key)" class="bp-side-filechanges">
          <summary class="bp-side-filechanges-head">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/></svg>
            <span>{{ sideFileChanges.get(item.key).changes.length }} 个文件已修改</span>
            <span class="bp-side-filechanges-total"><b v-if="sideFileChanges.get(item.key).additions">+{{ sideFileChanges.get(item.key).additions }}</b><i v-if="sideFileChanges.get(item.key).deletions">-{{ sideFileChanges.get(item.key).deletions }}</i></span>
          </summary>
          <div v-for="change in sideFileChanges.get(item.key).changes" :key="change.path" class="bp-side-filechange" :title="change.path">
            <span class="bp-side-filechange-name">{{ change.name }}</span>
            <span v-if="change.dir" class="bp-side-filechange-dir">{{ change.dir }}</span>
            <span class="bp-side-filechange-stat"><b v-if="change.additions">+{{ change.additions }}</b><i v-if="change.deletions">-{{ change.deletions }}</i></span>
          </div>
        </details>
      </template>
      <article v-if="pendingVisible" class="bp-kimi-side-msg is-user is-pending">
        <p>{{ store.side.pending }}</p>
      </article>
      <div v-if="transcript.length && !busy" class="bp-side-copy-all">
        <button type="button" class="bp-side-copy-all-btn" :class="{ 'is-copied': copiedKey === 'conversation' }" :title="copiedKey === 'conversation' ? '已复制' : '复制整段对话'" :aria-label="copiedKey === 'conversation' ? '已复制整段对话' : '复制整段对话'" @click="copyConversation">
          <svg v-if="copiedKey !== 'conversation'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="m5 12 4 4L19 6"/></svg>
        </button>
        <time v-if="endTimeLabel" class="bp-side-end-time">{{ endTimeLabel }}</time>
      </div>
      <div v-if="busy" class="bp-kimi-side-working"><KimiWorkingIndicator label="工作中…" :seed="`${store.side.sessionId || store.sessionId || 'side'}:side`" /></div>
      <p v-if="localError || store.side.error" class="bp-kimi-side-error" role="alert">{{ localError || store.side.error }}</p>
    </div>
    <KimiInteractionCards v-if="store.sideState.interactions?.length" :interactions="store.sideState.interactions" />
    <div class="bp-kimi-side-composer">
      <textarea ref="composerInput" v-model="text" rows="1" :placeholder="`问侧边 ${store.kernelLabel}…`" @keydown="onKeydown"></textarea>
      <div class="bp-side-toolbar">
        <span class="bp-side-toolbar-spacer"></span>
        <button v-if="busy" type="button" class="bp-side-round is-stop" title="停止" @click="stop">
          <svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>
        </button>
        <button v-else type="button" class="bp-side-round is-send" :disabled="!text.trim()" title="发送" aria-label="发送" @click="send">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 19V5m0 0-6 6m6-6 6 6"/></svg>
        </button>
      </div>
    </div>
    <button v-if="!stickToBottom" type="button" class="bp-kimi-side-latest" aria-label="跳到最新消息" @click="scrollBottom(true)">最新消息</button>
    <div v-if="menu.visible" class="bp-side-menu bp-cmenu" :style="{ left: `${menu.x}px`, top: `${menu.y}px` }" role="menu" @pointerdown.stop @contextmenu.prevent>
      <template v-if="menu.hasSelection">
        <button type="button" role="menuitem" @click="copyFromMenu">复制<span>⌘C</span></button>
        <button type="button" role="menuitem" @click="searchFromMenu">搜索...</button>
      </template>
      <template v-else>
        <button type="button" role="menuitem" :disabled="!menu.hasSelection" @click="copyFromMenu">复制<span>⌘C</span></button>
        <button type="button" role="menuitem" @click="selectAllFromMenu">全选</button>
      </template>
    </div>
    <div v-if="bubble.visible" class="bp-side-bubble" :style="{ left: `${bubble.x}px`, top: `${bubble.y}px` }" @mousedown.prevent @contextmenu.prevent>
      <button type="button" @click="commentSelection">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 11.5a8 8 0 0 1-8 8H4l2.2-2.7A8 8 0 1 1 21 11.5Z"/></svg>
        评论
      </button>
      <button type="button" @click="addSelectionToChat">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 5v14M5 12h14"/></svg>
        添加到对话
      </button>
    </div>
  </aside>
</template>

<style scoped>
.bp-kimi-side { position: relative; display: flex; flex-direction: column; width: 340px; min-width: 0; flex: none; min-height: 0; border-left: 1px solid var(--bm-border-default); background: var(--bm-bg-sidebar); animation: bpKimiSideIn 220ms var(--kimi-ease-out); }
.bp-kimi-side-resizer { position: absolute; top: 0; bottom: 0; left: -4px; z-index: 12; width: 8px; cursor: col-resize; touch-action: none; }
.bp-kimi-side-resizer::after { content: ''; position: absolute; top: 0; bottom: 0; left: 50%; width: 1px; transform: translateX(-50%); background: transparent; transition: background 140ms ease, width 140ms ease; }
.bp-kimi-side-resizer:hover::after, .bp-kimi-side.is-resizing .bp-kimi-side-resizer::after { width: 2px; background: color-mix(in srgb, var(--bm-accent-blue) 55%, transparent); }
@keyframes bpKimiSideIn { from { opacity: 0; transform: translate3d(14px, 0, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
.bp-kimi-side-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; flex: none; padding: 11px 12px 9px; border-bottom: 1px solid var(--bm-border-subtle); }
.bp-kimi-side-head strong { display: block; color: var(--bm-text-primary); font-size: 13px; font-weight: 650; }
.bp-kimi-side-title { display: flex; align-items: center; gap: 6px; }
.bp-kimi-side-head .bp-kimi-side-run { display: inline-flex; align-items: center; gap: 4px; margin-top: 0; padding: 1px 6px; border-radius: 999px; background: color-mix(in srgb, var(--bm-accent-blue) 10%, transparent); color: var(--bm-accent-blue); font-size: 9px; font-weight: 550; line-height: 1.6; }
.bp-kimi-side-head .bp-kimi-side-run i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; animation: bpKimiSideRunPulse 1.1s ease-in-out infinite; }
@keyframes bpKimiSideRunPulse { 0%, 100% { opacity: .35; transform: scale(.78); } 50% { opacity: 1; transform: scale(1); } }
.bp-kimi-side-head span { display: block; margin-top: 2px; color: var(--bm-text-muted); font-size: 10px; }
.bp-kimi-side-head-actions { display: flex; align-items: center; gap: 2px; flex: none; }
.bp-kimi-side-history-mask { position: fixed; inset: 0; z-index: 30; }
.bp-kimi-side-history { position: absolute; top: 48px; right: 8px; z-index: 31; width: 230px; max-height: 280px; overflow-y: auto; padding: 4px; border: 1px solid var(--bm-border-default); border-radius: 9px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md, 0 14px 40px rgb(0 0 0 / .18)); }
.bp-kimi-side-history p { margin: 0; padding: 8px; color: var(--bm-text-muted); font-size: 11px; text-align: center; }
.bp-kimi-side-history-row { display: flex; align-items: center; gap: 2px; border-radius: 6px; }
.bp-kimi-side-history-row:hover { background: var(--bm-bg-hover); }
.bp-kimi-side-history-row.active { background: color-mix(in srgb, var(--bm-accent-blue) 10%, var(--bm-bg-card)); }
.bp-kimi-side-history-pick { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; padding: 6px 4px 6px 8px; border: 0; border-radius: 6px; background: transparent; text-align: left; }
.bp-kimi-side-history-delete { width: 20px; height: 20px; flex: none; margin-right: 3px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); font-size: 13px; line-height: 1; opacity: 0; }
.bp-kimi-side-history-row:hover .bp-kimi-side-history-delete { opacity: 1; }
.bp-kimi-side-history-delete:hover { background: color-mix(in srgb, #dc2626 12%, transparent); color: #dc2626; }
.bp-kimi-side-history-label { flex: 1; min-width: 0; overflow: hidden; color: var(--bm-text-primary); font-size: 11.5px; text-overflow: ellipsis; white-space: nowrap; }
.bp-kimi-side-history time { flex: none; color: var(--bm-text-muted); font: 9.5px var(--bm-font-data); }
.bp-kimi-side-new { display: grid; place-items: center; width: 22px; height: 22px; flex: none; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); }
.bp-kimi-side-new:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-kimi-side-new svg { width: 13px; height: 13px; }
.bp-kimi-side-close { width: 22px; height: 22px; flex: none; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); font-size: 16px; line-height: 1; }
.bp-kimi-side-close:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-kimi-side-modelbar { display: flex; align-items: center; gap: 6px; flex: none; padding: 6px 12px; border-bottom: 1px solid var(--bm-border-subtle); color: var(--bm-text-muted); font-size: 10px; }
.bp-kimi-side-modelbar select { min-width: 0; flex: 1; height: 24px; padding: 0 5px; border: 1px solid var(--bm-border-subtle); border-radius: 6px; background: var(--bm-bg-card); color: var(--bm-text-secondary); font-size: 11px; }
.bp-kimi-side-thread { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 12px 12px 4px; scrollbar-gutter: stable; user-select: text; -webkit-user-select: text; }
.bp-kimi-side-empty { display: grid; place-content: center; min-height: 100%; color: var(--bm-text-muted); font-size: 12px; text-align: center; }

.bp-kimi-side-msg { margin: 0 0 12px; }
.bp-kimi-side-msg.is-user { display: flex; justify-content: flex-end; margin-top: 16px; }
.bp-kimi-side-msg p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13.5px; line-height: 1.6; }
.bp-kimi-side-msg.is-user p { max-width: 88%; padding: 8px 11px; border-radius: 18px; corner-shape: superellipse(1.35); background: var(--bp-side-user-tint, var(--bm-bg-hover)); color: var(--bm-text-primary); }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown { color: var(--bm-text-primary); font-size: 13.5px; line-height: 1.68; overflow-wrap: anywhere; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(p) { margin: 0 0 8px; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(p:last-child) { margin-bottom: 0; }
.bp-kimi-side-msg.is-assistant.is-streaming .bp-kimi-side-markdown > :last-child::after { content: ''; display: inline-block; width: 2px; height: 1.02em; margin-left: 2px; border-radius: 1px; background: currentColor; opacity: .55; vertical-align: -2px; animation: bp-side-caret 1s steps(2, start) infinite; }
@keyframes bp-side-caret { 50% { opacity: 0; } }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(pre) { overflow: auto; padding: 8px; border-radius: 7px; background: var(--bm-bg-sidebar); font-size: 11px; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(ul), .bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(ol) { margin: 4px 0 8px; padding-left: 19px; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(li) { margin: 2px 0; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(table) { width: 100%; margin: 6px 0 10px; border-collapse: collapse; font-size: 11.5px; table-layout: fixed; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(th), .bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(td) { padding: 4px 6px; border: 1px solid var(--bm-border-default); text-align: left; overflow-wrap: anywhere; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(th) { background: var(--bm-bg-hover); font-weight: 600; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(h1), .bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(h2), .bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(h3), .bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(h4) { margin: 10px 0 5px; font-size: 14px; font-weight: 650; line-height: 1.4; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(code) { padding: 0 3px; border-radius: 3px; background: var(--bm-bg-hover); font: 11px var(--bm-font-mono); }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(blockquote) { margin: 6px 0; padding-left: 9px; border-left: 2px solid var(--bm-border-strong); color: var(--bm-text-secondary); }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(a) { color: var(--bp-side-link, var(--bm-accent-blue-hover)); text-decoration: underline; text-underline-offset: 2px; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(.bp-chat-code) { margin: 8px 0 10px; overflow: hidden; border: 1px solid var(--bm-border-subtle); border-radius: 8px; background: var(--bm-bg-page); }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(.bp-chat-code-head) { display: flex; align-items: center; justify-content: space-between; padding: 4px 8px; border-bottom: 1px solid var(--bm-border-subtle); color: var(--bm-text-muted); font: 9.5px var(--bm-font-data); }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(.bp-chat-code-head button) { padding: 1px 4px; border: 0; background: transparent; color: var(--bm-text-muted); font-size: 9px; cursor: pointer; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(.bp-chat-code-head button:hover) { color: var(--bm-text-primary); }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(.bp-chat-code pre) { margin: 0; padding: 9px 10px; overflow: auto; border-radius: 0; background: transparent; font: 11px/1.6 var(--bm-font-mono); tab-size: 2; }
.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown :deep(.bp-chat-code code) { padding: 0; background: transparent; font: inherit; }
.bp-kimi-side-msg.is-pending { display: flex; justify-content: flex-end; margin-top: 16px; opacity: .65; }

.bp-side-row { margin: 1px 0; border: 0; font-size: 13px; }
/* 展开/收起：和主对话一致的 300ms 高度过渡 */
.bp-side-row, .bp-side-tool, .bp-side-compaction, .bp-side-filechanges { interpolate-size: allow-keywords; }
.bp-side-row::details-content, .bp-side-tool::details-content, .bp-side-compaction::details-content, .bp-side-filechanges::details-content { block-size: 0; overflow: clip; content-visibility: hidden; transition: block-size 300ms cubic-bezier(.24, 1, .4, 1), content-visibility 300ms allow-discrete; }
.bp-side-row[open]::details-content, .bp-side-tool[open]::details-content, .bp-side-compaction[open]::details-content, .bp-side-filechanges[open]::details-content { block-size: auto; content-visibility: visible; }
.bp-side-row > summary { display: flex; align-items: center; gap: 6px; padding: 2px 1px; color: var(--bm-text-secondary); font-size: 13px; line-height: 1.45; list-style: none; cursor: pointer; user-select: none; }
.bp-side-row > summary::-webkit-details-marker { display: none; }
.bp-side-row > summary::before { display: none; content: none; }
.bp-side-row-icon { display: inline-grid; place-items: center; width: 16px; height: 16px; flex: none; color: var(--bm-text-muted); }
.bp-side-row-icon svg { width: 14px; height: 14px; }
.bp-side-row-main { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.bp-side-row-time { flex: none; color: var(--bm-text-muted); font-size: 11px; line-height: 1.5; }
.bp-side-row-chevron { width: 11px; height: 11px; flex: none; color: var(--bm-text-muted); opacity: .7; transition: transform 180ms cubic-bezier(.24, 1, .4, 1); }
.bp-side-row[open] > summary .bp-side-row-chevron, .bp-side-compaction[open] > summary .bp-side-row-chevron { transform: rotate(90deg); }
.bp-side-row-body { margin: 5px 0 5px 4px; padding: 2px 0 2px 12px; border-left: 1px solid var(--bm-border-default); color: var(--bm-text-secondary); font-size: 12.5px; line-height: 1.65; }
.bp-side-row-part { margin: 0 0 8px; white-space: pre-wrap; overflow-wrap: anywhere; }
.bp-side-row-part:last-child { margin-bottom: 0; }

.bp-side-tools { padding: 0 0 2px 4px; }
.bp-side-tool { border-top: 1px solid var(--bm-border-subtle); }
.bp-side-tool > summary { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 4px 3px; color: var(--bm-text-secondary); font-size: 12.5px; cursor: pointer; list-style: none; }
.bp-side-tool > summary::-webkit-details-marker { display: none; }
.bp-side-tool > summary:hover { border-radius: 4px; background: var(--bm-bg-hover); }
.bp-side-tool-icon { display: inline-grid; place-items: center; width: 16px; height: 16px; flex: none; color: var(--bm-text-muted); }
.bp-side-tool-icon svg { width: 14px; height: 14px; }
.bp-side-tool-title { flex: none; color: var(--bm-text-secondary); font-weight: 500; }
.bp-side-tool-sub { flex: 1; min-width: 0; overflow: hidden; color: var(--bm-text-muted); font: 11.5px var(--bm-font-data); text-overflow: ellipsis; white-space: nowrap; }
.bp-side-tool-chevron { width: 10px; height: 10px; flex: none; color: var(--bm-text-muted); opacity: .65; transition: transform 180ms cubic-bezier(.24, 1, .4, 1); }
.bp-side-tool[open] > summary .bp-side-tool-chevron { transform: rotate(90deg); }
.bp-side-tool-state { position: relative; display: inline-grid; justify-items: end; flex: none; min-width: 34px; color: var(--bm-text-muted); font-size: 11px; }
.bp-side-tool-state > span { grid-area: 1 / 1; display: inline-flex; align-items: center; gap: 4px; transition: opacity 150ms ease, transform 150ms ease; }
.bp-side-tool-state .st-done, .bp-side-tool-state .st-error { opacity: 0; transform: translateY(3px); }
.bp-side-tool-state[data-state='done'] .st-run, .bp-side-tool-state[data-state='error'] .st-run { opacity: 0; transform: translateY(-3px); }
.bp-side-tool-state[data-state='done'] .st-done { opacity: 1; transform: none; }
.bp-side-tool-state[data-state='error'] .st-error { opacity: 1; transform: none; color: var(--bm-accent-danger); }
.bp-side-tool-state .st-run i { width: 4px; height: 4px; border-radius: 50%; background: var(--bm-accent-blue); animation: bp-side-tool-dot 1.1s ease-in-out infinite; }
@keyframes bp-side-tool-dot { 0%, 100% { opacity: .35; transform: scale(.8); } 50% { opacity: 1; transform: scale(1); } }
.bp-side-row.is-running .bp-side-row-main { color: transparent; background: linear-gradient(90deg, var(--bm-text-secondary) 0%, var(--bm-text-secondary) 34%, var(--bm-text-primary) 48%, var(--bm-text-secondary) 62%, var(--bm-text-secondary) 100%); background-size: 260% 100%; -webkit-background-clip: text; background-clip: text; animation: bp-side-shimmer 1.7s linear infinite; }
.bp-side-row.is-running .bp-side-row-icon { animation: bp-side-icon-pulse 1.5s ease-in-out infinite; }
@keyframes bp-side-shimmer { from { background-position: 130% 0; } to { background-position: -130% 0; } }
@keyframes bp-side-icon-pulse { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
.bp-side-tool-payload { padding: 0 3px 6px; }
.bp-side-tool-payload p { margin: 5px 0 3px; color: var(--bm-text-muted); font-size: 10px; }
.bp-side-tool-payload pre { max-height: 200px; margin: 0; padding: 7px; overflow: auto; border-radius: 5px; background: var(--bm-bg-hover); color: var(--bm-text-secondary); font: 10.5px/1.6 var(--bm-font-mono); white-space: pre-wrap; overflow-wrap: anywhere; }
.bp-side-todos { margin: 0; padding: 0; list-style: none; }
.bp-side-todos li { display: flex; align-items: flex-start; gap: 5px; padding: 2px 0; color: var(--bm-text-secondary); font-size: 11.5px; line-height: 1.5; }
.bp-side-todos li.is-done { color: var(--bm-text-muted); text-decoration: line-through; }
.bp-side-todo-mark { flex: none; width: 11px; color: var(--bm-accent-blue); font: 9px var(--bm-font-data); }

.bp-side-compaction { margin: 8px 0; border: 1px solid var(--bm-border-subtle); border-radius: 10px; background: color-mix(in srgb, var(--bm-accent-blue) 4%, var(--bm-bg-card)); overflow: clip; }
.bp-side-compaction > summary { display: flex; align-items: center; gap: 8px; padding: 8px 10px; cursor: pointer; list-style: none; user-select: none; }
.bp-side-compaction > summary::-webkit-details-marker { display: none; }
.bp-side-compaction-copy { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 2px; }
.bp-side-compaction-title { color: var(--bm-text-secondary); font-size: 12.5px; }
.bp-side-compaction-meta { color: var(--bm-text-muted); font: 9.5px var(--bm-font-data); }
.bp-side-compaction[open] > summary { border-bottom: 1px solid var(--bm-border-subtle); }
.bp-side-compaction-body { max-height: 280px; overflow: auto; padding: 8px 10px 10px; color: var(--bm-text-secondary); font-size: 12.5px; line-height: 1.68; }
.bp-side-error-card { display: flex; gap: 8px; margin: 8px 0 12px; padding: 9px 11px; border: 1px solid color-mix(in srgb, #ef4444 30%, var(--bm-border-default)); border-radius: 10px; background: color-mix(in srgb, #ef4444 6%, var(--bm-bg-card)); }
.bp-side-error-card > svg { width: 14px; height: 14px; flex: none; margin-top: 1px; color: #dc2626; }
.bp-side-error-card strong { display: block; color: #b91c1c; font-size: 12px; font-weight: 600; }
.bp-side-error-card p { margin: 3px 0 0; color: var(--bm-text-secondary); font: 10.5px/1.55 var(--bm-font-data); white-space: pre-wrap; overflow-wrap: anywhere; }
.bp-side-filechanges { margin: 6px 0 10px; border: 1px solid var(--bm-border-default); border-radius: 8px; background: var(--bm-bg-card); overflow: clip; }
.bp-side-filechanges-head { display: flex; align-items: center; gap: 7px; padding: 6px 9px; color: var(--bm-text-secondary); font-size: 11.5px; list-style: none; cursor: pointer; user-select: none; }
.bp-side-filechanges-head::-webkit-details-marker { display: none; }
.bp-side-filechanges[open] .bp-side-filechanges-head { border-bottom: 1px solid var(--bm-border-subtle); }
.bp-side-filechanges-head svg { width: 13px; height: 13px; flex: none; color: var(--bm-text-muted); }
.bp-side-filechanges-total { display: inline-flex; gap: 5px; margin-left: auto; font: 600 10.5px var(--bm-font-data); }
.bp-side-filechange { display: flex; align-items: center; gap: 6px; padding: 5px 9px; }
.bp-side-filechange + .bp-side-filechange { border-top: 1px solid var(--bm-border-subtle); }
.bp-side-filechange-name { min-width: 0; overflow: hidden; color: var(--bm-text-primary); font-size: 11.5px; text-overflow: ellipsis; white-space: nowrap; }
.bp-side-filechange-dir { flex: none; max-width: 36%; overflow: hidden; color: var(--bm-text-muted); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.bp-side-filechange-stat { display: inline-flex; gap: 5px; margin-left: auto; flex: none; font: 600 10.5px var(--bm-font-data); }
.bp-side-filechanges-total b, .bp-side-filechange-stat b { color: #15803d; font-weight: 600; }
.bp-side-filechanges-total i, .bp-side-filechange-stat i { color: #b91c1c; font-style: normal; }

.bp-side-copy-all { display: flex; align-items: center; gap: 2px; margin: 4px 0 2px; }
.bp-side-copy-all-btn { display: inline-grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: var(--bm-text-muted); opacity: .78; cursor: pointer; transition: color 120ms ease, background 120ms ease, opacity 120ms ease; }
.bp-side-copy-all-btn:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); opacity: 1; }
.bp-side-copy-all-btn.is-copied { color: var(--bm-accent-blue); }
.bp-side-copy-all-btn svg { width: 15px; height: 15px; }
.bp-side-end-time { margin-left: 6px; color: var(--bm-text-muted); font-size: 11.5px; line-height: 1; opacity: 0; transform: translateX(-3px); transition: opacity 140ms ease, transform 140ms ease; pointer-events: none; }
.bp-side-copy-all:hover .bp-side-end-time, .bp-side-copy-all:focus-within .bp-side-end-time { opacity: 1; transform: none; }

.bp-kimi-side-working { display: flex; align-items: center; gap: 6px; padding: 2px 2px 8px; color: var(--bm-text-muted); font-size: 12.5px; }
.bp-kimi-side-error { margin: 0 0 6px; color: #b91c1c; font-size: 10.5px; }

.bp-kimi-side-composer { display: flex; flex-direction: column; gap: 1px; flex: none; margin: 0 8px 8px; padding: 6px 7px 3px; border: 1px solid var(--bm-border-default); border-radius: 20px; corner-shape: superellipse(1.4); background: var(--bm-bg-card); }
.bp-kimi-side-composer.is-recording { border-color: color-mix(in srgb, var(--bm-accent-red) 28%, var(--bm-border-default)); }
.bp-kimi-side-composer textarea { width: 100%; min-height: 30px; max-height: 100px; padding: 4px 5px 2px; border: 0; background: transparent; color: var(--bm-text-primary); font: 12.5px/1.55 var(--bm-font-body); resize: none; outline: none; }
.bp-kimi-side-composer textarea::placeholder { color: var(--bm-text-muted); }
.bp-side-toolbar { display: flex; align-items: center; gap: 4px; }
.bp-side-voice-btn { display: inline-grid; place-items: center; width: 26px; height: 26px; flex: none; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); }
.bp-side-voice-btn:hover:not(:disabled) { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-side-voice-btn:disabled { opacity: .5; }
.bp-side-voice-btn svg { width: 15px; height: 15px; }
.bp-side-toolbar-spacer { flex: 1; }
.bp-side-round { display: grid; place-items: center; width: 28px; height: 28px; flex: none; padding: 0; border: 0; border-radius: 50%; background: var(--bm-bg-hover); color: var(--bm-text-muted); }
.bp-side-round.is-send:not(:disabled) { background: #1f1f1f; color: #fff; }
.bp-side-round.is-send:not(:disabled):hover { background: #3a3a3a; }
.bp-side-round.is-stop { background: #f6e8e4; color: #a13a2f; }
.bp-side-round.is-stop:hover { background: #f0dbd5; }
.bp-side-round.is-record-stop { background: color-mix(in srgb, var(--bm-text-primary) 9%, transparent); color: var(--bm-text-primary); }
.bp-side-round svg { width: 14px; height: 14px; }
.bp-side-round.is-record-stop svg { width: 15px; height: 15px; }

.bp-side-voice-strip { display: flex; align-items: center; gap: 6px; padding: 2px 3px 4px; color: var(--bm-text-tertiary); font-size: 10.5px; }
.bp-side-voice-dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--bm-accent-blue); }
.bp-side-voice-dot.is-busy { animation: bpSideVoicePulse 1.1s ease-in-out infinite; }
.bp-side-voice-label { flex: none; color: var(--bm-text-primary); font-weight: 550; }
.bp-side-voice-meta { flex: none; color: var(--bm-text-secondary); font-size: 10.5px; font-variant-numeric: tabular-nums; }
.bp-side-voice-track { position: relative; flex: 1; min-width: 40px; height: 3px; border-radius: 99px; background: color-mix(in srgb, var(--bm-text-tertiary) 24%, transparent); overflow: hidden; }
.bp-side-voice-track i { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: var(--bm-accent-blue); transition: width .2s ease; }
.bp-side-voice-action { flex: none; height: 20px; padding: 0 8px; border: 1px solid color-mix(in srgb, var(--bm-accent-blue) 34%, transparent); border-radius: 99px; background: color-mix(in srgb, var(--bm-accent-blue) 8%, transparent); color: var(--bm-accent-blue); font: inherit; }
.bp-side-voice-action:hover { background: color-mix(in srgb, var(--bm-accent-blue) 16%, transparent); }
.bp-side-voice-bar { display: flex; align-items: center; gap: 6px; padding: 1px 1px 3px; }
.bp-side-voice-x { display: grid; place-items: center; width: 26px; height: 26px; flex: none; padding: 0; border: 0; border-radius: 50%; background: var(--bm-bg-hover); color: var(--bm-text-secondary); }
.bp-side-voice-x:hover { background: color-mix(in srgb, var(--bm-text-primary) 12%, transparent); color: var(--bm-text-primary); }
.bp-side-voice-x svg { width: 12px; height: 12px; }
.bp-side-voice-wave { display: block; flex: 1; min-width: 0; height: 22px; overflow: hidden; color: var(--bm-text-secondary); }
@keyframes bpSideVoicePulse { 0%, 100% { opacity: .35; transform: scale(.85); } 50% { opacity: 1; transform: scale(1); } }

.bp-kimi-side-latest { position: absolute; right: 14px; bottom: 84px; z-index: 4; padding: 5px 9px; border: 1px solid var(--bm-border-default); border-radius: 999px; background: var(--bm-bg-card); color: var(--bm-text-secondary); box-shadow: var(--bm-shadow-sm); font-size: 10px; animation: bpKimiSideLatestIn 160ms var(--kimi-ease-out); }
.bp-kimi-side-latest:hover { color: var(--bm-accent-blue); }
@keyframes bpKimiSideLatestIn { from { opacity: 0; transform: translate3d(0, 5px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }

.bp-side-menu { position: fixed; z-index: 80; min-width: 148px; padding: 4px; border: 1px solid var(--bm-border-default); border-radius: 8px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md, 0 14px 40px rgb(0 0 0 / .18)); }
.bp-side-menu button { display: flex; align-items: center; justify-content: space-between; gap: 18px; width: 100%; padding: 6px 8px; border: 0; border-radius: 5px; background: transparent; color: var(--bm-text-primary); font-size: 12px; text-align: left; }
.bp-side-menu button:hover { background: var(--bm-bg-hover); }
.bp-side-menu button:disabled { color: var(--bm-text-muted); }
.bp-side-menu button span { margin-left: auto; color: var(--bm-text-muted); font: 9.5px var(--bm-font-data); }

.bp-side-bubble { position: fixed; z-index: 70; display: flex; gap: 2px; padding: 4px; border: 1px solid color-mix(in srgb, var(--bm-text-primary) 9%, transparent); border-radius: 12px; background: color-mix(in srgb, var(--bm-bg-card) 96%, transparent); box-shadow: 0 10px 26px rgb(0 0 0 / .16), 0 2px 6px rgb(0 0 0 / .05); backdrop-filter: blur(18px) saturate(1.3); transform: translate(-50%, -100%); animation: bpCmenuIn 120ms cubic-bezier(.22, 1, .36, 1); }
.bp-side-bubble button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: var(--bm-text-primary); font: 500 12.5px var(--bm-font-ui); white-space: nowrap; }
.bp-side-bubble button:hover { background: var(--bm-bg-hover); }
.bp-side-bubble button svg { width: 14px; height: 14px; color: var(--bm-text-muted); }

.bp-kimi-side button:active:not(:disabled) { scale: .97; }
@media (prefers-reduced-motion: reduce) { .bp-kimi-side, .bp-kimi-side-head .bp-kimi-side-run i, .bp-kimi-side-latest, .bp-side-bubble, .bp-side-voice-dot.is-busy { animation: none; } .bp-side-voice-track i { transition: none; } .bp-kimi-side button:active:not(:disabled) { scale: none; } .bp-kimi-side-msg.is-assistant.is-streaming .bp-kimi-side-markdown > :last-child::after, .bp-side-tool-state .st-run i, .bp-side-row.is-running .bp-side-row-main, .bp-side-row.is-running .bp-side-row-icon { animation: none; } .bp-side-tool-state > span { transition: none; } .bp-side-row::details-content, .bp-side-tool::details-content, .bp-side-compaction::details-content, .bp-side-filechanges::details-content { transition: none; } }
</style>
