<script>
const chatScrollPositions = new Map()
const chatViewedSessions = new Set()
</script>

<script setup>
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, reactive, ref, watch } from 'vue'
import { errorMessage, openExternal, openLocalPath, writeClipboard } from '../host/env'
import { kimiApi as api } from '../host/kimi-api'
import { useKimiLiveStore } from '../stores/kimi-live-store'
import { renderChatMarkdown } from '../utils/chat-markdown.mjs'
import { buildChatTranscript, isBlankContent, mergeChatMessages, selectChatRange, selectMessageWindow } from '../utils/chat-transcript.mjs'
import { htmlToMarkdown } from '../utils/chat-copy.mjs'
import { parseCommentSegments } from '../utils/chat-comment.mjs'
import { splitSkillTokens } from '../utils/slash-skill.mjs'
import KimiStatusBadge from '../components/kimi/KimiStatusBadge.vue'
import KimiCommentChip from '../components/kimi/KimiCommentChip.vue'
import OpenCodeSettingsDialog from '../components/kimi/OpenCodeSettingsDialog.vue'
import KimiComposer from '../components/kimi/KimiComposer.vue'
import KimiInteractionCards from '../components/kimi/KimiInteractionCards.vue'
import KimiWorkingIndicator from '../components/kimi/KimiWorkingIndicator.vue'
import KimiStatusText from '../components/kimi/KimiStatusText.vue'
import KimiSideChat from '../components/kimi/KimiSideChat.vue'
import ChatEmojiPicker from '../components/kimi/ChatEmojiPicker.vue'
import { parseWechatEmoji, wechatEmojiSrc } from '../utils/wechat-emoji.mjs'
import 'katex/dist/katex.min.css'

defineOptions({ name: 'AiChatView' })
const projectId = 0
const kimi = useKimiLiveStore()
const sessions = ref([])
const selectedId = ref('')
const selected = ref(null)
const loading = ref(false)
const detailLoading = ref(false)
const scanning = ref(false)
const NOTICE_TTL = 9000
const noticeText = ref('')
let noticeTimer = null
// 顶部横幅只放瞬时提示：显示 N 秒后自动消失，新一轮开始或切换会话也会清空。
// 真正需要用户处理的“本轮失败”走对话内的错误卡（errorCard），那里有继续/关闭。
const notice = computed({
  get: () => noticeText.value,
  set: value => {
    clearTimeout(noticeTimer)
    noticeTimer = null
    const text = value == null ? '' : String(value)
    noticeText.value = text
    if (!text) return
    noticeTimer = setTimeout(() => {
      noticeTimer = null
      if (noticeText.value === text) noticeText.value = ''
    }, NOTICE_TTL)
  }
})
const kimiSettingsOpen = ref(false)
const kimiSettingsTab = ref('account')
const query = ref('')
const searchOpen = ref(false)
const searchInput = ref(null)
const statusFilter = ref('active')
const projectRoot = ref('')
const thread = ref(null)
const transcriptRef = ref(null)
const composerRef = ref(null)
const showLatest = ref(false)
const threadScrolled = ref(false)
const expandedUsers = ref({})
const brokenImages = ref({})
const imagePreview = ref(null)
const imageMenu = ref({ visible: false, x: 0, y: 0, image: null })
const copiedKey = ref('')
const endTimeLabel = computed(() => {
  const last = [...transcript.value].reverse().find(item => item.message)
  const value = Number(last?.message?.created_at || last?.message?.metadata?.startedAt)
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const time = `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) return time
  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`
  return date.getFullYear() === now.getFullYear() ? `${monthDay} ${time}` : `${date.getFullYear()}年${monthDay} ${time}`
})
const selectedIds = ref([])
const selectionAnchorId = ref('')
const sessionMenu = ref({ visible: false, session: null, targets: [] })
const threadMenu = ref({ visible: false, x: 0, y: 0, hasSelection: false, selectionText: '', selectionMd: '', hasMessage: false, hasCode: false })
const selectionBubble = ref({ visible: false, x: 0, y: 0, text: '' })
const menuPopover = ref(null)
const renameDialog = ref(null)
const renameInput = ref(null)
const renameDraft = ref('')
const renameTarget = ref(null)
const renameError = ref('')
const renamePending = ref(false)
const mutatingId = ref('')
const toast = ref('')
let toastTimer = null
let imageNoticeTimer = null
let menuTrigger = null
let threadMenuArticle = null
let threadMenuCode = ''
let searchTimer = null
let copyTimer = null
let loadToken = 0
let sessionToken = 0
let scrollFrame = null
let jumpFrame = 0
let restoreSerial = 0
let stickBottom = false
let threadResizeObserver = null
let switchTimer = null
let listTimer = null
const scrollPositions = chatScrollPositions
const viewedSessions = chatViewedSessions

const draftMode = ref(false)
const pendingSessionApiId = ref('')
const draftOwnerId = 'bongmaster:ai'
const draftSnapshot = ref(null)
const settling = ref(false)
let settleTimer = null
let settleQueued = false
const createdRefreshTimers = []
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
watch(
  () => [
    kimi.draft.owner,
    kimi.draft.active,
    kimi.draft.cwd,
    kimi.draft.model,
    kimi.draft.thinking,
    kimi.draft.permissionMode,
    kimi.draft.planMode,
    kimi.draft.swarmMode,
    Array.isArray(kimi.draft.roots) ? kimi.draft.roots.join('\n') : ''
  ],
  () => {
    if (!draftMode.value) return
    if (kimi.draft.active && kimi.draft.owner === draftOwnerId) {
      draftSnapshot.value = {
        cwd: kimi.draft.cwd,
        roots: Array.isArray(kimi.draft.roots) ? [...kimi.draft.roots] : [],
        model: kimi.draft.model,
        thinking: kimi.draft.thinking,
        permissionMode: kimi.draft.permissionMode,
        planMode: kimi.draft.planMode,
        swarmMode: kimi.draft.swarmMode
      }
    }
  },
  { immediate: true }
)
async function ensureDraftOwned() {
  if (!draftMode.value) return true
  if (kimi.draft.active && kimi.draft.owner === draftOwnerId) return true
  const snap = draftSnapshot.value || {}
  const cwd = String(snap.cwd || kimi.draft.cwd || projectRoot.value || sessions.value.find(item => item.cwd)?.cwd || '')
  if (!cwd) {
    draftMode.value = false
    return false
  }
  await kimi.startDraft({
    cwd,
    roots: snap.roots?.length ? snap.roots : (projectRoot.value ? [projectRoot.value] : [cwd]),
    model: snap.model || undefined,
    thinking: snap.thinking !== undefined ? snap.thinking : undefined,
    permissionMode: snap.permissionMode || undefined,
    planMode: Boolean(snap.planMode),
    swarmMode: Boolean(snap.swarmMode),
    owner: draftOwnerId
  })
  return true
}
const composerExpanded = ref(false)
const openGroups = reactive({})
function isGroupOpen(item) {
  return Boolean(item && openGroups[item.key])
}
function onGroupToggle(item, event) {
  if (!item) return
  const open = Boolean(event?.target?.open)
  if (open) openGroups[item.key] = true
  else delete openGroups[item.key]
  kimi.setGroupOpen?.('main', item.key, open)
}
watch(selectedId, () => {
  for (const key of Object.keys(openGroups)) delete openGroups[key]
  kimi.clearGroupOpen?.('main')
  messageWindow.value = MESSAGE_WINDOW
})
const continueBusy = ref(false)
const viewActive = ref(true)
const CHAT_ZOOM_KEY = 'bongmaster:chat-zoom'
const clampChatZoom = value => Math.min(2.5, Math.max(0.75, Math.round(value * 100) / 100))
const chatZoom = ref((() => {
  const saved = Number(localStorage.getItem(CHAT_ZOOM_KEY))
  return Number.isFinite(saved) && saved > 0 ? clampChatZoom(saved) : 1
})())
function setChatZoom(value) {
  chatZoom.value = clampChatZoom(value)
  try { localStorage.setItem(CHAT_ZOOM_KEY, String(chatZoom.value)) } catch { /* 无法持久化时仍当前会话生效 */ }
}
function adjustChatZoom(delta) { setChatZoom(chatZoom.value + delta) }
function resetChatZoom() { setChatZoom(1) }
function onChatZoomWheel(event) {
  if (!(event.ctrlKey || event.metaKey)) return
  event.preventDefault()
  if (event.deltaY) adjustChatZoom(event.deltaY > 0 ? -0.05 : 0.05)
}
function onChatZoomKey(event) {
  if (!viewActive.value) return
  if (!(event.metaKey || event.ctrlKey) || event.altKey) return
  if (event.key === '0') { event.preventDefault(); resetChatZoom() }
  else if (event.key === '=' || event.key === '+') { event.preventDefault(); adjustChatZoom(0.1) }
  else if (event.key === '-') { event.preventDefault(); adjustChatZoom(-0.1) }
}
const forkDialog = ref(null)
const forkInput = ref(null)
const forkDraft = ref('')
const forkTarget = ref(null)
const forkPending = ref(false)
const forkError = ref('')
const deleteDialog = ref(null)
const deleteTarget = ref(null)
const deletePending = ref(false)
const deleteError = ref('')
let scanBusy = false
let remoteTimer = null
let remoteListTimer = null
let suppressLatest = false
let offKimiFrame = null

const selectedApiId = computed(() => {
  const value = selected.value
  return value?.source === 'opencode' && value?.agent_kind === 'main' ? String(value.source_session_id || '') : ''
})
const canChat = computed(() => Boolean(selectedApiId.value) && Boolean(kimi.status?.authenticated))
watch(selectedApiId, id => { if (id) kimi.rememberSessionProject?.(id, projectId) }, { immediate: true })
const draftOwned = computed(() => Boolean(kimi.draft.active) && kimi.draft.owner === draftOwnerId)
const draftSpawnedOwned = computed(() => !kimi.draft.active && kimi.draft.owner === draftOwnerId && Boolean(kimi.sessionId))
const draftSessionOwned = computed(() => Boolean(pendingSessionApiId.value) && String(kimi.sessionId || '') === String(pendingSessionApiId.value))
const draftBound = computed(() => draftOwned.value || draftSpawnedOwned.value || draftSessionOwned.value)
const liveSessionMatches = computed(() => draftMode.value ? draftBound.value : (Boolean(selectedApiId.value) && kimi.sessionId === selectedApiId.value))
const busyNow = computed(() => liveSessionMatches.value && kimi.busy)
const liveMessages = computed(() => {
  if (draftMode.value) {
    if (!draftBound.value) return []
  } else if (!selectedApiId.value || kimi.sessionId !== selectedApiId.value) return []
  return kimi.messages.map((message, index) => ({
    ...message,
    seq: 1000000 + index,
    metadata: {
      ...message.metadata,
      images: (message.metadata?.images || []).map(image => ({
        ...image,
        src: kimi.mediaUrlFor(image.fileId, image.name)
      }))
    }
  }))
})
const visiblePending = computed(() => {
  const activeApiId = draftMode.value ? (draftBound.value ? kimi.sessionId : '') : selectedApiId.value
  if (!draftMode.value && !activeApiId) return []
  const historyUsers = (selected.value?.messages || []).filter(message => message.role === 'user')
  const liveUsers = kimi.messages.filter(message => message.role === 'user')
  const seenUsers = [...historyUsers, ...liveUsers]
  return (kimi.pending || []).filter(item => {
    if (item.sessionId && activeApiId && item.sessionId !== activeApiId) return false
    if (item.sessionId && !activeApiId) return false
    return !seenUsers.some(message => {
      if ((message.metadata?.promptIds || []).includes(item.promptId)) return true
      const same = String(message.content || '').trim() === item.text
      return same && (!message.created_at || message.created_at >= item.at - 1500)
    })
  })
})
const pendingMessages = computed(() => visiblePending.value.map((item, index) => {
  const attachments = (item.attachments || []).map(attachment => ({
    name: String(attachment.name || '附件'),
    fileId: String(attachment.fileId || attachment.file_id || ''),
    kind: String(attachment.kind || 'file'),
    mediaType: String(attachment.mediaType || attachment.media_type || '')
  }))
  const skills = (Array.isArray(item.skills) ? item.skills : []).map(skill => {
    const name = String(typeof skill === 'string' ? skill : skill?.name || skill?.id || '').trim()
    return name ? { id: name, name } : null
  }).filter(Boolean)
  return {
    seq: 2000000 + index,
    role: 'user',
    content: item.text,
    created_at: item.at,
    metadata: {
      pending: true,
      submitStatus: item.status || 'submitting',
      steered: Boolean(item.steer),
      steerPhase: item.steer ? (item.steerPhase || 'sending') : undefined,
      images: attachments.filter(attachment => attachment.kind === 'image').map(attachment => ({ ...attachment, src: '' })),
      attachments,
      skills
    }
  }
}))
const MESSAGE_WINDOW = 24
const messageWindow = ref(MESSAGE_WINDOW)
function dedupeUserMessages(messages) {
  const rows = []
  const seen = new Map()
  for (const message of messages) {
    if (message?.role !== 'user') { rows.push(message); continue }
    const content = String(message.content || '').trim()
    const at = Number(message.created_at) || 0
    const origin = message._chatOrigin || ''
    const previous = seen.get(content)
    let duplicate = false
    if (previous && previous.origin !== origin) {
      if (!at || previous.noTime) duplicate = true
      else duplicate = previous.times.some(time => Math.abs(at - time) < 5000)
    }
    if (duplicate) continue
    rows.push(message)
    if (!previous) seen.set(content, { origin, times: at ? [at] : [], noTime: !at })
    else if (at) previous.times.push(at)
    else previous.noTime = true
  }
  return rows
}
const displayMessages = computed(() => dedupeUserMessages([
  ...mergeChatMessages([], liveMessages.value.map(message => ({ ...message, _chatOrigin: 'live' }))),
  ...pendingMessages.value.map(message => ({ ...message, _chatOrigin: 'pending' }))
]).filter(message => !(['assistant', 'reasoning'].includes(message.role) && isBlankContent(message.content))))
const windowed = computed(() => {
  const liveCount = liveMessages.value.length + pendingMessages.value.length
  return selectMessageWindow(displayMessages.value, { budget: messageWindow.value, pinned: liveCount })
})
const windowedMessages = computed(() => windowed.value.messages)
const hiddenMessageCount = computed(() => windowed.value.hiddenCount)
const transcript = computed(() => buildChatTranscript(windowedMessages.value))
// 只有“最后一条是助手消息且正在运行”时才在文字末尾画光标；停在工具行上时不画。
const streamingKey = computed(() => {
  if (!busyNow.value) return ''
  const list = transcript.value
  const last = list[list.length - 1]
  if (last?.type !== 'assistant') return ''
  const lastUser = list.findLastIndex(item => item.type === 'user')
  return lastUser !== -1 && list.length - 1 > lastUser ? last.key : ''
})
function transcriptHasAssistantContent(item) {
  if (!item) return false
  if (item.type === 'assistant') return !isBlankContent(item.message?.content)
  if (item.type === 'reasoning-group' || item.type === 'commentary-group' || item.type === 'activity') return (item.items || []).length > 0
  return false
}
const steerReceipts = computed(() => {
  const receipts = new Map()
  let assistantAfter = false
  const items = transcript.value
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index]
    if (item.type === 'user') {
      const metadata = item.message?.metadata || {}
      if (!metadata.steered) continue
      const phase = metadata.steerPhase || 'sending'
      if (phase !== 'injected') receipts.set(item.key, { phase, label: '未读', tip: '等待前序步骤收尾' })
      else if (assistantAfter) receipts.set(item.key, { phase: 'read', label: '已读', tip: '模型已继续处理' })
      else receipts.set(item.key, { phase: 'injected', label: '未读', tip: '已插入，等待模型处理' })
    } else if (transcriptHasAssistantContent(item)) {
      assistantAfter = true
    }
  }
  return receipts
})
const queuedPromptIds = computed(() => new Set((kimi.prompts?.queued || []).map(item => String(item?.prompt_id || '')).filter(Boolean)))
function isQueuedUserMessage(message) {
  if (!message || message.role !== 'user') return false
  const metadata = message.metadata || {}
  if (metadata.steered) return false
  if (metadata.pending) return metadata.submitStatus === 'queued'
  const ids = Array.isArray(metadata.promptIds) ? metadata.promptIds : []
  return ids.some(id => queuedPromptIds.value.has(String(id)))
}
function pendingStatusLabel(message) {
  const metadata = message?.metadata || {}
  if (metadata.steered) return ''
  if (metadata.pending) return metadata.submitStatus === 'queued' ? '排队中…' : '提交中…'
  return isQueuedUserMessage(message) ? '排队中…' : ''
}
function messageHasAssistantContent(message) {
  if (!message) return false
  if (!['assistant', 'reasoning', 'tool', 'tool_result'].includes(message.role)) return false
  if (message.role === 'tool' || message.role === 'tool_result') return true
  return !isBlankContent(message.content)
}
const chatStatusSeed = computed(() => selected.value?.id || kimi.sessionId || 'draft')
const workingLabel = computed(() => {
  if (kimi.compacting) return '正在压缩上下文…'
  const list = displayMessages.value
  let assistantAfterSteer = false
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const message = list[index]
    if (message.role === 'user') {
      const metadata = message.metadata || {}
      if (!metadata.steered) {
        if (isQueuedUserMessage(message)) continue
        break
      }
      const phase = metadata.steerPhase || 'sending'
      if (phase === 'sending') return '正在发送引导消息…'
      if (phase === 'accepted') return '正在等待上一个步骤完成，完成后立即插入'
      if (phase === 'injected' && !assistantAfterSteer) return '已插入，正在继续处理'
      break
    }
    if (messageHasAssistantContent(message)) assistantAfterSteer = true
  }
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const message = list[index]
    if (message.role === 'user') {
      if (isQueuedUserMessage(message)) continue
      break
    }
    if (messageHasAssistantContent(message)) return '工作中…'
  }
  return '请求中…'
})
const FILE_CHANGE_TOOLS = new Set(['Write', 'write_file', 'write', 'Edit', 'edit_file', 'MultiEdit', 'apply_patch', 'patch', 'str_replace', 'edit'])
function countTextLines(value) {
  const text = String(value ?? '')
  return text ? text.split('\n').length : 0
}
function patchStats(patch) {
  let additions = 0
  let deletions = 0
  for (const line of String(patch || '').split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++')) additions += 1
    else if (line.startsWith('-') && !line.startsWith('---')) deletions += 1
  }
  return { additions, deletions }
}
function toolChangeStats(tool) {
  let args = {}
  try { args = JSON.parse(tool.content || '{}') } catch { args = {} }
  const name = String(tool.tool_name || '')
  if (name === 'apply_patch' || name === 'patch') return patchStats(args.patch || args.diff || args.input || args.content)
  if (name === 'MultiEdit') {
    let additions = 0
    let deletions = 0
    for (const edit of Array.isArray(args.edits) ? args.edits : []) {
      additions += countTextLines(edit.new_string)
      deletions += countTextLines(edit.old_string)
    }
    return { additions, deletions }
  }
  if (name === 'Edit' || name === 'edit_file' || name === 'str_replace' || name === 'edit') {
    return {
      additions: countTextLines(args.new_string || args.new_str || args.newString),
      deletions: countTextLines(args.old_string || args.old_str || args.oldString)
    }
  }
  return { additions: countTextLines(args.content || args.file_text), deletions: 0 }
}
function toolFilePath(tool) {
  if (tool.metadata?.display?.path) return String(tool.metadata.display.path)
  let args = {}
  try { args = JSON.parse(tool.content || '{}') } catch { args = {} }
  return String(args.path || args.file_path || '').trim()
}
function summarizeFileChanges(items) {
  const files = new Map()
  for (const tool of items || []) {
    if (tool.role !== 'tool') continue
    if (tool.metadata?.status === 'error') continue
    if (!FILE_CHANGE_TOOLS.has(String(tool.tool_name || ''))) continue
    const path = toolFilePath(tool)
    if (!path) continue
    const stat = toolChangeStats(tool)
    const entry = files.get(path) || { path, name: path.split('/').pop() || path, dir: path.split('/').slice(-2, -1)[0] || '', additions: 0, deletions: 0 }
    entry.additions += stat.additions
    entry.deletions += stat.deletions
    files.set(path, entry)
  }
  return [...files.values()]
}
const fileChangesByItem = computed(() => {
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
const errorCard = computed(() => {
  const notice = kimi.errorNotice
  if (!notice || !liveSessionMatches.value) return null
  const meta = [notice.code, notice.status ? `HTTP ${notice.status}` : '', notice.requestId].filter(Boolean).join(' · ')
  return {
    title: notice.title || 'OpenCode 运行出错',
    detail: notice.detail || kimi.error || '',
    meta
  }
})
const showErrorCard = computed(() => Boolean(errorCard.value) && transcript.value[transcript.value.length - 1]?.type !== 'error')
const dismissedErrors = reactive({})
const dismissedNotice = ref(false)
watch(() => kimi.errorNotice, () => { dismissedNotice.value = false })
function errorKeyOf(item) {
  const turnId = String(item.message?.metadata?.turnId || '')
  return `${selectedId.value}:${turnId || item.key}`
}
function isErrorDismissed(item) {
  return Boolean(dismissedErrors[errorKeyOf(item)])
}
const lastUserSeq = computed(() => {
  const rows = transcript.value.filter(item => item.type === 'user' && item.message)
  return rows.length ? rows[rows.length - 1].message.seq : -1
})
const jumpMarks = computed(() => transcript.value
  .filter(item => item.type === 'user' && item.message)
  .map(item => ({
    seq: item.message.seq,
    label: String(item.message.content || userSkills(item.message)[0]?.name || userFileAttachments(item.message)[0]?.name || '附件消息').replace(/\s+/g, ' ').slice(0, 60)
  })))
const activeJumpSeq = ref(0)
const jumpPanelOpen = ref(false)
const jumpPanelRef = ref(null)
const jumpHoverIndex = ref(-1)
const jumpHoverSeq = ref(0)
let jumpCloseTimer = 0
const jumpFocusIndex = computed(() => {
  if (jumpHoverSeq.value) {
    const index = jumpMarks.value.findIndex(mark => mark.seq === jumpHoverSeq.value)
    if (index >= 0) return index
  }
  return jumpHoverIndex.value
})
function jumpBarStyle(index) {
  const focus = jumpFocusIndex.value
  if (focus < 0) return undefined
  const distance = Math.abs(index - focus)
  if (distance > 3) return undefined
  return { width: `${[22, 18, 15, 13][distance]}px` }
}
function scrollJumpItemIntoView(index) {
  const panel = jumpPanelRef.value
  if (!panel || index < 0) return
  const item = panel.querySelectorAll('.bp-chat-jump-item')[index]
  if (!item) return
  const top = item.offsetTop
  const bottom = top + item.offsetHeight
  if (top < panel.scrollTop + 6) panel.scrollTop = Math.max(0, top - 8)
  else if (bottom > panel.scrollTop + panel.clientHeight - 6) panel.scrollTop = bottom - panel.clientHeight + 8
}
function openJumpPanel() {
  clearTimeout(jumpCloseTimer)
  if (jumpPanelOpen.value) return
  jumpPanelOpen.value = true
  nextTick(() => {
    const active = jumpMarks.value.findIndex(mark => mark.seq === activeJumpSeq.value)
    scrollJumpItemIntoView(active >= 0 ? active : 0)
  })
}
watch(jumpFocusIndex, index => {
  if (!jumpPanelOpen.value || index < 0) return
  nextTick(() => scrollJumpItemIntoView(index))
})
function scheduleCloseJumpPanel() {
  clearTimeout(jumpCloseTimer)
  jumpCloseTimer = window.setTimeout(() => {
    jumpPanelOpen.value = false
    jumpHoverIndex.value = -1
    jumpHoverSeq.value = 0
  }, 160)
}
const transcriptSwitch = ref(false)
const listSwitch = ref(false)
const listSwitchFrom = ref('right')
const threadSwitchFrom = ref('right')
const tabIndex = computed(() => statusFilter.value === 'done' ? 1 : 0)
const selectedDescription = computed(() => [selected.value?.model, selected.value?.cwd].filter(Boolean).join('\n'))
const selectedCwdShort = computed(() => {
  const raw = draftMode.value ? kimi.draft.cwd : (selected.value?.cwd || '')
  if (!raw) return '本地会话'
  return String(raw).replace(/^\/Users\/[^/]+/, '~')
})
const groupedSessions = computed(() => {
  const root = String(projectRoot.value || '').replace(/\/+$/, '')
  const visible = sessions.value.filter(item => {
    if (Boolean(item.is_archived) !== (statusFilter.value === 'done')) return false
    if (!root) return false
    const cwd = String(item.cwd || '').replace(/\/+$/, '')
    return cwd === root || cwd.startsWith(`${root}/`)
  })
  const sort = (a, b) => Number(b.is_pinned || 0) - Number(a.is_pinned || 0)
    || Number(b.updated_at || 0) - Number(a.updated_at || 0)
  return visible.sort(sort).map(item => ({ ...item, children: [] }))
})
const flattenedSessions = computed(() => groupedSessions.value)

function formatTime(value) {
  if (!value) return ''
  const date = new Date(Number(value))
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
function formatRelative(value) {
  if (!value) return '—'
  const time = Number(value)
  const difference = Math.max(0, Date.now() - time)
  if (difference < 60000) return '刚刚'
  if (difference < 3600000) return `${Math.floor(difference / 60000)}m`
  if (difference < 86400000) return `${Math.floor(difference / 3600000)}h`
  if (difference < 2592000000) return `${Math.floor(difference / 86400000)}d`
  const date = new Date(time)
  return Number.isNaN(date.getTime()) ? '—' : `${date.getMonth() + 1}/${date.getDate()}`
}
function formatDuration(value) {
  const milliseconds = Number(value) || 0
  if (milliseconds <= 0) return ''
  const seconds = Math.max(1, Math.round(milliseconds / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m${seconds % 60 ? `${seconds % 60}s` : ''}`
  return `${Math.floor(minutes / 60)}h${minutes % 60 ? `${minutes % 60}m` : ''}`
}
function parentTitle() {
  return ''
}
function toggleChildren() {
  return
}
function firstSession() {
  return groupedSessions.value.find(item => item.agent_kind !== 'sub') || groupedSessions.value[0] || null
}
function visibleSessionIds() {
  return new Set(groupedSessions.value.map(item => item.id))
}
function userFileAttachments(message) {
  const attachments = Array.isArray(message?.metadata?.attachments) ? message.metadata.attachments : []
  return attachments.filter(attachment => String(attachment?.kind || 'file') !== 'image')
}
function userSkills(message) {
  const skills = Array.isArray(message?.metadata?.skills) ? message.metadata.skills : []
  return skills.map(skill => {
    const name = String(typeof skill === 'string' ? skill : skill?.name || skill?.id || '').trim()
    return name ? { id: String(skill?.id || name), name } : null
  }).filter(Boolean)
}
const userSegmentCache = new Map()
function userMessageParts(message) {
  const content = String(message?.content || '')
  const skills = userSkills(message)
  const key = `${content}\u0000${skills.map(skill => skill.name).join('\u0001')}`
  const cached = userSegmentCache.get(key)
  if (cached) return cached
  let base = []
  if (content) base = content.includes('评论') ? parseCommentSegments(content) : [{ type: 'text', text: content }]
  const segments = []
  const matched = new Set()
  for (const segment of base) {
    if (segment.type !== 'text' || !skills.length) { segments.push(segment); continue }
    const split = splitSkillTokens(segment.text, skills)
    for (const piece of split.segments) {
      if (piece.type === 'skill') matched.add(piece.skill.name.toLowerCase())
      segments.push(piece)
    }
  }
  const parts = { segments, trailingSkills: skills.filter(skill => !matched.has(skill.name.toLowerCase())) }
  if (userSegmentCache.size > 400) userSegmentCache.clear()
  userSegmentCache.set(key, parts)
  return parts
}
function userMessageSegments(message) {
  return userMessageParts(message).segments
}
function userTrailingSkills(message) {
  return userMessageParts(message).trailingSkills
}
function isLongUser(message) {
  const content = String(message?.content || '')
  if (content.includes('评论')) {
    const segments = userMessageSegments(message)
    if (segments.some(segment => segment.type === 'comment')) {
      return segments.reduce((sum, segment) => sum + (segment.type === 'comment' ? segment.comment.length + 40 : segment.text?.length || 0), 0) > 360
    }
  }
  return content.length > 360 || content.split('\n').length > 7
}
function toggleUser(seq) {
  expandedUsers.value = { ...expandedUsers.value, [seq]: !expandedUsers.value[seq] }
}
function imageKey(message, index) {
  return `${message.seq}:${index}`
}
function markImageBroken(message, index) {
  brokenImages.value = { ...brokenImages.value, [imageKey(message, index)]: true }
}
function fileUrlPath(src) {
  try {
    const url = new URL(String(src || ''))
    return url.protocol === 'file:' ? decodeURIComponent(url.pathname) : ''
  } catch { return '' }
}
function openImagePreview(image) {
  if (!image?.src) return
  imageMenu.value.visible = false
  imagePreview.value = image
}
function closeImagePreview() {
  imagePreview.value = null
}
function openImageMenu(event, image) {
  if (!image?.src) return
  imageMenu.value = {
    visible: true,
    x: Math.max(8, Math.min(event.clientX, window.innerWidth - 232)),
    y: Math.max(8, Math.min(event.clientY, window.innerHeight - 112)),
    image
  }
  event.preventDefault()
}
function closeImageMenu() {
  imageMenu.value.visible = false
}
function imageNotice(text) {
  notice.value = text
  clearTimeout(imageNoticeTimer)
  imageNoticeTimer = setTimeout(() => { if (notice.value === text) notice.value = '' }, 1200)
}
async function copyImage(image) {
  const src = image?.src || ''
  const filePath = fileUrlPath(src)
  closeImageMenu()
  try {
    if (filePath) await api.copyImageFile(filePath)
    else {
      const blob = await fetch(src).then(response => response.blob())
      await navigator.clipboard.write([new ClipboardItem({ [blob.type || 'image/png']: blob })])
    }
    imageNotice('图片已复制')
  } catch (failure) {
    notice.value = errorMessage(failure)
  }
}
async function saveImage(image) {
  const src = image?.src || ''
  const filePath = fileUrlPath(src)
  closeImageMenu()
  try {
    if (filePath) {
      const result = await api.saveImageFile(filePath, image.name || 'image')
      if (result?.canceled) return
      imageNotice('图片已保存')
      return
    }
    const link = document.createElement('a')
    link.href = src
    link.download = image.name || 'image'
    link.click()
  } catch (failure) {
    notice.value = errorMessage(failure)
  }
}
function toolTitle(message) {
  if (message.role === 'tool_result') return '工具输出'
  const name = message.tool_name || '工具'
  return {
    Bash: '运行',
    exec: '运行',
    exec_command: '运行',
    shell: '运行',
    Read: '读取',
    read_file: '读取',
    view_image: '查看',
    Edit: '编辑',
    Write: '写入',
    MultiEdit: '批量编辑',
    apply_patch: '修改',
    patch: '修改',
    Grep: '搜索',
    Glob: '查找',
    web_search: '搜索',
    update_plan: '待办',
    Agent: '代理',
    spawn_agent: '子代理',
    TodoList: '当前进度'
  }[name] || name
}
function toolSubtitle(message) {
  const display = message.metadata?.display || {}
  if (display.command) return String(display.command)
  if (display.path) return String(display.path)
  const todos = todoItemsOf(message)
  if (todos.length) {
    const done = todos.filter(item => ['done', 'completed'].includes(String(item.status || ''))).length
    return `${todos.length} 项 · ${done} 完成`
  }
  let args = {}
  try { args = JSON.parse(message.content || '{}') } catch { args = {} }
  const known = String(args.command || args.file_path || args.filePath || args.path || args.pattern || args.query || args.url || args.name || args.description || '').trim()
  if (known) return known
  const firstLine = String(message.content || '').split('\n').map(line => line.trim()).find(line => line && line !== '{' && line !== '}') || ''
  return firstLine.length > 96 ? `${firstLine.slice(0, 96)}…` : firstLine
}
function todoItemsOf(message) {
  const display = message?.metadata?.display
  if (display && display.kind === 'todo_list' && Array.isArray(display.items)) return display.items
  let args = {}
  try { args = JSON.parse(message?.content || '{}') } catch { args = {} }
  for (const key of ['todos', 'items', 'plan']) {
    if (Array.isArray(args[key]) && args[key].length && typeof args[key][0] === 'object') return args[key]
  }
  return []
}

function toolResult(message) {
  if (message.role === 'tool_result') return message.content
  return message.metadata?.result || ''
}
function toolIcon(message) {
  const name = String(message.tool_name || '')
  if (['Bash', 'exec', 'exec_command', 'shell', 'local_shell'].includes(name)) return 'bash'
  if (['Read', 'read_file', 'view_image'].includes(name)) return 'read'
  if (['Edit', 'Write', 'MultiEdit', 'apply_patch', 'patch'].includes(name)) return 'edit'
  if (['Grep', 'Glob', 'web_search', 'search'].includes(name)) return 'search'
  if (['update_plan', 'update_todo', 'TodoWrite'].includes(name)) return 'todo'
  if (['Agent', 'spawn_agent', 'agent'].includes(name)) return 'agent'
  return 'tool'
}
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
  const text = String(summary || '')
  if (text.includes('命令')) return 'bash'
  if (text.includes('编辑') || text.includes('写入')) return 'edit'
  if (text.includes('读取')) return 'read'
  if (text.includes('搜索')) return 'search'
  if (text.includes('代理')) return 'agent'
  return 'tool'
}
function messageTime(message) {
  return formatTime(message.created_at || message.metadata?.startedAt)
}
function compactSummary(message) {
  const before = Number(message.metadata?.tokensBefore) || 0
  const after = Number(message.metadata?.tokensAfter) || 0
  if (!before || !after) return ''
  const format = value => value >= 1000 ? `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(value)
  return `${format(before)} → ${format(after)} tokens · -${format(Math.max(0, before - after))}`
}
function onThreadScroll() {
  if (threadMenu.value.visible) closeThreadMenu()
  hideSelectionBubble()
  if (!thread.value) return
  const remaining = thread.value.scrollHeight - thread.value.scrollTop - thread.value.clientHeight
  const atBottom = remaining <= 24
  const scrollable = thread.value.scrollHeight > thread.value.clientHeight + 2
  showLatest.value = !suppressLatest && scrollable && !atBottom
  threadScrolled.value = thread.value.scrollTop > 6
  if (!suppressLatest) stickBottom = atBottom
  if (selectedId.value) scrollPositions.set(selectedId.value, { top: thread.value.scrollTop, atBottom })
  if (jumpFrame) cancelAnimationFrame(jumpFrame)
  jumpFrame = requestAnimationFrame(updateActiveJump)
}

function canScrollBy(element, deltaY) {
  if (!element) return false
  const max = element.scrollHeight - element.clientHeight
  if (max <= 1) return false
  return deltaY > 0 ? element.scrollTop < max - 1 : element.scrollTop > 0
}

function onThreadWheel(event) {
  if (!event.deltaY || event.ctrlKey) return
  jumpScrollLockUntil = 0
  cancelRestoreThreadPosition()
  const root = thread.value
  if (!root) return
  let node = event.target instanceof Element ? event.target : null
  while (node && node !== root) {
    if (node.scrollHeight > node.clientHeight + 1) {
      const overflowY = window.getComputedStyle(node).overflowY
      if (/(auto|scroll|overlay)/.test(overflowY) && canScrollBy(node, event.deltaY)) return
    }
    node = node.parentElement
  }
  if (!canScrollBy(root, event.deltaY)) event.preventDefault()
}

function updateActiveJump() {
  const element = thread.value
  const marks = jumpMarks.value
  if (!element || !marks.length) return
  if (Date.now() < jumpScrollLockUntil) return
  const zoom = Number(chatZoom.value) || 1
  const top = element.getBoundingClientRect().top
  let current = marks[0].seq
  for (const mark of marks) {
    const target = element.querySelector(`[data-jump-seq="${mark.seq}"]`)
    if (!target) continue
    if ((target.getBoundingClientRect().top - top) / zoom <= 80) current = mark.seq
    else break
  }
  activeJumpSeq.value = current
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

let jumpScrollLockUntil = 0
function jumpToSeq(seq) {
  const element = thread.value
  if (!element) return
  const target = element.querySelector(`[data-jump-seq="${seq}"]`)
  if (!target) return
  const zoom = Number(chatZoom.value) || 1
  const visualOffset = target.getBoundingClientRect().top - element.getBoundingClientRect().top
  const top = visualOffset / zoom + element.scrollTop - 16
  activeJumpSeq.value = seq
  jumpScrollLockUntil = Date.now() + (prefersReducedMotion() ? 0 : 700)
  element.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  if (prefersReducedMotion()) updateActiveJump()
}

const earlierLoading = ref(false)
async function loadEarlierMessages() {
  const element = thread.value
  const before = element ? element.scrollHeight : 0
  if (windowed.value.hiddenCount === 0 && kimi.hasOlderTurns && !earlierLoading.value) {
    earlierLoading.value = true
    try {
      await kimi.loadOlderTurns(20)
    } catch (failure) {
      notice.value = errorMessage(failure)
    } finally {
      earlierLoading.value = false
    }
  }
  messageWindow.value += MESSAGE_WINDOW
  await nextTick()
  if (element) element.scrollTop += element.scrollHeight - before
}

function playTranscriptSwitch(from = 'right') {
  threadSwitchFrom.value = from
  transcriptSwitch.value = false
  requestAnimationFrame(() => {
    transcriptSwitch.value = true
    clearTimeout(switchTimer)
    switchTimer = setTimeout(() => { transcriptSwitch.value = false }, 340)
  })
}

watch(() => transcript.value.length, () => nextTick(updateActiveJump))
function keepThreadPinned() {
  const element = thread.value
  if (!element || !stickBottom || suppressLatest) return
  const target = element.scrollHeight - element.clientHeight
  if (target > 0 && target - element.scrollTop > 1) {
    element.scrollTop = target
    showLatest.value = false
  }
}
function applyThreadPosition(id, options = {}) {
  const element = thread.value
  if (!element || !id || id !== selectedId.value) return
  const saved = !options.bottom && viewedSessions.has(id) ? scrollPositions.get(id) : null
  if (saved && !saved.atBottom) {
    stickBottom = false
    element.scrollTop = Math.min(saved.top, Math.max(0, element.scrollHeight - element.clientHeight))
    onThreadScroll()
    return
  }
  stickBottom = true
  scrollToBottom(false)
}
function cancelRestoreThreadPosition() {
  restoreSerial += 1
}
function restoreThreadPosition(id, options = {}) {
  if (!id) return
  const serial = ++restoreSerial
  const bottom = Boolean(options.bottom)
  const apply = () => {
    if (serial === restoreSerial) applyThreadPosition(id, { bottom })
  }
  nextTick(() => {
    apply()
    viewedSessions.add(id)
    requestAnimationFrame(apply)
    window.setTimeout(apply, 90)
    window.setTimeout(apply, 280)
  })
}
function scrollToBottom(smooth = false) {
  const element = thread.value
  if (!element) return
  stickBottom = true
  const target = element.scrollHeight
  const distance = Math.abs(target - element.scrollTop)
  const useSmooth = smooth && !prefersReducedMotion() && distance < element.clientHeight * 2
  if (useSmooth) {
    suppressLatest = true
    const end = () => {
      suppressLatest = false
      element.removeEventListener('scrollend', end)
      onThreadScroll()
    }
    element.addEventListener('scrollend', end, { once: true })
    setTimeout(() => {
      if (!suppressLatest) return
      suppressLatest = false
      element.removeEventListener('scrollend', end)
      onThreadScroll()
    }, 1200)
  }
  element.scrollTo({ top: target, behavior: useSmooth ? 'smooth' : 'auto' })
  showLatest.value = false
}
async function copyText(text, key) {
  const value = String(text || '')
  if (!value) return false
  const ok = await writeClipboard(value)
  if (!ok) {
    notice.value = '复制失败，请检查剪贴板权限后重试'
    return false
  }
  copiedKey.value = key
  clearTimeout(copyTimer)
  clearTimeout(imageNoticeTimer)
  copyTimer = setTimeout(() => { copiedKey.value = '' }, 1400)
  return true
}
function conversationMarkdown() {
  const lines = [`# ${selected.value?.title || '对话'}`]
  for (const item of transcript.value) {
    if (item.type === 'user' && item.message?.content) lines.push(`\n## 我\n\n${item.message.content}`)
    else if (item.type === 'assistant' && item.message?.content) lines.push(`\n## OpenCode\n\n${item.message.content}`)
    else if (item.type === 'activity' && item.summary) lines.push(`\n> ${item.summary}`)
  }
  return lines.join('\n')
}
async function copyConversation() {
  closeThreadMenu()
  const markdown = conversationMarkdown()
  if (!markdown.trim()) return
  const ok = await copyText(markdown, 'conversation')
  if (ok) showToast('整段对话已复制')
}
function chatAbsolutePath(value) {
  const path = String(value || '').trim()
  if (!path || path.startsWith('/')) return path
  const base = String(selected.value?.cwd || kimi.draft.cwd || '').replace(/\/+$/, '')
  return base ? `${base}/${path.replace(/^\.\//, '')}` : path
}
async function openDeliveredFile(href) {
  const path = chatAbsolutePath(href)
  if (path) openLocalPath(path)
}
async function openFileChange(path) {
  const absolute = chatAbsolutePath(path)
  if (absolute) openLocalPath(absolute)
}
async function openWebPage(href) {
  openExternal(href)
}
function handleThreadClick(event) {
  const target = event.target
  const fileLink = target?.closest?.('[data-chat-file]')
  if (fileLink && thread.value?.contains(fileLink)) {
    event.preventDefault()
    openDeliveredFile(decodeURIComponent(fileLink.getAttribute('data-chat-file') || ''))
    return
  }
  const image = target?.closest?.('img')
  if (image && thread.value?.contains(image)) {
    event.preventDefault()
    openImagePreview({ src: image.currentSrc || image.src, name: image.alt || '图片' })
    return
  }
  const codeButton = target?.closest?.('[data-copy-code]')
  if (codeButton && thread.value?.contains(codeButton)) {
    const code = codeButton.closest('.bp-chat-code')?.querySelector('code')?.textContent || ''
    copyText(code, 'code')
    return
  }
  const anchor = target?.closest?.('a[href]')
  if (!anchor || !thread.value?.contains(anchor)) return
  const href = anchor.getAttribute('href') || ''
  if (!href || href.startsWith('#')) return
  event.preventDefault()
  if (/^https?:/i.test(href)) openWebPage(href)
  else if (/^mailto:/i.test(href)) openExternal(href)
  else openDeliveredFile(href)
}

function selectionMarkdown() {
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

function handleDocumentCopyKey(event) {
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return
  if (String(event.key).toLowerCase() !== 'c') return
  const markdown = selectionMarkdown()
  if (!markdown) return
  event.preventDefault()
  writeClipboard(markdown).catch(() => {})
}

function handleThreadCopy(event) {
  if (event.defaultPrevented) return
  const selection = window.getSelection?.()
  if (!selection || selection.isCollapsed || !selection.rangeCount) return
  if (!thread.value?.contains(selection.anchorNode) || !thread.value?.contains(selection.focusNode)) return
  try {
    const container = document.createElement('div')
    for (let index = 0; index < selection.rangeCount; index += 1) container.appendChild(selection.getRangeAt(index).cloneContents())
    const markdown = htmlToMarkdown(container) || selection.toString()
    if (!markdown) return
    if (event.clipboardData) {
      event.clipboardData.setData('text/plain', markdown)
      event.preventDefault()
    } else {
      writeClipboard(markdown).catch(() => {})
    }
  } catch { /* fall back to the native copy result */ }
}

function hideSelectionBubble() {
  if (selectionBubble.value.visible) selectionBubble.value = { visible: false, x: 0, y: 0, text: '' }
}

function onThreadSelectionChange() {
  const selection = window.getSelection?.()
  if (!selection || selection.isCollapsed || !selection.rangeCount || !thread.value) { hideSelectionBubble(); return }
  if (!thread.value.contains(selection.anchorNode) || !thread.value.contains(selection.focusNode)) { hideSelectionBubble(); return }
  const text = selection.toString().trim()
  if (!text) { hideSelectionBubble(); return }
  const rect = selection.getRangeAt(0).getBoundingClientRect()
  if (!rect || (!rect.width && !rect.height)) { hideSelectionBubble(); return }
  const x = Math.max(90, Math.min(rect.left + rect.width / 2, window.innerWidth - 90))
  const y = Math.max(44, rect.top - 8)
  selectionBubble.value = { visible: true, x, y, text }
}

function useSelectionInComposer(prefix = '', suffix = '') {
  const value = selectionBubble.value.text
  if (!value) return
  const composer = composerRef.value
  if (!composer?.appendText) { notice.value = '当前对话不可输入'; return }
  const quoted = value.split('\n').map(line => `> ${line}`).join('\n')
  composer.appendText(`${prefix}${quoted}${suffix}`)
  window.getSelection()?.removeAllRanges()
  hideSelectionBubble()
}

function addSelectionToChat() { useSelectionInComposer() }
function commentSelection() {
  const value = selectionBubble.value.text
  if (!value) return
  const composer = composerRef.value
  if (!composer?.appendComment) { notice.value = '当前对话不可输入'; return }
  composer.appendComment(value)
  window.getSelection()?.removeAllRanges()
  hideSelectionBubble()
}

function openThreadMenu(event) {
  if (!thread.value) return
  const image = event.target?.closest?.('img')
  if (image && thread.value?.contains(image)) {
    openImageMenu(event, { src: image.currentSrc || image.src, name: image.alt || '图片' })
    return
  }
  const selection = window.getSelection?.()
  const hasSelection = Boolean(selection && !selection.isCollapsed && selection.rangeCount && thread.value.contains(selection.anchorNode) && thread.value.contains(selection.focusNode) && selection.toString().trim())
  const selectionText = hasSelection ? selection.toString().trim() : ''
  const selectionMd = hasSelection ? selectionMarkdown() : ''
  const article = event.target?.closest?.('.bp-chat-msg')
  threadMenuArticle = article && thread.value.contains(article) ? article : null
  threadMenuCode = event.target?.closest?.('.bp-chat-code')?.querySelector('code')?.textContent || ''
  const width = 232
  const height = 208
  threadMenu.value = {
    visible: true,
    x: Math.max(8, Math.min(event.clientX, window.innerWidth - width - 8)),
    y: Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8)),
    hasSelection,
    selectionText,
    selectionMd,
    hasMessage: Boolean(threadMenuArticle?.dataset.key),
    hasCode: Boolean(threadMenuCode)
  }
  event.preventDefault()
}
function closeThreadMenu() {
  if (threadMenu.value.visible) threadMenu.value = { ...threadMenu.value, visible: false }
}
function copySelectedMarkdown() {
  const markdown = threadMenu.value.selectionMd || selectionMarkdown()
  if (!markdown) return
  copyText(markdown, 'thread-menu')
  closeThreadMenu()
}
async function searchSelection() {
  const query = threadMenu.value.selectionText || selectionMarkdown() || selectionBubble.value.text
  const text = String(query || '').trim()
  closeThreadMenu()
  if (!text) return
  openExternal(`https://www.bing.com/search?q=${encodeURIComponent(text)}`)
  hideSelectionBubble()
}
function copyArticleMarkdown() {
  const key = threadMenuArticle?.dataset.key
  const item = key ? transcript.value.find(entry => entry.key === key) : null
  const text = item?.message?.content || threadMenuArticle?.innerText || ''
  copyText(text, 'thread-menu')
  closeThreadMenu()
}
function copyThreadCode() {
  copyText(threadMenuCode, 'thread-menu')
  closeThreadMenu()
}
function selectArticle() {
  if (!threadMenuArticle) return
  const range = document.createRange()
  range.selectNodeContents(threadMenuArticle)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
  closeThreadMenu()
}
function selectThreadText() {
  if (!thread.value) return
  const range = document.createRange()
  range.selectNodeContents(thread.value)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
  closeThreadMenu()
}

function selectedSessionRows() {
  const ids = new Set(selectedIds.value)
  return sessions.value.filter(item => ids.has(item.id))
}
function selectSessionRow(session, event) {
  if (event.shiftKey && selectionAnchorId.value) {
    const rows = flattenedSessions.value.map(item => item.id)
    if (rows.includes(selectionAnchorId.value) && rows.includes(session.id)) {
      event.preventDefault()
      selectedIds.value = selectChatRange(rows, selectionAnchorId.value, session.id)
      return
    }
  }
  selectionAnchorId.value = session.id
  selectedIds.value = [session.id]
  const alreadyOpen = session.id === selectedId.value && selected.value
  openSession(session.id, !(alreadyOpen && Boolean(kimi.messages.length)))
}
function contextSessionRow(session, event, trigger) {
  event.preventDefault()
  if (!selectedIds.value.includes(session.id)) {
    selectionAnchorId.value = session.id
    selectedIds.value = [session.id]
  }
  openSessionMenu(session, event, trigger)
}
function menuTargets() {
  return sessionMenu.value.targets || []
}
function menuTargetCount() {
  return menuTargets().length
}
function menuAllPinned() {
  return menuTargets().length > 0 && menuTargets().every(item => item.is_pinned)
}
function menuAllArchived() {
  return menuTargets().length > 0 && menuTargets().every(item => item.is_archived)
}
const emojiPicker = ref({ open: false, session: null, x: 8, y: 8 })
const emojiSrcCache = new Map()
function sessionEmojiSrc(session) {
  const id = parseWechatEmoji(session?.emoji)
  if (!id) return ''
  if (!emojiSrcCache.has(id)) emojiSrcCache.set(id, wechatEmojiSrc(id))
  return emojiSrcCache.get(id)
}
function openEmojiPicker(session) {
  const rect = menuPopover.value?.getBoundingClientRect()
  closeSessionMenu(false)
  const width = 332
  const height = Math.min(520, window.innerHeight - 16)
  let x = rect ? rect.right + 8 : 16
  if (x + width > window.innerWidth - 8) x = rect ? Math.max(8, rect.left - width - 8) : Math.max(8, window.innerWidth - width - 8)
  const y = Math.max(8, Math.min(rect ? rect.top : 16, window.innerHeight - height - 8))
  emojiPicker.value = { open: true, session, x: Math.round(x), y: Math.round(y) }
}
function closeEmojiPicker() {
  emojiPicker.value = { open: false, session: null, x: 8, y: 8 }
}
function pickEmoji(value) {
  const session = emojiPicker.value.session
  closeEmojiPicker()
  if (!session || !value) return
  updateSessionsState([session], { emoji: value })
}
function removeEmoji() {
  const session = emojiPicker.value.session
  closeEmojiPicker()
  if (!session) return
  updateSessionsState([session], { emoji: '' })
}
async function openSessionMenu(session, event, trigger = null) {
  if (sessionMenu.value.visible && sessionMenu.value.session?.id === session.id) {
    closeSessionMenu()
    return
  }
  if (!selectedIds.value.includes(session.id)) {
    selectionAnchorId.value = session.id
    selectedIds.value = [session.id]
  }
  const contextMenu = event?.type === 'contextmenu'
  menuTrigger = trigger || (contextMenu ? event.currentTarget : null)
  sessionMenu.value = { visible: true, session, targets: selectedSessionRows() }
  await nextTick()
  const menu = menuPopover.value
  if (!menu) return
  if (!menu.matches(':popover-open')) menu.showPopover()
  const margin = 8
  const rect = menuTrigger?.getBoundingClientRect?.()
  let x = contextMenu ? event.clientX : (rect ? rect.right - menu.offsetWidth : margin)
  let y = contextMenu ? event.clientY : (rect ? rect.bottom + 4 : margin)
  x = Math.max(margin, Math.min(x, window.innerWidth - menu.offsetWidth - margin))
  y = Math.max(margin, Math.min(y, window.innerHeight - menu.offsetHeight - margin))
  menu.style.left = `${x}px`
  menu.style.top = `${y}px`
  menu.querySelector('[role="menuitem"]')?.focus({ preventScroll: true })
}
function closeSessionMenu(restoreFocus = true) {
  if (menuPopover.value?.matches(':popover-open')) menuPopover.value.hidePopover()
  sessionMenu.value = { visible: false, session: null, targets: [] }
  if (restoreFocus) menuTrigger?.focus?.({ preventScroll: true })
  menuTrigger = null
}
function onMenuKeydown(event) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  const items = [...(menuPopover.value?.querySelectorAll('[role="menuitem"]:not(:disabled)') || [])]
  if (!items.length) return
  event.preventDefault()
  const current = items.indexOf(document.activeElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length
  items[next].focus()
}
function onDocumentPointerDown(event) {
  if (imageMenu.value.visible && !(event.target instanceof Element && event.target.closest('.bp-image-menu'))) closeImageMenu()
  if (threadMenu.value.visible && !(event.target instanceof Element && event.target.closest('.bp-chat-thread-menu'))) closeThreadMenu()
  if (!sessionMenu.value.visible) return
  if (menuPopover.value?.contains(event.target) || menuTrigger?.contains(event.target)) return
  closeSessionMenu(false)
}
function onDocumentKeydown(event) {
  if (viewActive.value && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
    const key = event.key?.toLowerCase()
    if (key === 'k') {
      event.preventDefault()
      if (searchOpen.value) searchInput.value?.focus()
      else openSearch()
      return
    }
  }
  if (event.key?.toLowerCase() === 'c' && event.ctrlKey && !event.metaKey) {
    const selection = window.getSelection?.()
    if (selection && !selection.isCollapsed && selection.rangeCount && thread.value?.contains(selection.anchorNode) && thread.value?.contains(selection.focusNode)) {
      event.preventDefault()
      copySelectedMarkdown()
      return
    }
  }
  if (event.key !== 'Escape') return
  if (imageMenu.value.visible) closeImageMenu()
  else if (imagePreview.value) closeImagePreview()
  else if (threadMenu.value.visible) closeThreadMenu()
  else if (sessionMenu.value.visible) closeSessionMenu()
}

function playListSwitch(from = 'right') {
  listSwitchFrom.value = from
  listSwitch.value = false
  requestAnimationFrame(() => {
    listSwitch.value = true
    clearTimeout(listTimer)
    listTimer = setTimeout(() => { listSwitch.value = false }, 280)
  })
}

function setStatusFilter(next) {
  if (statusFilter.value === next) return
  playListSwitch(next === 'done' ? 'right' : 'left')
  statusFilter.value = next
  selectedIds.value = []
  selectionAnchorId.value = ''
  closeSessionMenu(false)
}

function openKimiSettings() {
  kimiSettingsOpen.value = true
}

function setChatMode() { return }
function setCodexArchive() { return }

const EMOJI_KEY = 'bongmaster-kimi-emoji'
function emojiMap() {
  try {
    const parsed = JSON.parse(localStorage.getItem(EMOJI_KEY) || '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch { return {} }
}
function saveEmojiMap(map) {
  try { localStorage.setItem(EMOJI_KEY, JSON.stringify(map)) } catch { /* ignore */ }
}

async function updateSessionsState(targets, changes) {
  const rows = targets.filter(Boolean)
  if (!rows.length || mutatingId.value) return
  const emojiOnly = Object.keys(changes).length === 1 && Object.hasOwn(changes, 'emoji')
  if (emojiOnly) {
    const map = emojiMap()
    const updated = new Map()
    for (const row of rows) {
      const value = String(changes.emoji || '')
      updated.set(row.id, value)
      if (value) map[row.id] = value
      else delete map[row.id]
    }
    saveEmojiMap(map)
    sessions.value = sessions.value.map(item => updated.has(item.id) ? { ...item, emoji: updated.get(item.id) } : item)
    if (selected.value && updated.has(selected.value.id)) selected.value = { ...selected.value, emoji: updated.get(selected.value.id) }
    return
  }
  mutatingId.value = rows.length === 1 ? rows[0].id : 'batch'
  notice.value = ''
  try {
    if (Object.hasOwn(changes, 'is_archived')) {
      for (const row of rows) {
        const id = row.source_session_id || row.id
        if (changes.is_archived) await api.archiveSession(id)
        else await api.restoreSession(id)
      }
      statusFilter.value = changes.is_archived ? 'done' : 'active'
    }
    if (Object.hasOwn(changes, 'is_pinned')) {
      const pins = pinnedSet()
      for (const row of rows) {
        if (changes.is_pinned) pins.add(row.id)
        else pins.delete(row.id)
      }
      savePins(pins)
    }
    await loadSessions()
    if (Object.hasOwn(changes, 'is_archived')) await openSession(rows[0].id, true)
    else if (!visibleSessionIds().has(selectedId.value) && firstSession()) await openSession(firstSession().id)
  } catch (failure) {
    notice.value = errorMessage(failure)
  } finally {
    mutatingId.value = ''
  }
}
function toggleSelectedPin() {
  const targets = menuTargets()
  const pinned = !menuAllPinned()
  closeSessionMenu(false)
  updateSessionsState(targets, { is_pinned: pinned })
}
function toggleSelectedArchive() {
  const targets = menuTargets()
  const archived = !menuAllArchived()
  closeSessionMenu(false)
  updateSessionsState(targets, { is_archived: archived })
}
function showToast(message) {
  toast.value = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 2600)
}
async function openRename(session) {
  closeSessionMenu(false)
  renameTarget.value = session
  renameDraft.value = session.title
  renameError.value = ''
  await nextTick()
  if (!renameDialog.value?.open) renameDialog.value?.showModal()
  renameInput.value?.focus()
  renameInput.value?.select()
}
function closeRename() {
  if (renamePending.value) return
  renameDialog.value?.close()
  renameTarget.value = null
  renameError.value = ''
}
async function saveRename() {
  const title = renameDraft.value.trim()
  if (!title) { renameError.value = '标题不能为空'; return }
  if (!renameTarget.value || renamePending.value) return
  renamePending.value = true
  renameError.value = ''
  try {
    const target = renameTarget.value
    await api.updateProfile(target.source_session_id || target.id, { title })
    renameDialog.value?.close()
    if (selected.value?.id === target.id) selected.value = { ...selected.value, title }
    renameTarget.value = null
    await loadSessions()
  } catch (failure) {
    renameError.value = errorMessage(failure)
  } finally {
    renamePending.value = false
  }
}

const PIN_KEY = 'bongmaster-kimi-pins'
function pinnedSet() {
  try { return new Set(JSON.parse(localStorage.getItem(PIN_KEY) || '[]')) } catch { return new Set() }
}
function savePins(ids) {
  try { localStorage.setItem(PIN_KEY, JSON.stringify([...ids].slice(0, 200))) } catch { /* ignore */ }
}
function togglePinSession(session) {
  const pins = pinnedSet()
  if (pins.has(session.id)) pins.delete(session.id)
  else pins.add(session.id)
  savePins(pins)
  sessions.value = sessions.value.map(item => item.id === session.id
    ? { ...item, is_pinned: pins.has(item.id) ? 1 : 0 } : item)
}
function toSessionRow(session) {
  const pins = pinnedSet()
  const emojis = emojiMap()
  const updated = Date.parse(String(session.updated_at || '')) || Number(session.updated_at) || 0
  const created = Date.parse(String(session.created_at || '')) || Number(session.created_at) || 0
  const id = String(session.id || '')
  return {
    id,
    source: 'opencode',
    source_session_id: id,
    title: String(session.title || '未命名对话'),
    emoji: String(emojis[id] || ''),
    cwd: String(session.cwd || session.workspace_root || ''),
    model: String(session.model || ''),
    agent_kind: 'main',
    parent_id: null,
    is_pinned: pins.has(id) ? 1 : 0,
    is_archived: Boolean(session.archived),
    updated_at: updated,
    created_at: created,
    activity: String(session.activity || ''),
    last_turn_outcome: String(session.last_turn_outcome || ''),
    last_prompt: String(session.last_prompt || ''),
  }
}
async function loadSessions({ silent = false, select = true } = {}) {
  const current = ++loadToken
  if (!silent) loading.value = true
  try {
    const rows = (await api.sessions()).map(toSessionRow)
    if (current !== loadToken) return rows
    sessions.value = rows
    const visible = visibleSessionIds()
    selectedIds.value = selectedIds.value.filter(id => visible.has(id))
    if (selectedId.value && !sessions.value.some(item => item.id === selectedId.value)) {
      selectedId.value = ''
      selected.value = null
    }
    if (select && !selectedId.value && !draftMode.value && firstSession()) {
      await openSession(firstSession().id)
    }
    return rows
  } catch (failure) {
    if (current === loadToken) notice.value = errorMessage(failure)
    return []
  } finally {
    if (current === loadToken) loading.value = false
  }
}
async function scanChats(manual = false) {
  if (scanBusy) return
  scanBusy = true
  if (manual) { scanning.value = true; notice.value = '' }
  try {
    await loadSessions({ silent: !manual, select: !selectedId.value && !draftMode.value })
  } finally {
    scanBusy = false
    scanning.value = false
  }
}
async function openSession(id, force = false) {
  if (!id || (!force && id === selectedId.value && selected.value)) return
  if (draftMode.value) {
    draftMode.value = false
    pendingSessionApiId.value = ''
    kimi.stopDraftSession()
  }
  const current = ++sessionToken
  const previousId = selectedId.value
  if (previousId !== id) pendingSessionApiId.value = ''
  selectedId.value = id
  detailLoading.value = true
  notice.value = ''
  showLatest.value = false
  stickBottom = false
  let row = sessions.value.find(item => item.id === id)
  if (!row) {
    try {
      row = toSessionRow(await api.getSession(id))
      sessions.value = [row, ...sessions.value]
    } catch (failure) {
      notice.value = errorMessage(failure)
    }
  }
  selected.value = row || { id, source: 'opencode', source_session_id: id, agent_kind: 'main', title: '未命名对话' }
  if (id !== previousId) {
    const order = sessions.value.map(item => item.id)
    const fromIndex = order.indexOf(previousId)
    const toIndex = order.indexOf(id)
    playTranscriptSwitch(fromIndex >= 0 && toIndex >= 0 && toIndex < fromIndex ? 'left' : 'right')
  }
  try {
    if (kimi.status?.authenticated) {
      await kimi.openSession(id, { hasHistory: true })
      if (current === sessionToken) await kimi.seedTurns({ pageSize: 20 })
    } else {
      await kimi.closeSession()
    }
    await nextTick()
    cancelAnimationFrame(scrollFrame)
    if (current === sessionToken) {
      if (sessionIsRunning(selected.value) || busyNow.value) restoreThreadPosition(id, { bottom: true })
      else restoreThreadPosition(id)
    }
  } catch (failure) {
    if (current === sessionToken) notice.value = errorMessage(failure)
  } finally {
    if (current === sessionToken) detailLoading.value = false
  }
}
function findSessionByApiId(apiId) {
  const target = String(apiId || '')
  return sessions.value.find(item => item.source_session_id === target || item.id === target) || null
}
async function selectByApiId(apiId, retries = 2) {
  let row = findSessionByApiId(apiId)
  for (let attempt = 0; !row && attempt < retries; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 500))
    await loadSessions({ silent: true, select: false })
    row = findSessionByApiId(apiId)
  }
  if (row) await openSession(row.id)
  return row
}
async function refreshWorkspace() {
  try {
    const status = await api.status()
    projectRoot.value = String(status?.chat_root || status?.project_root || '')
  } catch { /* the status badge shows the error */ }
  await loadSessions()
}
async function beginDraft() {
  if (!kimi.status?.authenticated) {
    openKimiSettings('account')
    return
  }
  draftMode.value = true
  pendingSessionApiId.value = ''
  selectedId.value = ''
  selected.value = null
  notice.value = ''
  draftSnapshot.value = null
  await kimi.startDraft({
    cwd: projectRoot.value || '',
    roots: projectRoot.value ? [projectRoot.value] : [],
    owner: draftOwnerId
  })
  await nextTick()
  scrollToBottom(true)
}
function scheduleCreatedSessionRefresh() {
  for (const timer of createdRefreshTimers) clearTimeout(timer)
  createdRefreshTimers.splice(0, createdRefreshTimers.length, ...[250, 1000, 2500].map(wait => setTimeout(() => {
    loadSessions({ silent: true, select: false }).catch(() => {})
  }, wait)))
}
function onComposerSent(result) {
  notice.value = ''
  if ((result?.created || draftMode.value) && result?.sessionId && (draftMode.value || !selectedId.value)) {
    pendingSessionApiId.value = result.sessionId
    scheduleCreatedSessionRefresh()
    scheduleSettle(600)
  }
  if (result?.undo) scheduleSettle(120)
  nextTick(() => scrollToBottom(true))
}
function onComposerError(message, failure) {
  notice.value = message
  if (failure?.createdSessionId) {
    pendingSessionApiId.value = String(failure.createdSessionId)
    scheduleCreatedSessionRefresh()
    scheduleSettle(600)
  }
}
function refreshSessionsSoon() {
  clearTimeout(remoteTimer)
  remoteTimer = setTimeout(() => { loadSessions({ silent: true, select: false }).catch(() => {}) }, 700)
}
function chatWorkInFlight() {
  if (kimi.busy) return true
  if ((kimi.prompts?.queued || []).length) return true
  return (kimi.pending || []).some(item => item?.status === 'submitting')
}
async function settleAfterTurn() {
  if (settling.value) { settleQueued = true; return }
  if (!viewActive.value) return
  if (!draftMode.value) {
    await loadSessions({ silent: true, select: false }).catch(() => {})
    return
  }
  const apiId = pendingSessionApiId.value
  if (!apiId) return
  if (String(kimi.sessionId || '') !== String(apiId)) return
  if (chatWorkInFlight()) return
  settling.value = true
  try {
    await delay(600)
    if (!viewActive.value || !draftMode.value || pendingSessionApiId.value !== apiId) return
    if (String(kimi.sessionId || '') !== String(apiId)) return
    if (chatWorkInFlight()) return
    await loadSessions({ silent: true, select: false }).catch(() => {})
    if (!viewActive.value || !draftMode.value || pendingSessionApiId.value !== apiId) return
    if (String(kimi.sessionId || '') !== String(apiId)) return
    let row = findSessionByApiId(apiId)
    for (const wait of [700, 1400]) {
      if (row) break
      await delay(wait)
      if (!viewActive.value || !draftMode.value || pendingSessionApiId.value !== apiId) return
      await loadSessions({ silent: true, select: false }).catch(() => {})
      row = findSessionByApiId(apiId)
    }
    if (!row) {
      notice.value = 'OpenCode 已回复，但会话列表还没有更新；稍后点右上角刷新即可'
      return
    }
    draftMode.value = false
    pendingSessionApiId.value = ''
    await openSession(row.id, true)
  } catch (failure) {
    console.warn('[chat] settle after turn failed', failure)
  } finally {
    settling.value = false
    if (settleQueued) {
      settleQueued = false
      scheduleSettle(250)
    }
  }
}
function scheduleSettle(milliseconds = 600) {
  clearTimeout(settleTimer)
  settleTimer = setTimeout(settleAfterTurn, milliseconds)
}
function scheduleIndexRefresh() { refreshSessionsSoon() }

function onKimiFrame(type, frame) {
  if (!viewActive.value) return
  if (type === 'connection.open') {
    scheduleRemoteRefresh(0)
    const apiId = selectedApiId.value
    if (apiId && kimi.sessionId === apiId) {
      kimi.seedTurns({ pageSize: 50 }).catch(() => {})
      kimi.refreshPrompts().catch(() => {})
      kimi.refreshInteractions().catch(() => {})
    }
    return
  }
  if (type === 'session.changed') { handleRemoteSession(frame); return }
  if (type === 'subscribe.error') { notice.value = frame.message || 'OpenCode 实时连接失败'; return }
  const frameSession = String(frame?.session_id || '')
  if (frameSession) {
    const owned = draftMode.value
      ? (draftBound.value && String(kimi.sessionId || '') === frameSession)
      : String(selectedApiId.value || '') === frameSession
    if (!owned) return
  }
  if (type === 'turn.started') notice.value = ''
  if (type === 'turn.ended') {
    notice.value = ''
    scheduleSettle()
  }
}

const compactingSince = ref(0)
let compactingSession = ''
watch(() => [kimi.sessionId, Boolean(kimi.compacting)], ([sessionKey, compacting]) => {
  if (!compacting) { compactingSince.value = 0; return }
  if (!compactingSince.value || sessionKey !== compactingSession) compactingSince.value = Date.now()
  compactingSession = sessionKey
}, { immediate: true })

function sessionIsRunning(session) {
  const apiId = String(session?.source_session_id || '')
  if (!apiId || apiId.includes(':')) return false
  if (kimi.sessionStatus?.[apiId]?.activity === 'turn') return true
  return String(kimi.sessionId || '') === apiId && Boolean(kimi.busy)
}

function liveState(session) {
  const apiId = String(session?.source_session_id || '')
  if (!apiId) return null
  if (kimi.sideBusy && apiId === kimi.side.sessionId) return { key: 'running', label: '侧边聊天运行中' }
  const status = kimi.sessionStatus?.[apiId]
  if (!status) return null
  if (status.pendingInteraction === 'approval') return { key: 'approval', label: '等待授权' }
  if (status.pendingInteraction === 'question') return { key: 'question', label: '等待选择' }
  if (status.activity === 'turn') return { key: 'running', label: '运行中' }
  if (status.lastTurnOutcome === 'failed') return { key: 'failed', label: '失败' }
  return null
}

function remoteBelongsHere(remote) {
  const root = String(projectRoot.value || '').replace(/\/+$/, '')
  if (!root) return false
  const cwd = String(remote?.cwd || remote?.workspace_root || '').replace(/\/+$/, '')
  return !cwd || cwd === root || cwd.startsWith(`${root}/`)
}

async function handleRemoteSession(frame) {
  if (!viewActive.value) return
  const remote = frame?.session
  if (!remote?.id) return
  if (frame.change === 'deleted') {
    if (selectedApiId.value === remote.id || String(selectedId.value).includes(remote.id)) {
      selected.value = null
      selectedId.value = ''
      await kimi.closeSession()
    }
    await loadSessions({ silent: true, select: false })
    return
  }
  scheduleListRefresh()
  if (selected.value && remote.id === (selected.value.source_session_id || selected.value.id)) {
    selected.value = { ...selected.value, title: remote.title || selected.value.title,
                       is_archived: remote.archived ? 1 : 0 }
  }
}

function scheduleRemoteRefresh(milliseconds = 700) {
  clearTimeout(remoteTimer)
  remoteTimer = setTimeout(() => {
    if (!viewActive.value) return
    loadSessions({ silent: true, select: false }).catch(() => {})
  }, milliseconds)
}

function scheduleListRefresh(milliseconds = 350) {
  if (remoteListTimer) return
  remoteListTimer = setTimeout(() => {
    remoteListTimer = null
    if (!viewActive.value) return
    loadSessions({ silent: true, select: false }).catch(() => {})
  }, milliseconds)
}

function canDelete(session) {
  return Boolean(session && kimi.status?.authenticated)
}

function openDelete(session) {
  closeSessionMenu(false)
  deleteTarget.value = session
  deleteError.value = ''
  deletePending.value = false
  deleteDialog.value?.showModal()
}

function closeDelete() {
  if (deletePending.value) return
  deleteDialog.value?.close()
  deleteTarget.value = null
  deleteError.value = ''
}

async function saveDelete() {
  const target = deleteTarget.value
  if (!target || deletePending.value) return
  deletePending.value = true
  deleteError.value = ''
  const apiId = String(target.source_session_id || String(target.id || '').replace(/^(kimi|opencode):/, ''))
  try {
    await api.deleteSession(apiId)
    const wasSelected = selectedId.value === target.id
    deleteDialog.value?.close()
    deleteTarget.value = null
    if (wasSelected) {
      selectedId.value = ''
      selected.value = null
      await kimi.closeSession()
    }
    await loadSessions()
    showToast('对话已删除')
  } catch (failure) {
    deleteError.value = errorMessage(failure)
  } finally {
    deletePending.value = false
  }
}

function canFork(session) {
  return Boolean(session?.source === 'opencode' && session?.agent_kind === 'main' && kimi.status?.authenticated)
}

async function undoTurn() {
  if (busyNow.value) { notice.value = '正在运行中，无法撤回'; return }
  const lastUser = [...transcript.value].reverse().find(item => item.type === 'user' && item.message)
  const turnId = String(lastUser?.message?.metadata?.turnId || '')
  try {
    const result = await kimi.undo(turnId)
    const restoredText = result?.restoredText || String(lastUser?.message?.content || '')
    if (restoredText) {
      await nextTick()
      composerRef.value?.restoreText?.(restoredText)
    }
    showToast('已撤回上一轮，消息已放回输入框')
    // 会话列表同步放到后台，不阻塞撤回反馈
    loadSessions({ silent: true, select: false }).catch(() => {})
  } catch (failure) {
    notice.value = errorMessage(failure)
  }
}

async function toggleSideChat() {
  if (kimi.sideVisible) {
    await kimi.closeSide()
    return
  }
  try {
    await kimi.startSideChat()
  } catch (failure) {
    notice.value = errorMessage(failure)
  }
}

function forkCurrent() {
  if (selected.value) openFork(selected.value)
  else notice.value = '先选择一条要分叉的 OpenCode 对话'
}

function openFork(session) {
  closeSessionMenu(false)
  forkTarget.value = session
  forkDraft.value = `Fork: ${String(session?.title || '对话').slice(0, 190)}`
  forkError.value = ''
  forkPending.value = false
  forkDialog.value?.showModal()
  nextTick(() => forkInput.value?.focus())
}

function closeFork() {
  if (forkPending.value) return
  forkDialog.value?.close()
  forkTarget.value = null
  forkError.value = ''
}

async function saveFork() {
  const title = forkDraft.value.trim()
  if (!title) { forkError.value = '请输入标题'; return }
  const target = forkTarget.value
  if (!target || forkPending.value) return
  const apiId = target.source_session_id || String(target.id || '').replace(/^(kimi|opencode):/, '')
  if (!apiId || apiId.includes(':')) { forkError.value = '这条对话不能分叉'; return }
  forkPending.value = true
  forkError.value = ''
  try {
    const created = await kimi.fork(apiId, title)
    forkDialog.value?.close()
    forkTarget.value = null
    const row = await selectByApiId(created?.id, 3)
    if (!row) notice.value = '分叉已创建，但索引尚未更新，请稍后刷新'
  } catch (failure) {
    forkError.value = errorMessage(failure)
  } finally {
    forkPending.value = false
  }
}

function scheduleSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(loadSessions, 300)
}
function openSearch() {
  searchOpen.value = true
  nextTick(() => searchInput.value?.focus())
}
async function closeSearch() {
  searchOpen.value = false
  if (!query.value) return
  query.value = ''
  await loadSessions()
}

onActivated(() => {
  viewActive.value = true
  kimi.setChatVisible?.(true)
  kimi.startStatusPolling()
  if (selectedId.value) restoreThreadPosition(selectedId.value, { bottom: sessionIsRunning(selected.value) })
  refreshOnActivate().catch(() => {})
})

async function refreshOnActivate() {
  const apiId = selectedApiId.value
  if (selectedId.value && apiId && kimi.sessionId !== apiId) {
    kimi.openSession(apiId, { hasHistory: true })
      .then(() => kimi.seedTurns({ pageSize: 20 }))
      .catch(() => {})
  }
  await loadSessions({ silent: true })
  if (!viewActive.value) return
  if (draftMode.value) {
    if (pendingSessionApiId.value) {
      const target = pendingSessionApiId.value
      const row = findSessionByApiId(target)
      if (row) {
        draftMode.value = false
        pendingSessionApiId.value = ''
        await openSession(row.id, true).catch(() => {})
        return
      }
      if (kimi.status?.authenticated && String(kimi.sessionId || '') !== String(target)) {
        await kimi.openSession(target, { hasHistory: true }).catch(() => {})
      }
      if (!kimi.busy) scheduleSettle(600)
      return
    }
    await ensureDraftOwned().catch(() => {})
    return
  }
  if (!selectedId.value) {
    const row = findSessionByApiId(kimi.sessionId) || firstSession()
    if (row) await openSession(row.id)
  }
  if (selectedId.value && !draftMode.value && !kimi.messages.length) {
    openSession(selectedId.value, true).catch(() => {})
  }
}

function clearViewTimers() {
  settleQueued = false
  clearTimeout(settleTimer); settleTimer = null
  clearTimeout(remoteTimer); remoteTimer = null
  clearTimeout(remoteListTimer); remoteListTimer = null
  clearTimeout(searchTimer); searchTimer = null
  clearTimeout(listTimer); listTimer = null
  clearTimeout(switchTimer); switchTimer = null
  for (const timer of createdRefreshTimers) clearTimeout(timer)
  createdRefreshTimers.length = 0
}

onDeactivated(() => {
  if (draftMode.value && kimi.draft.active && kimi.draft.owner === draftOwnerId) {
    draftSnapshot.value = {
      cwd: kimi.draft.cwd,
      roots: Array.isArray(kimi.draft.roots) ? [...kimi.draft.roots] : [],
      model: kimi.draft.model,
      thinking: kimi.draft.thinking,
      permissionMode: kimi.draft.permissionMode,
      planMode: kimi.draft.planMode,
      swarmMode: kimi.draft.swarmMode
    }
  }
  viewActive.value = false
  sessionToken += 1
  clearViewTimers()
  detailLoading.value = false
  transcriptSwitch.value = false
  listSwitch.value = false
  kimi.setChatVisible?.(false)
  kimi.stopStatusPolling()
})
onMounted(async () => {
  document.addEventListener('selectionchange', onThreadSelectionChange)
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onDocumentKeydown)
  document.addEventListener('copy', handleThreadCopy)
  document.addEventListener('keydown', handleDocumentCopyKey)
  document.addEventListener('keydown', onChatZoomKey)
  thread.value?.addEventListener('wheel', onThreadWheel, { passive: false })
  threadResizeObserver = new ResizeObserver(() => keepThreadPinned())
  if (thread.value) threadResizeObserver.observe(thread.value)
  if (transcriptRef.value) threadResizeObserver.observe(transcriptRef.value)
  offKimiFrame = kimi.onFrame(onKimiFrame)
  kimi.startStatusPolling()
  await refreshWorkspace()
})
onBeforeUnmount(() => {
  document.removeEventListener('selectionchange', onThreadSelectionChange)
  thread.value?.removeEventListener('wheel', onThreadWheel)
  viewActive.value = false
  kimi.setChatVisible?.(false)
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onDocumentKeydown)
  document.removeEventListener('copy', handleThreadCopy)
  document.removeEventListener('keydown', handleDocumentCopyKey)
  document.removeEventListener('keydown', onChatZoomKey)
  kimi.clearGroupOpen?.('main')
  clearTimeout(searchTimer)
  clearTimeout(copyTimer)
  clearTimeout(remoteTimer)
  clearTimeout(noticeTimer)
  noticeTimer = null
  clearTimeout(switchTimer)
  clearTimeout(listTimer)
  clearTimeout(settleTimer)
  settleTimer = null
  for (const timer of createdRefreshTimers) clearTimeout(timer)
  createdRefreshTimers.length = 0
  threadResizeObserver?.disconnect()
  threadResizeObserver = null
  kimi.stopStatusPolling()
  offKimiFrame?.()
  offKimiFrame = null
  kimi.closeSession()
  clearTimeout(jumpCloseTimer)
  cancelAnimationFrame(scrollFrame)
  cancelAnimationFrame(jumpFrame)
})
watch(() => kimi.status?.authenticated, authenticated => {
  if (!authenticated) return
  const apiId = selectedApiId.value
  if (apiId && kimi.sessionId !== apiId) {
    kimi.openSession(apiId, { hasHistory: true })
      .then(() => kimi.seedTurns({ pageSize: 20 }))
      .catch(failure => { notice.value = errorMessage(failure) })
  } else if (selectedId.value && !kimi.sessionId) {
    openSession(selectedId.value, true).catch(() => {})
  }
})
watch(() => kimi.messages, messages => {
  for (const message of messages) {
    for (const image of message.metadata?.images || []) {
      if (image.fileId && !kimi.mediaUrlFor(image.fileId, image.name)) {
        kimi.mediaUrl(image.fileId, image.name, kimi.sessionId).catch(() => {})
      }
    }
  }
}, { deep: true })
watch(() => kimi.error, (value, previous) => {
  if (value) {
    if (!kimi.errorNotice) notice.value = value
    return
  }
  if (previous && notice.value === previous) notice.value = ''
})
watch(transcriptRef, (element, previous) => {
  if (previous) threadResizeObserver?.unobserve(previous)
  if (element) threadResizeObserver?.observe(element)
}, { flush: 'post' })
</script>

<template>
  <div class="bp-chat" :style="{ '--bp-chat-zoom': chatZoom }" @wheel="onChatZoomWheel">
    <div class="bp-chat-left">
      <aside class="bp-chat-rail" aria-label="对话控制区">
        <div class="bp-chat-rail-head">
          <template v-if="!searchOpen">
            <div class="bp-chat-rail-title">
              <h2>AI 对话</h2>
              <KimiStatusBadge @login="openKimiSettings()" />
            </div>
            <div class="bp-chat-rail-actions">
              <button type="button" class="bp-chat-rail-icon" data-tooltip="OpenCode 设置" aria-label="OpenCode 设置" @click="openKimiSettings()">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>
              </button>
            </div>
          </template>
          <div v-else class="bp-chat-head-search">
            <svg class="bp-chat-seek-lens" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
            <input ref="searchInput" v-model="query" type="search" placeholder="搜索对话…" aria-label="搜索对话" autocomplete="off" @input="scheduleSearch" @keydown.esc.prevent="closeSearch">
            <kbd class="bp-chat-seek-kbd">Esc</kbd>
            <button type="button" class="bp-chat-search-close" title="关闭搜索" aria-label="关闭搜索" @click="closeSearch">×</button>
          </div>
        </div>
        <div v-if="!searchOpen" class="bp-chat-new-row">
          <button type="button" class="bp-chat-new-session" :disabled="!kimi.status?.authenticated" title="新建 OpenCode 对话" aria-label="新建 OpenCode 对话" @click="beginDraft">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
            <span>新对话</span>
          </button>
          <button type="button" class="bp-chat-search-toggle" data-tooltip="搜索对话 (⌘K)" aria-label="搜索对话" @click="openSearch">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
          </button>
        </div>
        <div class="bp-chat-status-tabs" role="tablist" aria-label="OpenCode 对话状态">
          <span class="bp-chat-tabs-thumb" :style="{ transform: tabIndex === 1 ? 'translateX(calc(100% + 2px))' : 'none' }" aria-hidden="true"></span>
          <button v-for="item in [{ id: 'active', label: '进行中' }, { id: 'done', label: '已完成' }]" :key="item.id" type="button" role="tab" :aria-selected="statusFilter === item.id" :class="{ active: statusFilter === item.id }" @click="setStatusFilter(item.id)">{{ item.label }}</button>
        </div>
      </aside>

      <section class="bp-chat-list-card" aria-label="对话列表">
        <div class="bp-chat-list" :class="{ 'has-multi-selection': selectedIds.length > 1, 'is-switching': listSwitch, 'from-left': listSwitchFrom === 'left' }">
          <div v-for="(group, groupIndex) in groupedSessions" :key="group.id" class="bp-chat-group">
            <div v-if="groupIndex > 0 && !group.is_pinned && groupedSessions[groupIndex - 1].is_pinned" class="bp-chat-pin-sep" role="separator"><span>其他对话</span></div>
            <div class="bp-chat-row" :class="{ active: group.id === selectedId, pinned: group.is_pinned, selected: selectedIds.includes(group.id) }">
              <button type="button" class="bp-chat-card" :aria-current="group.id === selectedId ? 'true' : undefined" @click="selectSessionRow(group, $event)" @contextmenu.prevent="contextSessionRow(group, $event, $event.currentTarget)">
                <strong :title="group.title"><img v-if="sessionEmojiSrc(group)" class="bp-chat-emoji" :src="sessionEmojiSrc(group)" alt="" aria-hidden="true"><span v-if="group.is_pinned" class="bp-chat-pin" role="img" title="置顶" aria-label="置顶"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.1 15.05A7.3 7.3 0 1 1 9.9 18.26L5.2 20.2Z"/><circle cx="10.2" cy="11" r=".95" fill="currentColor" stroke="none"/><circle cx="14.6" cy="11" r=".95" fill="currentColor" stroke="none"/></svg></span>{{ group.title }}</strong>
                <span class="bp-chat-card-meta">
                  <time>{{ formatRelative(group.updated_at) }}</time>
                  <span v-if="liveState(group)?.key === 'running'" class="bp-chat-run-ring" title="运行中" aria-label="运行中"></span>
                  <span v-else-if="liveState(group)?.key === 'failed'" class="bp-chat-failed">失败</span>
                  <span v-else-if="liveState(group)" class="bp-chat-wait-dot" :title="liveState(group).label" :aria-label="liveState(group).label"></span>
                </span>
              </button>
              <button type="button" class="bp-chat-menu-trigger" title="对话操作" aria-label="对话操作" aria-haspopup="menu" :aria-expanded="sessionMenu.visible && sessionMenu.session?.id === group.id" @click.stop="openSessionMenu(group, $event, $event.currentTarget)">
                <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>
              </button>
            </div>
          </div>
          <div v-if="!groupedSessions.length" class="bp-chat-empty-list">
            <p v-if="loading">正在读取对话索引…</p>
            <p v-else-if="query">没有匹配的对话</p>
            <p v-else-if="statusFilter === 'active'">还没有进行中的对话</p>
            <p v-else>还没有已完成的会话</p>
          </div>
        </div>
        <div class="bp-chat-rail-foot">
          <span><i></i>{{ kimi.kernelLabel || 'OpenCode' }} 本地服务</span>
        </div>
      </section>
    </div>

    <section class="bp-chat-main" :class="{ 'is-composer-expanded': composerExpanded }">
      <div v-if="kimi.status && !kimi.status.authenticated" class="bp-kimi-auth-strip">
        <span>{{ kimi.status.connected ? 'OpenCode 需要配置后才能对话' : (kimi.status.error || 'OpenCode 本地服务未启动') }}</span>
        <button type="button" class="bm-btn bm-btn-primary" @click="openKimiSettings()">{{ kimi.status.connected ? '配置' : '启动本地服务' }}</button>
      </div>
      <header v-if="selected || draftMode" class="bp-chat-head">
        <h2 :title="draftMode ? kimi.draft.cwd : (selectedDescription || selected.title)"><img v-if="!draftMode && sessionEmojiSrc(selected)" class="bp-chat-head-emoji" :src="sessionEmojiSrc(selected)" alt="" aria-hidden="true">{{ draftMode ? '新对话' : selected.title }}</h2>
        <span class="bp-chat-head-meta" :title="draftMode ? kimi.draft.cwd : (selectedDescription || selected?.cwd || '')">
          <span class="bp-chat-head-tag">{{ kimi.kernelLabel || 'OpenCode' }}</span>
          <span class="bp-chat-head-sep"></span>
          <span class="bp-chat-head-path">{{ selectedCwdShort }}</span>
        </span>
        <button v-if="canChat && !draftMode" type="button" class="bp-chat-side-btn" :class="{ active: kimi.sideVisible, 'is-running': kimi.sideVisible && kimi.sideBusy }" :title="kimi.sideVisible ? (kimi.sideBusy ? '侧边聊天进行中 · 点击收起' : '关闭侧边聊天') : '打开侧边聊天'" @click="toggleSideChat">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h10a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3H8l-4 4V6Z"/><path d="M20 8v8a2 2 0 0 1-2 2h-3"/></svg>
          侧边聊天
          <i v-if="kimi.sideVisible && kimi.sideBusy" class="bp-chat-side-live" aria-label="进行中"></i>
        </button>
      </header>
      <div v-if="notice" class="bp-error bp-chat-notice" role="alert">
        <span>{{ notice }}</span>
        <button type="button" class="bp-chat-notice-close" aria-label="关闭提示" @click="notice = ''">×</button>
      </div>
      <nav v-if="(selected || draftMode) && jumpMarks.length > 1" class="bp-chat-jumps" aria-label="快速跳转消息" @pointerenter="openJumpPanel" @pointerleave="scheduleCloseJumpPanel">
        <button v-for="(mark, index) in jumpMarks" :key="mark.seq" type="button" class="bp-chat-jump" :class="{ active: mark.seq === activeJumpSeq, 'is-focus': jumpFocusIndex === index }" :style="jumpBarStyle(index)" :aria-label="mark.label || '跳转到消息'" @pointerenter="jumpHoverIndex = index; jumpHoverSeq = 0" @click="jumpToSeq(mark.seq)"></button>
        <div v-if="jumpPanelOpen" ref="jumpPanelRef" class="bp-chat-jump-panel" role="menu" aria-label="跳转到消息" @wheel.stop @pointerenter="jumpHoverSeq = 0" @pointerleave="jumpHoverSeq = 0">
          <button v-for="(mark, index) in jumpMarks" :key="`p-${mark.seq}`" type="button" role="menuitem" class="bp-chat-jump-item" :class="{ 'is-active': mark.seq === activeJumpSeq, 'is-preview': index === jumpFocusIndex }" :title="mark.label" @pointerenter="jumpHoverSeq = mark.seq" @click="jumpToSeq(mark.seq)">{{ mark.label || '消息' }}</button>
        </div>
      </nav>
      <div ref="thread" class="bp-chat-thread" :class="{ 'is-switching': transcriptSwitch, 'from-left': threadSwitchFrom === 'left', 'is-scrolled': threadScrolled }" @scroll.passive="onThreadScroll" @wheel.passive="cancelRestoreThreadPosition" @pointerdown="cancelRestoreThreadPosition" @click="handleThreadClick" @copy="handleThreadCopy" @contextmenu.prevent="openThreadMenu">
        <div v-if="selected || draftMode" ref="transcriptRef" class="bp-chat-transcript">
          <div v-if="hiddenMessageCount || kimi.hasOlderTurns" class="bp-chat-load-earlier">
            <button type="button" title="仅统计对话消息，不含思考过程与工具调用" @click="loadEarlierMessages">{{ hiddenMessageCount ? `载入更早的消息 · 还有 ${hiddenMessageCount} 条` : (earlierLoading ? '正在载入…' : '载入更早的消息') }}</button>
          </div>
          <template v-for="item in transcript" :key="item.key">
            <article v-if="item.type === 'user'" class="bp-chat-msg bp-chat-user" :class="{ 'is-chip-only': !item.message.content && !item.message.metadata.images?.length }" :data-key="item.key" :data-jump-seq="item.message.seq">
              <div v-if="userFileAttachments(item.message).length || userSkills(item.message).length || item.message.content || item.message.metadata.images?.length" class="bp-chat-user-card">
                <div v-if="userFileAttachments(item.message).length" class="bp-chat-user-pills">
                  <span v-for="(file, index) in userFileAttachments(item.message)" :key="`file-${index}`" class="bp-chat-user-pill is-file" :title="file.name">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.4 11.05 12.25 20.2a5.5 5.5 0 0 1-7.78-7.78l9.19-9.19a3.67 3.67 0 0 1 5.19 5.19l-9.2 9.19a1.83 1.83 0 0 1-2.59-2.59l8.49-8.49"/></svg>
                    <span class="bp-chat-user-pill-text">{{ file.name }}</span>
                  </span>
                </div>
                <div v-if="item.message.content || item.message.metadata.images?.length" class="bp-chat-user-content" :class="{ 'is-collapsed': isLongUser(item.message) && !expandedUsers[item.message.seq] }">
                  <div v-if="item.message.content" :id="`user-content-${item.message.seq}`" class="bp-chat-user-text">
                    <template v-for="(segment, segmentIndex) in userMessageSegments(item.message)" :key="segmentIndex">
                      <span v-if="segment.type === 'text'">{{ segment.text }}</span>
                      <span v-else-if="segment.type === 'skill'" class="bp-chat-user-inline-skill" :title="`技能 · ${segment.skill.name}`">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 4.5h9.2a2.3 2.3 0 0 1 2.3 2.3v10.4a2.3 2.3 0 0 1-2.3 2.3H6.5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"/><path d="M8.2 9h5.6M8.2 12.4h5.6M8.2 15.8h3.4"/><path d="M6.5 4.5v14.9"/></svg>
                        <span class="bp-chat-user-pill-text">{{ segment.skill.name }}</span>
                      </span>
                      <KimiCommentChip v-else :quote="segment.quote" :comment="segment.comment" />
                    </template>
                  </div>
                  <div v-if="item.message.metadata.images?.length" class="bp-chat-attachments">
                    <template v-for="(image, index) in item.message.metadata.images" :key="imageKey(item.message, index)">
                      <span v-if="image.src && !brokenImages[imageKey(item.message, index)]" class="bp-chat-attachment">
                        <img :src="image.src" :alt="image.name" loading="lazy" @error="markImageBroken(item.message, index)" @click.stop="openImagePreview(image)" @contextmenu.prevent.stop="openImageMenu($event, image)">
                        <em class="bp-chat-attachment-index" :aria-label="`第 ${index + 1} 张图片`">{{ index + 1 }}</em>
                      </span>
                      <span v-else class="bp-chat-attachment-fallback">{{ image.name }}</span>
                    </template>
                  </div>
                </div>
                <button v-if="isLongUser(item.message)" type="button" class="bp-chat-expand-user" :aria-expanded="Boolean(expandedUsers[item.message.seq])" :aria-controls="`user-content-${item.message.seq}`" @click="toggleUser(item.message.seq)">
                  {{ expandedUsers[item.message.seq] ? '收起' : '展开' }}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path :d="expandedUsers[item.message.seq] ? 'm7 14 5-5 5 5' : 'm7 10 5 5 5-5'"/></svg>
                </button>
                <div v-if="userTrailingSkills(item.message).length" class="bp-chat-user-pills is-bottom">
                  <span v-for="(skill, index) in userTrailingSkills(item.message)" :key="`skill-${index}`" class="bp-chat-user-pill is-skill" :title="`技能 · ${skill.name}`">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 4.5h9.2a2.3 2.3 0 0 1 2.3 2.3v10.4a2.3 2.3 0 0 1-2.3 2.3H6.5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"/><path d="M8.2 9h5.6M8.2 12.4h5.6M8.2 15.8h3.4"/><path d="M6.5 4.5v14.9"/></svg>
                    <span class="bp-chat-user-pill-text">{{ skill.name }}</span>
                  </span>
                </div>
              </div>
              <p v-if="steerReceipts.get(item.key)" class="bp-chat-steer-meta">
                <span class="bp-chat-steer-receipt" :class="`is-${steerReceipts.get(item.key).phase}`" :title="steerReceipts.get(item.key).tip" role="status">{{ steerReceipts.get(item.key).label }}</span>
              </p>
              <p v-else-if="pendingStatusLabel(item.message)" class="bp-chat-steer-meta">
                <span class="bp-chat-steer-receipt is-sending" role="status"><KimiStatusText :label="pendingStatusLabel(item.message)" :seed="chatStatusSeed" /></span>
              </p>
              <footer class="bp-chat-actions">
                <button v-if="item.message.seq === lastUserSeq" type="button" class="bp-chat-action-btn" :disabled="busyNow" title="撤回这一轮" aria-label="撤回这一轮" @click="undoTurn()">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>
                </button>
                <time>{{ messageTime(item.message) }}</time>
              </footer>
            </article>

            <article v-else-if="item.type === 'assistant'" class="bp-chat-msg bp-chat-assistant-item" :class="{ 'is-streaming': item.key === streamingKey }" :data-key="item.key">
              <div class="bp-chat-markdown" v-html="renderChatMarkdown(item.message.content)"></div>
            </article>

            <details v-else-if="item.type === 'commentary-group'" class="bp-chat-msg bp-chat-commentary" @toggle="onGroupToggle(item, $event)">
              <summary>
                <span class="bp-chat-row-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 11.5a8 8 0 0 1-8 8H4l2.2-2.7A8 8 0 1 1 21 11.5Z"/><path d="M8.4 11.5h.01M12 11.5h.01M15.6 11.5h.01"/></svg></span>
                <span>{{ item.summary }}</span>
                <span v-if="groupDuration(item)" class="bp-chat-row-time">{{ groupDuration(item) }}</span>
                <svg class="bp-chat-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
              </summary>
              <div v-if="isGroupOpen(item)" class="bp-chat-commentary-body">
                <p v-for="part in item.items" :key="part.seq">{{ part.content }}</p>
              </div>
            </details>

            <details v-else-if="item.type === 'reasoning-group'" class="bp-chat-msg bp-chat-reasoning" @toggle="onGroupToggle(item, $event)">
              <summary>
                <span class="bp-chat-row-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9.5 18h5"/><path d="M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.5.4.9 1 .9 1.6V17h5.4v-1.6c0-.6.4-1.2.9-1.6A6 6 0 0 0 12 3Z"/></svg></span>
                <span>{{ item.summary }}</span>
                <span v-if="groupDuration(item)" class="bp-chat-row-time">{{ groupDuration(item) }}</span>
                <svg class="bp-chat-row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
              </summary>
              <div v-if="isGroupOpen(item)" class="bp-chat-reasoning-content">
                <p v-for="part in item.items" :key="part.seq" class="bp-chat-reasoning-part">{{ part.content }}</p>
              </div>
            </details>

            <details v-else-if="item.type === 'compaction'" class="bp-chat-msg bp-chat-compaction" @toggle="onGroupToggle(item, $event)">
              <summary>
                <span class="bp-chat-compaction-copy">
                  <span class="bp-chat-compaction-title">已自动压缩上下文</span>
                  <span v-if="compactSummary(item.message)" class="bp-chat-compaction-meta">{{ compactSummary(item.message) }}</span>
                </span>
                <svg class="bp-chat-activity-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
              </summary>
              <div v-if="isGroupOpen(item)" class="bp-chat-compaction-body bp-chat-markdown" v-html="renderChatMarkdown(item.message.content)"></div>
            </details>

            <div v-else-if="item.type === 'error' && !isErrorDismissed(item)" class="bp-chat-msg bp-chat-error-card">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5m0 3h.01"/></svg>
              <div class="bp-chat-error-copy">
                <strong>模型请求失败，本轮对话已中断</strong>
                <p>{{ item.message.content }}<span v-if="item.message.metadata?.code"> · {{ item.message.metadata.code }}</span></p>
              </div>
              <button v-if="canChat && item.key === transcript[transcript.length - 1]?.key" type="button" class="bp-chat-error-retry" :disabled="continueBusy" @click="continueAfterError">继续</button>
              <button type="button" class="bp-chat-error-dismiss" aria-label="关闭这条错误提示" @click="dismissedErrors[errorKeyOf(item)] = true">×</button>
            </div>

            <details v-else-if="item.type === 'activity'" class="bp-chat-msg bp-chat-activity" :class="{ 'is-running': activityRunning(item) }" @toggle="onGroupToggle(item, $event)">
              <summary>
                <span class="bp-chat-row-icon" aria-hidden="true">
                  <svg v-if="activityIcon(item.summary) === 'bash'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/></svg>
                  <svg v-else-if="activityIcon(item.summary) === 'edit'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/></svg>
                  <svg v-else-if="activityIcon(item.summary) === 'read'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/></svg>
                  <svg v-else-if="activityIcon(item.summary) === 'search'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
                  <svg v-else-if="activityIcon(item.summary) === 'agent'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m13 2-9 12h7l-1 8 9-12h-7z"/></svg>
                  <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2.5"/></svg>
                </span>
                <span class="bp-chat-activity-copy">
                  <span class="bp-chat-activity-main">{{ item.summary }}</span>
                </span>
                <span v-if="groupDuration(item)" class="bp-chat-row-time">{{ groupDuration(item) }}</span>
                <svg class="bp-chat-activity-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
              </summary>
              <div v-if="isGroupOpen(item)" class="bp-chat-activity-body">
                <details v-for="tool in item.items" :key="tool.seq" class="bp-chat-tool-detail">
                  <summary>
                    <span class="bp-chat-tool-icon" aria-hidden="true">
                      <svg v-if="toolIcon(tool) === 'bash'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/></svg>
                      <svg v-else-if="toolIcon(tool) === 'read'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/></svg>
                      <svg v-else-if="toolIcon(tool) === 'edit'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/></svg>
                      <svg v-else-if="toolIcon(tool) === 'search'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
                      <svg v-else-if="toolIcon(tool) === 'todo'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/></svg>
                      <svg v-else-if="toolIcon(tool) === 'agent'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m13 2-9 12h7l-1 8 9-12h-7z"/></svg>
                      <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2.5"/></svg>
                    </span>
                    <span class="bp-chat-tool-title">{{ toolTitle(tool) }}</span>
                    <span v-if="toolSubtitle(tool)" class="bp-chat-tool-subtitle" :title="toolSubtitle(tool)">{{ toolSubtitle(tool) }}</span>
                    <span v-if="tool.metadata.status" class="bp-chat-tool-state" :data-state="tool.metadata.status === 'error' ? 'error' : tool.metadata.status === 'done' ? 'done' : 'running'" aria-hidden="true">
                      <span class="st-run">运行中<i></i></span>
                      <span class="st-done">已完成</span>
                      <span class="st-error">失败</span>
                    </span>
                    <time v-if="formatDuration(tool.metadata.durationMs)">{{ formatDuration(tool.metadata.durationMs) }}</time>
                    <svg class="bp-chat-tool-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>
                  </summary>
                  <div class="bp-chat-tool-payload">
                    <template v-if="todoItemsOf(tool).length">
                      <p>清单</p>
                      <ul class="bp-chat-tool-todos">
                        <li v-for="(todo, todoIndex) in todoItemsOf(tool)" :key="todoIndex" :class="`is-${todo.status || 'pending'}`">
                          <span class="bp-chat-tool-todo-mark">{{ ['done', 'completed'].includes(todo.status) ? '✓' : todo.status === 'in_progress' ? '●' : '○' }}</span>
                          <span class="bp-chat-tool-todo-text">{{ todo.title || todo.content || todo.text || '' }}</span>
                        </li>
                      </ul>
                    </template>
                    <template v-else-if="tool.role === 'tool' && tool.content"><p>参数</p><pre>{{ tool.content }}</pre></template>
                    <template v-if="toolResult(tool)"><p>输出</p><pre>{{ toolResult(tool) }}</pre></template>
                  </div>
                </details>
              </div>
            </details>
            <details v-if="fileChangesByItem.get(item.key)" class="bp-chat-filechanges">
              <summary class="bp-chat-filechanges-head">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/></svg>
                <span>{{ fileChangesByItem.get(item.key).changes.length }} 个文件已修改</span>
                <span class="bp-chat-filechanges-total"><b v-if="fileChangesByItem.get(item.key).additions">+{{ fileChangesByItem.get(item.key).additions }}</b><i v-if="fileChangesByItem.get(item.key).deletions">-{{ fileChangesByItem.get(item.key).deletions }}</i></span>
              </summary>
              <button v-for="change in fileChangesByItem.get(item.key).changes" :key="change.path" type="button" class="bp-chat-filechange" :title="change.path" @click="openFileChange(change.path)">
                <span class="bp-chat-filechange-name">{{ change.name }}</span>
                <span v-if="change.dir" class="bp-chat-filechange-dir">{{ change.dir }}</span>
                <span class="bp-chat-filechange-stat"><b v-if="change.additions">+{{ change.additions }}</b><i v-if="change.deletions">-{{ change.deletions }}</i></span>
              </button>
            </details>
          </template>
          <div v-if="transcript.length && !busyNow" class="bp-chat-copy-all">
            <button type="button" class="bp-chat-copy-all-btn" :class="{ 'is-copied': copiedKey === 'conversation' }" :title="copiedKey === 'conversation' ? '已复制' : '复制整段对话'" :aria-label="copiedKey === 'conversation' ? '已复制整段对话' : '复制整段对话'" @click="copyConversation">
              <svg v-if="copiedKey !== 'conversation'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="m5 12 4 4L19 6"/></svg>
            </button>
            <button v-if="selected && canChat" type="button" class="bp-chat-copy-all-btn" :disabled="busyNow" title="分叉这段对话" aria-label="分叉这段对话" @click="forkCurrent">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7v10M8 17c5 0 8-2 8-6"/></svg>
            </button>
            <time v-if="endTimeLabel" class="bp-chat-end-time">{{ endTimeLabel }}</time>
          </div>
          <div v-if="showErrorCard && !dismissedNotice" class="bp-chat-error-card" role="alert">
            <span class="bp-chat-error-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3 2.8 19h18.4Z"/><path d="M12 9v5"/><path d="M12 17h.01"/></svg>
            </span>
            <div class="bp-chat-error-copy">
              <strong>{{ errorCard.title }}</strong>
              <p v-if="errorCard.detail">{{ errorCard.detail }}</p>
              <p v-if="errorCard.meta" class="bp-chat-error-meta">{{ errorCard.meta }}</p>
            </div>
            <button v-if="canChat" type="button" class="bp-chat-error-retry" :disabled="continueBusy" @click="continueAfterError">继续</button>
            <button type="button" class="bp-chat-error-dismiss" aria-label="关闭错误提示" @click="dismissedNotice = true">×</button>
          </div>
          <div v-if="!transcript.length" class="bp-chat-thread-empty">{{ draftMode ? '向 OpenCode 发送第一条消息，开始一段新对话。' : '这条会话没有可显示的文本消息。' }}</div>
          <div v-if="busyNow" class="bp-kimi-working-row">
            <KimiWorkingIndicator :label="workingLabel" :detail="kimi.prompts.queued?.length ? `队列 ${kimi.prompts.queued.length}` : ''" :since="kimi.compacting ? compactingSince : 0" :seed="chatStatusSeed" />
          </div>
          <div v-else-if="(selected || draftMode) && transcript.length" class="bp-kimi-working-row is-static">
            <KimiWorkingIndicator idle label="" :seed="chatStatusSeed" />
          </div>
        </div>
        <div v-else class="bp-chat-thread-empty">
          <template v-if="detailLoading || loading">正在读取对话…</template>
          <template v-else-if="sessions.length">从左侧选择一条对话</template>
          <template v-else><strong>还没有 BongMaster 的对话</strong></template>
        </div>
      </div>
      <KimiInteractionCards v-if="(selected || draftMode) && kimi.interactionList.length" :interactions="kimi.interactionList" @resolved="scheduleSettle(160)" />
      <KimiComposer ref="composerRef" v-if="(selected || draftMode)" :project-id="projectId" :session="selected" :draft-mode="draftMode" :draft-owner="draftOwnerId" :pending-session-id="pendingSessionApiId" :roots="projectRoot ? [projectRoot] : []" @sent="onComposerSent" @error="onComposerError" @fork="forkCurrent" @login="openKimiSettings()" @expand="composerExpanded = $event" @preview-image="openImagePreview" />
      <button v-if="showLatest && (selected || draftMode)" type="button" class="bp-chat-latest" @click="scrollToBottom(true)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 9 6 6 6-6"/></svg>
        最新消息
      </button>
    </section>

    <KimiSideChat v-if="kimi.sideVisible" @open-file="openDeliveredFile" @open-web="openWebPage" />

    <ChatEmojiPicker v-if="emojiPicker.open" :x="emojiPicker.x" :y="emojiPicker.y" :current="emojiPicker.session?.emoji || ''" @pick="pickEmoji" @remove="removeEmoji" @close="closeEmojiPicker" />

    <div ref="menuPopover" popover="manual" class="bp-chat-menu bp-cmenu" role="menu" aria-label="对话操作" @keydown="onMenuKeydown">
      <template v-if="sessionMenu.session">
        <p v-if="menuTargetCount() > 1" class="bp-chat-menu-count">已选 {{ menuTargetCount() }} 个对话</p>
        <button v-if="menuTargetCount() === 1" type="button" role="menuitem" :disabled="Boolean(mutatingId)" @click="openEmojiPicker(sessionMenu.session)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8.5"/><path d="M8.3 13.6c.9 1.3 2.1 2 3.7 2s2.8-.7 3.7-2"/><circle cx="9" cy="9.8" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="9.8" r=".9" fill="currentColor" stroke="none"/></svg>
          设置 Emoji…
        </button>
        <button v-if="menuTargetCount() === 1" type="button" role="menuitem" :disabled="Boolean(mutatingId)" @click="openRename(sessionMenu.session)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20h4l10-10-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/></svg>
          重命名
        </button>
        <button v-if="menuTargetCount() === 1 && canFork(sessionMenu.session)" type="button" role="menuitem" :disabled="Boolean(mutatingId)" @click="openFork(sessionMenu.session)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7v10M8 17c5 0 8-2 8-6"/></svg>
          分叉对话
        </button>
        <button type="button" role="menuitem" :disabled="Boolean(mutatingId)" @click="toggleSelectedPin">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m8 4 8 0-1 6 3 3v2H6v-2l3-3Z"/><path d="M12 15v5"/></svg>
          {{ menuAllPinned() ? '取消置顶' : '置顶对话' }}
        </button>
        <button type="button" role="menuitem" :disabled="Boolean(mutatingId)" @click="toggleSelectedArchive">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.4 2.4 4.6-5"/></svg>
          {{ menuAllArchived() ? '恢复进行中' : '标记为已完成' }}
        </button>
        <button v-if="menuTargetCount() === 1 && canDelete(sessionMenu.session)" type="button" role="menuitem" class="is-danger" :disabled="Boolean(mutatingId)" @click="openDelete(sessionMenu.session)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v5m4-5v5"/></svg>
          删除对话
        </button>
      </template>
    </div>

    <div v-if="threadMenu.visible" class="bp-overview-menu bp-chat-thread-menu bp-cmenu" :style="{ left: `${threadMenu.x}px`, top: `${threadMenu.y}px` }" role="menu" @click.stop @contextmenu.prevent>
      <template v-if="threadMenu.hasSelection">
        <button type="button" class="bp-overview-menu-item" @click="copySelectedMarkdown">复制<span class="bp-chat-thread-menu-key">⌘C</span></button>
        <button type="button" class="bp-overview-menu-item" @click="searchSelection">搜索...</button>
      </template>
      <template v-else>
        <button type="button" class="bp-overview-menu-item" :class="{ 'is-disabled': !threadMenu.hasMessage }" @click="copyArticleMarkdown">复制这条消息（Markdown）</button>
        <button type="button" class="bp-overview-menu-item" @click="copyConversation">复制整段对话（Markdown）</button>
        <button v-if="threadMenu.hasCode" type="button" class="bp-overview-menu-item" @click="copyThreadCode">复制代码</button>
        <div class="bp-overview-menu-divider"></div>
        <button type="button" class="bp-overview-menu-item" :class="{ 'is-disabled': !threadMenu.hasMessage }" @click="selectArticle">选中这条消息</button>
        <button type="button" class="bp-overview-menu-item" @click="selectThreadText">全选对话</button>
      </template>
    </div>

    <div v-if="selectionBubble.visible" class="bp-chat-selection-bubble" :style="{ left: `${selectionBubble.x}px`, top: `${selectionBubble.y}px` }" @mousedown.prevent @contextmenu.prevent>
      <button type="button" @click="commentSelection">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 11.5a8 8 0 0 1-8 8H4l2.2-2.7A8 8 0 1 1 21 11.5Z"/></svg>
        评论
      </button>
      <button type="button" @click="addSelectionToChat">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 5v14M5 12h14"/></svg>
        添加到对话
      </button>
    </div>

    <div v-if="toast" class="bp-chat-toast" role="status">{{ toast }}</div>

    <dialog ref="renameDialog" class="bm-modal bp-dialog bp-chat-rename" aria-labelledby="chat-rename-title" @cancel="renamePending && $event.preventDefault()">
      <form @submit.prevent="saveRename">
        <header class="bm-modal-header"><h2 id="chat-rename-title">重命名对话</h2></header>
        <div class="bm-modal-body">
          <label>对话标题
            <input ref="renameInput" v-model="renameDraft" class="bm-form-control" maxlength="200" required aria-describedby="chat-rename-error">
          </label>
          <p v-if="renameError" id="chat-rename-error" class="bp-error" role="alert">{{ renameError }}</p>
        </div>
        <footer class="bm-modal-footer">
          <button type="button" class="bm-btn bm-btn-ghost" :disabled="renamePending" @click="closeRename">取消</button>
          <button class="bm-btn bm-btn-primary" :disabled="renamePending">{{ renamePending ? '保存中…' : '保存' }}</button>
        </footer>
      </form>
    </dialog>

    <dialog ref="forkDialog" class="bm-modal bp-dialog bp-chat-rename" aria-labelledby="chat-fork-title" @cancel="forkPending && $event.preventDefault()">
      <form @submit.prevent="saveFork">
        <header class="bm-modal-header"><h2 id="chat-fork-title">分叉对话</h2></header>
        <div class="bm-modal-body">
          <label>新对话标题
            <input ref="forkInput" v-model="forkDraft" class="bm-form-control" maxlength="200" required aria-describedby="chat-fork-error">
          </label>
          <p class="bp-chat-fork-hint">会复制当前对话的上下文、状态与文件引用，新对话出现在同一个工作区。</p>
          <p v-if="forkError" id="chat-fork-error" class="bp-error" role="alert">{{ forkError }}</p>
        </div>
        <footer class="bm-modal-footer">
          <button type="button" class="bm-btn bm-btn-ghost" :disabled="forkPending" @click="closeFork">取消</button>
          <button class="bm-btn bm-btn-primary" :disabled="forkPending">{{ forkPending ? '分叉中…' : '创建分叉' }}</button>
        </footer>
      </form>
    </dialog>

    <dialog ref="deleteDialog" class="bm-modal bp-dialog bp-chat-rename" aria-labelledby="chat-delete-title" @cancel="deletePending && $event.preventDefault()">
      <form @submit.prevent="saveDelete">
        <header class="bm-modal-header"><h2 id="chat-delete-title">删除对话</h2></header>
        <div class="bm-modal-body">
          <p class="bp-chat-fork-hint">将删除《{{ deleteTarget?.title || '这段对话' }}》。{{ deleteTarget?.source === 'opencode' ? 'OpenCode 会话会同时从本地会话存储中删除，' : '' }}操作不可撤销。</p>
          <p v-if="deleteError" class="bp-error" role="alert">{{ deleteError }}</p>
        </div>
        <footer class="bm-modal-footer">
          <button type="button" class="bm-btn bm-btn-ghost" :disabled="deletePending" @click="closeDelete">取消</button>
          <button class="bm-btn bm-btn-danger" :disabled="deletePending">{{ deletePending ? '删除中…' : '删除' }}</button>
        </footer>
      </form>
    </dialog>

    <Teleport to="body">
      <div v-if="imagePreview" class="bp-image-viewer" @click="closeImagePreview">
        <img :src="imagePreview.src" :alt="imagePreview.name || '图片'" @click.stop @contextmenu.prevent.stop="openImageMenu($event, imagePreview)">
        <button type="button" class="bp-image-viewer-close" title="关闭" aria-label="关闭" @click.stop="closeImagePreview">×</button>
        <span class="bp-image-viewer-name">{{ imagePreview.name || '图片' }}</span>
      </div>
      <div v-if="imageMenu.visible" class="bp-image-menu bp-cmenu" :style="{ left: `${imageMenu.x}px`, top: `${imageMenu.y}px` }" role="menu" @click.stop @contextmenu.prevent>
        <button type="button" @click="copyImage(imageMenu.image)">复制图片<span class="bp-image-menu-key">⌘C</span></button>
        <button type="button" @click="saveImage(imageMenu.image)">另存为…</button>
      </div>
    </Teleport>

    <OpenCodeSettingsDialog :open="kimiSettingsOpen" @close="kimiSettingsOpen = false" />
  </div>
</template>

<style scoped>
.bp-chat { position: relative; display: flex; width: calc(100% - 28px); height: calc(100vh - var(--bm-navbar-height) - 20px); margin: 10px 14px; min-width: 0; min-height: 0; overflow: hidden; border: 1px solid var(--bm-border-default); border-radius: 8px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-sm); --bp-chat-user-tint: color-mix(in srgb, var(--bm-accent-blue) 8%, var(--bm-bg-card)); --bp-chat-link: var(--bm-accent-blue-hover); --bp-chat-rail-width: 240px; }
.bp-chat-rail { display: flex; flex-direction: column; width: var(--bp-chat-rail-width); flex: none; min-height: 0; overflow: hidden; border-right: 1px solid var(--bm-border-default); background: var(--bm-bg-sidebar); transition: width 180ms cubic-bezier(.2, .7, .3, 1), border-color 160ms ease; }
.bp-chat.is-rail-collapsed .bp-chat-rail { width: 0; border-right-color: transparent; }
.bp-chat-rail-toggle { position: absolute; z-index: 8; top: 38%; left: var(--bp-chat-rail-width); transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; width: 20px; height: 34px; padding: 0; border: 1px solid var(--bm-border-default); border-radius: 999px; background: color-mix(in srgb, var(--bm-bg-card) 94%, transparent); color: var(--bm-text-secondary); box-shadow: 0 2px 7px rgb(55 53 47 / .1), inset 0 1px 0 #fff; cursor: pointer; overflow: hidden; transition: left 180ms cubic-bezier(.2, .7, .3, 1), width 180ms cubic-bezier(.2, .7, .3, 1), background 140ms ease, color 140ms ease, border-color 140ms ease, box-shadow 140ms ease; }
.bp-rail-toggle-chevron { width: 12px; height: 12px; flex: none; transition: transform 180ms ease; }
.bp-chat-rail-toggle:hover { width: 54px; flex-direction: row; gap: 2px; color: var(--bm-text-primary); border-color: var(--bm-border-strong, var(--bm-border-default)); background: var(--bm-bg-card); box-shadow: 0 4px 12px rgb(55 53 47 / .14), inset 0 1px 0 #fff; }
.bp-rail-toggle-label { max-width: 0; opacity: 0; overflow: hidden; white-space: nowrap; font-size: 10px; line-height: 1; transition: max-width 180ms ease, opacity 140ms ease; }
.bp-chat-rail-toggle:hover .bp-rail-toggle-label { max-width: 28px; opacity: 1; }
.bp-rail-toggle-close { display: none; }
.bp-chat.is-rail-collapsed .bp-chat-rail-toggle { left: 14px; }
.bp-chat.is-rail-collapsed .bp-rail-toggle-chevron { transform: rotate(180deg); }
.bp-chat.is-rail-collapsed .bp-rail-toggle-open { display: none; }
.bp-chat.is-rail-collapsed .bp-rail-toggle-close { display: inline; }
.bp-chat-rail-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 49px; padding: 9px 10px; border-bottom: 1px solid var(--bm-border-subtle); }
.bp-chat-rail-title { display: flex; flex: 1; align-items: center; gap: 4px; min-width: 0; }
.bp-chat-rail-title h2 { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bp-chat-codex-dot { position: relative; display: inline-grid; place-items: center; width: 14px; height: 14px; flex: none; }
.bp-chat-codex-dot::after { content: attr(data-tooltip); position: absolute; top: calc(100% + 8px); left: -6px; z-index: 90; padding: 4px 8px; border-radius: 6px; background: var(--bm-text-primary); color: #fff; font: 10.5px/1.4 var(--bm-font-body); white-space: nowrap; opacity: 0; transform: translateY(-2px); pointer-events: none; box-shadow: 0 4px 14px rgb(55 53 47 / .18); transition: opacity 120ms ease, transform 120ms ease; }
.bp-chat-codex-dot:hover::after { opacity: 1; transform: none; }
.bp-chat-codex-dot i { width: 7px; height: 7px; border-radius: 50%; background: #8b5cf6; box-shadow: 0 0 0 2px color-mix(in srgb, #8b5cf6 20%, transparent); }
.bp-chat-rail-actions { display: flex; flex: none; align-items: center; gap: 2px; }
.bp-chat-rail-actions > button { position: relative; width: 24px; height: 24px; }
.bp-chat-rail-actions > button::after { content: attr(data-tooltip); position: absolute; top: calc(100% + 7px); right: 0; z-index: 90; padding: 4px 8px; border-radius: 6px; background: var(--bm-text-primary); color: #fff; font: 10.5px/1.4 var(--bm-font-body); white-space: nowrap; opacity: 0; transform: translateY(-2px); pointer-events: none; box-shadow: 0 4px 14px rgb(55 53 47 / .18); transition: opacity 120ms ease, transform 120ms ease; }
.bp-chat-rail-actions > button:hover::after, .bp-chat-rail-actions > button:focus-visible::after { opacity: 1; transform: none; }
.bp-chat-rail-actions > button:hover, .bp-chat-rail-actions > button:focus-visible { z-index: 30; }
.bp-chat-new-session { display: grid; place-items: center; width: 27px; height: 27px; flex: none; padding: 0; border: 1px solid var(--bm-border-subtle); border-radius: 50%; background: color-mix(in srgb, var(--bm-bg-card) 82%, transparent); color: var(--bm-text-secondary); }
.bp-chat-new-session:hover:not(:disabled) { background: var(--bm-accent-blue); color: #fff; }
.bp-chat-new-session:disabled svg { opacity: .45; }
.bp-chat-new-session svg { width: 14px; height: 14px; }
.bp-chat-mode-toggle { display: grid; place-items: center; width: 27px; height: 27px; flex: none; padding: 0; border: 1px solid var(--bm-border-subtle); border-radius: 50%; background: color-mix(in srgb, var(--bm-bg-card) 82%, transparent); color: var(--bm-text-secondary); transition: background var(--kimi-duration-fast) var(--kimi-ease-out), color var(--kimi-duration-fast) var(--kimi-ease-out); }
.bp-chat-mode-toggle:hover { background: var(--bm-bg-card); color: var(--bm-accent-blue); }
.bp-chat-mode-toggle svg { width: 13px; height: 13px; transition: transform var(--kimi-duration-fast) var(--kimi-ease-out); }
.bp-chat-mode-toggle:hover svg { transform: rotate(180deg); }
.bp-chat-codex-foot { margin: 0 12px 10px; padding: 9px 12px; border: 1px dashed var(--bm-border-subtle); border-radius: 10px; color: var(--bm-text-muted); font-size: 10px; text-align: center; }
.bp-chat-rail-head h2 { display: inline-block; margin: 0; color: var(--bm-text-primary); font: 600 17px/1.15 var(--bm-font-ui); letter-spacing: -.02em; transform-origin: left bottom; transition: transform 260ms cubic-bezier(.34, 1.56, .64, 1), color 180ms ease; }
.bp-chat-rail-head h2:hover { transform: rotate(-2deg) scale(1.03); color: color-mix(in srgb, var(--bm-text-primary) 78%, var(--bm-accent-blue)); }
.bp-chat-refresh, .bp-chat-search-toggle { display: grid; place-items: center; width: 27px; height: 27px; flex: none; padding: 0; border: 1px solid var(--bm-border-subtle); border-radius: 50%; background: color-mix(in srgb, var(--bm-bg-card) 82%, transparent); color: var(--bm-text-secondary); }
.bp-chat-search-toggle:hover { background: var(--bm-bg-card); color: var(--bm-accent-blue); }
.bp-chat-search-toggle svg { width: 13px; height: 13px; }
.bp-chat-head-search { display: flex; align-items: center; gap: 4px; width: 100%; }
.bp-chat-head-search .bm-form-control { flex: 1; min-width: 0; padding: 5px 8px; border-color: transparent; font-size: 12px; background: var(--bm-bg-hover); }
.bp-chat-search-close { display: grid; place-items: center; width: 22px; height: 22px; flex: none; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); font-size: 15px; line-height: 1; }
.bp-chat-search-close:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-chat-refresh:hover:not(:disabled) { background: var(--bm-bg-card); color: var(--bm-accent-blue); }
.bp-chat-refresh svg { width: 14px; height: 14px; }
.bp-chat-refresh.spinning svg { animation: bpChatSpin 900ms linear infinite; }
@keyframes bpChatSpin { to { transform: rotate(360deg); } }
.bp-chat-status-tabs { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: 2px; margin: 8px 8px 4px; padding: 2px; border-radius: 9px; background: var(--bm-bg-hover); }
.bp-chat-tabs-thumb { position: absolute; top: 2px; bottom: 2px; left: 2px; width: calc(50% - 3px); border-radius: 7px; background: var(--bm-bg-card); box-shadow: 0 1px 3px rgb(0 0 0 / .1); pointer-events: none; transition: transform 240ms cubic-bezier(.3, .9, .35, 1); }
.bp-chat-status-tabs button { position: relative; z-index: 1; height: 27px; padding: 0 4px; border: 0; border-radius: 7px; background: transparent; color: var(--bm-text-secondary); font-size: 12.5px; transition: color var(--kimi-duration-fast) var(--kimi-ease-out); }
.bp-chat-status-tabs button:hover { color: var(--bm-text-primary); }
.bp-chat-status-tabs button.active { background: transparent; color: var(--bm-text-primary); font-weight: 650; box-shadow: none; }
.bp-chat-run-ring { width: 11px; height: 11px; flex: none; border-radius: 50%; background: conic-gradient(from 90deg, color-mix(in srgb, var(--bm-text-primary) 11%, transparent) 0 62%, color-mix(in srgb, var(--bm-text-primary) 58%, transparent) 62% 100%); -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px)); mask: radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px)); animation: bpChatRunRing 900ms linear infinite; }
.bp-chat-wait-dot { width: 6px; height: 6px; flex: none; border-radius: 50%; background: #f59e0b; box-shadow: 0 0 0 2px color-mix(in srgb, #f59e0b 18%, transparent); }
.bp-chat-failed { flex: none; padding: 0 5px; border-radius: 999px; background: color-mix(in srgb, #ef4444 12%, transparent); color: #b91c1c; font-size: 9px; line-height: 15px; }
.bp-chat-error-card { display: flex; gap: 9px; margin: 10px 0 16px; padding: 10px 12px; border: 1px solid color-mix(in srgb, #ef4444 30%, var(--bm-border-default)); border-radius: 10px; background: color-mix(in srgb, #ef4444 6%, var(--bm-bg-card)); }
.bp-chat-error-card > svg { width: 16px; height: 16px; flex: none; margin-top: 1px; color: #dc2626; }
.bp-chat-error-card strong { display: block; color: #b91c1c; font-size: 12.5px; font-weight: 600; }
.bp-chat-error-card p { margin: 3px 0 0; color: var(--bm-text-secondary); font: 10.5px/1.5 var(--bm-font-data); white-space: pre-wrap; }
@keyframes bpChatRunRing { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .bp-chat-run-ring { animation: none; } .bp-chat-side-btn .bp-chat-side-live { animation: none; } }
.bp-chat-filters { display: flex; gap: 3px; padding: 2px 8px 4px; }
.bp-chat-filter { height: 23px; padding: 0 8px; border: 0; border-radius: 5px; background: transparent; color: var(--bm-text-secondary); font-size: 11px; }
.bp-chat-filter:hover { background: var(--bm-bg-hover); }
.bp-chat-filter.active { background: var(--bm-bg-card); color: var(--bm-text-primary); font-weight: 650; box-shadow: var(--bm-shadow-sm); }
.bp-chat-filter span { margin-left: 3px; color: var(--bm-text-muted); font: 9px var(--bm-font-data); }
.bp-chat-list { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 2px 4px 10px; }
.bp-chat-list.is-switching { animation: bpChatListIn 220ms cubic-bezier(.2, .72, .3, 1); }
.bp-chat-list.is-switching.from-left { animation-name: bpChatListInLeft; }
@keyframes bpChatListIn { from { opacity: .45; transform: translate3d(18px, 0, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@keyframes bpChatListInLeft { from { opacity: .45; transform: translate3d(-18px, 0, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
.bp-chat-row { position: relative; display: flex; align-items: center; min-width: 0; border-radius: 6px; user-select: none; }
.bp-chat-row:hover { background: var(--bm-bg-hover); }
.bp-chat-row.active { background: color-mix(in srgb, var(--bm-text-primary) 7%, var(--bm-bg-card)); color: var(--bm-text-primary); }
.bp-chat-row.active:hover { background: color-mix(in srgb, var(--bm-text-primary) 9.5%, var(--bm-bg-card)); }
.bp-chat-row.selected:not(.active) { background: var(--bm-bg-hover); }
.bp-chat-list.has-multi-selection .bp-chat-row.selected { background: color-mix(in srgb, var(--bm-text-primary) 8%, var(--bm-bg-card)); }
.bp-chat-list.has-multi-selection .bp-chat-row.selected .bp-chat-card { color: var(--bm-text-primary); }
.bp-chat-card { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 7px; min-width: 0; min-height: 35px; flex: 1; padding: 6px 8px 6px 7px; border: 0; border-radius: 6px; background: transparent; color: var(--bm-text-secondary); text-align: left; }
.bp-chat-row.active .bp-chat-card { color: var(--bm-text-primary); }
.bp-chat-card strong { min-width: 0; overflow: hidden; color: #1d1d1f; font-size: 14.5px; font-weight: 600; line-height: 1.45; text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-row.active strong { color: var(--bm-text-primary); font-weight: 650; }
.bp-chat-pin { display: inline-flex; align-items: center; margin-right: 4px; color: var(--bm-text-secondary); vertical-align: -3.5px; line-height: 1; }
.bp-chat-pin svg { width: 14px; height: 14px; display: block; }
.bp-chat-emoji { display: inline-block; width: 17px; height: 17px; margin-right: 5px; vertical-align: -3px; object-fit: contain; pointer-events: none; user-select: none; -webkit-user-drag: none; }
.bp-chat-head-emoji { display: inline-block; width: 18px; height: 18px; margin-right: 6px; vertical-align: -3.5px; object-fit: contain; pointer-events: none; user-select: none; -webkit-user-drag: none; }
.bp-chat-pin-sep { display: flex; align-items: center; gap: 8px; margin: 7px 2px 4px; color: var(--bm-text-muted); font-size: 10.5px; line-height: 1.3; }
.bp-chat-pin-sep::before, .bp-chat-pin-sep::after { content: ''; height: 1px; flex: 1; background: var(--bm-border-subtle); }
.bp-chat-card-meta { display: inline-flex; align-items: center; gap: 5px; min-width: 0; color: var(--bm-text-muted); font: 10.5px var(--bm-font-data); }
.bp-chat-card-meta time { flex: none; }
.bp-chat-card-meta:has(.bp-chat-run-ring) time { display: none; }
.bp-chat-live { display: inline-flex; align-items: center; gap: 3px; flex: none; padding: 0 4px; border-radius: 999px; background: var(--bm-bg-hover); color: var(--bm-text-muted); font-size: 9px; line-height: 14px; }
.bp-chat-live i { width: 4px; height: 4px; border-radius: 50%; background: currentColor; }
.bp-chat-live.is-running { color: var(--bm-accent-blue); background: color-mix(in srgb, var(--bm-accent-blue) 10%, transparent); }
.bp-chat-live.is-running i { animation: bpChatLiveDot 1.2s var(--kimi-ease-in-out) infinite; }
@keyframes bpChatLiveDot { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
.bp-chat-live.is-approval, .bp-chat-live.is-question { color: #b45309; background: color-mix(in srgb, #f59e0b 13%, transparent); }
.bp-chat-live.is-done { color: #15803d; background: color-mix(in srgb, #22c55e 12%, transparent); }
.bp-chat-live.is-failed { color: #b91c1c; background: color-mix(in srgb, #ef4444 10%, transparent); }
.bp-chat-live.is-stopped { color: var(--bm-text-muted); }
.bp-chat-menu-trigger { display: grid; place-items: center; width: 22px; height: 22px; flex: none; margin-right: 2px; padding: 0; border: 0; border-radius: 5px; background: transparent; color: var(--bm-text-muted); opacity: .55; }
.bp-chat-row:hover .bp-chat-menu-trigger, .bp-chat-row.active .bp-chat-menu-trigger, .bp-chat-menu-trigger:focus-visible { opacity: 1; }
.bp-chat-menu-trigger:hover { background: var(--bm-bg-card); color: var(--bm-text-primary); }
.bp-chat-row.active .bp-chat-menu-trigger { color: color-mix(in srgb, var(--bm-bg-card) 70%, transparent); }
.bp-chat-row.active .bp-chat-menu-trigger:hover { background: color-mix(in srgb, var(--bm-bg-card) 16%, transparent); color: var(--bm-bg-card); }
.bp-chat-menu-trigger svg { width: 14px; height: 14px; }
.bp-chat-children-toggle { display: flex; align-items: center; gap: 4px; width: 100%; padding: 2px 9px 5px 22px; border: 0; background: transparent; color: var(--bm-text-muted); font-size: 10.5px; text-align: left; }
.bp-chat-children-toggle svg { width: 11px; height: 11px; }
.bp-chat-children-toggle:hover { color: var(--bm-accent-blue-hover); }
.bp-chat-children { margin-left: 13px; padding-left: 5px; border-left: 1px solid var(--bm-border-default); }
.bp-chat-row.is-sub { margin-left: 0; }
.bp-chat-card.is-sub { min-height: 31px; padding-block: 5px; }
.bp-chat-card.is-sub strong { font-size: 12px; }
.bp-chat-empty-list { padding: 24px 10px; color: var(--bm-text-muted); text-align: center; font-size: 12px; }
.bp-chat-main { position: relative; display: flex; flex-direction: column; flex: 1; min-width: 0; background: var(--bm-bg-card); zoom: var(--bp-chat-zoom, 1); transition: padding-left 180ms cubic-bezier(.2, .7, .3, 1); }
.bp-chat-main.is-composer-expanded .bp-chat-thread,
.bp-chat-main.is-composer-expanded .bp-chat-latest { display: none; }
.bp-chat.is-rail-collapsed .bp-chat-main { padding-left: 24px; }
.bp-chat-head { display: flex; align-items: center; gap: 8px; min-height: 49px; flex: none; padding: 10px 18px; border-bottom: 1px solid var(--bm-border-subtle); }
.bp-chat-head h2 { min-width: 0; overflow: hidden; font-family: var(--bm-font-ui); font-size: 14px; font-weight: 600; letter-spacing: -.01em; text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-head-title { display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; margin: -3px 0 -3px -6px; padding: 3px 6px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--bm-text-primary); font-family: var(--bm-font-ui); font-size: 14px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; cursor: pointer; transition: background 140ms ease, border-color 140ms ease; }
.bp-chat-head-title > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.bp-chat-head-title svg { width: 12px; height: 12px; flex: none; color: var(--bm-text-muted); transition: transform 160ms ease, color 140ms ease; }
.bp-chat-head-title:hover, .bp-chat-head-title.active { background: var(--bm-bg-hover); border-color: var(--bm-border-subtle); }
.bp-chat-head-title:hover svg { color: var(--bm-text-secondary); }
.bp-chat-head-title.active svg { transform: rotate(180deg); }
.bp-chat-quick-switch { position: fixed; z-index: 75; display: flex; flex-direction: column; gap: 1px; width: min(264px, calc(100vw - 16px)); max-height: min(330px, 52vh); padding: 4px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; border: 1px solid rgb(0 0 0 / .08); border-radius: 10px; background: var(--bm-bg-card); color: var(--bm-text-primary); box-shadow: 0 1px 2px rgb(0 0 0 / .05), 0 8px 24px rgb(0 0 0 / .12); animation: bp-chat-menu-in 120ms cubic-bezier(.22, 1, .36, 1); }
.bp-chat-quick-item { display: flex; align-items: center; gap: 8px; width: 100%; height: 30px; min-height: 30px; padding: 0 8px; border: 0; border-radius: 6px; background: transparent; color: var(--bm-text-primary); font-size: 12.5px; line-height: 1.2; text-align: left; }
.bp-chat-quick-item:hover, .bp-chat .bp-chat-quick-item:focus-visible { background: var(--bm-bg-hover); outline: none; }
.bp-chat-quick-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; }
.bp-chat-quick-time { flex: none; color: var(--bm-text-muted); font: 10px var(--bm-font-data); white-space: nowrap; }
.bp-chat-quick-empty { margin: 0; padding: 9px 8px; color: var(--bm-text-muted); font-size: 11.5px; text-align: center; }
.bp-chat-side-btn { display: inline-flex; align-items: center; gap: 4px; flex: none; height: 24px; margin-left: auto; padding: 0 7px; border: 1px solid var(--bm-border-subtle); border-radius: 999px; background: transparent; color: var(--bm-text-muted); font-size: 10.5px; }
.bp-chat-side-btn:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-chat-side-btn.active { border-color: var(--bm-accent-blue); color: var(--bm-accent-blue); background: color-mix(in srgb, var(--bm-accent-blue) 7%, transparent); }
.bp-chat-side-btn svg { width: 13px; height: 13px; }
.bp-chat-side-btn.is-running { border-color: color-mix(in srgb, var(--bm-accent-blue) 45%, var(--bm-border-subtle)); color: var(--bm-accent-blue); }
.bp-chat-side-btn .bp-chat-side-live { width: 5px; height: 5px; margin-left: 1px; flex: none; border-radius: 50%; background: currentColor; animation: bpChatSideLive 1.1s var(--kimi-ease-in-out) infinite; }
@keyframes bpChatSideLive { 0%, 100% { opacity: .3; transform: scale(.75); } 50% { opacity: 1; transform: scale(1); } }
.bp-chat-fork-hint { margin: 0; color: var(--bm-text-muted); font-size: 10px; line-height: 1.5; }
.bp-chat-parent { max-width: 34%; overflow: hidden; color: var(--bm-text-muted); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-notice { display: flex; align-items: center; gap: 8px; justify-content: space-between; margin: 7px 16px 0; }
.bp-chat-notice span { min-width: 0; overflow-wrap: anywhere; }
.bp-chat-notice-close { flex: none; width: 18px; height: 18px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); font-size: 14px; line-height: 1; cursor: pointer; }
.bp-chat-notice-close:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-kimi-auth-strip { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 10px 16px 0; padding: 8px 10px 8px 12px; border: 1px solid color-mix(in srgb, #f59e0b 35%, var(--bm-border-subtle)); border-radius: 8px; background: color-mix(in srgb, #f59e0b 9%, var(--bm-bg-card)); color: var(--bm-text-secondary); font-size: 11.5px; }
.bp-kimi-auth-strip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bp-kimi-auth-strip .bm-btn { flex: none; }
/* Chat dialogs: quiet GPT-style sheet. */
.bp-dialog.bp-chat-rename { width: min(92vw, 444px); max-width: 444px; padding: 0; overflow: hidden; border: 1px solid color-mix(in srgb, var(--bm-text-primary) 8%, transparent); border-radius: 18px; background: var(--bm-bg-card); box-shadow: 0 24px 64px rgb(0 0 0 / .2), 0 4px 14px rgb(0 0 0 / .06); }
.bp-dialog.bp-chat-rename::before { display: none; }
.bp-chat-rename::backdrop { background: rgb(15 15 15 / .34); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
.bp-chat-rename .bm-modal-header { padding: 20px 22px 10px; border-bottom: 0; }
.bp-chat-rename .bm-modal-header h2 { color: var(--bm-text-primary); font-family: var(--bm-font-ui); font-size: 17px; font-weight: 650; letter-spacing: -.015em; }
.bp-chat-rename .bm-modal-body { padding: 0 22px 20px; }
.bp-chat-rename .bm-modal-body label { display: block; color: var(--bm-text-secondary); font-family: var(--bm-font-ui); font-size: 12.5px; font-weight: 500; }
.bp-chat-rename .bm-form-control { width: 100%; height: 40px; margin-top: 8px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--bm-text-primary) 12%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--bm-bg-card) 96%, var(--bm-text-primary)); color: var(--bm-text-primary); font: 400 14px/1.3 var(--bm-font-ui); box-shadow: none; transition: border-color 140ms ease, box-shadow 140ms ease; }
.bp-chat-rename .bm-form-control:focus { outline: none; border-color: color-mix(in srgb, var(--bm-text-primary) 26%, transparent); box-shadow: 0 0 0 3px rgb(13 13 13 / .06); }
.bp-chat-rename .bm-modal-footer { gap: 8px; padding: 0 22px 20px; border-top: 0; }
.bp-chat-rename .bm-btn { min-height: 38px; padding: 0 17px; border: 0; border-radius: 999px; font: 500 13px var(--bm-font-ui); white-space: nowrap; }
.bp-chat-rename .bm-btn-ghost { background: transparent; color: var(--bm-text-secondary); }
.bp-chat-rename .bm-btn-ghost:hover:not(:disabled) { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-chat-rename .bm-btn-primary { background: #111; color: #fff; box-shadow: none; }
.bp-chat-rename .bm-btn-primary:hover:not(:disabled) { background: #2c2c2c; }
.bp-chat-rename .bm-btn-danger { background: #d93025; color: #fff; }
.bp-chat-rename .bm-btn-danger:hover:not(:disabled) { background: #b42318; }
.bp-chat-rename .bm-btn:disabled { opacity: .5; }
.bp-chat-rename .bp-chat-fork-hint { margin: 10px 0 0; color: var(--bm-text-muted); font: 400 11.5px/1.55 var(--bm-font-ui); }
.bp-chat-thread { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: none; scrollbar-gutter: stable; }
.bp-chat-thread.is-scrolled { mask-image: linear-gradient(to bottom, transparent 0, #000 28px); -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 28px); }
.bp-kimi-working-row { padding: 2px 0 4px; }
.bp-kimi-working-row.is-static .wi-label { display: none; }
.bp-chat-transcript { width: min(100%, 1600px); min-height: 100%; margin: 0 auto; padding: 24px 40px 72px; user-select: text; -webkit-user-select: text; }
.bp-chat-load-earlier { display: flex; justify-content: center; padding: 4px 0 14px; }
.bp-chat-load-earlier button { height: 26px; padding: 0 12px; border: 1px solid var(--bm-border-subtle); border-radius: 999px; background: var(--bm-bg-card); color: var(--bm-text-secondary); font-size: 10.5px; }
.bp-chat-load-earlier button:hover { border-color: var(--bm-border-default); color: var(--bm-text-primary); }
.bp-chat-markdown, .bp-chat-user-text { user-select: text; -webkit-user-select: text; }
.bp-chat-thread.is-switching { animation: bpChatSwitchIn 260ms cubic-bezier(.2, .72, .3, 1); will-change: transform, opacity; }
.bp-chat-thread.is-switching.from-left { animation-name: bpChatSwitchInLeft; }
@keyframes bpChatSwitchIn { from { opacity: .3; transform: translate3d(34px, 0, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@keyframes bpChatSwitchInLeft { from { opacity: .3; transform: translate3d(-34px, 0, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
.bp-chat-jumps { position: absolute; left: 5px; top: 50%; z-index: 3; display: flex; flex-direction: column; gap: 4px; max-height: 66%; padding: 2px 0; transform: translateY(-50%); }
.bp-chat-jump { position: relative; width: 13px; height: 3px; padding: 0; border: 0; border-radius: 2px; background: color-mix(in srgb, var(--bm-text-muted) 34%, transparent); cursor: pointer; transition: background 140ms ease, width 140ms ease; }
.bp-chat-jump:hover, .bp-chat-jump.active { width: 21px; background: var(--bm-accent-blue); }
.bp-chat-jump span { position: absolute; left: 27px; top: 50%; max-width: 280px; overflow: hidden; padding: 4px 8px; border-radius: 7px; background: var(--bm-text-primary); color: var(--bm-bg-card); font-size: 10px; white-space: nowrap; text-overflow: ellipsis; opacity: 0; pointer-events: none; transform: translateY(-50%) scale(.96); transition: opacity 140ms ease, transform 140ms ease; }
.bp-chat-jump:hover span { opacity: 1; transform: translateY(-50%) scale(1); }
.bp-chat-msg { margin: 0 0 18px; opacity: 1; translate: 0; transition: opacity 180ms ease-out, translate 180ms ease-out; }
.bp-chat button:active:not(:disabled) { scale: .97; }
.bp-chat-user { display: flex; flex-direction: column; align-items: flex-end; margin-top: 28px; }
.bp-chat-user.is-chip-only { margin-top: 12px; }
.bp-chat-user-pills { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; max-width: min(82%, 650px); margin-bottom: 6px; }
.bp-chat-user-pill { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; padding: 10px 14px; border-radius: 16px; background: color-mix(in srgb, var(--bm-text-primary) 5%, var(--bm-bg-card)); color: var(--bm-accent-blue, #2563eb); font-size: 14px; line-height: 1.35; }
.bp-chat-user-pill svg { width: 17px; height: 17px; flex: none; }
.bp-chat-user-pill-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-user-card { max-width: min(82%, 650px); overflow: hidden; border-radius: 24px; corner-shape: superellipse(1.35); background: var(--bp-chat-user-tint, var(--bm-bg-hover)); color: var(--bm-text-primary); }
.bp-chat-user-content { position: relative; padding: 12px 15px; }
.bp-chat-user-content.is-collapsed { max-height: 164px; overflow: hidden; }
.bp-chat-user-content.is-collapsed::after { position: absolute; right: 0; bottom: 0; left: 0; height: 54px; background: linear-gradient(transparent, var(--bp-chat-user-tint, var(--bm-bg-hover)) 85%); content: ''; pointer-events: none; }
.bp-chat-user-text { font-size: 14.5px; line-height: 1.72; overflow-wrap: anywhere; white-space: pre-wrap; }
.bp-chat-expand-user { position: relative; z-index: 1; display: flex; align-items: center; gap: 2px; margin: -3px auto 7px; padding: 3px 9px; border: 1px solid var(--bm-border-subtle); border-radius: 10px; background: var(--bm-bg-card); color: var(--bm-text-secondary); font-size: 10px; }
.bp-chat-expand-user svg { width: 11px; height: 11px; }
.bp-chat-attachments { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 7px; margin-top: 9px; }
.bp-chat-attachments img { display: block; width: 100%; max-height: 320px; object-fit: contain; border-radius: 7px; background: var(--bm-bg-card); }
.bp-chat-attachment-fallback { display: block; padding: 9px; border: 1px dashed var(--bm-border-default); border-radius: 7px; color: var(--bm-text-muted); font-size: 10px; overflow-wrap: anywhere; }
.bp-chat-actions { display: flex; align-items: center; justify-content: flex-end; gap: 7px; min-height: 18px; margin-top: 2px; color: var(--bm-text-muted); font-size: 9.5px; opacity: 0; transition: opacity 120ms ease; }
.bp-chat-steer-meta { display: flex; justify-content: flex-end; margin: 4px 0 0; user-select: none; }
.bp-chat-steer-receipt { display: inline-flex; align-items: center; gap: 4px; color: var(--bm-text-muted); font-size: 11px; line-height: 1.5; white-space: nowrap; }
.bp-chat-steer-receipt.is-accepted { color: var(--bm-accent-blue); }
.bp-chat-msg:hover > .bp-chat-actions, .bp-chat-msg:focus-within > .bp-chat-actions { opacity: 1; }
.bp-chat-actions button { padding: 2px 3px; border: 0; background: transparent; color: inherit; font-size: 10px; }
.bp-chat-action-btn { display: inline-grid !important; place-items: center; width: 18px; height: 18px; padding: 0 !important; border-radius: 4px; opacity: .7; }
.bp-chat-action-btn:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); opacity: 1; }
.bp-chat-action-btn svg { width: 13px; height: 13px; }
.bp-chat-actions button:hover { color: var(--bm-text-primary); }
.bp-chat-assistant-item { margin-bottom: 14px; }
.bp-chat-assistant-item .bp-chat-markdown :deep(p:last-child) { margin-bottom: 0; }
.bp-chat-assistant-item.is-streaming .bp-chat-markdown > :last-child::after { content: ''; display: inline-block; width: 2px; height: 1.02em; margin-left: 2px; border-radius: 1px; background: currentColor; opacity: .55; vertical-align: -2px; animation: bp-chat-caret 1s steps(2, start) infinite; }
@keyframes bp-chat-caret { 50% { opacity: 0; } }
.bp-chat-markdown :deep(h5), .bp-chat-markdown :deep(h6) { font-family: inherit; }
.bp-chat-assistant-item .bp-chat-actions { justify-content: flex-start; }
.bp-chat-copy-all { display: flex; align-items: center; gap: 2px; margin: 6px 0 4px; }
.bp-chat-copy-all-btn { display: inline-grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--bm-text-muted); opacity: .78; cursor: pointer; transition: color 120ms ease, background 120ms ease, opacity 120ms ease; }
.bp-chat-copy-all-btn:hover:not(:disabled) { background: var(--bm-bg-hover); color: var(--bm-text-primary); opacity: 1; }
.bp-chat-copy-all-btn:disabled { opacity: .4; cursor: default; }
.bp-chat-copy-all-btn.is-copied { color: var(--bm-accent-blue); }
.bp-chat-copy-all-btn svg { width: 17px; height: 17px; }
.bp-chat-end-time { margin-left: 8px; color: var(--bm-text-muted); font-size: 12.5px; line-height: 1; opacity: 0; transform: translateX(-3px); transition: opacity 140ms ease, transform 140ms ease; pointer-events: none; }
.bp-chat-copy-all:hover .bp-chat-end-time, .bp-chat-copy-all:focus-within .bp-chat-end-time { opacity: 1; transform: none; }
.bp-chat-markdown { color: var(--bm-text-primary); font-family: var(--bm-font-ui); font-size: 15px; line-height: 1.78; overflow-wrap: anywhere; }
.bp-chat-markdown :deep(p) { margin: 0 0 12px; }
.bp-chat-markdown :deep(p:last-child) { margin-bottom: 0; }
.bp-chat-markdown :deep(h1), .bp-chat-markdown :deep(h2), .bp-chat-markdown :deep(h3), .bp-chat-markdown :deep(h4) { margin: 20px 0 8px; font-family: inherit; font-size: 17px; font-weight: 650; line-height: 1.45; }
.bp-chat-markdown :deep(ul), .bp-chat-markdown :deep(ol) { margin: 6px 0 12px; padding-left: 23px; }
.bp-chat-markdown :deep(li) { margin: 3px 0; padding-left: 2px; }
.bp-chat-markdown :deep(a) { color: var(--bp-chat-link, var(--bm-accent-blue-hover)); text-decoration: none; }
.bp-chat-markdown :deep(a:hover) { text-decoration: underline; text-underline-offset: 3px; }
.bp-chat-markdown :deep(a.bp-chat-file-link) { color: var(--bp-chat-link, var(--bm-accent-blue-hover)); text-decoration: underline; text-underline-offset: 2px; text-decoration-thickness: 1px; cursor: pointer; }
.bp-chat-markdown :deep(a.bp-chat-file-link:hover) { color: color-mix(in srgb, var(--bp-chat-link, var(--bm-accent-blue)) 76%, var(--bm-text-primary)); }
.bp-chat-markdown :deep(code) { padding: 1px 4px; border-radius: 4px; background: var(--bm-bg-hover); font: 12.5px var(--bm-font-mono); }
.bp-chat-markdown :deep(blockquote) { margin: 10px 0; padding: 2px 0 2px 12px; border-left: 2px solid var(--bm-border-strong); color: var(--bm-text-secondary); }
.bp-chat-markdown :deep(table) { width: max-content; max-width: 100%; margin: 10px 0 14px; border-collapse: collapse; font-size: 12.5px; }
.bp-chat-markdown :deep(th), .bp-chat-markdown :deep(td) { padding: 6px 9px; border: 1px solid var(--bm-border-default); text-align: left; }
.bp-chat-markdown :deep(th) { background: var(--bm-bg-hover); font-weight: 600; }
.bp-chat-markdown :deep(img) { max-width: 100%; }
.bp-chat-markdown :deep(hr) { margin: 20px 0; border: 0; border-top: 1px solid var(--bm-border-subtle); }
.bp-chat-markdown :deep(.katex) { font-size: 1.04em; }
.bp-chat-markdown :deep(.katex-display) { margin: 12px 0; padding: 4px 0; overflow-x: auto; overflow-y: hidden; }
.bp-chat-markdown :deep(.bp-chat-math-block) { margin: 4px 0 10px; overflow-x: auto; }
.bp-chat-markdown :deep(.bp-chat-code) { margin: 10px 0 14px; overflow: hidden; border: 1px solid var(--bm-border-subtle); border-radius: 8px; background: var(--bm-bg-page); }
.bp-chat-markdown :deep(.bp-chat-code-head) { display: flex; align-items: center; justify-content: space-between; padding: 5px 9px; border-bottom: 1px solid var(--bm-border-subtle); color: var(--bm-text-muted); font: 10px var(--bm-font-data); }
.bp-chat-markdown :deep(.bp-chat-code-head button) { padding: 1px 4px; border: 0; background: transparent; color: var(--bm-text-muted); font-size: 9px; }
.bp-chat-markdown :deep(.bp-chat-code-head button:hover) { color: var(--bm-text-primary); }
.bp-chat-markdown :deep(.bp-chat-code pre) { margin: 0; padding: 12px 14px; overflow: auto; font: 12.5px/1.65 var(--bm-font-mono); tab-size: 2; }
.bp-chat-markdown :deep(.bp-chat-code code) { padding: 0; background: transparent; font: inherit; }
.bp-chat-markdown :deep(.bp-chat-code .hljs-keyword), .bp-chat-markdown :deep(.bp-chat-code .hljs-selector-tag), .bp-chat-markdown :deep(.bp-chat-code .hljs-literal) { color: #8250df; }
.bp-chat-markdown :deep(.bp-chat-code .hljs-string), .bp-chat-markdown :deep(.bp-chat-code .hljs-attr) { color: #0a7d4f; }
.bp-chat-markdown :deep(.bp-chat-code .hljs-number), .bp-chat-markdown :deep(.bp-chat-code .hljs-title), .bp-chat-markdown :deep(.bp-chat-code .hljs-built_in) { color: #0969da; }
.bp-chat-markdown :deep(.bp-chat-code .hljs-comment) { color: var(--bm-text-muted); }
.bp-chat-msg.bp-chat-reasoning { margin-bottom: 4px; }
.bp-chat-reasoning summary { display: flex; align-items: center; gap: 6px; width: fit-content; max-width: 100%; padding: 1px 0; color: var(--bm-text-secondary); font-size: 13px; line-height: 1.45; cursor: pointer; list-style: none; user-select: none; }
.bp-chat-reasoning summary::-webkit-details-marker { display: none; }
.bp-chat-reasoning summary::before { display: none; content: none; }
.bp-chat-reasoning[open] > summary::before { transform: none; }
.bp-chat-reasoning-content { margin: 7px 0 0 5px; padding: 8px 0 8px 13px; border-left: 1px solid var(--bm-border-default); color: var(--bm-text-secondary); font-size: 12.5px; line-height: 1.7; overflow-wrap: anywhere; white-space: pre-wrap; }
.bp-chat-commentary { margin-bottom: 4px; }
.bp-chat-commentary > summary { display: flex; align-items: center; gap: 6px; width: fit-content; max-width: 100%; padding: 0; color: var(--bm-text-secondary); font-size: 13px; line-height: 1.35; cursor: pointer; list-style: none; user-select: none; }
.bp-chat-commentary > summary::-webkit-details-marker { display: none; }
.bp-chat-commentary > summary::before { display: none; content: none; }
.bp-chat-commentary[open] > summary::before { transform: none; }
.bp-chat-commentary-body { margin: 6px 0 0 5px; padding-left: 13px; border-left: 1px solid var(--bm-border-default); color: var(--bm-text-secondary); font-size: 12.5px; line-height: 1.65; }
.bp-chat-commentary-body p { margin: 0 0 8px; white-space: pre-wrap; }
.bp-chat-commentary-body p:last-child { margin-bottom: 0; }
.bp-chat-reasoning-part { margin: 0 0 8px; }
.bp-chat-reasoning-part:last-child { margin-bottom: 0; }
.bp-chat-msg.bp-chat-skill { margin-bottom: 6px; }
.bp-chat-msg.bp-chat-skill + .bp-chat-msg:not(.bp-chat-skill) { margin-top: 12px; }
.bp-chat-skill { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--bm-text-muted); font-size: 12px; }
.bp-chat-skill svg { width: 13px; height: 13px; flex: none; }
.bp-chat-skill strong { min-width: 0; overflow: hidden; color: var(--bm-text-secondary); font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-skill time { margin-left: auto; font: 9px var(--bm-font-data); }
.bp-chat-row-icon { display: inline-grid; place-items: center; width: 16px; height: 16px; flex: none; color: var(--bm-text-muted); }
.bp-chat-row-icon svg { width: 14px; height: 14px; }
.bp-chat-row-time { flex: none; margin-left: 2px; color: var(--bm-text-muted); font-size: 11px; line-height: 1.5; }
.bp-chat-row-chevron { width: 11px; height: 11px; flex: none; margin-left: 1px; color: var(--bm-text-muted); opacity: .7; transition: transform 180ms cubic-bezier(.24, 1, .4, 1); }
.bp-chat-reasoning[open] > summary .bp-chat-row-chevron, .bp-chat-commentary[open] > summary .bp-chat-row-chevron { transform: rotate(90deg); }
.bp-chat-activity { margin: 1px 0; border: 0; border-radius: 0; background: transparent; overflow: visible; }
/* 展开/收起：给 details 内容做高度过渡（Electron 41 / Chromium 146 支持） */
.bp-chat-activity, .bp-chat-tool-detail, .bp-chat-reasoning, .bp-chat-commentary, .bp-chat-compaction, .bp-chat-filechanges { interpolate-size: allow-keywords; }
.bp-chat-activity::details-content, .bp-chat-tool-detail::details-content, .bp-chat-reasoning::details-content, .bp-chat-commentary::details-content, .bp-chat-compaction::details-content, .bp-chat-filechanges::details-content { block-size: 0; overflow: clip; content-visibility: hidden; transition: block-size 300ms cubic-bezier(.24, 1, .4, 1), content-visibility 300ms allow-discrete; }
.bp-chat-activity[open]::details-content, .bp-chat-tool-detail[open]::details-content, .bp-chat-reasoning[open]::details-content, .bp-chat-commentary[open]::details-content, .bp-chat-compaction[open]::details-content, .bp-chat-filechanges[open]::details-content { block-size: auto; content-visibility: visible; }
.bp-chat-activity > summary { display: flex; align-items: flex-start; gap: 7px; padding: 2px 2px; color: var(--bm-text-secondary); font-size: 13px; line-height: 1.45; cursor: pointer; list-style: none; user-select: none; }
.bp-chat-activity > summary::-webkit-details-marker { display: none; }
.bp-chat-activity-copy { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 2px; }
.bp-chat-activity-main { overflow-wrap: anywhere; }
.bp-chat-activity.is-running .bp-chat-activity-main { color: transparent; background: linear-gradient(90deg, var(--bm-text-secondary) 0%, var(--bm-text-secondary) 34%, var(--bm-text-primary) 48%, var(--bm-text-secondary) 62%, var(--bm-text-secondary) 100%); background-size: 260% 100%; -webkit-background-clip: text; background-clip: text; animation: bp-chat-shimmer 1.7s linear infinite; }
.bp-chat-activity.is-running .bp-chat-row-icon { animation: bp-chat-icon-pulse 1.5s ease-in-out infinite; }
@keyframes bp-chat-shimmer { from { background-position: 130% 0; } to { background-position: -130% 0; } }
@keyframes bp-chat-icon-pulse { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
.bp-chat-activity-chevron { width: 11px; height: 11px; flex: none; margin-top: 2px; color: var(--bm-text-muted); transition: transform 200ms cubic-bezier(.24, 1, .4, 1); }
.bp-chat-activity[open] > summary .bp-chat-activity-chevron, .bp-chat-compaction[open] > summary .bp-chat-activity-chevron { transform: rotate(90deg); }
.bp-chat-activity[open] > summary { border-bottom: 0; }
.bp-chat-activity-body { margin: 0; padding: 0 0 2px 17px; border-left: 0; }
.bp-chat-filechanges { margin: 6px 0 10px; border: 1px solid var(--bm-border-default); border-radius: 8px; background: var(--bm-bg-card); overflow: clip; }
.bp-chat-filechanges-head { display: flex; align-items: center; gap: 7px; padding: 6px 10px; color: var(--bm-text-secondary); font-size: 11.5px; list-style: none; cursor: pointer; user-select: none; }
.bp-chat-filechanges-head::-webkit-details-marker { display: none; }
.bp-chat-filechanges[open] .bp-chat-filechanges-head { border-bottom: 1px solid var(--bm-border-subtle); }
.bp-chat-filechanges-head svg { width: 14px; height: 14px; flex: none; color: var(--bm-text-muted); }
.bp-chat-filechanges-total { display: inline-flex; gap: 6px; margin-left: auto; font: 600 11px var(--bm-font-data); }
.bp-chat-filechange { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 10px; border: 0; background: transparent; text-align: left; }
.bp-chat-filechange + .bp-chat-filechange { border-top: 1px solid var(--bm-border-subtle); }
.bp-chat-filechange:hover { background: var(--bm-bg-hover); }
.bp-chat-filechange-name { min-width: 0; overflow: hidden; color: var(--bm-text-primary); font-size: 12.5px; text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-filechange-dir { flex: none; max-width: 34%; overflow: hidden; color: var(--bm-text-muted); font-size: 10.5px; text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-filechange-stat { display: inline-flex; gap: 6px; margin-left: auto; flex: none; font: 600 11px var(--bm-font-data); }
.bp-chat-filechanges-total b, .bp-chat-filechange-stat b { color: #15803d; font-weight: 600; }
.bp-chat-filechanges-total i, .bp-chat-filechange-stat i { color: #b91c1c; font-style: normal; }
.bp-chat-compaction { margin: 10px 0; border: 1px solid var(--bm-border-subtle); border-radius: 10px; background: color-mix(in srgb, var(--bm-accent-blue) 4%, var(--bm-bg-card)); overflow: clip; }
.bp-chat-compaction > summary { display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; cursor: pointer; list-style: none; user-select: none; }
.bp-chat-compaction > summary::-webkit-details-marker { display: none; }
.bp-chat-compaction-copy { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 2px; }
.bp-chat-compaction-title { color: var(--bm-text-secondary); font-size: 13px; }
.bp-chat-compaction-meta { color: var(--bm-text-muted); font: 9.5px var(--bm-font-data); }
.bp-chat-compaction[open] > summary { border-bottom: 1px solid var(--bm-border-subtle); }
.bp-chat-compaction-body { max-height: 340px; overflow: auto; padding: 9px 12px 12px; color: var(--bm-text-secondary); font-size: 12.5px; line-height: 1.7; overflow-wrap: anywhere; }
.bp-chat-tool-detail { margin: 0; border: 0; border-radius: 0; background: transparent; }
.bp-chat-tool-detail + .bp-chat-tool-detail { border-top: 1px solid var(--bm-border-subtle); }
.bp-chat-tool-detail > summary { display: flex; align-items: center; gap: 7px; min-width: 0; padding: 4px; color: var(--bm-text-secondary); font-size: 12.5px; cursor: pointer; list-style: none; }
.bp-chat-tool-detail > summary::-webkit-details-marker { display: none; }
.bp-chat-tool-icon { display: inline-grid; place-items: center; width: 16px; height: 16px; flex: none; color: var(--bm-text-muted); }
.bp-chat-tool-icon svg { width: 14px; height: 14px; }
.bp-chat-tool-state { position: relative; display: inline-grid; justify-items: end; flex: none; min-width: 34px; color: var(--bm-text-muted); font-size: 11px; }
.bp-chat-tool-state > span { grid-area: 1 / 1; display: inline-flex; align-items: center; gap: 4px; transition: opacity 150ms ease, transform 150ms ease; }
.bp-chat-tool-state .st-done, .bp-chat-tool-state .st-error { opacity: 0; transform: translateY(3px); }
.bp-chat-tool-state[data-state='done'] .st-run, .bp-chat-tool-state[data-state='error'] .st-run { opacity: 0; transform: translateY(-3px); }
.bp-chat-tool-state[data-state='done'] .st-done { opacity: 1; transform: none; }
.bp-chat-tool-state[data-state='error'] .st-error { opacity: 1; transform: none; color: var(--bm-accent-danger); }
.bp-chat-tool-state .st-run i { width: 4px; height: 4px; border-radius: 50%; background: var(--bm-accent-blue); animation: bp-chat-tool-dot 1.1s ease-in-out infinite; }
@keyframes bp-chat-tool-dot { 0%, 100% { opacity: .35; transform: scale(.8); } 50% { opacity: 1; transform: scale(1); } }
.bp-chat-tool-chevron { width: 10px; height: 10px; flex: none; color: var(--bm-text-muted); opacity: .65; transition: transform 180ms cubic-bezier(.24, 1, .4, 1); }
.bp-chat-tool-detail[open] > summary .bp-chat-tool-chevron { transform: rotate(90deg); }
.bp-chat-tool-detail > summary:hover { border-radius: 4px; background: var(--bm-bg-hover); }
.bp-chat-tool-title { flex: none; font-weight: 600; }
.bp-chat-tool-subtitle { min-width: 0; flex: 1; overflow: hidden; color: var(--bm-text-muted); font: 11.5px var(--bm-font-data); text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-tool-detail time { flex: none; color: var(--bm-text-muted); font: 11px var(--bm-font-data); transition: opacity 180ms ease 60ms, transform 180ms ease 60ms; }
@starting-style { .bp-chat-tool-detail time { opacity: 0; transform: translateY(2px); } }
.bp-chat-tool-payload { padding: 0 6px 6px; }
.bp-chat-tool-payload p { margin: 5px 0 3px; color: var(--bm-text-muted); font-size: 10px; }
.bp-chat-tool-todos { margin: 0 0 6px; padding: 0; list-style: none; }
.bp-chat-tool-todos li { display: flex; align-items: flex-start; gap: 6px; padding: 2px 0; color: var(--bm-text-secondary); font-size: 11px; line-height: 1.5; }
.bp-chat-tool-todos li.is-done .bp-chat-tool-todo-text { color: var(--bm-text-muted); text-decoration: line-through; }
.bp-chat-tool-todos li.is-in_progress .bp-chat-tool-todo-text { color: var(--bm-text-primary); }
.bp-chat-tool-todo-mark { flex: none; width: 12px; color: var(--bm-accent-blue); font: 9px var(--bm-font-data); }
.bp-chat-tool-payload pre { max-height: 280px; margin: 0; padding: 8px; overflow: auto; border-radius: 5px; background: var(--bm-bg-hover); color: var(--bm-text-secondary); font: 10.5px/1.6 var(--bm-font-mono); overflow-wrap: anywhere; white-space: pre-wrap; }
.bp-chat-latest { position: absolute; bottom: 126px; left: 50%; z-index: 2; display: flex; align-items: center; gap: 5px; padding: 7px 12px; border: 1px solid var(--bm-border-default); border-radius: 18px; background: var(--bm-bg-card); color: var(--bm-text-primary); box-shadow: var(--bm-shadow-md); font-size: 10px; transform: translateX(-50%); }
.bp-chat-latest svg { width: 12px; height: 12px; }
.bp-chat-thread-empty { display: grid; place-content: center; justify-items: center; gap: 6px; min-height: 100%; color: var(--bm-text-muted); text-align: center; font-size: 12px; }
.bp-chat-thread-empty strong { color: var(--bm-text-primary); font-size: 15px; }
.bp-chat-menu { position: fixed; inset: auto; width: 184px; margin: 0; padding: 5px; border: 1px solid rgb(0 0 0 / .08); border-radius: 10px; background: rgb(250 250 252 / .97); color: var(--bm-text-primary); box-shadow: 0 12px 32px rgb(0 0 0 / .18), 0 1px 3px rgb(0 0 0 / .08); backdrop-filter: blur(20px) saturate(1.2); animation: bp-chat-menu-in 120ms cubic-bezier(.22, 1, .36, 1); }
.bp-chat-menu-count { margin: 2px 6px 4px; color: var(--bm-text-muted); font-size: 9px; }
.bp-chat-menu button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 30px; padding: 4px 8px; border: 0; border-radius: 5px; background: transparent; color: var(--bm-text-primary); text-align: left; font-size: 12px; }
.bp-chat-menu button:hover:not(:disabled) { background: var(--bm-bg-hover); }
.bp-chat-menu button:disabled { opacity: .45; }
.bp-chat-menu button svg { width: 14px; height: 14px; flex: none; color: var(--bm-text-secondary); }
.bp-chat-menu button.is-danger { color: #b91c1c; }
.bp-chat-menu button.is-danger:hover:not(:disabled) { background: color-mix(in srgb, #ef4444 9%, transparent); }
.bp-chat-menu button.is-danger svg { color: #b91c1c; }
.bp-chat-thread-menu { min-width: 208px; }
.bp-chat-thread-menu .bp-overview-menu-item { justify-content: space-between; }
.bp-chat-thread-menu .bp-overview-menu-item.is-disabled { opacity: .42; pointer-events: none; }
.bp-chat-thread-menu-key { margin-left: auto; color: var(--bm-text-muted); font: 9px var(--bm-font-data); }
.bp-chat-selection-bubble { position: fixed; z-index: 70; display: flex; gap: 2px; padding: 4px; border: 1px solid color-mix(in srgb, var(--bm-text-primary) 9%, transparent); border-radius: 12px; background: color-mix(in srgb, var(--bm-bg-card) 96%, transparent); box-shadow: 0 10px 26px rgb(0 0 0 / .16), 0 2px 6px rgb(0 0 0 / .05); backdrop-filter: blur(18px) saturate(1.3); transform: translate(-50%, -100%); animation: bp-cmenu-in 120ms cubic-bezier(.22, 1, .36, 1); }
.bp-chat-selection-bubble button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: var(--bm-text-primary); font: 500 12.5px var(--bm-font-ui); white-space: nowrap; }
.bp-chat-selection-bubble button:hover { background: var(--bm-bg-hover); }
.bp-chat-selection-bubble button svg { width: 14px; height: 14px; color: var(--bm-text-muted); }
@keyframes bp-cmenu-in { from { opacity: 0; transform: translate(-50%, calc(-100% + 4px)) scale(.98); } to { opacity: 1; transform: translate(-50%, -100%) scale(1); } }
.bp-chat-rename { width: min(420px, calc(100vw - 32px)); }
.bp-chat-rename label { display: grid; gap: 6px; color: var(--bm-text-secondary); font-size: 11px; }
.bp-chat button:focus-visible, .bp-chat summary:focus-visible { outline: 2px solid color-mix(in srgb, var(--bm-accent-blue) 65%, transparent); outline-offset: 2px; }
@keyframes bp-chat-menu-in { from { opacity: 0; scale: .97; translate: 0 -3px; } to { opacity: 1; scale: 1; translate: 0 0; } }
@media (prefers-reduced-motion: reduce) { .bp-chat-rail-head h2 { transition: color 180ms ease; } .bp-chat-rail-head h2:hover { transform: none; } .bp-chat-menu { animation: none; } .bp-chat-thread.is-switching { animation: none; } .bp-chat-list.is-switching { animation: none; } .bp-chat-msg { transition: none; } .bp-chat button:active:not(:disabled) { scale: none; } }
@media (hover: none) { .bp-chat-actions, .bp-chat-menu-trigger { opacity: 1; } }
@media (max-width: 1100px) { .bp-chat-jumps { display: none; } }
@media (max-width: 900px) { .bp-chat { --bp-chat-rail-width: 232px; } .bp-chat-transcript { padding-inline: 20px; } .bp-chat-user-card { max-width: 90%; } }
@media (prefers-reduced-motion: reduce) { .bp-chat-rail, .bp-chat-rail-toggle, .bp-rail-toggle-chevron, .bp-rail-toggle-label, .bp-chat-main { transition: none; } }

.bp-chat-toast { position: fixed; left: 50%; bottom: 26px; z-index: 1400; max-width: min(720px, 80vw); padding: 7px 14px; transform: translateX(-50%); border-radius: 6px; background: var(--bm-text-primary); color: #fff; font-size: 11.5px; line-height: 1.5; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none; box-shadow: var(--bm-shadow-md); }
.bp-chat-error-card { display: flex; align-items: flex-start; gap: 10px; margin: 10px 0 14px; padding: 12px 14px; border: 1px solid color-mix(in srgb, #dc2626 22%, var(--bm-border-subtle)); border-radius: 12px; background: color-mix(in srgb, #dc2626 7%, var(--bm-bg-card)); }
.bp-chat-error-icon { display: grid; place-items: center; width: 26px; height: 26px; flex: none; border-radius: 7px; background: var(--bm-bg-card); color: #dc2626; }
.bp-chat-error-icon svg { width: 15px; height: 15px; }
.bp-chat-error-copy { flex: 1; min-width: 0; padding-top: 1px; }
.bp-chat-error-copy strong { display: block; color: var(--bm-text-primary); font-size: 13px; line-height: 1.5; }
.bp-chat-error-copy p { margin: 4px 0 0; color: var(--bm-text-secondary); font-size: 11.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.bp-chat-error-copy .bp-chat-error-meta { color: var(--bm-text-muted); font: 10px/1.5 var(--bm-font-data); }
.bp-chat-error-dismiss { flex: none; width: 20px; height: 20px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); font-size: 15px; line-height: 1; cursor: pointer; }
.bp-chat-error-dismiss:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-chat-error-retry { flex: none; align-self: center; height: 28px; padding: 0 13px; border: 1px solid var(--bm-border-default); border-radius: 8px; background: var(--bm-bg-card); color: var(--bm-text-primary); font-size: 12px; }
.bp-chat-error-retry:hover { background: var(--bm-bg-hover); }
.bp-chat-error-retry:disabled { opacity: .55; cursor: default; }
.bp-image-viewer { position: fixed; inset: 0; z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 28px; background: rgb(0 0 0 / .72); backdrop-filter: blur(3px); }
.bp-image-viewer img { max-width: min(92vw, 1600px); max-height: 88vh; object-fit: contain; border-radius: 8px; background: var(--bm-bg-card); box-shadow: 0 24px 80px rgb(0 0 0 / .45); cursor: zoom-out; }
.bp-image-viewer-close { position: absolute; top: 18px; right: 22px; display: grid; place-items: center; width: 34px; height: 34px; border: 0; border-radius: 50%; background: rgb(255 255 255 / .14); color: #fff; font-size: 22px; line-height: 1; }
.bp-image-viewer-close:hover { background: rgb(255 255 255 / .26); }
.bp-image-viewer-name { position: absolute; bottom: 18px; left: 50%; max-width: 80vw; overflow: hidden; transform: translateX(-50%); color: rgb(255 255 255 / .82); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.bp-image-menu { position: fixed; z-index: 2010; width: 178px; padding: 5px; border: 1px solid var(--bm-border-default); border-radius: 8px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md); }
.bp-image-menu button { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 7px 9px; border: 0; border-radius: 5px; background: none; color: var(--bm-text-secondary); text-align: left; font-size: 12.5px; }
.bp-image-menu button:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-image-menu-key { color: var(--bm-text-muted); font: 10px var(--bm-font-data); }

/* ═══════════════════════════════════════════════════════════════
   bencho-ui · 方案 A 紧凑工作台（finance × expense tokens）
   ═══════════════════════════════════════════════════════════════ */
.bp-chat {
  --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif;
  --font-mono: 'SFMono-Regular', Menlo, Consolas, 'PT Mono', 'Liberation Mono', monospace;
  --bg: #ffffff;
  --surface: #f7f7f6;
  --surface-2: #f1f1f0;
  --surface-3: #ecebe7;
  --ink: #17181a;
  --ink-2: #3c3b37;
  --ink-3: #5c5b56;
  --ink-4: #6f6e68;
  --ink-5: #85847e;
  --edge: rgba(23, 24, 26, 0.08);
  --edge-strong: rgba(23, 24, 26, 0.14);
  --line-soft: rgba(23, 24, 26, 0.055);
  --ok: #15803d;
  --ember: #b8431c;
  --gold: #8a6a25;
  --info: #3f4fc4;
  --signal: #2231dd;
  --ok-soft: #e9f5ee;
  --ember-soft: #fbeee8;
  --gold-soft: #f8f1e2;
  --info-soft: #eef1ff;
  --ease-settle: cubic-bezier(.22, 1, .36, 1);
  --ease-spring: cubic-bezier(.34, 1.56, .64, 1);
  --ease-dock: cubic-bezier(.24, 1.34, .38, 1);
  /* legacy bridge：子组件仍引用 --bm-*，在 AI 页作用域内统一映射到新 tokens */
  --bm-text-primary: var(--ink);
  --bm-text-secondary: var(--ink-3);
  --bm-text-tertiary: var(--ink-4);
  --bm-text-muted: var(--ink-5);
  --bm-bg-card: #ffffff;
  --bm-bg-page: #ffffff;
  --bm-bg-sidebar: var(--surface);
  --bm-bg-hover: var(--surface-2);
  --bm-bg-active: var(--surface-3);
  --bm-border-default: var(--edge);
  --bm-border-subtle: var(--line-soft);
  --bm-border-strong: var(--edge-strong);
  --bm-accent-blue: var(--ink-2);
  --bm-accent-blue-hover: var(--ink);
  --bm-accent-teal: var(--ok);
  --bm-accent-danger: var(--ember);
  --bm-accent-red: var(--ember);
  --bm-accent-orange: var(--ember);
  --bm-accent-yellow: var(--gold);
  --bm-font-ui: var(--font-ui);
  --bm-font-body: var(--font-ui);
  --bm-font-display: var(--font-ui);
  --bm-font-heading: var(--font-ui);
  --bm-font-reading: var(--font-ui);
  --bm-font-data: var(--font-mono);
  --bm-font-mono: var(--font-mono);
  --bm-shadow-sm: 0 1px 2px rgba(23, 24, 26, 0.02);
  --bm-shadow-md: 0 14px 36px -10px rgba(23, 24, 26, 0.18), 0 2px 6px rgba(23, 24, 26, 0.05);
  --bm-radius-md: 8px;
  --bp-chat-user-tint: var(--surface);
  --bp-chat-link: var(--ink-2);
  --bp-chat-rail-width: 264px;

  width: 100%;
  max-width: 1480px;
  height: calc(100vh - var(--bm-navbar-height, 56px));
  margin: 0 auto;
  border: 0;
  border-radius: 0;
  background: #ffffff;
  color: var(--ink);
  box-shadow: none;
  font-family: var(--font-ui);
  font-size: 13px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
}
.bp-chat button:focus-visible, .bp-chat summary:focus-visible { outline: 2px solid var(--signal); outline-offset: 2px; }

/* Rail */
.bp-chat-rail { width: var(--bp-chat-rail-width); border-right: 1px solid var(--edge); background: #fff; transition: width 180ms cubic-bezier(.2, .7, .3, 1), border-color 160ms ease; }
.bp-chat-rail-head { min-height: 50px; gap: 6px; padding: 16px 14px 2px; border-bottom: 0; }
.bp-chat-rail-title { gap: 7px; padding: 0 2px; }
.bp-chat-rail-head h2, .bp-chat-rail-title h2 { margin: 0; color: var(--ink); font: 500 15px/1.2 var(--font-ui); letter-spacing: -.015em; }
.bp-chat-rail-head h2:hover { transform: none; color: var(--ink); }
.bp-chat-rail-actions { gap: 3px; }
.bp-chat-rail-actions > button { width: 26px; height: 26px; }
.bp-chat-rail-icon, .bp-chat-refresh {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-4);
  transition: background .14s ease, border-color .14s ease, color .14s ease, transform .2s var(--ease-spring);
}
.bp-chat-rail-icon:hover, .bp-chat-refresh:hover:not(:disabled) { background: #fff; border-color: var(--edge); color: var(--ink); }
.bp-chat-rail-icon:active, .bp-chat-refresh:active:not(:disabled) { transform: scale(.94); }
.bp-chat-rail-icon svg, .bp-chat-refresh svg { width: 14px; height: 14px; }
.bp-chat-rail-actions > button::after { top: calc(100% + 6px); padding: 4px 8px; border-radius: 7px; background: var(--ink); color: #fff; font: 500 10px/1.4 var(--font-ui); box-shadow: 0 6px 18px rgba(23, 24, 26, .18); }

/* New conversation row */
.bp-chat-new-row { display: flex; gap: 6px; flex: none; padding: 0 12px 10px; }
.bp-chat-new-session {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  flex: 1;
  height: 32px;
  min-width: 0;
  padding: 0 7px 0 11px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  transition: background .15s ease, border-color .15s ease, color .15s ease, transform .2s var(--ease-spring);
}
.bp-chat-new-session:hover:not(:disabled) { background: var(--surface-3); border-color: transparent; color: var(--ink); }
.bp-chat-new-session:active:not(:disabled) { transform: scale(.97); }
.bp-chat-new-session:disabled { opacity: .5; }
.bp-chat-new-session svg { width: 14px; height: 14px; flex: none; color: var(--ink-3); }
.bp-chat-new-kbd { margin-left: auto; padding: 0 6px; border-radius: 5px; background: rgba(23, 24, 26, .06); color: var(--ink-4); font: 10px/18px var(--font-mono); letter-spacing: 0; }
.bp-chat-new-row .bp-chat-search-toggle {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  padding: 0;
  border: 1px solid var(--edge);
  border-radius: 999px;
  background: #fff;
  color: var(--ink-4);
  transition: background .14s ease, border-color .14s ease, color .14s ease, transform .2s var(--ease-spring);
}
.bp-chat-new-row .bp-chat-search-toggle:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.bp-chat-new-row .bp-chat-search-toggle:active { transform: scale(.94); }
.bp-chat-new-row .bp-chat-search-toggle svg { width: 15px; height: 15px; }

/* Search row */
.bp-chat-head-search {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 32px;
  padding: 0 6px 0 10px;
  border: 1px solid var(--edge-strong);
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 0 0 3px rgba(34, 49, 221, .07);
  animation: bpSeekIn .26s var(--ease-settle) both;
}
@keyframes bpSeekIn { from { opacity: 0; transform: scaleX(.92); transform-origin: right center; } to { opacity: 1; transform: none; } }
.bp-chat-seek-lens { width: 14px; height: 14px; flex: none; color: var(--ink-4); }
.bp-chat-head-search input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: none; background: transparent; box-shadow: none; color: var(--ink); font-size: 12.5px; }
.bp-chat-head-search input:focus-visible { outline: none; }
.bp-chat-head-search input::placeholder { color: var(--ink-5); }
.bp-chat-head-search input::-webkit-search-cancel-button { display: none; }
.bp-chat-seek-kbd { flex: none; padding: 1px 5px; border: 1px solid var(--edge); border-radius: 5px; background: var(--surface); color: var(--ink-5); font: 10px/16px var(--font-mono); }
.bp-chat-search-close { display: grid; place-items: center; width: 22px; height: 22px; flex: none; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--ink-5); font-size: 15px; line-height: 1; }
.bp-chat-search-close:hover { background: var(--surface); color: var(--ink); }

/* Segmented tabs */
.bp-chat-status-tabs { gap: 2px; margin: 0 12px 6px; padding: 2px; border-radius: 999px; background: var(--surface-2); }
.bp-chat-tabs-thumb { top: 2px; bottom: 2px; left: 2px; width: calc(50% - 3px); border-radius: 999px; background: #fff; box-shadow: 0 1px 2px rgba(23, 24, 26, .08); transition: transform .32s var(--ease-settle); }
.bp-chat-status-tabs button { height: 29px; padding: 0 6px; border-radius: 999px; color: var(--ink-4); font-size: 12px; font-weight: 500; transition: color .15s; }
.bp-chat-status-tabs button:hover { color: var(--ink); }
.bp-chat-status-tabs button.active { color: var(--ink); font-weight: 500; }

/* Session list */
.bp-chat-list { padding: 6px 12px 10px; }
.bp-chat-row { margin-bottom: 2px; border-radius: 11px; transition: background .14s ease; }
.bp-chat-row:hover { background: #fafafa; }
.bp-chat-row.active { background: var(--surface); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line-soft); }
.bp-chat-row.active:hover { background: var(--surface); }
.bp-chat-row.selected:not(.active) { background: #fafafa; }
.bp-chat-list.has-multi-selection .bp-chat-row.selected { background: color-mix(in srgb, var(--ink) 8%, #fff); }
.bp-chat-card { gap: 8px; min-height: 40px; padding: 7px 7px 7px 10px; border-radius: 11px; color: var(--ink-3); }
.bp-chat-card strong, .bp-chat-row.active strong { min-width: 0; color: var(--ink-2); font-size: 13px; font-weight: 500; line-height: 1.45; }
.bp-chat-row.active strong { color: var(--ink); }
.bp-chat-pin { display: inline-flex; align-items: center; margin-right: 4px; padding: 0; border-radius: 0; background: transparent; color: var(--ink-4); vertical-align: -4.2px; line-height: 1; }
.bp-chat-row.active .bp-chat-pin { color: var(--ink-2); }
.bp-chat-pin svg { width: 16.8px; height: 16.8px; display: block; }
.bp-chat-emoji { display: inline-block; width: 17px; height: 17px; margin-right: 5px; vertical-align: -3px; object-fit: contain; pointer-events: none; user-select: none; -webkit-user-drag: none; }
.bp-chat-head-emoji { display: inline-block; width: 18px; height: 18px; margin-right: 6px; vertical-align: -3.5px; object-fit: contain; pointer-events: none; user-select: none; -webkit-user-drag: none; }
.bp-chat-pin-sep { display: flex; align-items: center; gap: 8px; margin: 7px 2px 4px; color: var(--ink-5); font-size: 10.5px; line-height: 1.3; }
.bp-chat-pin-sep::before, .bp-chat-pin-sep::after { content: ''; height: 1px; flex: 1; background: var(--line-soft); }
.bp-chat-card-meta { gap: 6px; color: var(--ink-5); font: 10.5px var(--font-mono); }
.bp-chat-run-ring { width: 11px; height: 11px; background: conic-gradient(from 90deg, rgba(23, 24, 26, .12) 0 58%, rgba(23, 24, 26, .6) 58% 100%); }
.bp-chat-failed { padding: 0 6px; border-radius: 999px; background: var(--ember-soft); color: var(--ember); font: 500 10px/16px var(--font-ui); }
.bp-chat-wait-dot { background: var(--gold); box-shadow: 0 0 0 2px rgba(138, 106, 37, .16); }
.bp-chat-menu-trigger { width: 24px; height: 24px; margin-right: 4px; border-radius: 8px; color: var(--ink-5); opacity: 0; transition: opacity .14s ease, background .14s ease, color .14s ease; }
.bp-chat-row:hover .bp-chat-menu-trigger, .bp-chat-row.active .bp-chat-menu-trigger, .bp-chat-menu-trigger:focus-visible { opacity: 1; }
.bp-chat-row.active .bp-chat-menu-trigger { color: var(--ink-4); }
.bp-chat-menu-trigger:hover, .bp-chat-row.active .bp-chat-menu-trigger:hover { background: var(--surface); color: var(--ink); }
.bp-chat-children-toggle { padding: 2px 9px 6px 24px; color: var(--ink-5); font-size: 12px; }
.bp-chat-children-toggle:hover { color: var(--ink); }
.bp-chat-children { border-left: 1px solid var(--edge); }
.bp-chat-card.is-sub strong { font-size: 12.5px; }
.bp-chat-empty-list { padding: 24px 10px; color: var(--ink-5); font-size: 12.5px; }
.bp-chat-rail-foot { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 6px; margin: 0 12px; padding: 10px 2px 12px; border-top: 1px solid var(--line-soft); color: var(--ink-5); font-size: 10.5px; }
.bp-chat-rail-foot span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.bp-chat-rail-foot i { width: 6px; height: 6px; flex: none; border-radius: 50%; background: var(--ok); }
.bp-chat-rail-foot-time { font: 10px var(--font-mono); color: var(--ink-5); }

/* Rail toggle */
.bp-chat-rail-toggle { top: 38%; left: var(--bp-chat-rail-width); width: 20px; height: 34px; border: 1px solid var(--edge); background: #fff; color: var(--ink-3); box-shadow: 0 2px 7px rgba(23, 24, 26, .08); }
.bp-chat-rail-toggle:hover { width: 54px; border-color: var(--edge-strong); background: #fff; color: var(--ink); box-shadow: 0 4px 12px rgba(23, 24, 26, .12); }

/* Main + header */
.bp-chat-main { background: #fff; }
.bp-chat-head { min-height: 58px; gap: 8px; padding: 16px 28px 10px; border-bottom: 0; }
.bp-chat-head h2 { color: var(--ink); font: 500 15px/1.2 var(--font-ui); letter-spacing: -.015em; }
.bp-chat-head-title { gap: 4px; margin: -3px 0 -3px -6px; padding: 3px 6px; border: 1px solid transparent; border-radius: 8px; color: var(--ink); font: 500 15px/1.2 var(--font-ui); letter-spacing: -.015em; }
.bp-chat-head-title:hover, .bp-chat-head-title.active { background: var(--surface); border-color: transparent; color: var(--ink); }
.bp-chat-head-meta { display: inline-flex; align-items: center; gap: 7px; min-width: 0; max-width: 340px; flex: none; color: var(--ink-5); font-size: 10.5px; }
.bp-chat-head-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border-radius: 999px; background: var(--surface-2); color: var(--ink-3); font-size: 10px; font-weight: 500; white-space: nowrap; }
.bp-chat-head-sep { width: 1px; height: 10px; flex: none; background: var(--edge-strong); }
.bp-chat-head-path { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-5); font: 10px var(--font-mono); }
.bp-chat-side-btn { gap: 4px; height: 28px; padding: 0 11px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-3); font-size: 11px; font-weight: 500; transition: background .14s ease, border-color .14s ease, color .14s ease, transform .2s var(--ease-spring); }
.bp-chat-side-btn:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.bp-chat-side-btn:active { transform: scale(.95); }
.bp-chat-side-btn.active, .bp-chat-side-btn.is-running { border-color: transparent; background: var(--surface-2); color: var(--ink); }
.bp-chat-side-btn svg { width: 12px; height: 12px; }
.bp-chat-notice.bp-error { margin: 8px 16px 0; padding: 7px 10px; border: 1px solid rgba(184, 67, 28, .18); border-radius: 10px; background: var(--ember-soft); color: var(--ember); font-size: 11px; }
.bp-chat-notice-close { color: var(--ember); }
.bp-kimi-auth-strip { margin: 9px 16px 0; padding: 7px 8px 7px 11px; border: 1px solid rgba(138, 106, 37, .24); border-radius: 11px; background: var(--gold-soft); color: var(--ink-2); font-size: 11px; }
.bp-kimi-auth-strip .bm-btn { height: 25px; padding: 0 10px; border: 0; border-radius: 999px; background: var(--ink); color: #fff; font-size: 10.5px; font-weight: 500; }

/* Thread */
.bp-chat-thread { background: #fff; }
.bp-chat-transcript { display: flex; flex-direction: column; width: min(100%, 900px); max-width: 900px; margin: 0 auto; padding: 14px 28px 24px; }
.bp-chat-transcript > * { flex-shrink: 0; }
.bp-chat-transcript > .bp-chat-thread-empty { flex: 1 0 auto; min-height: 0; }
.bp-chat-load-earlier { padding: 4px 0 12px; }
.bp-chat-load-earlier button { height: 25px; padding: 0 10px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-3); font-size: 10.5px; font-weight: 500; transition: background .14s, border-color .14s, color .14s; }
.bp-chat-load-earlier button:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.bp-chat-msg { margin-bottom: 16px; }
.bp-chat-user { margin-top: 18px; }
.bp-chat-user.is-chip-only { margin-top: 10px; }
.bp-chat-user-pills { gap: 4px; max-width: min(80%, 620px); margin-bottom: 4px; }
.bp-chat-user-pill { gap: 5px; padding: 5px 10px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-2); font-size: 10.5px; }
.bp-chat-user-pill svg { width: 12px; height: 12px; color: var(--ink-4); }
.bp-chat-user-pill.is-skill { color: var(--ink-2); }
.bp-chat-user-card { max-width: min(80%, 620px); border: 1px solid rgba(23, 24, 26, .04); border-radius: 15px; background: var(--surface); color: var(--ink); }
.bp-chat-user-content { padding: 9px 13px; }
.bp-chat-user-content.is-collapsed::after { background: linear-gradient(transparent, var(--surface) 85%); }
.bp-chat-user-text { font-size: 13px; line-height: 1.68; }
.bp-chat-expand-user { margin: -3px auto 7px; padding: 3px 9px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-3); font-size: 10px; font-weight: 500; }
.bp-chat-attachments img { border-radius: 9px; background: #fff; }
.bp-chat-actions { gap: 4px; min-height: 20px; margin-top: 4px; color: var(--ink-5); font-size: 9.5px; }
.bp-chat-action-btn { width: 22px; height: 22px; border-radius: 999px; opacity: .85; }
.bp-chat-action-btn:hover { background: var(--surface); color: var(--ink); }
.bp-chat-action-btn svg { width: 12px; height: 12px; }
.bp-chat-steer-receipt { color: var(--ink-5); font-size: 10px; }
.bp-chat-steer-receipt.is-accepted { color: var(--ok); }

/* Assistant markdown */
.bp-chat-markdown { color: var(--ink); font-family: var(--font-ui); font-size: 13.5px; line-height: 1.78; }
.bp-chat-markdown :deep(p) { margin: 0 0 10px; }
.bp-chat-markdown :deep(h1), .bp-chat-markdown :deep(h2), .bp-chat-markdown :deep(h3), .bp-chat-markdown :deep(h4) { margin: 14px 0 6px; color: var(--ink); font-family: inherit; font-size: 14px; font-weight: 600; line-height: 1.4; letter-spacing: -.01em; }
.bp-chat-markdown :deep(ul), .bp-chat-markdown :deep(ol) { margin: 6px 0 10px; padding-left: 19px; }
.bp-chat-markdown :deep(li) { margin: 3px 0; padding-left: 1px; }
.bp-chat-markdown :deep(li)::marker { color: var(--ink-5); }
.bp-chat-markdown :deep(a) { color: var(--ink-2); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--edge-strong); }
.bp-chat-markdown :deep(a:hover) { color: var(--ink); text-decoration-color: var(--ink-3); }
.bp-chat-markdown :deep(a.bp-chat-file-link) { color: var(--ink-2); text-decoration: underline; text-underline-offset: 2px; text-decoration-thickness: 1px; text-decoration-color: var(--edge-strong); }
.bp-chat-markdown :deep(a.bp-chat-file-link:hover) { color: var(--ink); }
.bp-chat-markdown :deep(code) { padding: 1px 4px; border-radius: 5px; background: var(--surface); color: var(--ink-2); font: 11.5px var(--font-mono); }
.bp-chat-markdown :deep(blockquote) { margin: 9px 0; padding: 2px 0 2px 11px; border-left: 2px solid var(--edge-strong); color: var(--ink-3); }
.bp-chat-markdown :deep(table) { margin: 9px 0 12px; border-collapse: collapse; font-size: 11.5px; }
.bp-chat-markdown :deep(th), .bp-chat-markdown :deep(td) { padding: 6px 9px; border: 1px solid var(--edge); text-align: left; }
.bp-chat-markdown :deep(th) { background: var(--surface); color: var(--ink-4); font-size: 9.5px; font-weight: 500; white-space: nowrap; }
.bp-chat-markdown :deep(td) { padding: 5.5px 9px; font-size: 11px; }
.bp-chat-markdown :deep(hr) { margin: 16px 0; border-top: 1px solid var(--line-soft); }
.bp-chat-markdown :deep(.bp-chat-code) { margin: 10px 0 12px; border: 1px solid var(--edge); border-radius: 11px; background: var(--surface); box-shadow: none; }
.bp-chat-markdown :deep(.bp-chat-code-head) { padding: 6px 8px 6px 11px; border-bottom: 1px solid var(--line-soft); color: var(--ink-4); font: 10px var(--font-mono); }
.bp-chat-markdown :deep(.bp-chat-code-head button) { height: 22px; padding: 0 8px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-3); font: 500 10px var(--font-ui); transition: background .14s, border-color .14s, color .14s; }
.bp-chat-markdown :deep(.bp-chat-code-head button:hover) { background: var(--surface-2); border-color: var(--edge-strong); color: var(--ink); }
.bp-chat-markdown :deep(.bp-chat-code pre) { padding: 10px 12px; color: var(--ink-2); font: 11px/1.65 var(--font-mono); }
.bp-chat-markdown :deep(.bp-chat-code .hljs-keyword), .bp-chat-markdown :deep(.bp-chat-code .hljs-selector-tag), .bp-chat-markdown :deep(.bp-chat-code .hljs-literal) { color: var(--gold); }
.bp-chat-markdown :deep(.bp-chat-code .hljs-string), .bp-chat-markdown :deep(.bp-chat-code .hljs-attr) { color: var(--ok); }
.bp-chat-markdown :deep(.bp-chat-code .hljs-number), .bp-chat-markdown :deep(.bp-chat-code .hljs-title), .bp-chat-markdown :deep(.bp-chat-code .hljs-built_in) { color: var(--info); }
.bp-chat-markdown :deep(.bp-chat-code .hljs-comment) { color: var(--ink-5); }

/* Disclosure pills: reasoning / commentary / activity / skill */
.bp-chat-msg.bp-chat-reasoning, .bp-chat-commentary { margin-bottom: 6px; }
.bp-chat-reasoning > summary,
.bp-chat-commentary > summary,
.bp-chat-activity > summary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: auto;
  max-width: 100%;
  height: 25px;
  padding: 0 9px;
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink-3);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  list-style: none;
  user-select: none;
  transition: background .14s ease, color .14s ease;
}
.bp-chat-reasoning > summary:hover,
.bp-chat-commentary > summary:hover,
.bp-chat-activity > summary:hover { background: var(--surface-2); color: var(--ink); }
.bp-chat-activity { margin: 1px 0 6px; }
.bp-chat-activity > summary { align-items: center; padding: 0 9px; }
.bp-chat-activity-copy { flex-direction: row; align-items: center; flex: 0 1 auto; min-width: 0; gap: 0; }
.bp-chat-activity-main { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bp-chat-row-icon { width: 13px; height: 13px; color: var(--ink-4); }
.bp-chat-row-icon svg { width: 12px; height: 12px; }
.bp-chat-row-time { margin-left: 1px; color: var(--ink-5); font: 9.5px var(--font-mono); }
.bp-chat-row-chevron, .bp-chat-activity-chevron { width: 10px; height: 10px; flex: none; margin-left: 1px; color: var(--ink-4); opacity: .8; transition: transform .18s var(--ease-settle); }
.bp-chat-reasoning-content, .bp-chat-commentary-body { margin: 7px 0 2px; padding: 9px 11px; border: 1px solid var(--edge); border-radius: 11px; background: #fff; color: var(--ink-3); font-size: 11.5px; line-height: 1.65; }
.bp-chat-activity-body { margin: 6px 0 2px; padding: 4px 6px; border: 1px solid var(--edge); border-radius: 11px; background: #fff; }
.bp-chat-tool-detail + .bp-chat-tool-detail { border-top: 1px solid var(--line-soft); }
.bp-chat-tool-detail > summary { gap: 6px; padding: 5px 5px; border-radius: 8px; color: var(--ink-3); font-size: 11px; }
.bp-chat-tool-detail > summary:hover { background: var(--surface); }
.bp-chat-tool-icon { width: 14px; height: 14px; color: var(--ink-4); }
.bp-chat-tool-icon svg { width: 12px; height: 12px; }
.bp-chat-tool-title { color: var(--ink-2); font-weight: 500; }
.bp-chat-tool-subtitle { color: var(--ink-5); font: 10px var(--font-mono); }
.bp-chat-tool-state { font-size: 10px; }
.bp-chat-tool-detail time { font: 9.5px var(--font-mono); color: var(--ink-5); }
.bp-chat-tool-payload { padding: 0 5px 6px; }
.bp-chat-tool-payload p { margin: 5px 0 3px; color: var(--ink-5); font-size: 9.5px; }
.bp-chat-tool-todos li { color: var(--ink-3); font-size: 10.5px; }
.bp-chat-tool-payload pre { border-radius: 8px; background: var(--surface); color: var(--ink-3); font: 10.5px/1.6 var(--font-mono); }
.bp-chat-msg.bp-chat-skill { display: inline-flex; align-items: center; gap: 5px; height: 25px; margin-bottom: 6px; padding: 0 9px; border-radius: 999px; background: var(--surface); color: var(--ink-4); font-size: 10.5px; }
.bp-chat-msg.bp-chat-skill + .bp-chat-msg:not(.bp-chat-skill) { margin-top: 12px; }
.bp-chat-skill svg { width: 12px; height: 12px; color: var(--ink-4); }
.bp-chat-skill strong { color: var(--ink-3); font-weight: 500; }
.bp-chat-skill time { font: 9.5px var(--font-mono); color: var(--ink-5); }

/* File changes card */
.bp-chat-filechanges { margin: 8px 0 10px; border: 1px solid var(--edge); border-radius: 13px; background: #fff; }
.bp-chat-filechanges-head { gap: 7px; padding: 8px 11px; color: var(--ink-2); font-size: 11px; font-weight: 500; }
.bp-chat-filechanges-head svg { width: 13px; height: 13px; color: var(--ink-4); }
.bp-chat-filechanges-total { font: 10px var(--font-mono); font-variant-numeric: tabular-nums; }
.bp-chat-filechanges-total b, .bp-chat-filechange-stat b { color: var(--ok); font-weight: 600; }
.bp-chat-filechanges-total i, .bp-chat-filechange-stat i { color: var(--ember); font-style: normal; }
.bp-chat-filechange { gap: 7px; padding: 6px 11px; }
.bp-chat-filechange:hover { background: #fafafa; }
.bp-chat-filechange-name { color: var(--ink); font-size: 11px; font-weight: 500; }
.bp-chat-filechange-dir { color: var(--ink-5); font: 9.5px var(--font-mono); }
.bp-chat-filechange-stat { font: 10px var(--font-mono); font-variant-numeric: tabular-nums; }

/* Compaction / errors */
.bp-chat-compaction { margin: 8px 0; border: 1px solid var(--edge); border-radius: 11px; background: var(--surface); }
.bp-chat-compaction > summary { padding: 9px 11px; }
.bp-chat-compaction-title { color: var(--ink-3); font-size: 11.5px; }
.bp-chat-compaction-meta { color: var(--ink-5); font: 9.5px var(--font-mono); }
.bp-chat-compaction-body { color: var(--ink-3); font-size: 11.5px; line-height: 1.65; }
.bp-chat-error-card { display: flex; align-items: flex-start; gap: 9px; margin: 10px 0 14px; padding: 10px 12px; border: 1px solid rgba(184, 67, 28, .2); border-radius: 13px; background: var(--ember-soft); }
.bp-chat-error-card > svg { width: 16px; height: 16px; flex: none; margin-top: 1px; color: var(--ember); }
.bp-chat-error-icon { display: grid; place-items: center; width: 24px; height: 24px; flex: none; border-radius: 8px; background: #fff; color: var(--ember); }
.bp-chat-error-copy { flex: 1; min-width: 0; padding-top: 1px; }
.bp-chat-error-copy strong { display: block; color: var(--ink); font-size: 12px; font-weight: 500; line-height: 1.5; }
.bp-chat-error-copy p { margin: 3px 0 0; color: var(--ink-3); font: 10.5px/1.55 var(--font-mono); white-space: pre-wrap; overflow-wrap: anywhere; }
.bp-chat-error-copy .bp-chat-error-meta { color: var(--ink-5); }
.bp-chat-error-retry { flex: none; align-self: center; height: 25px; padding: 0 10px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-2); font-size: 10.5px; font-weight: 500; transition: background .14s, border-color .14s, color .14s, transform .2s var(--ease-spring); }
.bp-chat-error-retry:hover:not(:disabled) { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.bp-chat-error-retry:active:not(:disabled) { transform: scale(.95); }
.bp-chat-error-dismiss { width: 20px; height: 20px; color: var(--ink-4); }
.bp-chat-error-dismiss:hover { background: rgba(23, 24, 26, .05); color: var(--ink); }

/* Footer copy row */
.bp-chat-copy-all { gap: 4px; margin: 6px 0 2px; }
.bp-chat-copy-all-btn { width: 25px; height: 25px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-4); opacity: 1; transition: background .14s, border-color .14s, color .14s, transform .2s var(--ease-spring); }
.bp-chat-copy-all-btn:hover:not(:disabled) { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.bp-chat-copy-all-btn:active:not(:disabled) { transform: scale(.94); }
.bp-chat-copy-all-btn.is-copied { border-color: transparent; background: var(--ok-soft); color: var(--ok); }
.bp-chat-copy-all-btn svg { width: 12px; height: 12px; }
.bp-chat-end-time { color: var(--ink-5); font: 9.5px var(--font-mono); }

/* Working row / latest pill / empty */
.bp-kimi-working-row { padding: 2px 0 4px; }
.bp-kimi-working-row.is-static { display: none; }
.bp-chat-jumps { left: 6px; gap: 4px; padding-right: 12px; }
.bp-chat-jumps::before { content: ''; position: absolute; inset: -14px -16px -14px -10px; }
.bp-chat-jump { position: relative; width: 12px; height: 3px; border-radius: 2px; background: rgba(23, 24, 26, .18); transition: width .2s cubic-bezier(.22, 1, .36, 1), background .18s ease; }
.bp-chat-jump::after { content: ''; position: absolute; left: -8px; right: -8px; top: -3.5px; bottom: -3.5px; }
.bp-chat-jump:hover, .bp-chat-jump.active, .bp-chat-jump.is-focus { width: 20px; background: var(--ink); }
.bp-chat-jump span { display: none; }
.bp-chat-jump-panel { position: absolute; left: 26px; top: 50%; z-index: 6; display: flex; flex-direction: column; gap: 1px; width: min(300px, calc(100vw - 80px)); max-height: min(320px, 46vh); padding: 8px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none !important; -ms-overflow-style: none; border: 1px solid var(--edge); border-radius: 16px; background: #fff; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05); transform: translateY(-50%); animation: bp-chat-menu-in .16s var(--ease-settle); }
.bp-chat-jump-panel::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
.bp-chat-jump-item { flex: none; max-width: 100%; padding: 8px 12px; border: 0; border-radius: 9px; background: transparent; color: #6f737a; font-family: var(--font-ui); font-size: 12.5px; line-height: 1.35; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; transition: background .12s ease, color .12s ease; }
.bp-chat-jump-item:hover, .bp-chat-jump-item.is-preview { background: rgba(23, 24, 26, .045); color: var(--ink); }
.bp-chat-jump-item.is-active { background: var(--surface-2, #f2f2f0); color: #2f7cf6; font-weight: 500; }
.bp-chat-attachment { position: relative; display: block; min-width: 0; }
.bp-chat-attachment-index { position: absolute; right: 7px; bottom: 7px; display: grid; place-items: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px; background: rgba(23, 24, 26, .72); color: #fff; font: 600 11.5px/1 var(--font-mono); font-style: normal; letter-spacing: 0; pointer-events: none; box-shadow: 0 2px 6px rgba(23, 24, 26, .25); }
.bp-chat-latest { bottom: 126px; display: flex; align-items: center; gap: 5px; height: 30px; padding: 0 12px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-2); box-shadow: 0 8px 22px -10px rgba(23, 24, 26, .25), 0 1px 2px rgba(23, 24, 26, .03); font-size: 10.5px; font-weight: 500; transform: translateX(-50%); transition: background .14s, border-color .14s, color .14s, transform .2s var(--ease-spring); }
.bp-chat-latest:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.bp-chat-latest:active { transform: translateX(-50%) scale(.95); }
.bp-chat-latest svg { width: 12px; height: 12px; }
.bp-chat-thread-empty { display: grid; place-content: center; justify-items: center; gap: 8px; min-height: 100%; padding: 40px 24px; color: var(--ink-4); text-align: center; font-size: 11.5px; line-height: 1.65; }
.bp-chat-thread-empty::before { content: '✦'; display: grid; place-items: center; width: 38px; height: 38px; margin-bottom: 3px; border: 1px solid var(--edge); border-radius: 13px; background: var(--surface); color: var(--ink-2); font-size: 16px; line-height: 1; }
.bp-chat-thread-empty strong { color: var(--ink); font-size: 15px; font-weight: 500; letter-spacing: -.02em; }

/* Menus / popovers */
.bp-chat-quick-switch { width: min(264px, calc(100vw - 16px)); padding: 5px; border: 1px solid var(--edge); border-radius: 12px; background: #fff; color: var(--ink); box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05); animation: bp-chat-menu-in .2s var(--ease-settle); }
.bp-chat-quick-item { height: 30px; min-height: 30px; padding: 0 8px; border-radius: 8px; color: var(--ink-2); font-size: 11.5px; }
.bp-chat-quick-item:hover, .bp-chat .bp-chat-quick-item:focus-visible { background: var(--surface); color: var(--ink); }
.bp-chat-quick-title { font-weight: 500; }
.bp-chat-quick-time { color: var(--ink-5); font: 9.5px var(--font-mono); }
.bp-chat-quick-empty { padding: 10px 8px; color: var(--ink-5); font-size: 11px; }
.bp-chat-menu { width: 184px; padding: 5px; border: 1px solid var(--edge); border-radius: 12px; background: #fff; color: var(--ink); box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05); backdrop-filter: none; font-family: var(--font-ui); animation: bp-chat-menu-in .2s var(--ease-settle); }
.bp-chat-menu-count { margin: 3px 7px 4px; color: var(--ink-5); font-size: 9.5px; }
.bp-chat-menu button { gap: 8px; min-height: 30px; padding: 4px 8px; border-radius: 8px; color: var(--ink-2); font-size: 11.5px; transition: background .12s, color .12s; }
.bp-chat-menu button:hover:not(:disabled) { background: var(--surface); color: var(--ink); }
.bp-chat-menu button svg { width: 14px; height: 14px; color: var(--ink-4); }
.bp-chat-menu button.is-danger { color: var(--ember); }
.bp-chat-menu button.is-danger:hover:not(:disabled) { background: var(--ember-soft); }
.bp-chat-menu button.is-danger svg { color: var(--ember); }
.bp-chat-thread-menu { min-width: 208px; padding: 5px !important; border: 1px solid var(--edge) !important; border-radius: 12px !important; background: #fff !important; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05) !important; backdrop-filter: none !important; font-family: var(--font-ui); animation: bp-chat-menu-in .2s var(--ease-settle) !important; }
.bp-chat-thread-menu .bp-overview-menu-item { min-height: 30px; padding: 5px 8px !important; border-radius: 8px !important; color: var(--ink-2) !important; font-size: 11.5px !important; }
.bp-chat-thread-menu .bp-overview-menu-item:hover { background: var(--surface) !important; color: var(--ink) !important; }
.bp-chat-thread-menu .bp-overview-menu-item.is-disabled { opacity: .42; pointer-events: none; }
.bp-chat-thread-menu .bp-overview-menu-divider { margin: 4px 6px; background: var(--line-soft); }
.bp-chat-thread-menu-key { margin-left: auto; color: var(--ink-5); font: 9px var(--font-mono); }
.bp-chat-selection-bubble { gap: 2px; padding: 4px; border: 1px solid var(--edge); border-radius: 999px; background: rgba(255, 255, 255, .96); box-shadow: 0 10px 28px -10px rgba(23, 24, 26, .25), 0 2px 6px rgba(23, 24, 26, .05); backdrop-filter: blur(16px) saturate(1.2); }
.bp-chat-selection-bubble button { gap: 5px; height: 26px; padding: 0 10px; border-radius: 999px; color: var(--ink-2); font: 500 11px var(--font-ui); transition: background .14s, color .14s; }
.bp-chat-selection-bubble button:hover { background: var(--surface); color: var(--ink); }
.bp-chat-selection-bubble button svg { width: 12px; height: 12px; color: var(--ink-4); }
@keyframes bp-chat-menu-in { from { opacity: 0; scale: .97; translate: 0 -3px; } to { opacity: 1; scale: 1; translate: 0 0; } }
@keyframes bp-toast-in { from { opacity: 0; transform: translate(-50%, 12px) scale(.9); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }
.bp-chat-toast { position: fixed; left: 50%; bottom: 126px; z-index: 1400; display: flex; align-items: center; justify-content: center; height: 30px; max-width: min(720px, 80vw); padding: 0 14px; transform: translateX(-50%); border-radius: 999px; background: var(--ink); color: #fff; font-size: 11.5px; font-weight: 500; line-height: 1; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none; box-shadow: 0 8px 22px -8px rgba(23, 24, 26, .4); animation: bp-toast-in .34s var(--ease-spring) both; }

/* Rename / fork / delete dialogs */
.bp-dialog.bp-chat-rename { width: min(92vw, 444px); max-width: 444px; padding: 0; overflow: hidden; border: 1px solid var(--edge); border-radius: 20px; background: #fff; box-shadow: 0 24px 64px -12px rgba(23, 24, 26, .28), 0 4px 14px rgba(23, 24, 26, .06); }
.bp-chat-rename::backdrop { background: rgba(23, 24, 26, .3); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
.bp-chat-rename .bm-modal-header { padding: 20px 22px 8px; border-bottom: 0; }
.bp-chat-rename .bm-modal-header h2 { color: var(--ink); font: 500 15px/1.3 var(--font-ui); letter-spacing: -.015em; }
.bp-chat-rename .bm-modal-body { padding: 0 22px 18px; }
.bp-chat-rename .bm-modal-body label { display: block; color: var(--ink-3); font: 500 11px var(--font-ui); }
.bp-chat-rename .bm-form-control { width: 100%; height: 38px; margin-top: 7px; padding: 0 12px; border: 1px solid var(--edge-strong); border-radius: 10px; background: #fff; color: var(--ink); font: 400 13px/1.3 var(--font-ui); box-shadow: none; transition: border-color .14s ease, box-shadow .14s ease; }
.bp-chat-rename .bm-form-control:focus { outline: none; border-color: rgba(23, 24, 26, .32); box-shadow: 0 0 0 3px rgba(23, 24, 26, .05); }
.bp-chat-rename .bm-modal-footer { gap: 6px; padding: 0 22px 20px; border-top: 0; }
.bp-chat-rename .bm-btn { min-height: 32px; padding: 0 14px; border: 0; border-radius: 999px; font: 500 11.5px var(--font-ui); white-space: nowrap; transition: background .14s ease, transform .2s var(--ease-spring); }
.bp-chat-rename .bm-btn:active:not(:disabled) { transform: scale(.95); }
.bp-chat-rename .bm-btn-ghost { background: transparent; color: var(--ink-3); }
.bp-chat-rename .bm-btn-ghost:hover:not(:disabled) { background: var(--surface); color: var(--ink); }
.bp-chat-rename .bm-btn-primary { background: var(--ink); color: #fff; }
.bp-chat-rename .bm-btn-primary:hover:not(:disabled) { background: #2e2f33; }
.bp-chat-rename .bm-btn-danger { background: var(--ember); color: #fff; }
.bp-chat-rename .bm-btn-danger:hover:not(:disabled) { background: #a23a17; }
.bp-chat-rename .bm-btn:disabled { opacity: .5; }
.bp-chat-rename .bp-chat-fork-hint { margin: 10px 0 0; color: var(--ink-5); font: 400 11px/1.55 var(--font-ui); }
.bp-chat-rename label { color: var(--ink-3); font-size: 11px; }

/* Teleported image overlays */
.bp-image-viewer { background: rgba(15, 15, 15, .72); backdrop-filter: blur(4px); }
.bp-image-menu { width: 178px; padding: 5px; border: 1px solid rgba(23, 24, 26, .08); border-radius: 12px; background: #fff; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .2), 0 2px 6px rgba(23, 24, 26, .05); font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; }
.bp-image-menu button { padding: 6px 8px; border-radius: 8px; color: #3c3b37; font-size: 11.5px; }
.bp-image-menu button:hover { background: #f7f7f6; color: #17181a; }
.bp-image-menu-key { color: #85847e; font: 9.5px 'SFMono-Regular', Menlo, monospace; }

/* Child components inside .bp-chat */
.bp-chat :deep(.bp-kimi-interactions) { width: min(calc(100% - 56px), 880px); margin: 0 auto 10px; gap: 7px; }
.bp-chat :deep(.bp-kimi-interaction) { gap: 7px; padding: 10px 12px; border: 1px solid var(--edge); border-radius: 13px; background: #fff; box-shadow: 0 1px 2px rgba(23, 24, 26, .02); }
.bp-chat :deep(.bp-kimi-interaction.is-approval) { border-color: rgba(138, 106, 37, .3); }
.bp-chat :deep(.bp-kimi-interaction.is-question) { border-color: var(--edge); }
.bp-chat :deep(.bp-kimi-interaction header) { font-size: 11.5px; align-items: center; }
.bp-chat :deep(.bp-kimi-interaction-kind) { padding: 2px 7px; border-radius: 999px; background: var(--surface-2); color: var(--ink-4); font-size: 9.5px; font-weight: 500; }
.bp-chat :deep(.bp-kimi-interaction header strong) { color: var(--ink); font-weight: 500; }
.bp-chat :deep(.bp-kimi-interaction-action) { color: var(--ink-5); font: 9.5px var(--font-mono); }
.bp-chat :deep(.bp-kimi-interaction-input) { border-radius: 9px; background: var(--surface); color: var(--ink-3); font: 10.5px/1.55 var(--font-mono); }
.bp-chat :deep(.bp-kimi-interaction .bm-form-control) { height: 32px; padding: 0 10px; border: 1px solid var(--edge); border-radius: 10px; background: #fff; color: var(--ink); font-size: 11.5px; }
.bp-chat :deep(.bp-kimi-interaction .bm-form-control:focus) { outline: none; border-color: rgba(23, 24, 26, .28); box-shadow: 0 0 0 3px rgba(23, 24, 26, .045); }
.bp-chat :deep(.bp-kimi-interaction .bm-btn) { min-height: 27px; padding: 0 11px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-2); font-size: 11px; font-weight: 500; box-shadow: none; transition: background .14s, border-color .14s, color .14s, transform .2s var(--ease-spring); }
.bp-chat :deep(.bp-kimi-interaction .bm-btn:active:not(:disabled)) { transform: scale(.95); }
.bp-chat :deep(.bp-kimi-interaction .bm-btn-ghost) { border-color: transparent; background: transparent; color: var(--ink-3); }
.bp-chat :deep(.bp-kimi-interaction .bm-btn-ghost:hover:not(:disabled)) { background: var(--surface); color: var(--ink); }
.bp-chat :deep(.bp-kimi-interaction .bm-btn-primary) { border-color: var(--ink); background: var(--ink); color: #fff; }
.bp-chat :deep(.bp-kimi-interaction .bm-btn-primary:hover:not(:disabled)) { background: #2e2f33; }
.bp-chat :deep(.bp-kimi-question-title) { color: var(--ink); font-size: 11.5px; }
.bp-chat :deep(.bp-kimi-question-body) { color: var(--ink-5); font-size: 10px; }
.bp-chat :deep(.bp-kimi-option) { padding: 6px 8px; border: 1px solid var(--edge); border-radius: 10px; color: var(--ink-2); font-size: 11px; }
.bp-chat :deep(.bp-kimi-option:hover) { background: var(--surface); }
.bp-chat :deep(.bp-kimi-option.active) { border-color: rgba(23, 24, 26, .26); background: var(--surface); color: var(--ink); }

/* Side chat skin：与主对话卡片一致（白卡 + 15px 圆角 + 同套字号/气泡/胶囊输入框） */
.bp-chat :deep(.bp-kimi-side) { border: 1px solid var(--edge); border-radius: 15px; background: #fff; box-shadow: 0 1px 2px rgba(23, 24, 26, .02); }
.bp-chat :deep(.bp-kimi-side-head) { padding: 14px 14px 8px 16px; border-bottom: 0; }
.bp-chat :deep(.bp-kimi-side-head strong) { color: var(--ink); font: 500 15px/1.2 var(--font-ui); letter-spacing: -.015em; }
.bp-chat :deep(.bp-kimi-side-head > div > span) { color: var(--ink-5); font-size: 11px; }
.bp-chat :deep(.bp-kimi-side-head .bp-kimi-side-run) { background: var(--ok-soft); color: var(--ok); font-weight: 500; }
.bp-chat :deep(.bp-kimi-side-new), .bp-chat :deep(.bp-kimi-side-close) { width: 26px; height: 26px; border: 1px solid transparent; border-radius: 999px; color: var(--ink-4); }
.bp-chat :deep(.bp-kimi-side-new:hover), .bp-chat :deep(.bp-kimi-side-close:hover) { background: var(--surface); border-color: var(--edge); color: var(--ink); }
.bp-chat :deep(.bp-kimi-side-modelbar) { padding: 2px 14px 10px 16px; border-bottom: 0; }
.bp-chat :deep(.bp-side-pill) { height: 26px; background: var(--surface-2); color: var(--ink-3); }
.bp-chat :deep(.bp-side-pill:hover) { background: var(--surface-3); }
.bp-chat :deep(.bp-side-pill select) { height: 26px; padding: 0 4px 0 0; border: 0; border-radius: 0; background: transparent; color: var(--ink-2); font-size: 11.5px; font-weight: 500; }
.bp-chat :deep(.bp-kimi-side-thread) { padding: 6px 16px 4px; }
.bp-chat :deep(.bp-kimi-side-msg.is-user p) { max-width: 88%; padding: 9px 13px; border: 0; border-radius: 20px; corner-shape: superellipse(1.35); background: var(--bp-side-user-tint, var(--surface)); color: var(--ink); font-size: 14px; line-height: 1.68; }
.bp-chat :deep(.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown) { color: var(--ink); font-family: var(--font-ui); font-size: 14px; line-height: 1.74; }
.bp-chat :deep(.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown code) { border-radius: 5px; background: var(--surface-2); font: 12px var(--font-mono); }
.bp-chat :deep(.bp-kimi-side-msg.is-assistant .bp-kimi-side-markdown a) { color: var(--ink-2); }
.bp-chat :deep(.bp-side-row > summary), .bp-chat :deep(.bp-side-compaction > summary) { display: flex; align-items: center; gap: 6px; height: auto; padding: 2px 1px; border: 0; border-radius: 0; background: transparent; color: var(--ink-3); font-size: 13px; }
.bp-chat :deep(.bp-side-row > summary:hover) { background: transparent; color: var(--ink-2); }
.bp-chat :deep(.bp-side-row-body) { margin: 5px 0 5px 4px; padding: 2px 0 2px 12px; border: 0; border-left: 1px solid var(--edge); border-radius: 0; background: transparent; color: var(--ink-3); font-size: 12.5px; }
.bp-chat :deep(.bp-side-filechanges) { border: 1px solid var(--edge); border-radius: 10px; background: #fff; }
.bp-chat :deep(.bp-side-copy-all-btn) { width: 30px; height: 30px; border: 0; border-radius: 8px; background: transparent; color: var(--ink-5); opacity: .78; }
.bp-chat :deep(.bp-side-copy-all-btn:hover) { background: var(--surface); border: 0; color: var(--ink); opacity: 1; }
.bp-chat :deep(.bp-kimi-side-composer) { margin: 0 12px 12px; padding: 8px 10px 5px; border: 1px solid var(--edge); border-radius: 26px; corner-shape: superellipse(1.5); background: #fff; box-shadow: 0 5px 16px -4px rgba(23, 24, 26, .07); }
.bp-chat :deep(.bp-kimi-side-composer:focus-within) { border-color: rgba(23, 24, 26, .22); box-shadow: 0 8px 22px -8px rgba(23, 24, 26, .14); }
.bp-chat :deep(.bp-kimi-side-composer textarea) { padding: 6px 6px 4px; color: var(--ink); font: 14px/1.5 var(--font-ui); }
.bp-chat :deep(.bp-kimi-side-composer textarea::placeholder) { color: var(--ink-5); }
.bp-chat :deep(.bp-side-round) { width: 32px; height: 32px; background: var(--surface-2); color: var(--ink-5); }
.bp-chat :deep(.bp-side-round.is-send:not(:disabled)) { background: #1f1f1f; color: #fff; }
.bp-chat :deep(.bp-side-round.is-send:not(:disabled):hover) { background: #3a3a3a; }
.bp-chat :deep(.bp-side-round.is-stop) { background: var(--ember-soft); color: var(--ember); }
.bp-chat :deep(.bp-side-round.is-stop:hover) { background: #f6e3da; }
.bp-chat :deep(.bp-kimi-side-latest) { border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-2); box-shadow: 0 8px 22px -10px rgba(23, 24, 26, .25); font-size: 11px; font-weight: 500; }
.bp-chat :deep(.bp-kimi-side-latest:hover) { background: var(--surface); color: var(--ink); }
.bp-chat :deep(.bp-side-menu) { padding: 5px; border: 1px solid var(--edge); border-radius: 12px; background: #fff; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05); }
.bp-chat :deep(.bp-side-menu button) { padding: 6px 8px; border-radius: 8px; color: var(--ink-2); font-size: 12px; }
.bp-chat :deep(.bp-side-menu button:hover) { background: var(--surface); color: var(--ink); }
.bp-chat :deep(.bp-side-bubble) { gap: 2px; padding: 4px; border: 1px solid var(--edge); border-radius: 999px; background: rgba(255, 255, 255, .96); box-shadow: 0 10px 28px -10px rgba(23, 24, 26, .25); backdrop-filter: blur(16px); }
.bp-chat :deep(.bp-side-bubble button) { height: 28px; padding: 0 10px; border-radius: 999px; color: var(--ink-2); font: 500 12px var(--font-ui); }
.bp-chat :deep(.bp-side-bubble button:hover) { background: var(--surface); color: var(--ink); }
.bp-chat :deep(.bp-kimi-side-history) { padding: 5px; border: 1px solid var(--edge); border-radius: 12px; background: #fff; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05); }
.bp-chat :deep(.bp-kimi-side-history-row) { border-radius: 8px; }
.bp-chat :deep(.bp-kimi-side-history-row:hover) { background: var(--surface); }
.bp-chat :deep(.bp-kimi-side-history-row.active) { background: var(--surface-2); }
.bp-chat :deep(.bp-kimi-side-empty) { color: var(--ink-5); font-size: 12.5px; }

/* Composer context dialog + settings skin */
.bp-chat :deep(.bp-ctx-pop) { border: 1px solid var(--edge); border-radius: 15px; background: #fff; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .2), 0 2px 6px rgba(23, 24, 26, .05); }
.bp-chat :deep(.ctx-head h3) { color: var(--ink); font: 500 12.5px/1.2 var(--font-ui); letter-spacing: -.01em; }
.bp-chat :deep(.ctx-icon) { border: 1px solid transparent; border-radius: 999px; color: var(--ink-4); }
.bp-chat :deep(.ctx-icon:hover:not(:disabled)) { background: var(--surface); border-color: var(--edge); color: var(--ink); }
.bp-chat :deep(.ctx-percent) { color: var(--ink); font: 500 30px/1 var(--font-ui); letter-spacing: -.04em; }
.bp-chat :deep(.ctx-nums) { color: var(--ink-5); font-size: 10px; }
.bp-chat :deep(.ctx-nums strong) { color: var(--ink-2); font-weight: 500; }
.bp-chat :deep(.ctx-toggle) { background: var(--surface); }
.bp-chat :deep(.ctx-toggle button) { height: 22px; border-radius: 999px; font-size: 10px; }
.bp-chat :deep(.ctx-toggle button.active) { background: #fff; box-shadow: 0 1px 2px rgba(23, 24, 26, .08); font-weight: 500; }
.bp-chat :deep(.ctx-primary) { background: var(--ink); color: #fff; font-size: 11.5px; font-weight: 500; }
.bp-chat :deep(.ctx-ghost) { background: var(--surface); color: var(--ink-3); font-size: 11.5px; font-weight: 500; }
.bp-chat :deep(.ctx-ghost:hover) { background: var(--surface-2); color: var(--ink); }
.bp-chat :deep(.ctx-window-select select) { height: 30px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-2); font-size: 11px; padding: 0 9px; }
.bp-chat :deep(.ctx-legend-item:hover), .bp-chat :deep(.ctx-legend-item.active) { background: var(--surface); }
.bp-chat :deep(.bp-kimi-settings-overlay) { background: rgba(23, 24, 26, .3); backdrop-filter: blur(3px); }
.bp-chat :deep(.bp-kimi-settings) { border: 1px solid var(--edge); border-radius: 15px; background: #fff; box-shadow: 0 24px 64px -12px rgba(23, 24, 26, .28), 0 4px 14px rgba(23, 24, 26, .06); }
.bp-chat :deep(.bp-kimi-settings-head) { padding: 14px 16px 8px; }
.bp-chat :deep(.bp-kimi-settings-head h2) { color: var(--ink); font: 500 15px/1.2 var(--font-ui); letter-spacing: -.015em; }
.bp-chat :deep(.bp-kimi-settings-close) { width: 26px; height: 26px; border: 1px solid var(--edge); border-radius: 999px; color: var(--ink-4); }
.bp-chat :deep(.bp-kimi-settings-close:hover) { background: var(--surface); color: var(--ink); }
.bp-chat :deep(.bp-kimi-settings-tabs) { align-self: flex-start; gap: 2px; margin: 0 16px 8px; padding: 2px; border-bottom: 0; border-radius: 999px; background: var(--surface-2); }
.bp-chat :deep(.bp-kimi-settings-tabs button) { height: 25px; padding: 0 10px; border-radius: 999px; color: var(--ink-4); font-size: 11px; font-weight: 500; }
.bp-chat :deep(.bp-kimi-settings-tabs button:hover) { background: transparent; color: var(--ink); }
.bp-chat :deep(.bp-kimi-settings-tabs button.active) { background: #fff; color: var(--ink); font-weight: 500; box-shadow: 0 1px 2px rgba(23, 24, 26, .08); }
.bp-chat :deep(.bp-kimi-settings-body) { gap: 9px; padding: 10px 16px 16px; }
.bp-chat :deep(.bp-kimi-settings .bm-btn) { min-height: 27px; padding: 0 11px; border: 1px solid var(--edge); border-radius: 999px; background: #fff; color: var(--ink-2); font-size: 11px; font-weight: 500; box-shadow: none; }
.bp-chat :deep(.bp-kimi-settings .bm-btn:hover:not(:disabled)) { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.bp-chat :deep(.bp-kimi-settings .bm-btn-primary) { border-color: var(--ink); background: var(--ink); color: #fff; }
.bp-chat :deep(.bp-kimi-settings .bm-btn-primary:hover:not(:disabled)) { background: #2e2f33; border-color: #2e2f33; }

/* ── AI 对话：隐藏侧边与底部滚动条滑轨（仍可滚动） ── */
.bp-chat, .bp-chat * { scrollbar-width: none; -ms-overflow-style: none; }
.bp-chat ::-webkit-scrollbar { display: none; width: 0; height: 0; }
.bp-chat-thread { scrollbar-gutter: auto; }

@media (max-width: 1100px) {
  .bp-chat-head-meta { max-width: 200px; }
  .bp-chat :deep(.bp-chat-jumps) { display: none; }
}
@media (max-width: 900px) {
  .bp-chat { --bp-chat-rail-width: 244px; }
  .bp-chat-head { padding-inline: 18px; }
  .bp-chat-transcript { padding-inline: 18px; }
  .bp-chat-user-card { max-width: 90%; }
  .bp-chat-head-meta .bp-chat-head-path { display: none; }
  .bp-chat-head-sep { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .bp-chat-new-session, .bp-chat-rail-icon, .bp-chat-refresh, .bp-chat-side-btn, .bp-chat-copy-all-btn, .bp-chat-error-retry, .bp-chat-latest { transition: none; }
  .bp-chat-head-search, .bp-chat-toast, .bp-chat-menu, .bp-chat-quick-switch, .bp-chat-thread-menu { animation: none; }
  .bp-chat-tabs-thumb { transition: none; }
}

/* ── AI 界面卡片布局（左上控制区 / 左下会话列表 / 右侧对话区） ── */
.bp-chat {
  position: relative;
  display: flex;
  align-items: stretch;
  width: 100%;
  max-width: none;
  height: calc(100vh - var(--bm-navbar-height, 56px));
  margin: 0;
  padding: 9px;
  gap: 9px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 0;
  border-radius: 0;
  background: #fff;
  box-shadow: none;
  box-sizing: border-box;
}
.bp-chat-left {
  width: var(--bp-chat-rail-width, 264px);
  flex: none;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.bp-chat-rail,
.bp-chat-list-card,
.bp-chat-main {
  border: 1px solid var(--edge);
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(23, 24, 26, .02);
  transition: border-color 180ms ease;
  animation: bpCardRiseIn .55s var(--ease-settle, cubic-bezier(.22, 1, .36, 1)) both;
}
.bp-chat-rail:hover,
.bp-chat-list-card:hover,
.bp-chat-main:hover { border-color: rgba(23, 24, 26, .11); }
.bp-chat-rail { animation-delay: .02s; }
.bp-chat-list-card { animation-delay: .06s; }
.bp-chat-main { animation-delay: .10s; }
@keyframes bpCardRiseIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
}
.bp-chat-rail {
  width: 100%;
  flex: none;
  min-width: 0;
  border-right: 1px solid var(--edge);
  overflow: hidden;
}
.bp-chat-list-card {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.bp-chat-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
}
.bp-chat-rail-head {
  min-height: 38px;
  gap: 6px;
  padding: 6px 10px 2px 14px;
  border-bottom: 0;
}
.bp-chat-rail-head:has(.bp-chat-head-search) { padding-bottom: 8px; }
.bp-chat-rail-title { gap: 7px; padding: 0 2px; }
.bp-chat-rail-head h2,
.bp-chat-rail-title h2 {
  margin: 0;
  color: var(--ink);
  font: 500 15px/1.2 var(--font-ui);
  letter-spacing: -.015em;
}
.bp-chat-rail-actions { gap: 3px; }
.bp-chat-rail-actions > button { width: 26px; height: 26px; }
.bp-chat-rail-icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-4);
  transition: background .14s ease, border-color .14s ease, color .14s ease, transform .2s var(--ease-spring);
}
.bp-chat-rail-icon:hover { background: #fff; border-color: var(--edge); color: var(--ink); }
.bp-chat-rail-icon:active { transform: scale(.94); }
.bp-chat-rail-icon svg { width: 14px; height: 14px; }
.bp-chat-new-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  padding: 0 12px 10px;
  margin-top: 2px;
}
.bp-chat-new-session {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 7px;
  flex: 1;
  height: 34px;
  min-width: 0;
  padding: 0 14px 0 12px;
  border: 1px solid #5c5b56;
  border-radius: 999px;
  background: #5c5b56;
  color: #fff;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .08), 0 1px 2px rgba(23, 24, 26, .08);
  transition: background .16s ease, border-color .16s ease, transform .22s var(--ease-spring), box-shadow .16s ease;
}
.bp-chat-new-session:hover:not(:disabled) { background: #6a6964; border-color: #6a6964; color: #fff; }
.bp-chat-new-session:active:not(:disabled) { transform: scale(.975); }
.bp-chat-new-session svg {
  width: 15px;
  height: 15px;
  flex: none;
  color: #fff;
  stroke-width: 1.9;
  transition: transform .3s var(--ease-spring);
}
.bp-chat-new-session:hover:not(:disabled) svg { transform: scale(1.1); }
.bp-chat-new-row .bp-chat-search-toggle {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  padding: 0;
  border: 1px solid var(--edge);
  border-radius: 999px;
  background: #fff;
  color: var(--ink-3);
  box-shadow: 0 1px 2px rgba(23, 24, 26, .03);
  transition: background .14s ease, border-color .14s ease, color .14s ease, transform .22s var(--ease-spring);
}
.bp-chat-new-row .bp-chat-search-toggle:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); transform: translateY(-1px); }
.bp-chat-new-row .bp-chat-search-toggle:active { transform: scale(.94); }
.bp-chat-new-row .bp-chat-search-toggle svg { width: 15px; height: 15px; transition: transform .3s var(--ease-spring); }
.bp-chat-new-row .bp-chat-search-toggle:hover svg { transform: scale(1.08); }
.bp-chat-status-tabs { margin: 0 12px 10px; }
.bp-chat-list { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 6px 12px 10px; }
.bp-chat-rail-foot {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: 0 12px;
  padding: 10px 2px 12px;
  border-top: 1px solid var(--line-soft);
  color: var(--ink-5);
  font-size: 10.5px;
}
.bp-chat-user-pills {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  max-width: none;
  margin-bottom: 0;
  padding: 8px 10px 0;
}
.bp-chat-user-pills.is-bottom { padding: 0 10px 8px; }
.bp-chat-user.is-chip-only .bp-chat-user-pills { padding-bottom: 8px; }
.bp-chat-user.is-chip-only .bp-chat-user-pills.is-bottom { padding-top: 0; }
.bp-chat-user.is-chip-only .bp-chat-user-pills.is-bottom:only-child { padding-top: 8px; }
.bp-chat-user-pills + .bp-chat-user-content { padding-top: 6px; }
.bp-chat-user-inline-skill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  margin: 0 2px;
  padding: 1px 7px 1px 5px;
  border: 1px solid var(--edge);
  border-radius: 999px;
  background: #fff;
  color: var(--ink-2);
  font-size: 11px;
  line-height: 1.5;
  vertical-align: -2px;
  white-space: nowrap;
}
.bp-chat-user-inline-skill svg { width: 12px; height: 12px; flex: none; color: var(--ink-4); }
@media (max-width: 900px) {
  .bp-chat-user-card { max-width: 90%; }
}
@media (prefers-reduced-motion: reduce) {
  .bp-chat-rail, .bp-chat-list-card, .bp-chat-main { animation: none; transition: none; }
  .bp-chat-new-session, .bp-chat-new-row .bp-chat-search-toggle, .bp-chat-new-session svg, .bp-chat-new-row .bp-chat-search-toggle svg { transition: none; }
}
</style>

<style>
@font-face {
  font-family: 'Inter';
  src: url('../assets/inter-latin.woff2') format('woff2');
  font-weight: 300 700;
  font-style: normal;
  font-display: swap;
}
@starting-style {
  .bp-chat-transcript .bp-chat-msg { opacity: 0; translate: 0 6px; }
}
@media (prefers-reduced-motion: reduce) {
  @starting-style {
    .bp-chat-transcript .bp-chat-msg { opacity: 1; translate: none; }
  }
  .bp-chat-assistant-item.is-streaming .bp-chat-markdown > :last-child::after,
  .bp-chat-tool-state .st-run i,
  .bp-chat-activity.is-running .bp-chat-activity-main,
  .bp-chat-activity.is-running .bp-chat-row-icon { animation: none; }
  .bp-chat-tool-state > span { transition: none; }
  .bp-chat-activity::details-content,
  .bp-chat-tool-detail::details-content,
  .bp-chat-reasoning::details-content,
  .bp-chat-commentary::details-content,
  .bp-chat-compaction::details-content,
  .bp-chat-filechanges::details-content { transition: none; }
}
</style>
