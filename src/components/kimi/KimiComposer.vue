<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useKimiLiveStore } from '../../stores/kimi-live-store'
import { droppedFilePath, readClipboard, errorMessage } from '../../host/env'
import KimiModelMenu from './KimiModelMenu.vue'
import KimiContextDialog from './KimiContextDialog.vue'
import KimiSlashMenu from './KimiSlashMenu.vue'
import KimiMentionMenu from './KimiMentionMenu.vue'
import KimiCommentChip from './KimiCommentChip.vue'
import { formatCommentMessage } from '../../utils/chat-comment.mjs'
import { extractSkillInvocation, replaceSlashToken, slashTokenAt } from '../../utils/slash-skill.mjs'

const props = defineProps({
  projectId: { type: Number, required: true },
  session: { type: Object, default: null },
  draftMode: { type: Boolean, default: false },
  draftOwner: { type: String, default: '' },
  pendingSessionId: { type: String, default: '' },
  roots: { type: Array, default: () => [] },
  disabled: { type: Boolean, default: false }
})
const emit = defineEmits(['sent', 'error', 'fork', 'login', 'expand', 'preview-image'])

const store = useKimiLiveStore()
const draftKernel = computed(() => store.kernelSource)
const text = ref('')
const commentQuote = ref('')
const sending = ref(false)
const uploading = ref(0)
const localError = ref('')
const notice = ref('')
const menu = ref('')
const textarea = ref(null)
const fileInput = ref(null)
const modelButton = ref(null)
const dragging = ref(false)
const showTodo = ref(false)
const contextMenu = ref(null)
const contextOpen = ref(false)
const contextCompacting = ref(false)
const expanded = ref(false)
const canExpand = ref(false)
const showTasks = ref(false)
const openTaskId = ref('')
const taskClock = ref(Date.now())
let taskTimer = null
const slashQuery = ref('')
const slashActive = ref(0)
let caretPos = 0
const mentionStart = ref(-1)
const mentionQuery = ref('')
const mentionActive = ref(0)
const mentionItems = ref([])
const mentionLoading = ref(false)
const historyIndex = ref(-1)
const historyDraft = ref('')
let mentionTimer = null
let mentionSerial = 0
let saveTimer = null
let activeDraft = null
let noticeTimer = null
let localErrorTimer = null
const TIMEOUT_ERROR = /超时|timeout|abort/i
function clearTimeoutError() {
  if (localError.value && TIMEOUT_ERROR.test(localError.value)) localError.value = ''
}
watch(localError, value => {
  clearTimeout(localErrorTimer)
  localErrorTimer = null
  if (!value || !TIMEOUT_ERROR.test(value)) return
  localErrorTimer = setTimeout(() => {
    localErrorTimer = null
    if (localError.value === value) localError.value = ''
  }, 6000)
})
watch(() => [store.busy, store.streaming, store.messages.length], () => { clearTimeoutError() })

const connected = computed(() => Boolean(store.status?.authenticated))
const kernelLabel = computed(() => {
  if (!props.draftMode && props.session?.source === 'opencode') return 'OpenCode'
  if (!props.draftMode && props.session?.source === 'kimi') return 'Kimi'
  return store.kernelLabel || 'Kimi'
})
const isKimiKernel = computed(() => (props.draftMode ? store.kernelMode === 'kimi' : props.session?.source === 'kimi'))
const draftSynced = computed(() => {
  if (!props.draftMode) return false
  if (store.draft.active) return store.draft.owner === props.draftOwner
  if (props.pendingSessionId && String(store.sessionId || '') === String(props.pendingSessionId)) return true
  return Boolean(store.sessionId) && store.draft.owner === props.draftOwner
})
const sessionSynced = computed(() => {
  if (props.draftMode) return draftSynced.value
  if (!props.session) return false
  const expected = String(props.session.source_session_id || '')
  if (!expected) return false
  return props.session.source === store.kernelSource && expected === String(store.sessionId || '')
})
const writable = computed(() => connected.value && (props.draftMode ? sessionSynced.value : (sessionSynced.value && props.session?.agent_kind === 'main')))
const reason = computed(() => {
  if (!connected.value) return store.status?.connected ? `${kernelLabel.value} 需要配置` : (store.status?.error || `${kernelLabel.value} 本地服务未启动`)
  if (props.draftMode) return sessionSynced.value ? '' : '正在恢复新对话…'
  if (!props.session) return `先选择一条 ${kernelLabel.value} 对话`
  if (props.session.source !== store.kernelSource) return '正在切换对话…'
  if (!sessionSynced.value) return '正在切换对话…'
  if (props.session.agent_kind !== 'main') return '子会话只读'
  return ''
})
const isBusy = computed(() => sessionSynced.value && (Boolean(store.prompts.active) || store.busy))
const attachments = computed(() => store.attachments || [])
const canSend = computed(() => writable.value && (commentQuote.value ? Boolean(text.value.trim()) : (Boolean(text.value.trim()) || attachments.value.length > 0)) && !sending.value && uploading.value === 0)
const liveAgent = computed(() => {
  const agent = store.agent
  const session = String(props.session?.source_session_id || '')
  return agent && session && agent.session_id === session ? agent : null
})
const liveModel = computed(() => liveAgent.value?.model || '')
const modelId = computed(() => props.draftMode ? store.draft.model : (liveModel.value || props.session?.model || ''))
const thinking = computed(() => props.draftMode ? store.draft.thinking : (liveAgent.value?.thinking || ''))
const permissionMode = computed(() => props.draftMode ? store.draft.permissionMode : (liveAgent.value?.permission_mode || ''))
const planMode = computed(() => props.draftMode ? store.draft.planMode : Boolean(liveAgent.value?.plan_mode))
const swarmMode = computed(() => props.draftMode ? store.draft.swarmMode : Boolean(liveAgent.value?.swarm_mode))
const activeModel = computed(() => store.models.find(model => model.model === modelId.value)
  || (!modelId.value ? (store.kernelDefault || null) : null)
  || null)
const modelLabel = computed(() => activeModel.value?.display_name || modelId.value || activeModel.value?.model || '未加载模型')
// OpenCode 会话未指定 variant（'default'）时展示模型自带的默认档位，是什么就显示什么。
const effectiveThinking = computed(() => thinking.value || activeModel.value?.default_effort || '')
const modeLabel = computed(() => ({ manual: '请求批准', yolo: '帮我批准', auto: '完全访问' })[permissionMode.value || 'auto'] || '完全访问')
const effectivePermission = computed(() => permissionMode.value || 'auto')
const todoItems = computed(() => sessionSynced.value && Array.isArray(store.state.todo) ? store.state.todo : [])
const todoDone = computed(() => todoItems.value.filter(item => item.status === 'done').length)
const bgTasks = computed(() => sessionSynced.value && Array.isArray(store.backgroundTasks) ? store.backgroundTasks : [])
const thinkingLabel = computed(() => {
  const value = String(effectiveThinking.value || '')
  if (!value) return ''
  return value.length <= 4 ? value.charAt(0).toUpperCase() + value.slice(1) : value
})
const isMac = computed(() => /Mac|iPhone|iPad/.test(navigator.platform || ''))
const canSteer = computed(() => sessionSynced.value && Boolean(store.prompts.active))
const contextSummary = ref(null)
const contextSummaryTokens = computed(() => {
  const tokens = contextSummary.value?.tokens
  return tokens && typeof tokens === 'object' ? tokens : null
})
const contextTokens = computed(() => Number(contextSummaryTokens.value?.used ?? (sessionSynced.value ? store.state?.context?.tokens : 0)) || 0)
const contextMax = computed(() => Number(contextSummaryTokens.value?.max ?? (sessionSynced.value ? store.state?.context?.max : 0)) || Number(activeModel.value?.max_context_size) || 0)
const contextRatio = computed(() => (contextMax.value > 0 ? Math.min(1, contextTokens.value / contextMax.value) : 0))
const contextPct = computed(() => Math.round(contextRatio.value * 100))
const contextRingStyle = computed(() => ({ '--ring-fill': `${Math.min(100, Math.max(2, contextRatio.value * 100))}%` }))
const contextTip = computed(() => {
  if (!contextMax.value) return '上下文'
  const short = value => {
    const size = Math.max(0, Number(value) || 0)
    if (size >= 1000000) return `${(size / 1000000).toFixed(2).replace(/\.?0+$/, '')}M`
    if (size >= 1000) return `${(size / 1000).toFixed(1).replace(/\.?0+$/, '')}k`
    return String(Math.round(size))
  }
  return `使用 ${short(contextTokens.value)} / ${short(contextMax.value)} tokens (${contextPct.value}%)`
})
const contextSessionId = computed(() => props.draftMode ? '' : String(props.session?.source_session_id || ''))
const contextAgentId = computed(() => 'main')
const canCompactContext = computed(() => Boolean(contextSessionId.value) && !props.draftMode && !store.busy)
let contextSummarySerial = 0
let contextSummaryTimer = null
async function loadContextSummary() {
  const request = ++contextSummarySerial
  if (!contextSessionId.value || !store.api?.contextSummary) {
    contextSummary.value = null
    return
  }
  try {
    const data = await store.api.contextSummary(contextSessionId.value, contextAgentId.value)
    if (request !== contextSummarySerial) return
    contextSummary.value = data && typeof data === 'object' ? data : null
  } catch {
    if (request === contextSummarySerial) contextSummary.value = null
  }
}
function scheduleContextSummary() {
  if (contextSummaryTimer) clearTimeout(contextSummaryTimer)
  contextSummaryTimer = setTimeout(() => { contextSummaryTimer = null; loadContextSummary() }, 120)
}
watch(contextSessionId, () => { contextSummary.value = null })
watch([contextSessionId, () => modelId.value, () => store.busy, () => store.state.turns?.length, contextOpen], scheduleContextSummary, { immediate: true })
const queueCount = computed(() => sessionSynced.value && Array.isArray(store.prompts.queued) ? store.prompts.queued.length : 0)
const scope = computed(() => props.draftMode ? 'draft' : (props.session?.source_session_id || props.session?.id || 'none'))
const draftStorageKey = computed(() => `${props.projectId}:${draftKernel.value}:${scope.value}`)
const workspaceRoot = computed(() => props.draftMode ? store.draft.cwd : (props.session?.cwd || ''))
const rootOptions = computed(() => props.roots.length ? props.roots : (workspaceRoot.value ? [workspaceRoot.value] : []))

const BUILTINS = [
  { type: 'command', id: 'plan', name: 'plan', description: '开启或退出 Plan 模式', kimiOnly: true },
  { type: 'command', id: 'model', name: 'model', description: '切换模型与思考强度' },
  { type: 'command', id: 'permission', name: 'permission', description: '切换权限模式' },
  { type: 'command', id: 'compact', name: 'compact', description: '压缩当前上下文' },
  { type: 'command', id: 'fork', name: 'fork', description: '分叉这段对话' },
  { type: 'command', id: 'undo', name: 'undo', description: '撤销上一轮' }
]

const skillItems = computed(() => (store.skills || []).map(skill => ({
  type: 'skill',
  id: skill.name,
  name: skill.name,
  description: skill.description || '',
  source: skill.source || ''
})))

const slashItems = computed(() => {
  const needle = slashQuery.value.trim().toLowerCase()
  const builtins = BUILTINS.filter(item => !item.kimiOnly || isKimiKernel.value)
  const rows = [...builtins, ...skillItems.value]
  if (!needle) return rows.slice(0, 60)
  return rows.filter(item => item.name.toLowerCase().includes(needle) || item.description.toLowerCase().includes(needle)).slice(0, 80)
})

const permissionOptions = [
  { id: 'manual', label: '请求批准', hint: '编辑外部文件和使用互联网时始终询问' },
  { id: 'yolo', label: '帮我批准', hint: '仅对检测到的风险操作请求批准' },
  { id: 'auto', label: '完全访问权限', hint: '可不受限制地访问互联网和你电脑上的任何文件', danger: true }
]

function notify(message) {
  notice.value = message
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { notice.value = '' }, 2600)
}

const COMPOSER_MAX_HEIGHT = 220
function resize() {
  const element = textarea.value
  if (!element) return
  element.style.height = 'auto'
  const contentHeight = element.scrollHeight
  canExpand.value = contentHeight > COMPOSER_MAX_HEIGHT + 1
  if (expanded.value && !text.value) expanded.value = false
  if (expanded.value) {
    element.style.height = '100%'
    return
  }
  element.style.height = `${Math.min(COMPOSER_MAX_HEIGHT, Math.max(40, contentHeight))}px`
}
function toggleExpanded() {
  if (!expanded.value && !canExpand.value) return
  expanded.value = !expanded.value
  nextTick(() => {
    const element = textarea.value
    if (!element) return
    resize()
    if (expanded.value) element.scrollTop = 0
    element.focus()
  })
}
watch(expanded, value => emit('expand', value))

function focus() {
  nextTick(() => textarea.value?.focus())
}

function syncCaret() {
  const element = textarea.value
  if (!element) return
  if (element.value === text.value) caretPos = element.selectionStart ?? caretPos
}

function setCaret(position) {
  caretPos = Math.max(0, Number(position) || 0)
  nextTick(() => {
    const element = textarea.value
    if (!element) return
    element.focus()
    element.setSelectionRange(caretPos, caretPos)
    updateSlash()
    updateMention()
  })
}

function updateSlash() {
  if (commentQuote.value) {
    if (menu.value === 'slash') menu.value = ''
    return
  }
  const element = textarea.value
  const position = element && element.value === text.value ? (element.selectionStart ?? caretPos) : caretPos
  caretPos = position
  const token = slashTokenAt(text.value, position)
  if (token) {
    if (slashQuery.value !== token.query) {
      slashQuery.value = token.query
      slashActive.value = 0
    }
    menu.value = 'slash'
    return
  }
  if (menu.value === 'slash') menu.value = ''
}

function onCaretChange(event) {
  if (event?.key === 'Escape') return
  syncCaret()
  updateSlash()
  updateMention()
}

function updateMention() {
  if (menu.value === 'slash') return
  const element = textarea.value
  if (!element) return
  const position = element.value === text.value ? (element.selectionStart ?? caretPos) : caretPos
  const before = text.value.slice(0, position)
  const match = /(?:^|\s)@([^\s@]*)$/.exec(before)
  if (!match) {
    mentionStart.value = -1
    if (menu.value === 'mention') menu.value = ''
    return
  }
  mentionStart.value = before.lastIndexOf('@')
  mentionQuery.value = match[1]
  menu.value = 'mention'
  mentionActive.value = 0
  scheduleMention()
}

function scheduleMention() {
  clearTimeout(mentionTimer)
  mentionTimer = setTimeout(searchMentions, 140)
}

async function searchMentions() {
  const root = workspaceRoot.value
  if (!root || !store.api) { mentionItems.value = []; return }
  const serial = ++mentionSerial
  mentionLoading.value = true
  try {
    const result = await store.api.suggestFiles({ workspace: root, query: mentionQuery.value, limit: 30 })
    if (serial !== mentionSerial) return
    mentionItems.value = Array.isArray(result?.items) ? result.items : []
  } catch {
    if (serial === mentionSerial) mentionItems.value = []
  } finally {
    if (serial === mentionSerial) mentionLoading.value = false
  }
}

function pickMention(item) {
  if (!item?.path) return
  const element = textarea.value
  const caret = element?.selectionStart ?? text.value.length
  const start = mentionStart.value >= 0 ? mentionStart.value : caret
  const inserted = `@${item.path}${item.kind === 'dir' ? '/' : ''}`
  text.value = `${text.value.slice(0, start)}${inserted} ${text.value.slice(caret)}`
  mentionStart.value = -1
  menu.value = ''
  setCaret(start + inserted.length + 1)
}

function activeSlashToken() {
  const element = textarea.value
  const position = element && element.value === text.value ? (element.selectionStart ?? caretPos) : caretPos
  return slashTokenAt(text.value, position)
}

function completeSlash(item) {
  if (!item) return
  const token = activeSlashToken()
  if (!token) return
  const next = replaceSlashToken(text.value, token, item.name)
  text.value = next.value
  menu.value = ''
  setCaret(next.caret)
}

function removeSlashToken(token) {
  if (!token) return 0
  const before = text.value.slice(0, token.start)
  const after = text.value.slice(token.end)
  const next = `${before}${after}`.replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+/, '')
  const caret = Math.min(before.replace(/[ \t]+$/, '').length, next.length)
  text.value = next
  setCaret(caret)
  return caret
}

function appendMention(value) {
  const target = String(value || '').trim()
  if (!target) return
  const piece = `@${target} `
  text.value = text.value ? `${text.value.replace(/\s*$/, '')} ${piece}` : piece
  menu.value = ''
  nextTick(() => {
    resize()
    setCaret(text.value.length)
  })
}


function appendText(value) {
  const piece = String(value || '').trim()
  if (!piece) return
  text.value = text.value ? `${text.value.replace(/\s*$/, '')}\n\n${piece}\n` : `${piece}\n`
  menu.value = ''
  nextTick(() => {
    resize()
    setCaret(text.value.length)
    focus()
  })
}

function appendComment(value) {
  const quote = String(value || '').trim()
  if (!quote) return
  commentQuote.value = quote
  menu.value = ''
  nextTick(() => { resize(); focus() })
}

// Undo in Kimi Code puts the withdrawn message back into the composer so it can
// be edited and sent again.
function restoreText(value) {
  const piece = String(value || '')
  if (!piece.trim()) return
  const current = text.value.trim()
  if (!current) text.value = piece
  else if (!current.includes(piece)) text.value = `${piece}\n\n${current}`
  menu.value = ''
  nextTick(() => {
    resize()
    setCaret(text.value.length)
    focus()
  })
}

defineExpose({ appendMention, appendText, appendComment, restoreText, focus, flushDraft: () => saveDraftSnapshot(true) })
function toggleContext() {
  menu.value = ''
  contextOpen.value = !contextOpen.value
}

async function compactContext() {
  if (store.busy) { notify('正在运行中，无法压缩上下文'); return }
  if (contextCompacting.value || !canCompactContext.value) return
  contextCompacting.value = true
  try {
    await store.compact()
    notify('已开始压缩上下文')
    contextOpen.value = false
  } catch (failure) {
    localError.value = errorMessage(failure)
    emit('error', localError.value)
  } finally {
    contextCompacting.value = false
  }
}

function pickSlash(item) {
  if (!item) return
  const token = activeSlashToken()
  menu.value = ''
  if (item.type === 'skill') {
    if (!token) return
    const next = replaceSlashToken(text.value, token, item.name)
    text.value = next.value
    setCaret(next.caret)
    return
  }
  const before = token ? text.value.slice(0, token.start) : ''
  const after = token ? text.value.slice(token.end) : ''
  const inline = Boolean(token && `${before}${after}`.trim())
  if (inline) removeSlashToken(token)
  else text.value = ''
  runCommand(item.id, { clear: !inline })
}

async function runCommand(id, options = {}) {
  if (options.clear !== false) text.value = ''
  if (id === 'model') { menu.value = 'model'; return }
  if (id === 'permission') { menu.value = 'mode'; return }
  if (id === 'plan') { if (isKimiKernel.value) await toggleMode('plan_mode', !planMode.value); return }
  if (id === 'compact') {
    if (store.busy) { notify('正在运行中，无法压缩上下文'); return }
    try { await store.compact(); notify('已开始压缩上下文') } catch (failure) { localError.value = errorMessage(failure) }
    return
  }
  if (id === 'undo') {
    if (store.busy) { notify('正在运行中，无法撤回'); return }
    try {
      const result = await store.undo()
      restoreText(result?.restoredText)
      emit('sent', { undo: true })
    } catch (failure) { localError.value = errorMessage(failure) }
    return
  }
  if (id === 'fork') { emit('fork'); return }
}

async function toggleMode(key, value) {
  try { await store.updateMode({ [key]: value }) } catch (failure) { localError.value = errorMessage(failure) }
}

async function setPermission(id) {
  try { await store.updateMode({ permission_mode: id }) } catch (failure) { localError.value = errorMessage(failure) }
}

async function pickModel(id) {
  try {
    const model = store.models.find(item => item.model === id)
    const efforts = Array.isArray(model?.support_efforts) ? model.support_efforts : []
    const patch = { model: id }
    if (efforts.length) {
      patch.thinking = efforts.includes(thinking.value) ? thinking.value : (model.default_effort || efforts[0])
    }
    await store.updateMode(patch)
  } catch (failure) { localError.value = errorMessage(failure) }
}

async function pickThinking(level) {
  try { await store.updateMode({ thinking: level }) } catch (failure) { localError.value = errorMessage(failure) }
}

async function changeRoot(event) {
  const root = event.target.value
  store.draft.cwd = root
  try {
    await store.ensureWorkspace(root)
    await store.loadSkills('')
  } catch { /* 目录暂不可用时仍可发送，创建会话会给出错误 */ }
}

function matchesSkill() {
  const invocation = extractSkillInvocation(text.value, store.skills || [])
  return invocation ? invocation.skill : null
}

async function submit(options = {}) {
  if (!canSend.value) return
  sending.value = true
  try {
    const original = text.value.trim()
    const comment = commentQuote.value
    if (comment && !original) return
    if (!original && !attachments.value.length) return
    localError.value = ''
    const command = !comment && /^\/(plan|model|permission|compact|fork|undo)\s*$/.exec(original)
    if (command) { await runCommand(command[1]); return }
    const invocation = comment ? null : extractSkillInvocation(original, store.skills || [])
    const skill = invocation
      ? {
          name: invocation.skill.name,
          args: `${original.slice(0, invocation.start)}${original.slice(invocation.end)}`.trim() ? original : ''
        }
      : null
    const submission = comment ? formatCommentMessage(comment, original) : (invocation ? invocation.text : original)
    const steer = isBusy.value && canSteer.value && !options.queue
    clearTimeout(saveTimer)
    text.value = ''
    historyIndex.value = -1
    store.dropDraft(draftStorageKey.value)
    nextTick(resize)
    try {
      const result = await store.send({ text: submission, steer, skill, sessionId: props.draftMode ? '' : String(props.session?.source_session_id || '') })
      if (comment) commentQuote.value = ''
      store.pushHistory(original)
      emit('sent', result)
      focus()
    } catch (failure) {
      if (!text.value.trim()) text.value = original
      localError.value = errorMessage(failure)
      emit('error', localError.value, failure)
      nextTick(() => { resize(); focus() })
    }
  } finally {
    sending.value = false
  }
}

function openKimi() {
  if (store.status?.connected) {
    emit('login')
    return
  }
  store.api?.restartServer?.()
    .then(() => store.refreshStatus(true))
    .catch(failure => emit('error', errorMessage(failure)))
}

async function stop() {
  try {
    if (store.prompts.active?.prompt_id) await store.abort(store.prompts.active.prompt_id)
    else await store.cancel()
  } catch (failure) {
    localError.value = errorMessage(failure)
  }
}

async function addFiles(files) {
  const list = Array.from(files || [])
  if (!list.length) return
  const key = draftStorageKey.value
  localError.value = ''
  uploading.value += list.length
  for (const file of list) {
    try {
      const path = droppedFilePath(file) || ''
      const previewUrl = file.type?.startsWith('image/') ? URL.createObjectURL(file) : ''
      const input = path
        ? { filePath: path, name: file.name, mediaType: file.type || '', previewUrl }
        : { buffer: await file.arrayBuffer(), name: file.name || 'attachment', mediaType: file.type || '', previewUrl }
      const added = await store.addAttachment(input)
      if (draftStorageKey.value !== key && added) {
        const index = (store.attachments || []).findIndex(item => item?.fileId === added.fileId)
        if (index >= 0) store.removeAttachment(index)
      }
    } catch (failure) {
      localError.value = errorMessage(failure)
    } finally {
      uploading.value -= 1
    }
  }
}

function pickFiles(event) {
  addFiles(event.target.files)
  event.target.value = ''
}

function isImageAttachment(item) {
  return Boolean(item) && (item.kind === 'image' || String(item.mediaType || '').startsWith('image/'))
}

function attachmentImageNumber(index) {
  return attachments.value.slice(0, index + 1).filter(isImageAttachment).length
}

function previewAttachment(item) {
  const src = String(item?.previewUrl || '')
  if (!src) return
  emit('preview-image', { src, name: item.name || '图片' })
}

function mentionAttachment(item) {
  if (!item) return
  const element = textarea.value
  const start = element?.selectionStart ?? text.value.length
  const end = element?.selectionEnd ?? start
  const token = `@${String(item.name || '图片').trim()} `
  const before = text.value.slice(0, start)
  const after = text.value.slice(end)
  const lead = before && !/\s$/.test(before) ? ' ' : ''
  text.value = `${before}${lead}${token}${after}`
  menu.value = ''
  nextTick(() => {
    resize()
    setCaret((before + lead + token).length)
    scheduleSave()
  })
}

function onPaste(event) {
  const files = [...(event.clipboardData?.files || [])]
  if (!files.length) return
  event.preventDefault()
  addFiles(files)
}

function onDrop(event) {
  dragging.value = false
  const files = [...(event.dataTransfer?.files || [])]
  if (files.length) { event.preventDefault(); addFiles(files) }
}

function onKeydown(event) {
  if (event.isComposing || event.keyCode === 229) return
  if (menu.value === 'slash' && slashItems.value.length) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const length = slashItems.value.length
      slashActive.value = (slashActive.value + step + length) % length
      return
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      pickSlash(slashItems.value[slashActive.value])
      return
    }
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault()
      completeSlash(slashItems.value[slashActive.value])
      return
    }
  }
  if (menu.value === 'mention' && mentionItems.value.length) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const length = mentionItems.value.length
      mentionActive.value = (mentionActive.value + step + length) % length
      return
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      pickMention(mentionItems.value[mentionActive.value])
      return
    }
  }
  if (event.key === 'Escape') {
    if (menu.value) { event.preventDefault(); menu.value = ''; return }
    if (isBusy.value && text.value === '') { event.preventDefault(); stop(); return }
  }
  if (event.key === 'Enter' && expanded.value) {
    if (event.metaKey || event.ctrlKey) {
      event.preventDefault()
      submit({ queue: false })
    }
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    submit({ queue: event.metaKey || event.ctrlKey })
    return
  }
  if (event.key === 'ArrowUp' && !text.value && !menu.value) {
    const rows = store.history()
    if (!rows.length) return
    event.preventDefault()
    if (historyIndex.value < 0) { historyDraft.value = text.value; historyIndex.value = 0 }
    else historyIndex.value = Math.min(rows.length - 1, historyIndex.value + 1)
    text.value = rows[historyIndex.value] || ''
    setCaret(text.value.length)
  }
  if (event.key === 'ArrowDown' && historyIndex.value >= 0 && !menu.value) {
    event.preventDefault()
    const rows = store.history()
    historyIndex.value -= 1
    if (historyIndex.value < 0) { text.value = historyDraft.value; historyIndex.value = -1 }
    else text.value = rows[historyIndex.value] || ''
    setCaret(text.value.length)
  }
}

function taskElapsed(task) {
  const started = Date.parse(task?.started_at || '') || 0
  if (!started) return ''
  const ended = Date.parse(task?.ended_at || '') || 0
  const seconds = Math.max(0, Math.round(((ended || taskClock.value) - started) / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ${String(seconds % 60).padStart(2, '0')}s`
}

async function collapseTask() {
  const id = openTaskId.value
  openTaskId.value = ''
  if (id) await store.unwatchTask(id)
}

function stopTaskClock() {
  if (taskTimer) { clearInterval(taskTimer); taskTimer = null }
}

async function toggleTasks() {
  if (showTasks.value) {
    showTasks.value = false
    stopTaskClock()
    await collapseTask()
    return
  }
  showTasks.value = true
  taskClock.value = Date.now()
  if (!taskTimer) taskTimer = setInterval(() => { taskClock.value = Date.now() }, 1000)
}

async function toggleTask(task) {
  const id = String(task?.task_id || '')
  if (!id) return
  if (openTaskId.value === id) { await collapseTask(); return }
  await collapseTask()
  openTaskId.value = id
  try { await store.watchTask(id) } catch (failure) { notify(errorMessage(failure)) }
}

async function stopBgTask(task) {
  const id = String(task?.task_id || '')
  if (!id) return
  try {
    await store.stopTask(id)
    notify('已停止后台任务')
  } catch (failure) {
    notify(errorMessage(failure))
  }
}

function openComposerMenu(event) {
  if (!writable.value) return
  event.preventDefault()
  contextMenu.value = {
    x: Math.min(event.clientX, window.innerWidth - 232),
    y: Math.min(event.clientY, window.innerHeight - 248)
  }
}

function closeComposerMenu() {
  contextMenu.value = null
}

async function runComposerAction(action) {
  const element = textarea.value
  closeComposerMenu()
  if (!element) return
  element.focus()
  if (action === 'selectAll') { element.select(); return }
  if (action === 'paste') {
    let value = ''
    try { value = await readClipboard() } catch { value = '' }
    if (value) {
      element.focus()
      document.execCommand('insertText', false, value)
    }
    return
  }
  document.execCommand(action)
}

function onDocumentClick(event) {
  if (!menu.value) return
  const target = event.target
  if (target?.closest?.('.bp-kimi-menu') || target?.closest?.('[data-menu]')) return
  menu.value = ''
}

function closeMenus(event) {
  const target = event?.target
  if (target?.closest?.('.bp-kimi-context-menu')) return
  if (contextMenu.value) contextMenu.value = null
  if (target?.closest?.('.bp-kimi-composer, .bp-kimi-menu, .bp-kimi-todo-pop, .bp-kimi-task-pop')) return
  if (menu.value) menu.value = ''
  if (showTodo.value) showTodo.value = false
  if (showTasks.value) { showTasks.value = false; stopTaskClock(); collapseTask() }
}

function draftOwnerNow() {
  return { key: draftStorageKey.value, scope: scope.value, kernel: draftKernel.value, draftMode: props.draftMode }
}

function saveDraftSnapshot(force = false, owner = activeDraft || draftOwnerNow()) {
  if (!force && !writable.value) return
  const ownerScope = String(owner?.scope ?? scope.value)
  const ownerKernel = String(owner?.kernel ?? draftKernel.value)
  const ownerDraft = Boolean(owner?.draftMode)
  const payload = {
    text: text.value,
    comment: commentQuote.value,
    scope: ownerScope,
    kernel: ownerKernel,
    attachments: attachments.value.map(item => ({ fileId: item.fileId, name: item.name, mediaType: item.mediaType, size: item.size, kind: item.kind })),
    model: ownerDraft ? store.draft.model : '',
    thinking: ownerDraft ? store.draft.thinking : '',
    permissionMode: ownerDraft ? store.draft.permissionMode : '',
    planMode: ownerDraft ? store.draft.planMode : false,
    swarmMode: ownerDraft ? store.draft.swarmMode : false
  }
  store.saveDraft(owner?.key || draftStorageKey.value, payload)
}

function scheduleSave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveDraftSnapshot, 350)
}

function loadDraftSnapshot() {
  let saved = store.loadDraft(draftStorageKey.value)
  if (saved?.kernel && saved.kernel !== draftKernel.value) saved = null
  text.value = saved?.scope === scope.value ? String(saved.text || '') : ''
  commentQuote.value = saved?.scope === scope.value ? String(saved.comment || '') : ''
  if (saved?.scope === scope.value) {
    store.attachments = Array.isArray(saved.attachments) ? saved.attachments.map(item => ({ ...item })) : []
    if (props.draftMode) {
      if (saved.model) {
        store.draft.model = saved.model
        store.draft.thinking = saved.thinking || ''
      } else if (saved.thinking) {
        store.draft.thinking = saved.thinking
      }
      if (saved.permissionMode) store.draft.permissionMode = saved.permissionMode
      store.draft.planMode = Boolean(saved.planMode)
      store.draft.swarmMode = Boolean(saved.swarmMode)
    }
  } else {
    store.clearAttachments()
  }
  nextTick(() => { resize(); focus() })
}

watch(text, () => { resize(); updateSlash(); updateMention(); scheduleSave() })
watch(commentQuote, () => { updateSlash(); scheduleSave() })
watch(bgTasks, list => {
  if (!list.length && showTasks.value) {
    showTasks.value = false
    stopTaskClock()
    collapseTask()
  }
})
watch(draftStorageKey, (nextKey, previousKey) => {
  if (previousKey && previousKey !== nextKey && activeDraft?.key === previousKey) {
    saveDraftSnapshot(true, activeDraft)
  }
  clearTimeout(saveTimer)
  saveTimer = null
  loadDraftSnapshot()
  activeDraft = draftOwnerNow()
})
watch(() => store.attachments.length, scheduleSave)

onMounted(() => {
  loadDraftSnapshot()
  activeDraft = draftOwnerNow()
  document.addEventListener('pointerdown', closeMenus)
  document.addEventListener('click', onDocumentClick)
  window.addEventListener('resize', resize)
  nextTick(resize)
})

onBeforeUnmount(() => {
  if (expanded.value) emit('expand', false)
  clearTimeout(mentionTimer)
  clearTimeout(saveTimer)
  if (contextSummaryTimer) clearTimeout(contextSummaryTimer)
  clearTimeout(noticeTimer)
  clearTimeout(localErrorTimer)
  stopTaskClock()
  if (openTaskId.value) store.unwatchTask(openTaskId.value)
  document.removeEventListener('pointerdown', closeMenus)
  document.removeEventListener('click', onDocumentClick)
  window.removeEventListener('resize', resize)
  saveDraftSnapshot(true)
  for (const item of attachments.value) if (item.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(item.previewUrl)
})
</script>

<template>
  <div class="bp-kimi-composer" :class="{ 'is-disabled': !writable, 'is-dragging': dragging, 'is-expanded': expanded }" @paste="onPaste" @dragenter.prevent="dragging = true" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop="onDrop">
    <div v-if="notice" class="bp-kimi-compose-notice">{{ notice }}</div>
    <div v-if="localError" class="bp-kimi-compose-error" role="alert">{{ localError }}</div>
    <div v-if="!writable" class="bp-kimi-compose-blocked">
      <span>{{ reason }}</span>
      <button v-if="!connected" type="button" class="bp-kimi-compose-link" @click="openKimi">{{ store.status?.connected ? (isKimiKernel ? '登录 Kimi' : '配置') : '启动本地服务' }}</button>
    </div>
    <div v-if="(isKimiKernel && (planMode || swarmMode)) || todoItems.length || bgTasks.length" class="bp-kimi-context-row">
      <button v-if="isKimiKernel && planMode" type="button" class="bp-kimi-context-pill is-plan" title="退出 Plan 模式" aria-label="退出 Plan 模式" @click="toggleMode('plan_mode', false)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/></svg>
        <span class="bp-kimi-pill-text">计划</span>
      </button>
      <button v-if="isKimiKernel && swarmMode" type="button" class="bp-kimi-context-pill" title="退出 Swarm 模式" aria-label="退出 Swarm 模式" @click="toggleMode('swarm_mode', false)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="2"/><circle cx="5" cy="6" r="1.6"/><circle cx="19" cy="6" r="1.6"/><circle cx="5" cy="18" r="1.6"/><circle cx="19" cy="18" r="1.6"/><path d="m7 7 3.5 3.5M17 7l-3.5 3.5M7 17l3.5-3.5M17 17l-3.5-3.5"/></svg>
        <span class="bp-kimi-pill-text">Swarm</span>
      </button>
      <button v-if="todoItems.length" type="button" class="bp-kimi-context-pill" :class="{ active: showTodo }" :title="`当前进度 ${todoDone}/${todoItems.length}`" :aria-label="`当前进度 ${todoDone}/${todoItems.length}`" :aria-expanded="showTodo" @click="showTodo = !showTodo">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/></svg>
        <span class="bp-kimi-pill-text">当前进度 {{ todoDone }}/{{ todoItems.length }}</span>
      </button>
      <button v-if="bgTasks.length" type="button" class="bp-kimi-context-pill is-task" :class="{ active: showTasks }" :title="`后台 Bash ${bgTasks.length}`" :aria-label="`后台 Bash ${bgTasks.length}`" :aria-expanded="showTasks" @click="toggleTasks">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/></svg>
        <span class="bp-kimi-pill-text">后台 Bash</span>
      </button>
    </div>
    <div v-if="showTodo && todoItems.length" class="bp-kimi-todo-pop">
      <p v-for="(item, index) in todoItems" :key="index" :class="`is-${item.status}`">
        <span class="bp-kimi-todo-icon" aria-hidden="true">{{ item.status === 'done' ? '✓' : item.status === 'in_progress' ? '●' : '○' }}</span>
        <span>{{ item.title }}</span>
      </p>
    </div>
    <div v-if="showTasks && bgTasks.length" class="bp-kimi-task-pop">
      <header class="bp-kimi-task-head">
        <span>后台任务</span>
        <span class="bp-kimi-task-sub">{{ bgTasks.length }} 个运行中</span>
      </header>
      <div v-for="task in bgTasks" :key="task.task_id" class="bp-kimi-task">
        <div class="bp-kimi-task-row">
          <span class="bp-kimi-task-dot" aria-hidden="true"></span>
          <code class="bp-kimi-task-cmd" :title="task.command || task.description || task.task_id">{{ task.command || task.description || task.task_id }}</code>
          <span class="bp-kimi-task-time">{{ taskElapsed(task) }}</span>
          <button type="button" class="bp-kimi-task-action" @click="toggleTask(task)">{{ openTaskId === task.task_id ? '收起' : '输出' }}</button>
          <button type="button" class="bp-kimi-task-action is-stop" @click="stopBgTask(task)">停止</button>
        </div>
        <pre v-if="openTaskId === task.task_id" class="bp-kimi-task-output">{{ (store.taskOutput[task.task_id] && store.taskOutput[task.task_id].text) || '等待输出…' }}</pre>
      </div>
    </div>
    <div class="bp-kimi-card">
    <button v-if="canExpand || expanded" type="button" class="bp-kimi-expand-btn" :class="{ 'is-expanded': expanded }" :title="expanded ? '收起编辑框' : '展开编辑'" :aria-label="expanded ? '收起编辑框' : '展开编辑'" :aria-pressed="expanded" @click="toggleExpanded">
      <svg v-if="!expanded" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5"/></svg>
      <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10h-6V4M14 10l6.5-6.5M4 14h6v6M10 14l-6.5 6.5"/></svg>
    </button>
    <div v-if="commentQuote" class="bp-kimi-comments">
      <KimiCommentChip :quote="commentQuote" :comment="text" removable @remove="commentQuote = ''" />
    </div>
    <div v-if="attachments.length" class="bp-kimi-attachments">
      <template v-for="(item, index) in attachments" :key="`${item.fileId}-${index}`">
        <div v-if="isImageAttachment(item)" class="bp-kimi-attachment is-image" :title="item.name">
          <button type="button" class="bp-kimi-attachment-thumb" :aria-label="`查看图片 ${item.name}`" :title="`查看图片 ${item.name}`" @click="previewAttachment(item)">
            <img v-if="item.previewUrl" :src="item.previewUrl" :alt="item.name" draggable="false">
            <span v-else class="bp-kimi-attachment-kind">图片</span>
          </button>
          <em class="bp-kimi-attachment-index" :aria-label="`第 ${attachmentImageNumber(index)} 张图片`">{{ attachmentImageNumber(index) }}</em>
          <span class="bp-kimi-attachment-tools">
            <button type="button" class="bp-kimi-attachment-tool is-mention" :title="`引用 ${item.name}`" :aria-label="`引用 ${item.name}`" @click.stop="mentionAttachment(item)">@</button>
            <button type="button" class="bp-kimi-attachment-tool is-remove" :title="`移除 ${item.name}`" :aria-label="`移除 ${item.name}`" @click.stop="store.removeAttachment(index)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7M10 11v5.5M14 11v5.5"/></svg>
            </button>
          </span>
        </div>
        <div v-else class="bp-kimi-attachment" :title="item.name">
          <img v-if="item.previewUrl" :src="item.previewUrl" :alt="item.name">
          <span v-else class="bp-kimi-attachment-kind">{{ item.kind === 'video' ? '视频' : '文件' }}</span>
          <span class="bp-kimi-attachment-name">{{ item.name }}</span>
          <button type="button" class="bp-kimi-attachment-remove" title="移除附件" @click="store.removeAttachment(index)">×</button>
        </div>
      </template>
    </div>
    <div class="bp-kimi-input-row">
      <div class="bp-kimi-dictation">
        <textarea
          ref="textarea"
          v-model="text"
          class="bp-kimi-textarea"
          :placeholder="writable ? (sending ? '正在发送…' : (commentQuote ? '输入评论…' : (props.draftMode ? `向 ${kernelLabel} 提问…` : `继续这段 ${kernelLabel} 对话…`))) : reason"
          :disabled="!writable"
          rows="1"
          @keydown="onKeydown"
          @input="resize"
          @keyup="onCaretChange"
          @click="onCaretChange"
          @select="onCaretChange"
          @contextmenu.prevent="openComposerMenu"
        ></textarea>
      </div>
    </div>
    <div class="bp-kimi-toolbar">
      <button type="button" class="bp-kimi-tool" title="添加附件" :disabled="!writable || uploading > 0" @click="fileInput?.click()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>
        <span v-if="uploading">{{ uploading }}</span>
      </button>
      <input ref="fileInput" type="file" multiple hidden @change="pickFiles">
      <button type="button" data-menu="mode" class="bp-kimi-tool bp-kimi-mode-btn" :class="{ 'is-danger': effectivePermission === 'auto' }" :disabled="!writable" :title="`权限：${modeLabel}`" :aria-label="`权限：${modeLabel}`" @click="menu = menu === 'mode' ? '' : 'mode'">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>
        <span class="bp-kimi-tool-text">{{ modeLabel }}</span>
      </button>
      <span v-if="queueCount && isBusy" class="bp-kimi-queue-count">队列 {{ queueCount }}</span>
      <span class="bp-kimi-toolbar-spacer"></span>
      <button type="button" class="bp-kimi-context-btn" :class="{ 'is-busy': isBusy }" :style="contextRingStyle" :data-tip="contextTip" :aria-label="`${contextTip}，点击查看上下文详情`" @click="toggleContext">
        <span class="bp-kimi-model-ring" :class="{ 'is-busy': isBusy }" aria-hidden="true"></span>
        <span v-if="contextMax" class="bp-kimi-context-pct">{{ contextPct }}%</span>
      </button>
      <button ref="modelButton" type="button" data-menu="model" class="bp-kimi-tool is-model" :disabled="!writable" :title="`模型：${modelLabel}${thinkingLabel ? ` · ${thinkingLabel}` : ''}`" :aria-label="`模型：${modelLabel}${thinkingLabel ? ` · ${thinkingLabel}` : ''}`" @click="menu = menu === 'model' ? '' : 'model'">
        <svg class="bp-kimi-model-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 14.1 9l5.4 2.1-5.4 2.1L12 18.7 9.9 13.2 4.5 11.1 9.9 9Z"/></svg>
        <span class="bp-kimi-tool-text">{{ modelLabel }}</span>
        <span v-if="thinkingLabel" class="bp-kimi-thinking">· {{ thinkingLabel }}</span>
        <svg class="bp-kimi-model-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="m6 10 6 6 6-6"/></svg>
      </button>
      <select v-if="props.draftMode && rootOptions.length > 1" class="bp-kimi-root" :value="store.draft.cwd" aria-label="新对话的工作目录" @change="changeRoot">
        <option v-for="root in rootOptions" :key="root" :value="root">{{ root }}</option>
      </select>
      <span v-else-if="props.draftMode" class="bp-kimi-root-label" :title="workspaceRoot">{{ workspaceRoot }}</span>
      <button v-if="isBusy" type="button" class="bp-kimi-round is-stop" title="停止" @click="stop">
        <svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="5.5" width="13" height="13" rx="3.2"/></svg>
      </button>
      <button type="button" class="bp-kimi-round is-send" :disabled="!canSend" :title="expanded ? '发送' : (isBusy ? '发送（⌘+Enter 加入队列）' : '发送')" @click="submit">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 19V5m0 0-6 6m6-6 6 6"/></svg>
      </button>
    </div>
    <KimiSlashMenu :open="menu === 'slash'" :items="slashItems" :active-index="slashActive" :query="slashQuery" @pick="pickSlash" @hover="slashActive = $event" @close="menu = ''" />
    </div>
    <Teleport to="body">
      <div v-if="contextMenu" class="bp-kimi-menu bp-kimi-context-menu bp-cmenu" role="menu" aria-label="输入框操作" :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }">
        <button type="button" role="menuitem" @click="runComposerAction('undo')"><span>撤销</span><span class="bp-kimi-shortcut">{{ isMac ? '⌘Z' : 'Ctrl+Z' }}</span></button>
        <button type="button" role="menuitem" @click="runComposerAction('redo')"><span>重做</span><span class="bp-kimi-shortcut">{{ isMac ? '⇧⌘Z' : 'Ctrl+Y' }}</span></button>
        <span class="bp-kimi-context-sep"></span>
        <button type="button" role="menuitem" @click="runComposerAction('cut')"><span>剪切</span><span class="bp-kimi-shortcut">{{ isMac ? '⌘X' : 'Ctrl+X' }}</span></button>
        <button type="button" role="menuitem" @click="runComposerAction('copy')"><span>复制</span><span class="bp-kimi-shortcut">{{ isMac ? '⌘C' : 'Ctrl+C' }}</span></button>
        <button type="button" role="menuitem" @click="runComposerAction('paste')"><span>粘贴</span><span class="bp-kimi-shortcut">{{ isMac ? '⌘V' : 'Ctrl+V' }}</span></button>
        <span class="bp-kimi-context-sep"></span>
        <button type="button" role="menuitem" @click="runComposerAction('selectAll')"><span>全选</span><span class="bp-kimi-shortcut">{{ isMac ? '⌘A' : 'Ctrl+A' }}</span></button>
      </div>
    </Teleport>
    <KimiModelMenu :open="menu === 'model'" :models="store.models" :current="modelId || activeModel?.model || ''" :thinking="effectiveThinking" :anchor="modelButton" @pick="pickModel" @thinking="pickThinking" @close="menu = ''" />
    <KimiMentionMenu :open="menu === 'mention'" :items="mentionItems" :active-index="mentionActive" :loading="mentionLoading" @pick="pickMention" />
    <KimiContextDialog
      :open="contextOpen"
      :session-id="contextSessionId"
      :agent-id="contextAgentId"
      :model-label="modelLabel"
      :model-id="modelId"
      :models="store.models"
      :fallback-tokens="contextTokens"
      :fallback-max="contextMax"
      :compacting="contextCompacting || Boolean(store.compacting) || Boolean(store.autoCompacting)"
      :can-compact="canCompactContext"
      @close="contextOpen = false"
      @compact="compactContext"
      @pick-model="pickModel"
    />

    <div v-if="menu === 'mode'" class="bp-kimi-menu bp-kimi-mode-menu" role="menu" aria-label="权限与模式">
      <div class="bp-kimi-menu-body">
        <p class="bp-kimi-mode-head">应如何批准 {{ kernelLabel }} 操作？</p>
        <button v-for="option in permissionOptions" :key="option.id" type="button" role="menuitemradio" class="bp-kimi-mode-row" :class="{ active: effectivePermission === option.id, 'is-danger': option.danger }" :aria-checked="effectivePermission === option.id" @click="setPermission(option.id)">
          <span class="bp-kimi-mode-icon" :class="{ 'is-danger': option.danger }">
            <svg v-if="option.id === 'manual'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="m7 15-1.76-1.76a2 2 0 0 0-2.83 2.82L6 20a6 6 0 0 0 4.24 1.76H14a6 6 0 0 0 6-6v-3a2 2 0 0 0-4 0"/></svg>
            <svg v-else-if="option.id === 'yolo'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.6v5.2"/><path d="M12 16.2h.01"/></svg>
          </span>
          <span class="bp-kimi-mode-copy">
            <span class="bp-kimi-mode-name">{{ option.label }}</span>
            <span class="bp-kimi-mode-hint">{{ option.hint }}</span>
          </span>
          <span v-if="effectivePermission === option.id" class="bp-kimi-mode-check" aria-hidden="true">✓</span>
        </button>
        <template v-if="isKimiKernel">
          <p class="bp-kimi-menu-label">工作模式</p>
          <button type="button" role="menuitemcheckbox" class="bp-kimi-mode-row" :class="{ active: planMode }" :aria-checked="planMode" @click="toggleMode('plan_mode', !planMode)">
            <span class="bp-kimi-mode-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15"/><path d="M15 6v15"/></svg>
            </span>
            <span class="bp-kimi-mode-copy">
              <span class="bp-kimi-mode-name">Plan</span>
              <span class="bp-kimi-mode-hint">先规划再执行</span>
            </span>
            <span v-if="planMode" class="bp-kimi-mode-check" aria-hidden="true">✓</span>
          </button>
          <button type="button" role="menuitemcheckbox" class="bp-kimi-mode-row" :class="{ active: swarmMode }" :aria-checked="swarmMode" @click="toggleMode('swarm_mode', !swarmMode)">
            <span class="bp-kimi-mode-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2"/><circle cx="5" cy="6" r="1.6"/><circle cx="19" cy="6" r="1.6"/><circle cx="5" cy="18" r="1.6"/><circle cx="19" cy="18" r="1.6"/><path d="m7 7 3.5 3.5M17 7l-3.5 3.5M7 17l3.5-3.5M17 17l-3.5-3.5"/></svg>
            </span>
            <span class="bp-kimi-mode-copy">
              <span class="bp-kimi-mode-name">Swarm</span>
              <span class="bp-kimi-mode-hint">并行子代理</span>
            </span>
            <span v-if="swarmMode" class="bp-kimi-mode-check" aria-hidden="true">✓</span>
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bp-kimi-composer { position: relative; flex: none; margin: 5px 12px 10px; padding: 0; container-type: inline-size; }
.bp-kimi-card { position: relative; padding: 7px 12px 4px; border: 1px solid var(--bm-border-default); border-radius: 32px; corner-shape: superellipse(1.5); background: color-mix(in srgb, var(--bm-bg-card) 94%, transparent); box-shadow: 0 5px 16px -4px rgb(0 0 0 / .07); transition: border-radius 180ms ease, box-shadow 180ms ease, border-color 180ms ease; }
.bp-kimi-composer.is-expanded { flex: 1; min-height: 0; display: flex; flex-direction: column; margin-top: 6px; }
.bp-kimi-composer.is-expanded .bp-kimi-card { flex: 1; min-height: 0; display: flex; flex-direction: column; padding-top: 10px; border-radius: 22px; border-color: var(--bm-border-strong); box-shadow: 0 12px 32px -12px rgb(0 0 0 / .18), 0 2px 8px rgb(0 0 0 / .04); }
.bp-kimi-composer.is-expanded .bp-kimi-input-row { flex: 1; min-height: 0; align-items: stretch; }
.bp-kimi-composer.is-expanded .bp-kimi-dictation { flex: 1; min-height: 0; align-items: stretch; }
.bp-kimi-composer.is-expanded .bp-kimi-textarea { height: 100% !important; max-height: none; min-height: 0; padding-right: 38px; }
.bp-kimi-expand-btn { position: absolute; top: 50%; right: 7px; transform: translateY(-50%); z-index: 5; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--bm-text-muted); cursor: pointer; transition: color 140ms ease, transform 140ms ease; }
.bp-kimi-expand-btn:hover { background: transparent; color: var(--bm-text-primary); }
.bp-kimi-expand-btn:active { transform: translateY(-50%) scale(.92); }
.bp-kimi-expand-btn svg { width: 14px; height: 14px; }
.bp-kimi-composer.is-expanded .bp-kimi-expand-btn { top: 15px; transform: none; }
.bp-kimi-composer.is-expanded .bp-kimi-expand-btn:active { transform: scale(.92); }
.bp-kimi-composer.is-dragging .bp-kimi-card { border-color: var(--bm-accent-blue); background: color-mix(in srgb, var(--bm-accent-blue) 6%, var(--bm-bg-card)); }
.bp-kimi-composer.is-disabled { opacity: .78; }
.bp-kimi-compose-blocked { display: flex; align-items: center; gap: 8px; padding: 0 16px 6px; color: var(--bm-text-muted); font-size: 11px; }
.bp-kimi-compose-link { border: 0; background: transparent; color: var(--bm-accent-blue); font-size: 11px; text-decoration: underline; }
.bp-kimi-compose-notice, .bp-kimi-compose-error { margin: 0; padding: 0 16px 6px; font-size: 12px; }
.bp-kimi-compose-notice { color: var(--bm-text-muted); }
.bp-kimi-compose-error { color: #b91c1c; }
.bp-kimi-context-row { display: flex; flex-wrap: wrap; gap: 5px; padding: 0 16px 4px; }
.bp-kimi-context-pill { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 9px; border: 1px solid var(--bm-border-subtle); border-radius: 7px; background: var(--bm-bg-sidebar); color: var(--bm-text-secondary); font-size: 13px; transition: background var(--kimi-duration-fast) var(--kimi-ease-out), border-color var(--kimi-duration-fast) var(--kimi-ease-out), color var(--kimi-duration-fast) var(--kimi-ease-out); }
.bp-kimi-context-pill:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-kimi-context-pill.is-plan { border-color: color-mix(in srgb, var(--bm-accent-blue) 45%, var(--bm-border-subtle)); color: var(--bm-accent-blue); background: color-mix(in srgb, var(--bm-accent-blue) 6%, transparent); }
.bp-kimi-context-pill svg { width: 14px; height: 14px; flex: none; }
.bp-kimi-todo-pop { position: absolute; left: 8px; bottom: calc(100% + 8px); z-index: 35; width: min(360px, 84vw); max-height: 260px; overflow: auto; padding: 7px 9px; border: 1px solid var(--bm-border-default); border-radius: 10px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md, 0 18px 50px rgb(0 0 0 / .18)); animation: kimi-menu-in var(--kimi-duration-base) var(--kimi-ease-out); }
.bp-kimi-todo-pop p { display: flex; align-items: flex-start; gap: 7px; margin: 0; padding: 5px 2px; color: var(--bm-text-secondary); font-size: 13px; line-height: 1.45; }
.bp-kimi-todo-pop p.is-done { color: var(--bm-text-muted); text-decoration: line-through; }
.bp-kimi-todo-pop p.is-in_progress { color: var(--bm-text-primary); }
.bp-kimi-todo-icon { flex: none; width: 13px; color: var(--bm-accent-blue); font: 10px var(--bm-font-data); }
.bp-kimi-context-pill.is-task { border-color: color-mix(in srgb, #0ea5e9 40%, var(--bm-border-subtle)); color: #0369a1; background: color-mix(in srgb, #0ea5e9 6%, transparent); }
.bp-kimi-task-pop { position: absolute; left: 8px; bottom: calc(100% + 8px); z-index: 35; width: min(540px, 92vw); max-height: 380px; overflow: auto; padding: 8px 10px; border: 1px solid var(--bm-border-default); border-radius: 12px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md, 0 18px 50px rgb(0 0 0 / .18)); animation: kimi-menu-in var(--kimi-duration-base) var(--kimi-ease-out); }
.bp-kimi-task-head { display: flex; align-items: baseline; gap: 8px; padding: 2px 2px 7px; color: var(--bm-text-primary); font-size: 12.5px; font-weight: 600; }
.bp-kimi-task-sub { color: var(--bm-text-muted); font-weight: 400; font-size: 11.5px; }
.bp-kimi-task { padding: 5px 2px; border-top: 1px solid var(--bm-border-subtle); }
.bp-kimi-task-row { display: flex; align-items: center; gap: 7px; }
.bp-kimi-task-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 0 2px color-mix(in srgb, #22c55e 20%, transparent); }
.bp-kimi-task-cmd { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--bm-text-secondary); font: 12.5px var(--bm-font-data); }
.bp-kimi-task-time { flex: none; color: var(--bm-text-muted); font: 11.5px var(--bm-font-data); }
.bp-kimi-task-action { flex: none; height: 24px; padding: 0 8px; border: 1px solid var(--bm-border-subtle); border-radius: 6px; background: transparent; color: var(--bm-text-secondary); font-size: 12px; }
.bp-kimi-task-action:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-kimi-task-action.is-stop:hover { border-color: #dc2626; color: #dc2626; }
.bp-kimi-task-output { max-height: 180px; margin: 6px 0 2px; padding: 7px 8px; overflow: auto; border-radius: 7px; background: var(--bm-bg-sidebar); color: var(--bm-text-secondary); font: 11px/1.5 var(--bm-font-mono); white-space: pre-wrap; word-break: break-all; }
.bp-kimi-thinking { flex: none; color: var(--bm-accent-blue); font-size: 11px; }
.bp-kimi-mode-btn.is-danger { color: #dc2626; }
.bp-kimi-mode-btn.is-danger:hover:not(:disabled) { background: color-mix(in srgb, #dc2626 8%, transparent); color: #dc2626; }
.bp-kimi-context-btn { position: relative; display: grid; place-items: center; width: 28px; height: 28px; flex: none; padding: 0; border: 0; border-radius: 50%; background: transparent; cursor: pointer; transition: background 140ms ease, transform 120ms ease; }
.bp-kimi-context-btn:hover { background: var(--bm-bg-hover); }
.bp-kimi-context-btn:active { transform: scale(.94); }
.bp-kimi-context-btn:focus-visible { outline: 2px solid color-mix(in srgb, var(--bm-accent-blue) 55%, transparent); outline-offset: 1px; }
.bp-kimi-context-btn::after { content: attr(data-tip); position: absolute; left: 50%; bottom: calc(100% + 8px); z-index: 90; padding: 5px 10px; border-radius: 8px; background: #2b2a26; color: #fff; font: 500 12px/1.4 var(--bm-font-body); white-space: nowrap; pointer-events: none; opacity: 0; transform: translate(-50%, 3px); box-shadow: 0 6px 18px rgb(0 0 0 / .18); transition: opacity 110ms ease, transform 110ms ease; }
.bp-kimi-context-btn:hover::after, .bp-kimi-context-btn:focus-visible::after { opacity: 1; transform: translate(-50%, 0); }
.bp-kimi-model-ring { width: 16px; height: 16px; flex: none; border-radius: 50%; background: conic-gradient(from 180deg, var(--bm-accent-blue) 0 var(--ring-fill, 28%), var(--bm-border-default) var(--ring-fill, 28%) 100%); -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 2.6px), #000 calc(100% - 2.2px)); mask: radial-gradient(farthest-side, transparent calc(100% - 2.6px), #000 calc(100% - 2.2px)); }
.bp-kimi-model-ring.is-busy { animation: bp-kimi-ring-spin 1.15s linear infinite; }
@keyframes bp-kimi-ring-spin { to { transform: rotate(360deg); } }
.bp-kimi-round { display: grid; place-items: center; width: 32px; height: 32px; flex: none; padding: 0; border: 0; border-radius: 50%; background: var(--bm-bg-hover); color: var(--bm-text-muted); transition: background 140ms ease, color 140ms ease; }
.bp-kimi-round.is-send:not(:disabled) { background: #1f1f1f; color: #fff; }
.bp-kimi-round.is-send:not(:disabled):hover { background: #3a3a3a; }
.bp-kimi-round.is-send:disabled { color: var(--bm-text-muted); }
.bp-kimi-round.is-send svg { width: 16px; height: 16px; }
.bp-kimi-round.is-stop { background: #f6e8e4; color: #a13a2f; }
.bp-kimi-round.is-stop:hover { background: #f0dbd5; color: #8b2f26; }
.bp-kimi-round.is-stop svg { width: 22px; height: 22px; }
.bp-kimi-round svg { width: 15px; height: 15px; }
.bp-kimi-queue-count { padding: 1px 5px; border-radius: 999px; background: var(--bm-bg-hover); color: var(--bm-text-muted); font-size: 10px; }
.bp-kimi-comments { display: flex; flex-wrap: wrap; gap: 6px; padding: 3px 2px 4px; }
.bp-kimi-attachments { display: flex; flex-wrap: wrap; gap: 6px; padding: 2px 2px 8px; }
.bp-kimi-attachment { display: inline-flex; align-items: center; gap: 5px; max-width: 240px; height: 28px; padding: 0 4px 0 5px; border: 1px solid var(--bm-border-subtle); border-radius: 7px; background: var(--bm-bg-sidebar); font-size: 12px; }
.bp-kimi-attachment img { width: 18px; height: 18px; border-radius: 4px; object-fit: cover; }
.bp-kimi-attachment-kind { padding: 1px 4px; border-radius: 4px; background: var(--bm-bg-hover); color: var(--bm-text-muted); font-size: 9px; }
.bp-kimi-attachment-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--bm-text-secondary); }
.bp-kimi-attachment-remove { flex: none; width: 18px; height: 18px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); font-size: 14px; line-height: 1; }
.bp-kimi-attachment-remove:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-kimi-input-row { display: flex; align-items: flex-end; gap: 6px; }
.bp-kimi-dictation { position: relative; display: flex; flex: 1; min-width: 0; }
.bp-kimi-textarea { flex: 1; min-width: 0; min-height: 38px; max-height: 220px; padding: 6px 28px 6px 8px; border: 0; border-radius: 8px; background: transparent; color: var(--bm-text-primary); font: 14.5px/1.5 var(--bm-font-body); resize: none; outline: none; }
.bp-kimi-textarea.is-dictating { color: transparent; caret-color: var(--bm-text-primary); }
.bp-kimi-ghost { position: absolute; inset: 0; overflow: hidden; padding: 6px 8px; color: var(--bm-text-primary); font: 14.5px/1.5 var(--bm-font-body); white-space: pre-wrap; pointer-events: none; }
.bp-kimi-ghost-char { animation: bp-kimi-ghost-in 300ms ease both; transition: color 460ms ease; }
@keyframes bp-kimi-ghost-in { from { opacity: 0; } }
.bp-kimi-textarea::placeholder { color: var(--bm-text-muted); }
.bp-kimi-textarea:disabled { cursor: not-allowed; }
.bp-kimi-send { display: grid; place-items: center; width: 32px; height: 32px; flex: none; margin-bottom: 2px; padding: 0; border: 0; border-radius: 50%; background: var(--bm-accent-blue); color: #fff; }
.bp-kimi-send:hover:not(:disabled) { filter: brightness(1.06); }
.bp-kimi-send:disabled { background: var(--bm-bg-hover); color: var(--bm-text-muted); }
.bp-kimi-send.is-stop { background: #dc2626; }
.bp-kimi-send svg { width: 17px; height: 17px; }
.bp-kimi-toolbar { display: flex; align-items: center; gap: 4px; min-width: 0; padding-top: 4px; }
.bp-kimi-tool { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border: 0; border-radius: 6px; background: transparent; color: var(--bm-text-muted); font-size: 13.5px; }
.bp-kimi-tool:hover:not(:disabled) { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-kimi-tool:disabled { opacity: .55; }
.bp-kimi-tool svg { width: 14px; height: 14px; }
.bp-kimi-tool.is-model { max-width: 250px; height: 28px; padding: 0 10px; border-radius: 999px; background: color-mix(in srgb, var(--bm-accent-blue) 9%, transparent); color: var(--bm-text-primary); }
.bp-kimi-tool.is-model:hover:not(:disabled) { background: color-mix(in srgb, var(--bm-accent-blue) 16%, transparent); color: var(--bm-text-primary); }
.bp-kimi-tool.is-model .bp-kimi-model-caret { width: 12px; height: 12px; flex: none; color: var(--bm-text-muted); }
.bp-kimi-tool-text { max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bp-kimi-model-glyph { display: none; flex: none; }
@container (max-width: 380px) {
  .bp-kimi-tool-text, .bp-kimi-thinking, .bp-kimi-pill-text, .bp-kimi-root-label { display: none; }
  .bp-kimi-mode-btn { width: 28px; padding: 0; justify-content: center; }
  .bp-kimi-tool.is-model { padding: 0 8px; gap: 3px; }
  .bp-kimi-model-glyph { display: block; width: 14px; height: 14px; }
  .bp-kimi-context-pill { padding: 0 6px; gap: 0; }
  .bp-kimi-context-row { gap: 4px; padding-left: 10px; padding-right: 10px; }
}
.bp-kimi-chip { padding: 1px 6px; border: 1px solid var(--bm-border-subtle); border-radius: 999px; color: var(--bm-text-muted); font-size: 9px; }
.bp-kimi-chip.is-plan { border-color: var(--bm-accent-blue); color: var(--bm-accent-blue); }
.bp-kimi-context-ring { position: relative; display: inline-grid; place-items: center; width: 18px; height: 18px; margin-left: 1px; flex: none; cursor: help; }
.bp-kimi-context-ring svg { width: 16px; height: 16px; transform: rotate(-90deg); }
.bp-kimi-context-ring circle { fill: none; stroke-width: 2.4; }
.bp-kimi-context-ring .track { stroke: color-mix(in srgb, var(--bm-text-muted) 26%, transparent); }
.bp-kimi-context-ring .fill { stroke: var(--bm-accent-blue); stroke-linecap: round; transition: stroke-dasharray 240ms ease; }
.bp-kimi-context-ring::after { content: attr(data-tooltip); position: absolute; right: -2px; bottom: calc(100% + 7px); z-index: 95; padding: 6px 9px; border-radius: 7px; background: var(--bm-text-primary); color: #fff; font: 10.5px/1.5 var(--bm-font-body); white-space: pre-line; text-align: left; opacity: 0; transform: translateY(2px); pointer-events: none; box-shadow: 0 4px 14px rgb(55 53 47 / .18); transition: opacity 120ms ease, transform 120ms ease; }
.bp-kimi-context-ring:hover::after { opacity: 1; transform: none; }
.bp-kimi-toolbar-spacer { flex: 1; }
.bp-kimi-tool.is-voice { width: 28px; padding: 0; justify-content: center; }
.bp-kimi-tool.is-voice svg { width: 15px; height: 15px; }
.bp-kimi-tool.is-voice.is-listening { color: var(--bm-accent-red); background: color-mix(in srgb, var(--bm-accent-red) 10%, transparent); }
.bp-kimi-tool.is-voice.is-listening svg { animation: bp-voice-breathe 1.5s ease-in-out infinite; }
.bp-kimi-voice-strip { display: flex; align-items: center; gap: 8px; padding: 3px 6px 7px; font-size: 11px; color: var(--bm-text-tertiary); }
.bp-kimi-voice-dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--bm-accent-blue); }
.bp-kimi-voice-dot.is-busy { animation: bp-voice-pulse 1.1s ease-in-out infinite; }
.bp-kimi-voice-label { flex: none; color: var(--bm-text-primary); font-weight: 550; }
.bp-kimi-voice-meta { flex: none; color: var(--bm-text-secondary); font-variant-numeric: tabular-nums; }
.bp-kimi-voice-hint { margin-left: auto; margin-right: 6px; overflow: hidden; color: var(--bm-text-tertiary); text-overflow: ellipsis; white-space: nowrap; }
.bp-kimi-voice-track { position: relative; flex: 1; min-width: 56px; height: 3px; border-radius: 99px; background: color-mix(in srgb, var(--bm-text-tertiary) 24%, transparent); overflow: hidden; }
.bp-kimi-voice-track i { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: var(--bm-accent-blue); transition: width .2s ease; }
.bp-kimi-voice-bar { display: flex; align-items: center; gap: 8px; padding: 2px 2px 4px; }
.bp-kimi-voice-x { display: grid; place-items: center; width: 28px; height: 28px; flex: none; padding: 0; border: 0; border-radius: 50%; background: var(--bm-bg-hover); color: var(--bm-text-secondary); cursor: pointer; transition: background 140ms ease, color 140ms ease; }
.bp-kimi-voice-x:hover { background: color-mix(in srgb, var(--bm-text-primary) 12%, transparent); color: var(--bm-text-primary); }
.bp-kimi-voice-x svg { width: 13px; height: 13px; }
.bp-kimi-voice-wave { display: block; flex: 1; min-width: 0; height: 26px; overflow: hidden; color: var(--bm-text-secondary); }
.bp-kimi-round.is-record-stop { background: color-mix(in srgb, var(--bm-text-primary) 9%, transparent); color: var(--bm-text-primary); }
.bp-kimi-round.is-record-stop:hover { background: color-mix(in srgb, var(--bm-text-primary) 15%, transparent); }
.bp-kimi-round.is-record-stop svg { width: 16px; height: 16px; }
.bp-kimi-voice-action { flex: none; height: 20px; padding: 0 9px; border: 1px solid color-mix(in srgb, var(--bm-accent-blue) 34%, transparent); border-radius: 99px; background: color-mix(in srgb, var(--bm-accent-blue) 8%, transparent); color: var(--bm-accent-blue); font: inherit; cursor: pointer; }
.bp-kimi-voice-action:hover { background: color-mix(in srgb, var(--bm-accent-blue) 16%, transparent); }
@keyframes bp-voice-pulse { 0%, 100% { opacity: .35; transform: scale(.85); } 50% { opacity: 1; transform: scale(1); } }
@keyframes bp-voice-breathe { 0%, 100% { opacity: .72; transform: scale(.94); } 50% { opacity: 1; transform: scale(1.07); } }
@media (prefers-reduced-motion: reduce) {
  .bp-kimi-voice-dot.is-busy, .bp-kimi-tool.is-voice.is-listening svg { animation: none; }

  .bp-kimi-ghost-char { animation: none; transition: none; }
}
.bp-kimi-queue-mode { height: 22px; padding: 0 7px; border: 1px solid var(--bm-border-subtle); border-radius: 999px; background: transparent; color: var(--bm-text-muted); font-size: 9px; }
.bp-kimi-queue-mode.active { border-color: var(--bm-accent-blue); color: var(--bm-accent-blue); background: color-mix(in srgb, var(--bm-accent-blue) 8%, transparent); }
.bp-kimi-root { max-width: 220px; height: 22px; padding: 0 4px; border: 1px solid var(--bm-border-subtle); border-radius: 6px; background: var(--bm-bg-card); color: var(--bm-text-muted); font-size: 9px; }
.bp-kimi-root-label { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--bm-text-muted); font: 9px var(--bm-font-data); }
.bp-kimi-toolbar + .bp-kimi-menu:not(.bp-kimi-model-menu):not(.bp-kimi-context-menu), .bp-kimi-composer > .bp-kimi-menu:not(.bp-kimi-model-menu):not(.bp-kimi-context-menu) { bottom: calc(100% + 6px); }
.bp-kimi-menu.bp-kimi-context-menu { position: fixed; z-index: 60; width: 178px; padding: 4px; bottom: auto; }
.bp-kimi-context-menu button { display: flex; align-items: center; justify-content: space-between; width: 100%; height: 30px; padding: 0 9px; border: 0; border-radius: 5px; background: transparent; color: var(--bm-text-primary); text-align: left; font-size: 13px; }
.bp-kimi-context-menu button:hover { background: var(--bm-bg-hover); }
.bp-kimi-shortcut { color: var(--bm-text-muted); font: 11px var(--bm-font-data); }
.bp-kimi-context-sep { display: block; height: 1px; margin: 4px 6px; background: var(--bm-border-subtle); }
.bp-kimi-menu { position: absolute; z-index: 40; width: min(340px, 80vw); border: 1px solid var(--bm-border-default); border-radius: 10px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md, 0 18px 50px rgb(0 0 0 / .18)); overflow: hidden; }
.bp-kimi-mode-menu { left: 8px; bottom: calc(100% + 8px); width: min(340px, 84vw); }
.bp-kimi-menu-body { max-height: 320px; overflow: auto; padding: 4px 6px 8px; }
.bp-kimi-mode-head { margin: 4px 8px 8px; color: var(--bm-text-secondary); font-size: 13px; font-weight: 600; }
.bp-kimi-menu-label { margin: 10px 6px 3px; color: var(--bm-text-muted); font: 600 9px var(--bm-font-data); letter-spacing: .06em; text-transform: uppercase; }
.bp-kimi-mode-row { display: grid; grid-template-columns: 24px minmax(0, 1fr) 14px; align-items: start; gap: 10px; width: 100%; padding: 8px; border: 0; border-radius: 9px; background: transparent; color: var(--bm-text-primary); text-align: left; cursor: pointer; }
.bp-kimi-mode-row:hover, .bp-kimi-mode-row.active { background: var(--bm-bg-hover); }
.bp-kimi-mode-icon { display: grid; place-items: center; width: 24px; height: 20px; color: var(--bm-text-secondary); }
.bp-kimi-mode-icon svg { width: 18px; height: 18px; }
.bp-kimi-mode-icon.is-danger { color: var(--bm-accent-red); }
.bp-kimi-mode-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.bp-kimi-mode-name { font-size: 13px; font-weight: 600; line-height: 1.35; }
.bp-kimi-mode-hint { color: var(--bm-text-muted); font-size: 11.5px; line-height: 1.45; white-space: normal; }
.bp-kimi-mode-row.is-danger .bp-kimi-mode-name { color: var(--bm-accent-red); }
.bp-kimi-mode-row.is-danger .bp-kimi-mode-hint { color: color-mix(in srgb, var(--bm-accent-red) 62%, var(--bm-text-muted)); }
.bp-kimi-mode-check { color: var(--bm-text-primary); font-size: 12px; line-height: 20px; text-align: center; }

/* ── bencho-ui · compact finance composer ── */
.bp-kimi-composer { width: min(calc(100% - 56px), 880px); margin: 0 auto 16px; padding: 0; }
.bp-kimi-card {
  position: relative;
  padding: 8px 10px 8px 12px;
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 20px;
  corner-shape: initial;
  background: #fff;
  box-shadow: 0 2px 10px -4px rgba(23, 24, 26, .08), 0 1px 2px rgba(23, 24, 26, .03);
  transition: border-color .18s ease, box-shadow .18s ease;
}
.bp-kimi-card:focus-within {
  border-color: rgba(23, 24, 26, .22);
  box-shadow: 0 4px 16px -6px rgba(23, 24, 26, .12), 0 0 0 3px rgba(23, 24, 26, .045);
}
.bp-kimi-composer.is-expanded { margin: 0 auto 16px; }
.bp-kimi-composer.is-expanded .bp-kimi-card {
  padding-top: 10px;
  border-radius: 20px;
  border-color: rgba(23, 24, 26, .16);
  box-shadow: 0 8px 28px -14px rgba(23, 24, 26, .18), 0 0 0 3px rgba(23, 24, 26, .04);
}
.bp-kimi-composer.is-dragging .bp-kimi-card { border-color: rgba(23, 24, 26, .22); background: var(--surface, #f7f7f6); }
.bp-kimi-composer.is-disabled { opacity: .78; }
.bp-kimi-compose-blocked { padding: 0 4px 6px; color: var(--ink-4, #6f6e68); font-size: 11px; }
.bp-kimi-compose-link { border: 0; background: transparent; color: var(--ink, #17181a); font-size: 11px; font-weight: 500; text-decoration: underline; text-underline-offset: 2px; }
.bp-kimi-compose-notice, .bp-kimi-compose-error { padding: 0 4px 6px; font-size: 11.5px; }
.bp-kimi-compose-notice { color: var(--ink-4, #6f6e68); }
.bp-kimi-compose-error { color: var(--ember, #b8431c); }
.bp-kimi-context-row { gap: 5px; padding: 0 2px 5px; }
.bp-kimi-context-pill {
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 999px;
  background: #fff;
  color: var(--ink-3, #5c5b56);
  font-size: 10.5px;
  font-weight: 500;
  transition: background .14s ease, border-color .14s ease, color .14s ease, transform .2s var(--ease-spring, cubic-bezier(.34, 1.56, .64, 1));
}
.bp-kimi-context-pill:hover { background: var(--surface, #f7f7f6); border-color: var(--edge-strong, rgba(23, 24, 26, .14)); color: var(--ink, #17181a); }
.bp-kimi-context-pill:active { transform: scale(.95); }
.bp-kimi-context-pill svg { width: 12px; height: 12px; color: var(--ink-4, #6f6e68); }
.bp-kimi-context-pill.is-plan { border-color: transparent; background: var(--surface, #f7f7f6); color: var(--ink-2, #3c3b37); }
.bp-kimi-context-pill.is-task { border-color: transparent; background: var(--gold-soft, #f8f1e2); color: var(--gold, #8a6a25); }
.bp-kimi-context-pill.is-task svg { color: var(--gold, #8a6a25); }
.bp-kimi-todo-pop, .bp-kimi-task-pop {
  left: 0;
  bottom: calc(100% + 7px);
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 13px;
  background: #fff;
  box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05);
  animation: bpKimiPopIn .2s cubic-bezier(.22, 1, .36, 1) both;
}
@keyframes bpKimiPopIn { from { opacity: 0; transform: translateY(5px) scale(.97); } to { opacity: 1; transform: none; } }
.bp-kimi-todo-pop { padding: 7px 8px; }
.bp-kimi-todo-pop p { gap: 6px; padding: 4px 4px; color: var(--ink-3, #5c5b56); font-size: 11px; line-height: 1.5; }
.bp-kimi-todo-pop p.is-in_progress { color: var(--ink, #17181a); }
.bp-kimi-todo-pop p.is-done { color: var(--ink-5, #85847e); }
.bp-kimi-todo-icon { width: 12px; color: var(--ink-2, #3c3b37); font-size: 9px; }
.bp-kimi-task-pop { padding: 8px 10px; }
.bp-kimi-task-head { padding: 2px 2px 6px; font-size: 11.5px; font-weight: 500; }
.bp-kimi-task-sub { font-size: 10px; color: var(--ink-5, #85847e); }
.bp-kimi-task { padding: 6px 2px; border-top-color: var(--line-soft, rgba(23, 24, 26, .055)); }
.bp-kimi-task-row { gap: 6px; }
.bp-kimi-task-dot { width: 6px; height: 6px; background: var(--ok, #15803d); box-shadow: 0 0 0 2px rgba(21, 128, 61, .14); }
.bp-kimi-task-cmd { font: 10.5px var(--font-mono, monospace); color: var(--ink-3, #5c5b56); }
.bp-kimi-task-time { font: 9.5px var(--font-mono, monospace); color: var(--ink-5, #85847e); }
.bp-kimi-task-action {
  height: 22px;
  padding: 0 8px;
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 999px;
  background: #fff;
  color: var(--ink-3, #5c5b56);
  font-size: 10px;
  font-weight: 500;
  transition: background .14s, border-color .14s, color .14s, transform .2s var(--ease-spring, cubic-bezier(.34, 1.56, .64, 1));
}
.bp-kimi-task-action:hover { background: var(--surface, #f7f7f6); border-color: var(--edge-strong, rgba(23, 24, 26, .14)); color: var(--ink, #17181a); }
.bp-kimi-task-action.is-stop:hover { border-color: rgba(184, 67, 28, .2); background: var(--ember-soft, #fbeee8); color: var(--ember, #b8431c); }
.bp-kimi-task-output { border-radius: 9px; background: var(--surface, #f7f7f6); color: var(--ink-3, #5c5b56); font: 10.5px/1.6 var(--font-mono, monospace); }
.bp-kimi-expand-btn { top: 50%; right: 6px; width: 26px; height: 26px; border-radius: 8px; color: var(--ink-5, #85847e); }
.bp-kimi-expand-btn:hover { background: var(--surface, #f7f7f6); color: var(--ink, #17181a); }
.bp-kimi-expand-btn svg { width: 13px; height: 13px; }
.bp-kimi-comments { padding: 2px 0 4px; }
.bp-kimi-comments :deep(.bp-comment-chip) { padding: 1px 7px; border-radius: 999px; font-size: 10.5px; line-height: 1.6; }
.bp-kimi-attachments { align-items: flex-end; gap: 5px; padding: 2px 0 6px; }
.bp-kimi-attachment {
  gap: 5px;
  max-width: 240px;
  height: 25px;
  padding: 0 4px 0 8px;
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 999px;
  background: var(--surface, #f7f7f6);
  color: var(--ink-2, #3c3b37);
  font-size: 10.5px;
  animation: bpKimiAttachIn .3s cubic-bezier(.34, 1.56, .64, 1) both;
}
@keyframes bpKimiAttachIn { from { opacity: 0; transform: translateY(4px) scale(.9); } to { opacity: 1; transform: none; } }
.bp-kimi-attachment img { width: 17px; height: 17px; border-radius: 4px; }
.bp-kimi-attachment.is-image { position: relative; display: block; width: 64px; height: 64px; max-width: none; padding: 0; border-radius: 14px; overflow: hidden; background: var(--surface, #f7f7f6); flex: none; }
.bp-kimi-attachment-thumb { display: grid; place-items: center; width: 100%; height: 100%; padding: 0; border: 0; border-radius: inherit; background: transparent; color: var(--ink-5, #85847e); cursor: zoom-in; }
.bp-kimi-attachment.is-image .bp-kimi-attachment-thumb img { display: block; width: 100%; height: 100%; border-radius: 0; object-fit: cover; }
.bp-kimi-attachment.is-image .bp-kimi-attachment-kind { font-size: 10px; }
.bp-kimi-attachment-index { position: absolute; right: 4px; bottom: 4px; z-index: 2; display: grid; place-items: center; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px; background: rgba(23, 24, 26, .72); color: #fff; font: 600 9.5px/1 var(--font-mono, ui-monospace); font-style: normal; pointer-events: none; }
.bp-kimi-attachment-tools { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 5px; background: rgb(0 0 0 / .34); opacity: 0; pointer-events: none; transition: opacity 120ms ease; }
.bp-kimi-attachment.is-image:hover .bp-kimi-attachment-tools, .bp-kimi-attachment.is-image:focus-within .bp-kimi-attachment-tools { opacity: 1; }
.bp-kimi-attachment-tool { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 8px; background: rgb(24 24 24 / .78); color: #fff; font: 600 13px/1 var(--font-mono, monospace); cursor: pointer; transition: background 120ms ease, scale 120ms ease; pointer-events: auto; }
.bp-kimi-attachment-tool:hover { background: rgb(24 24 24 / .95); }
.bp-kimi-attachment-tool:active { scale: .94; }
.bp-kimi-attachment-tool svg { width: 14px; height: 14px; }
.bp-kimi-attachment-kind { padding: 1px 4px; border-radius: 4px; background: #fff; color: var(--ink-5, #85847e); font-size: 8.5px; }
.bp-kimi-attachment-name { color: var(--ink-2, #3c3b37); }
.bp-kimi-attachment-remove { width: 17px; height: 17px; color: var(--ink-4, #6f6e68); font-size: 12px; }
.bp-kimi-attachment-remove:hover { background: #fff; color: var(--ink, #17181a); }
.bp-kimi-input-row { align-items: flex-end; gap: 6px; }
.bp-kimi-textarea { min-height: 40px; max-height: 220px; padding: 5px 2px 4px; font: 14px/1.6 var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif); color: var(--ink, #17181a); }
.bp-kimi-textarea::placeholder { color: var(--ink-5, #85847e); }
.bp-kimi-ghost { padding: 5px 2px 4px; color: var(--ink, #17181a); font: 14px/1.6 var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif); }
.bp-kimi-toolbar { gap: 6px; padding-top: 3px; }
.bp-kimi-tool {
  gap: 5px;
  height: 30px;
  padding: 0 9px;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-4, #6f6e68);
  font-size: 11.5px;
  font-weight: 500;
  transition: background .14s ease, color .14s ease, border-color .14s ease, transform .2s var(--ease-spring, cubic-bezier(.34, 1.56, .64, 1));
}
.bp-kimi-tool:hover:not(:disabled) { background: var(--surface, #f7f7f6); color: var(--ink, #17181a); }
.bp-kimi-tool:active:not(:disabled) { transform: scale(.95); }
.bp-kimi-tool svg { width: 15px; height: 15px; stroke-width: 1.9; }
.bp-kimi-toolbar > .bp-kimi-tool:first-of-type { justify-content: center; width: 30px; padding: 0; }
.bp-kimi-mode-btn { height: 30px; padding: 0 10px; border: 1px solid transparent; background: var(--surface, #f7f7f6); color: var(--ink-3, #5c5b56); }
.bp-kimi-mode-btn:hover:not(:disabled) { background: var(--surface-2, #f1f1f0); color: var(--ink, #17181a); }
.bp-kimi-mode-btn.is-danger { background: var(--ember-soft, #fbeee8); color: var(--ember, #b8431c); }
.bp-kimi-mode-btn.is-danger:hover:not(:disabled) { background: #f6e3da; color: var(--ember, #b8431c); }
.bp-kimi-tool-text { max-width: 170px; font-size: 11.5px; }
.bp-kimi-queue-count {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--gold-soft, #f8f1e2);
  color: var(--gold, #8a6a25);
  font-size: 10px;
  font-weight: 500;
}
.bp-kimi-context-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: auto;
  height: 30px;
  padding: 0 8px;
  border-radius: 999px;
  color: var(--ink-4, #6f6e68);
  font: 11px var(--font-mono, monospace);
  font-variant-numeric: tabular-nums;
  transition: background .14s ease, color .14s ease, transform .2s var(--ease-spring, cubic-bezier(.34, 1.56, .64, 1));
}
.bp-kimi-context-btn:hover { background: var(--surface, #f7f7f6); color: var(--ink-2, #3c3b37); }
.bp-kimi-context-pct { line-height: 1; }
.bp-kimi-model-ring {
  width: 16px;
  height: 16px;
  background: conic-gradient(from 180deg, var(--ink-2, #3c3b37) 0 var(--ring-fill, 28%), var(--surface-3, #ecebe7) var(--ring-fill, 28%) 100%);
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 2.4px), #000 calc(100% - 2px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 2.4px), #000 calc(100% - 2px));
}
.bp-kimi-context-btn::after {
  bottom: calc(100% + 8px);
  padding: 5px 9px;
  border-radius: 8px;
  background: var(--ink, #17181a);
  color: #fff;
  font: 500 11px/1.45 var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif);
  box-shadow: 0 6px 18px rgba(23, 24, 26, .18);
}
.bp-kimi-tool.is-model {
  gap: 5px;
  max-width: 300px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--surface, #f7f7f6);
  color: var(--ink-2, #3c3b37);
  font-size: 11.5px;
}
.bp-kimi-tool.is-model:hover:not(:disabled) { background: var(--surface-2, #f1f1f0); color: var(--ink, #17181a); }
.bp-kimi-tool.is-model > svg:first-child { width: 15px; height: 15px; color: var(--ink-4, #6f6e68); }
.bp-kimi-tool.is-model .bp-kimi-model-caret { width: 12px; height: 12px; color: var(--ink-5, #85847e); }
.bp-kimi-thinking { color: var(--ink-5, #85847e); font-size: 11px; }
.bp-kimi-root {
  max-width: 190px;
  height: 22px;
  padding: 0 7px;
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 999px;
  background: #fff;
  color: var(--ink-5, #85847e);
  font-size: 9px;
}
.bp-kimi-root-label { max-width: 200px; color: var(--ink-5, #85847e); font: 9px var(--font-mono, monospace); }
.bp-kimi-round {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--surface-2, #f1f1f0);
  color: var(--ink-5, #85847e);
  transition: background .14s ease, color .14s ease, transform .2s cubic-bezier(.34, 1.56, .64, 1);
}
.bp-kimi-round:active:not(:disabled) { transform: scale(.92); }
.bp-kimi-round.is-send:not(:disabled) { background: var(--ink, #17181a); color: #fff; }
.bp-kimi-round.is-send:not(:disabled):hover { background: #2e2f33; }
.bp-kimi-round.is-send:disabled { background: var(--surface-2, #f1f1f0); color: var(--ink-5, #85847e); }
.bp-kimi-round.is-send svg { width: 17px; height: 17px; }
.bp-kimi-round.is-stop { background: var(--ember-soft, #fbeee8); color: var(--ember, #b8431c); }
.bp-kimi-round.is-stop:hover { background: #f6e3da; color: var(--ember, #b8431c); }
.bp-kimi-round.is-stop svg { width: 18px; height: 18px; }
.bp-kimi-round.is-record-stop { background: var(--surface-2, #f1f1f0); color: var(--ink, #17181a); }
.bp-kimi-round.is-record-stop:hover { background: var(--surface-3, #ecebe7); color: var(--ink, #17181a); }
.bp-kimi-voice-action { border-color: var(--edge, rgba(23, 24, 26, .08)); background: var(--surface, #f7f7f6); color: var(--ink-2, #3c3b37); }
.bp-kimi-voice-dot { background: var(--ink-2, #3c3b37); }
.bp-kimi-voice-track i { background: var(--ink-2, #3c3b37); }
.bp-kimi-voice-action:hover { background: var(--surface-2, #f1f1f0); }
.bp-kimi-menu {
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05);
  font-family: var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif);
}
.bp-kimi-menu-body { padding: 5px; }
.bp-kimi-mode-head { margin: 4px 8px 6px; color: var(--ink-4, #6f6e68); font-size: 11px; font-weight: 500; }
.bp-kimi-menu-label { margin: 9px 6px 3px; color: var(--ink-5, #85847e); font: 500 9px var(--font-mono, monospace); }
.bp-kimi-mode-row { grid-template-columns: 24px minmax(0, 1fr) 14px; gap: 9px; padding: 7px 8px; border-radius: 8px; color: var(--ink-2, #3c3b37); }
.bp-kimi-mode-row:hover, .bp-kimi-mode-row.active { background: var(--surface, #f7f7f6); }
.bp-kimi-mode-icon { width: 24px; height: 24px; border-radius: 8px; background: var(--surface, #f7f7f6); color: var(--ink-3, #5c5b56); }
.bp-kimi-mode-row:hover .bp-kimi-mode-icon, .bp-kimi-mode-row.active .bp-kimi-mode-icon { background: #fff; }
.bp-kimi-mode-icon svg { width: 14px; height: 14px; }
.bp-kimi-mode-icon.is-danger { color: var(--ember, #b8431c); }
.bp-kimi-mode-name { color: var(--ink, #17181a); font-size: 11.5px; font-weight: 500; }
.bp-kimi-mode-hint { color: var(--ink-5, #85847e); font-size: 10px; line-height: 1.45; }
.bp-kimi-mode-row.is-danger .bp-kimi-mode-name { color: var(--ember, #b8431c); }
.bp-kimi-mode-row.is-danger .bp-kimi-mode-hint { color: color-mix(in srgb, var(--ember, #b8431c) 62%, var(--ink-5, #85847e)); }
.bp-kimi-mode-check { color: var(--ink, #17181a); font-size: 11px; line-height: 22px; }
.bp-kimi-menu.bp-kimi-context-menu { padding: 5px; border-radius: 12px; }
.bp-kimi-context-menu button { height: 30px; padding: 0 8px; border-radius: 8px; color: var(--ink-2, #3c3b37); font-size: 11.5px; }
.bp-kimi-context-menu button:hover { background: var(--surface, #f7f7f6); color: var(--ink, #17181a); }
.bp-kimi-shortcut { color: var(--ink-5, #85847e); font: 9.5px var(--font-mono, monospace); }
.bp-kimi-context-sep { margin: 4px 6px; background: var(--line-soft, rgba(23, 24, 26, .055)); }
@media (max-width: 900px) {
  .bp-kimi-composer { width: min(calc(100% - 36px), 880px); }
}
@media (prefers-reduced-motion: reduce) {
  .bp-kimi-context-pill, .bp-kimi-tool, .bp-kimi-round, .bp-kimi-task-action { transition: none; }
  .bp-kimi-attachment, .bp-kimi-todo-pop, .bp-kimi-task-pop { animation: none; }
}
</style>
