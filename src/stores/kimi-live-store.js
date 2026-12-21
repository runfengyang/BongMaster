import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { errorMessage } from '../host/env'
import { kimiApi } from '../host/kimi-api'
import { applyKimiFrame, collectUserMessageKeys, findDeliveredPrompt, turnsToMessages, mergeLiveTurns, withdrawnUserText } from '../utils/kimi-live-transcript.mjs'
import { createCollapsedDeltaBuffer } from '../utils/kimi-delta-buffer.mjs'

const STATUS_INTERVAL = 5000

function randomPromptId() {
  const uuid = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `msg_${String(uuid).replace(/-/g, '')}`
}

function kindOf(mediaType, name = '') {
  const type = String(mediaType || '')
  if (type.startsWith('image/')) return 'image'
  if (type.startsWith('video/')) return 'video'
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(name)) return 'image'
  if (/\.(mp4|mov|webm)$/i.test(name)) return 'video'
  return 'file'
}

function orderTurns(turns) {
  const rows = Array.isArray(turns) ? [...turns] : []
  return rows.sort((a, b) => {
    const leftAt = Number(a?.started_at || a?.created_at || 0)
    const rightAt = Number(b?.started_at || b?.created_at || 0)
    if (Number.isFinite(leftAt) && Number.isFinite(rightAt) && leftAt > 0 && rightAt > 0 && leftAt !== rightAt) {
      return leftAt - rightAt
    }
    const left = Number(a?.ordinal ?? a?.turn_number)
    const right = Number(b?.ordinal ?? b?.turn_number)
    if (!Number.isFinite(left) || !Number.isFinite(right)) return 0
    return left - right
  })
}

export const useKimiLiveStore = defineStore('kimi-live', () => {
  const api = kimiApi
  const kernelMode = ref('opencode')
  const kernelLabel = computed(() => 'OpenCode')
  const kernelSource = computed(() => 'opencode')
  const status = ref(null)
  const statusLoading = ref(false)
  const models = ref([])
  const kernelDefault = ref(null)
  const skills = ref([])
  const workspaceId = ref('')
  const sessionId = ref('')
  const subscribed = ref(false)
  const seeded = ref(false)
  const hasOlderTurns = ref(false)
  const hasHistory = ref(false)
  const streaming = ref(false)
  const error = ref('')
  const errorNotice = ref(null)
  const prompts = ref({ active: null, queued: [] })
  const pending = ref([])
  const attachments = ref([])
  const sessionStatus = reactive({})
  const mediaUrls = reactive({})
  const state = reactive({ turns: [], agent: null, context: null, goal: null, todo: [], tasks: [], interactions: [], notices: [], sessionEvent: null, error: '' })
  const sideState = reactive({ turns: [], agent: null, context: null, goal: null, todo: [], tasks: [], interactions: [], notices: [], sessionEvent: null, error: '' })
  const compactingLocal = reactive({})
  const sawCompacting = new Set()
  const side = reactive({ open: false, sessionId: '', agentId: '', pending: '', pendingId: '', sending: false, error: '', model: '', thinking: '' })
  const SIDE_AGENTS_KEY = 'bong:kimi:side-agents'
  const SIDE_HISTORY_KEY = 'bong:kimi:side-history'
  const sideAgents = reactive(loadSideAgents())
  let sideSerial = 0
  function loadSideAgents() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SIDE_AGENTS_KEY) || '{}')
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch { return {} }
  }
  function persistSideAgents() {
    try { localStorage.setItem(SIDE_AGENTS_KEY, JSON.stringify(sideAgents)) } catch { /* ignore */ }
  }
  const sideHistory = reactive(loadSideHistory())
  function loadSideHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SIDE_HISTORY_KEY) || '{}')
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch { return {} }
  }
  function persistSideHistory() {
    try { localStorage.setItem(SIDE_HISTORY_KEY, JSON.stringify(sideHistory)) } catch { /* ignore */ }
  }
  function rememberSideAgent(session, agentId, label = '') {
    if (!session || !agentId) return
    sideAgents[session] = agentId
    persistSideAgents()
    const list = Array.isArray(sideHistory[session]) ? sideHistory[session] : []
    const existing = list.find(entry => entry.id === agentId)
    if (existing) {
      if (label) existing.label = String(label)
    } else {
      list.unshift({ id: agentId, at: Date.now(), label: String(label || '') })
    }
    sideHistory[session] = list.slice(0, 30)
    persistSideHistory()
  }
  function labelSideAgent(session, agentId, label) {
    const list = Array.isArray(sideHistory[session]) ? sideHistory[session] : []
    const entry = list.find(item => item.id === agentId)
    if (!entry) return
    entry.label = String(label || '').slice(0, 60)
    persistSideHistory()
  }
  function sideHistoryFor(session) {
    return Array.isArray(sideHistory[session]) ? [...sideHistory[session]] : []
  }
  function deleteSideAgent(session, agentId) {
    const target = String(session || '')
    const id = String(agentId || '')
    if (!target || !id) return
    const list = Array.isArray(sideHistory[target]) ? sideHistory[target] : []
    sideHistory[target] = list.filter(entry => entry.id !== id)
    persistSideHistory()
    if (sideAgents[target] === id) {
      delete sideAgents[target]
      persistSideAgents()
    }
    if (side.sessionId === target && side.agentId === id) {
      resetSideForSession()
    }
  }

  function forgetSideAgent(session) {
    if (sideAgents[session]) {
      delete sideAgents[session]
      persistSideAgents()
    }
  }
  const chatVisible = ref(false)
  const projectAlerts = reactive({})
  const failureProjects = reactive({})
  const runningProjects = reactive({})
  const sessionProjectCache = reactive(new Map())
  const taskOutput = reactive({})
  const draft = reactive({ active: false, cwd: '', roots: [], title: '', model: '', thinking: '', permissionMode: '', planMode: false, swarmMode: false, owner: '' })
  const listeners = new Set()

  let timer = null
  let offEvent = null
  let sideOffEvent = null
  let globalOff = null
  let globalStarted = false
  let subscribeSerial = 0
  let openSerial = 0
  let modelsLoaded = false
  let statusSerial = 0
  let modelsSerial = 0
  let ignoreMainTurns = false
  let globalRetryTimer = null
  let deltaQueue = []
  let deltaTimer = null
  const collapsedDeltas = createCollapsedDeltaBuffer()
  const seenCompletions = new Map()
  const completionRetries = new Set()
  const completionAttempts = new Map()
  const seenFailures = new Map()
  const failureRetries = new Set()
  const failureAttempts = new Map()
  const bootedAt = Date.now()

  function flushDeltas() {
    if (deltaTimer) { clearTimeout(deltaTimer); deltaTimer = null }
    if (!deltaQueue.length) return
    const batch = deltaQueue
    deltaQueue = []
    for (const entry of batch) {
      if (collapsedDeltas.buffer(entry.state, entry.frame, entry.scope)) continue
      applyKimiFrame(entry.state, entry.frame)
    }
  }

  function clearDeltas() {
    if (deltaTimer) { clearTimeout(deltaTimer); deltaTimer = null }
    deltaQueue = []
  }

  function queueDelta(target, frame, scope = 'main') {
    deltaQueue.push({ state: target, frame, scope })
    if (!deltaTimer) deltaTimer = setTimeout(flushDeltas, 32)
  }

  function setGroupOpen(scope, key, open) {
    const flushed = collapsedDeltas.setOpen(scope, key, open)
    for (const delta of flushed) {
      applyKimiFrame(delta.state, {
        type: 'item.delta',
        turn_id: delta.turnId,
        item_id: delta.itemId,
        field: delta.field,
        delta: delta.delta
      })
    }
  }

  function clearGroupOpen(scope) {
    collapsedDeltas.clearOpen(scope)
  }

  function clearCollapsedDeltas(scope) {
    collapsedDeltas.clearBuffers(scope)
    collapsedDeltas.clearOpen(scope)
  }

  const messages = computed(() => turnsToMessages(state.turns))
  const sideMessages = computed(() => turnsToMessages(sideState.turns))
  const agent = computed(() => state.agent || null)
  const interactionList = computed(() => state.interactions || [])
  const canWrite = computed(() => Boolean(status.value?.authenticated && (draft.active || sessionId.value)))
  const compacting = computed(() => Boolean(state.agent?.compacting) || Boolean(compactingLocal[String(sessionId.value || '')]))
  const busy = computed(() => Boolean(prompts.value.active) || state.agent?.status === 'running' || compacting.value)
  // 侧边面板只属于它所属的主会话：切到别的项目时面板隐藏，后台 agent 继续运行。
  const sideVisible = computed(() => Boolean(side.open && side.sessionId && side.sessionId === sessionId.value))
  const sideBusy = computed(() => {
    if (side.sending) return true
    const agentStatus = sideState.agent?.status
    if (agentStatus) return agentStatus === 'running'
    const turns = Array.isArray(sideState.turns) ? sideState.turns : []
    return turns[turns.length - 1]?.status === 'running'
  })
  const contextRatio = computed(() => {
    const tokens = Number(state.context?.tokens) || 0
    const max = Number(state.context?.max) || 0
    return max > 0 ? Math.min(1, tokens / max) : 0
  })
  const AUTO_COMPACT_KEY = 'bong:kimi:auto-compact-ratio'
  function loadAutoCompactThreshold() {
    try {
      const raw = localStorage.getItem(AUTO_COMPACT_KEY)
      if (!raw) return null
      const value = Number(raw)
      return Number.isFinite(value) && value >= 0.5 && value <= 0.99 ? value : null
    } catch { return null }
  }
  const autoCompactThreshold = ref(loadAutoCompactThreshold())
  const autoCompacting = ref(false)
  let autoCompactArmed = true
  let autoCompactLastAt = 0

  const COMPACT_MODEL_KEY = 'bong:kimi:compact-model'
  function loadCompactModel() {
    try {
      const parsed = JSON.parse(localStorage.getItem(COMPACT_MODEL_KEY) || 'null')
      if (!parsed || typeof parsed !== 'object') return { model: '', thinking: '' }
      const model = String(parsed.model || '')
      return { model, thinking: model ? String(parsed.thinking || '') : '' }
    } catch { return { model: '', thinking: '' } }
  }
  const compactModel = ref(loadCompactModel())
  function setCompactModel(value = {}) {
    const model = String(value.model || '')
    const thinking = model ? String(value.thinking || '') : ''
    compactModel.value = { model, thinking }
    try {
      if (model) localStorage.setItem(COMPACT_MODEL_KEY, JSON.stringify(compactModel.value))
      else localStorage.removeItem(COMPACT_MODEL_KEY)
    } catch { /* ignore */ }
  }

  const DEFAULT_MODELS_KEY = 'bong:kimi:default-models'
  function loadDefaultModels() {
    try {
      const parsed = JSON.parse(localStorage.getItem(DEFAULT_MODELS_KEY) || '{}')
      const thinking = parsed?.thinking && typeof parsed.thinking === 'object' ? parsed.thinking : {}
      return {
        kimi: String(parsed?.kimi || ''),
        opencode: String(parsed?.opencode || ''),
        thinking: {
          kimi: String(thinking.kimi || ''),
          opencode: String(thinking.opencode || '')
        }
      }
    } catch {
      return { kimi: '', opencode: '', thinking: { kimi: '', opencode: '' } }
    }
  }
  const defaultModels = reactive(loadDefaultModels())
  function persistDefaultModels() {
    try {
      localStorage.setItem(DEFAULT_MODELS_KEY, JSON.stringify({
        kimi: defaultModels.kimi,
        opencode: defaultModels.opencode,
        thinking: { ...defaultModels.thinking }
      }))
    } catch { /* ignore */ }
  }
  function defaultEffortsOf(modelId) {
    const model = models.value.find(item => item.model === modelId)
    return Array.isArray(model?.support_efforts) ? model.support_efforts : []
  }
  function setDefaultModel(kernel, modelId) {
    const key = kernel === 'opencode' ? 'opencode' : 'kimi'
    defaultModels[key] = String(modelId || '')
    if (!defaultModels[key] || !defaultEffortsOf(defaultModels[key]).includes(defaultModels.thinking[key])) {
      defaultModels.thinking[key] = ''
    }
    persistDefaultModels()
  }
  function setDefaultThinking(kernel, level) {
    const key = kernel === 'opencode' ? 'opencode' : 'kimi'
    if (!defaultModels[key]) return
    const value = String(level || '')
    defaultModels.thinking[key] = value && defaultEffortsOf(defaultModels[key]).includes(value) ? value : ''
    persistDefaultModels()
  }
  function defaultThinkingFor(kernel, modelId) {
    const key = kernel === 'opencode' ? 'opencode' : 'kimi'
    const model = String(modelId || '')
    const value = String(defaultModels.thinking?.[key] || '')
    if (!value || !model || model !== defaultModels[key]) return ''
    const modelInfo = models.value.find(item => item.model === model)
    if (modelInfo) return defaultEffortsOf(model).includes(value) ? value : ''
    return value
  }

  const DEFAULT_PERMISSION_KEY = 'bong:kimi:default-permission'
  const PERMISSION_MODES = ['manual', 'yolo', 'auto']
  function loadDefaultPermission() {
    try {
      const saved = String(localStorage.getItem(DEFAULT_PERMISSION_KEY) || '')
      return PERMISSION_MODES.includes(saved) ? saved : 'auto'
    } catch { return 'auto' }
  }
  const defaultPermission = ref(loadDefaultPermission())
  function setDefaultPermission(mode) {
    const value = PERMISSION_MODES.includes(mode) ? mode : 'auto'
    defaultPermission.value = value
    if (draft.active) draft.permissionMode = value
    try { localStorage.setItem(DEFAULT_PERMISSION_KEY, value) } catch { /* ignore */ }
    return value
  }

  const compactRestores = new Map()
  function cancelCompactionRestore(targetSessionId) {
    const entry = compactRestores.get(targetSessionId)
    if (!entry) return false
    entry.cancelled = true
    if (entry.timer) clearTimeout(entry.timer)
    compactRestores.delete(targetSessionId)
    clearCompactionLocal(targetSessionId)
    return true
  }
  function clearCompactionLocal(targetSessionId) {
    const id = String(targetSessionId || '')
    if (!id) return
    delete compactingLocal[id]
    sawCompacting.delete(id)
  }
  function promptProfileOverride(targetSessionId) {
    const entry = compactRestores.get(String(targetSessionId || ''))
    if (!entry || entry.cancelled) return {}
    const visible = entry.visible || entry.original
    const override = {}
    if (visible.model) override.model = visible.model
    const thinking = visible.thinking || entry.original?.thinking || ''
    if (thinking) override.thinking = thinking
    return override
  }
  function restoreCompactionModel(targetSessionId) {
    const entry = compactRestores.get(targetSessionId)
    if (!entry || entry.restoring) return Promise.resolve()
    if (entry.timer) { clearTimeout(entry.timer); entry.timer = null }
    if (!api || entry.cancelled) {
      compactRestores.delete(targetSessionId)
      clearCompactionLocal(targetSessionId)
      return Promise.resolve()
    }
    entry.restoring = true
    const patch = { model: entry.original.model }
    if (entry.original.thinking) patch.thinking = entry.original.thinking
    const finish = () => {
      clearCompactionLocal(targetSessionId)
      if (compactRestores.get(targetSessionId) === entry) compactRestores.delete(targetSessionId)
    }
    const applyState = () => {
      if (entry.cancelled || sessionId.value !== targetSessionId || !state.agent) return
      const visible = entry.visible || entry.original
      state.agent = { ...state.agent, ...patch, model: visible.model, thinking: visible.thinking || state.agent.thinking }
    }
    if (sessionId.value === targetSessionId && state.agent) {
      const visible = entry.visible || entry.original
      state.agent = { ...state.agent, ...patch, model: visible.model, thinking: visible.thinking || state.agent.thinking }
    }
    return (async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          await api.updateProfile(targetSessionId, { agentConfig: patch })
          applyState()
          finish()
          return
        } catch {
          if (entry.cancelled) { finish(); return }
          if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)))
        }
      }
      applyState()
      finish()
    })()
  }
  function trackCompactionFrame(targetSessionId, frame) {
    if (!targetSessionId || frame?.type !== 'agent') return
    const entry = compactRestores.get(targetSessionId)
    if (frame.compacting) {
      sawCompacting.add(targetSessionId)
      delete compactingLocal[targetSessionId]
      if (entry) entry.seen = true
      return
    }
    if (!sawCompacting.has(targetSessionId)) return
    sawCompacting.delete(targetSessionId)
    delete compactingLocal[targetSessionId]
    if (entry?.seen) restoreCompactionModel(targetSessionId)
  }
  async function runCompaction(targetSessionId) {
    const id = String(targetSessionId || sessionId.value || '')
    if (!api || !id) throw new Error('没有可压缩的会话')
    const preference = compactModel.value || {}
    const targetModel = (models.value || []).find(item => item.model === preference.model)
    const currentModel = sessionId.value === id ? String(state.agent?.model || '') : ''
    const currentThinking = sessionId.value === id ? String(state.agent?.thinking || '') : ''
    if (!targetModel || !currentModel) {
      compactingLocal[id] = true
      try {
        return await api.compact(id)
      } finally {
        clearCompactionLocal(id)
      }
    }
    const originalModelDef = (models.value || []).find(item => item.model === currentModel)
    const efforts = Array.isArray(targetModel.support_efforts) ? targetModel.support_efforts : []
    const targetThinking = efforts.length
      ? (preference.thinking && efforts.includes(preference.thinking) ? preference.thinking : (targetModel.default_effort || efforts[0] || ''))
      : ''
    const originalThinking = currentThinking || String(originalModelDef?.default_effort || '')
    if (targetModel.model === currentModel && (!targetThinking || targetThinking === currentThinking)) {
      compactingLocal[id] = true
      try {
        return await api.compact(id)
      } finally {
        clearCompactionLocal(id)
      }
    }
    const patch = { model: targetModel.model }
    if (targetThinking) patch.thinking = targetThinking
    const original = { model: currentModel, thinking: originalThinking }
    // 压缩模型只在服务端临时生效；界面始终保持压缩前的模型和强度，不展示这次后台切换
    const entry = {
      original,
      visible: { model: currentModel, thinking: currentThinking },
      target: { model: targetModel.model, thinking: targetThinking },
      seen: false,
      restoring: false,
      cancelled: false,
      timer: null
    }
    compactRestores.set(id, entry)
    try {
      await api.updateProfile(id, { agentConfig: patch })
      entry.timer = setTimeout(() => { restoreCompactionModel(id) }, 90000)
      compactingLocal[id] = true
      return await api.compact(id)
    } catch (failure) {
      await restoreCompactionModel(id)
      throw failure
    }
  }

  async function maybeAutoCompact() {
    const limit = autoCompactThreshold.value
    if (!api || limit == null || !sessionId.value) return false
    if (!state.context || !(Number(state.context.max) > 0)) return false
    if (contextRatio.value < limit) {
      autoCompactArmed = true
      return false
    }
    if (busy.value || state.agent?.compacting || autoCompacting.value) return false
    if (!autoCompactArmed) return false
    if (Date.now() - autoCompactLastAt < 45000) return false
    autoCompacting.value = true
    autoCompactArmed = false
    autoCompactLastAt = Date.now()
    try {
      await runCompaction(sessionId.value)
      return true
    } catch {
      autoCompactArmed = true
      return false
    } finally {
      setTimeout(() => { autoCompacting.value = false }, 1500)
    }
  }

  function setAutoCompactThreshold(value) {
    const next = value == null || value === '' ? null : Number(value)
    autoCompactThreshold.value = Number.isFinite(next) ? Math.min(0.99, Math.max(0.5, next)) : null
    try {
      if (autoCompactThreshold.value == null) localStorage.removeItem(AUTO_COMPACT_KEY)
      else localStorage.setItem(AUTO_COMPACT_KEY, String(autoCompactThreshold.value))
    } catch { /* ignore */ }
    autoCompactArmed = true
    maybeAutoCompact().catch(() => {})
  }

  watch(
    () => [contextRatio.value, busy.value, sessionId.value, autoCompactThreshold.value],
    () => {
      if (autoCompactThreshold.value == null) {
        autoCompactArmed = true
        return
      }
      maybeAutoCompact().catch(() => {})
    },
    { flush: 'post' }
  )
  const backgroundTasks = computed(() => (Array.isArray(state.tasks) ? state.tasks : []).filter(item => item?.status === 'running' && item?.kind === 'shell' && item?.detached))
  const runningSessions = computed(() => Object.values(sessionStatus)
    .filter(item => item && item.id && item.activity === 'turn')
    .map(item => ({
      sessionId: String(item.id),
      title: String(item.title || ''),
      projectId: Number(sessionProjectCache.get(String(item.id)) || 0)
    })))

  function available() {
    return Boolean(api)
  }

  function onFrame(callback) {
    listeners.add(callback)
    return () => listeners.delete(callback)
  }

  function emit(type, payload) {
    for (const callback of listeners) {
      try { callback(type, payload) } catch { /* listener must not break the stream */ }
    }
  }

  function handleTaskOutput(frame) {
    const id = String(frame.task_id || '')
    if (!id) return
    const chunk = String(frame.text || '')
    const offset = Number(frame.offset) || 0
    const entry = taskOutput[id] || (taskOutput[id] = { text: '', offset: 0 })
    if (offset === 0) {
      entry.text = ''
      entry.offset = 0
    }
    entry.text = (offset === 0 ? chunk : entry.text + chunk).slice(-200000)
    entry.offset = offset + new TextEncoder().encode(chunk).length
  }

  function sidePendingDelivered() {
    const id = String(side.pendingId || '')
    if (!id) return false
    for (const turn of sideState.turns || []) {
      for (const item of turn?.items || []) {
        if (item?.type !== 'user_message') continue
        if (String(item.item_id || '') === id) return true
        if (Array.isArray(item.prompt_ids) && item.prompt_ids.map(String).includes(id)) return true
      }
    }
    return false
  }

  function applySideFrame(frame) {
    if (frame.type === 'turns') {
      flushDeltas()
      collapsedDeltas.clearBuffers('side')
      sideState.turns = Array.isArray(frame.turns) ? frame.turns : []
      const lastTurn = sideState.turns[sideState.turns.length - 1]
      if (sideState.agent?.status === 'running' && lastTurn?.status !== 'running') {
        sideState.agent = { ...sideState.agent, status: 'idle' }
      }
    } else if (frame.type === 'item.delta') {
      if (!collapsedDeltas.buffer(sideState, frame, 'side')) queueDelta(sideState, frame, 'side')
    } else {
      flushDeltas()
      if (frame.type === 'item.ended' || frame.type === 'item.removed') {
        collapsedDeltas.dropItem('side', frame.turn_id, frame.item_id || frame.item?.item_id)
      }
      applyKimiFrame(sideState, frame)
    }
    if (frame.type === 'turn.ended') {
      const endedId = String(frame.turn?.turn_id || frame.turn_id || '')
      const ended = sideState.turns.find(turn => String(turn?.turn_id || '') === endedId)
      if (ended && ended.status === 'running') ended.status = frame.turn?.status || 'completed'
      if (sideState.agent?.status === 'running') sideState.agent = { ...sideState.agent, status: 'idle' }
    }
    if (side.pendingId && sidePendingDelivered()) {
      side.pending = ''
      side.pendingId = ''
    }
    emit('side.frame', frame)
  }

  // 侧边会话可能属于另一个项目的主会话，单独订阅它的事件，跨项目切换时保持运行状态。
  function ensureSideListener() {
    if (sideOffEvent || !api) return
    sideOffEvent = api.onEvent(payload => {
      const frame = payload?.frame
      if (!frame?.type || !side.sessionId || !side.agentId) return
      if (payload?.source && payload.source !== kernelSource.value) return
      if (payload?.sessionId !== side.sessionId) return
      if (sessionId.value === side.sessionId) return
      if (frame.type === 'response') return
      if (frame.type === 'subscribe.error') {
        side.error = frame.message || '订阅侧边会话失败'
        return
      }
      if (frame.type === 'task.output') { handleTaskOutput(frame); return }
      if (String(frame.agent_id || '') !== side.agentId) return
      applySideFrame(frame)
    })
  }

  function handleFrame(frame) {
    if (!frame || !frame.type) return
    if (frame.type === 'subscribe.error') {
      error.value = frame.message || '订阅 Kimi 会话失败'
      errorNotice.value = { title: '对话连接失败', detail: String(frame.message || ''), code: 'subscribe.error', status: '', requestId: '' }
      emit('error', frame)
      return
    }
    if (frame.type === 'response') return
    if (frame.type === 'profile.reset') {
      if (state.agent) {
        const { profile_revision, ...rest } = state.agent
        state.agent = rest
      }
      return
    }
    if (frame.type === 'task.output') {
      handleTaskOutput(frame)
      emit('task.output', frame)
      return
    }
    const agentId = String(frame.agent_id || '')
    if (side.agentId && agentId === side.agentId) {
      applySideFrame(frame)
      return
    }
    if (agentId && agentId !== 'main') return
    if (frame.type === 'turns' && ignoreMainTurns && sideVisible.value) return
    if (frame.type === 'turns') {
      flushDeltas()
      collapsedDeltas.clearBuffers('main')
      const turns = Array.isArray(frame.turns) ? frame.turns : []
      // A reconnect re-sends the session snapshot; merge it so turns that
      // ended while the socket was down keep their final content and order.
      state.turns = orderTurns(hasHistory.value ? mergeLiveTurns(state.turns, turns) : turns)
      seeded.value = true
      emit(frame.type, frame)
      return
    }
    if (frame.type === 'item.delta') {
      if (!collapsedDeltas.buffer(state, frame, 'main')) queueDelta(state, frame, 'main')
      return
    }
    if (frame.type === 'agent') {
      const restore = compactRestores.get(String(frame.session_id || sessionId.value || ''))
      if (restore && !restore.cancelled) {
        const visible = restore.visible || restore.original
        frame = { ...frame, model: visible.model }
        if (visible.thinking !== undefined) frame.thinking = visible.thinking
      }
    }
    flushDeltas()
    if (frame.type === 'item.ended' || frame.type === 'item.removed') {
      collapsedDeltas.dropItem('main', frame.turn_id, frame.item_id || frame.item?.item_id)
    }
    applyKimiFrame(state, frame)
    updateStatusFromFrame(frame)
    if (frame.type === 'agent') trackCompactionFrame(String(frame.session_id || sessionId.value || ''), frame)
    if (frame.type === 'agent') streaming.value = frame.status === 'running' || Boolean(frame.compacting)
    if (frame.type === 'turn.started') {
      error.value = ''
      errorNotice.value = null
      refreshPrompts().catch(() => {})
    }
    if (frame.type === 'agent') refreshPrompts().catch(() => {})
    if (frame.type === 'task' && frame.status === 'ended') {
      const stillRunning = (state.tasks || []).some(task => task?.status === 'running')
      const id = String(frame.session_id || sessionId.value || '')
      const entry = id ? sessionStatus[id] : null
      if (!stillRunning && entry && entry.activity === 'background') entry.activity = 'idle'
    }
    if (frame.type === 'turn.ended') {
      streaming.value = false
      const outcome = String(frame.turn?.outcome || '')
      if (outcome === 'completed') {
        error.value = ''
        errorNotice.value = null
        markProjectCompletion(String(frame.session_id || sessionId.value || ''), `turn:${frame.turn?.turn_id || frame.session_id || sessionId.value}`)
      } else if (outcome === 'failed' || outcome === 'error') {
        markProjectFailure(String(frame.session_id || sessionId.value || ''), `turn:${frame.turn?.turn_id || frame.session_id || sessionId.value}`)
      }
      const endedId = String(frame.session_id || sessionId.value || '')
      if (endedId && sessionStatus[endedId]) sessionStatus[endedId].pendingInteraction = 'none'
      refreshPrompts()
      refreshInteractions().catch(() => {})
    }
    if (frame.type === 'notice' && frame.level === 'error') {
      const detail = String(frame.detail || frame.title || 'Kimi 运行出错')
      error.value = detail
      errorNotice.value = {
        title: String(frame.title || 'Kimi 运行出错'),
        detail: String(frame.detail || ''),
        code: String(frame.code || frame.error_code || ''),
        status: frame.status || frame.http_status || '',
        requestId: String(frame.request_id || frame.requestId || '')
      }
      const source = String(frame.session_id || sessionId.value || '')
      const noticeKey = frame.request_id || frame.requestId || frame.time || frame.ts || Date.now()
      markProjectFailure(source, `notice:${source}:${frame.code || frame.error_code || ''}:${noticeKey}`)
    }
    emit(frame.type, frame)
  }

  function mergeSessionStatus(session) {
    const id = String(session?.id || '')
    if (!id) return null
    const current = sessionStatus[id] || {}
    sessionStatus[id] = {
      ...current,
      id,
      title: session.title !== undefined ? session.title : current.title,
      activity: session.activity !== undefined ? session.activity : current.activity,
      pendingInteraction: session.pending_interaction !== undefined ? session.pending_interaction : session.pendingInteraction !== undefined ? session.pendingInteraction : current.pendingInteraction,
      lastTurnOutcome: session.last_turn_outcome !== undefined ? session.last_turn_outcome : session.lastTurnOutcome !== undefined ? session.lastTurnOutcome : current.lastTurnOutcome,
      archived: session.archived !== undefined ? Boolean(session.archived) : current.archived,
      updatedAt: session.updated_at || current.updatedAt
    }
    return sessionStatus[id]
  }

  async function markProjectCompletion(sourceSessionId, key) {
    if (!api || !sourceSessionId || !key) return
    if (chatVisible.value && document.hasFocus?.() && String(sessionId.value) === String(sourceSessionId)) return
    if (seenCompletions.has(key)) return
    seenCompletions.set(key, Date.now())
    if (seenCompletions.size > 300) {
      const cutoff = Date.now() - 10 * 60 * 1000
      for (const [entry, at] of seenCompletions) if (at < cutoff) seenCompletions.delete(entry)
    }
    try {
      const projectId = await api.projectForSource(sourceSessionId)
      if (!projectId) {
        if (!completionRetries.has(key)) {
          const attempts = completionAttempts.get(key) || 0
          if (attempts >= 2) {
            completionAttempts.delete(key)
            return
          }
          completionAttempts.set(key, attempts + 1)
          completionRetries.add(key)
          setTimeout(() => {
            completionRetries.delete(key)
            seenCompletions.delete(key)
            markProjectCompletion(sourceSessionId, key)
          }, 1500)
        }
        return
      }
      completionRetries.delete(key)
      completionAttempts.delete(key)
      sessionProjectCache.set(String(sourceSessionId), Number(projectId))
      delete failureProjects[projectId]
      const current = projectAlerts[projectId] || { sessions: {} }
      const sessions = { ...(current.sessions || {}), [sourceSessionId]: Date.now() }
      projectAlerts[projectId] = { count: Object.keys(sessions).length, lastAt: Date.now(), sessions }
    } catch { /* 项目尚未索引时忽略，下一次完成事件再标记 */ }
  }

  async function markProjectFailure(sourceSessionId, key) {
    if (!api || !sourceSessionId || !key) return
    if (chatVisible.value && document.hasFocus?.() && String(sessionId.value) === String(sourceSessionId)) return
    if (seenFailures.has(key)) return
    seenFailures.set(key, Date.now())
    if (seenFailures.size > 300) {
      const cutoff = Date.now() - 10 * 60 * 1000
      for (const [entry, at] of seenFailures) if (at < cutoff) seenFailures.delete(entry)
    }
    try {
      const projectId = await api.projectForSource(sourceSessionId)
      if (!projectId) {
        if (!failureRetries.has(key)) {
          const attempts = failureAttempts.get(key) || 0
          if (attempts >= 2) {
            failureAttempts.delete(key)
            return
          }
          failureAttempts.set(key, attempts + 1)
          failureRetries.add(key)
          setTimeout(() => {
            failureRetries.delete(key)
            seenFailures.delete(key)
            markProjectFailure(sourceSessionId, key)
          }, 1500)
        }
        return
      }
      failureRetries.delete(key)
      failureAttempts.delete(key)
      sessionProjectCache.set(String(sourceSessionId), Number(projectId))
      failureProjects[projectId] = { at: Date.now(), sessionId: String(sourceSessionId) }
    } catch { /* 项目尚未索引时忽略，下一次失败事件再标记 */ }
  }

  function clearProjectAlert(projectId) {
    delete projectAlerts[projectId]
    delete failureProjects[projectId]
  }

  let runningSerial = 0
  async function resolveRunningProjects() {
    if (!api) return
    const serial = ++runningSerial
    const runningSet = new Set(Object.values(sessionStatus).filter(item => item?.activity === 'turn').map(item => String(item.id || '')).filter(Boolean))
    if (sideBusy.value && side.sessionId) runningSet.add(String(side.sessionId))
    const running = [...runningSet]
    const projectIds = new Set()
    for (const id of running) {
      let projectId = sessionProjectCache.get(id)
      if (projectId === undefined) {
        try { projectId = await api.projectForSource(id) } catch { projectId = null }
        if (projectId) sessionProjectCache.set(id, Number(projectId))
      }
      if (projectId) projectIds.add(Number(projectId))
    }
    if (serial !== runningSerial) return
    for (const key of Object.keys(runningProjects)) {
      if (!projectIds.has(Number(key))) delete runningProjects[key]
    }
    for (const projectId of projectIds) runningProjects[projectId] = true
  }

  watch(
    () => `${Object.values(sessionStatus).map(item => `${item.id || ''}:${item.activity || ''}`).join('|')}|${sideBusy.value ? side.sessionId : ''}`,
    () => { resolveRunningProjects().catch(() => {}) },
    { flush: 'post' }
  )

  function rememberSessionProject(apiId, projectId) {
    const id = String(apiId || '')
    const project = Number(projectId)
    if (!id || !project) return
    sessionProjectCache.set(id, project)
    if (sessionStatus[id]?.activity === 'turn') runningProjects[project] = true
  }

  function refreshRunningProjects() {
    return resolveRunningProjects()
  }

  function updateStatusFromFrame(frame) {
    const id = String(frame?.session_id || '')
    if (!id) return
    const status = sessionStatus[id] || (sessionStatus[id] = { id, pendingInteraction: 'none' })
    if (frame.type === 'agent') {
      if (frame.status === 'running') status.activity = 'turn'
      else if (frame.status === 'idle') status.activity = 'idle'
      if (frame.plan_mode !== undefined) status.planMode = Boolean(frame.plan_mode)
    } else if (frame.type === 'turn.started') {
      status.activity = 'turn'
    } else if (frame.type === 'turn.ended') {
      status.activity = 'idle'
      status.lastTurnOutcome = frame.turn?.outcome || status.lastTurnOutcome
      status.pendingInteraction = 'none'
    } else if (frame.type === 'interaction') {
      status.pendingInteraction = frame.status === 'pending' ? frame.kind : 'none'
    }
  }

  function handleGlobalFrame(frame, source = '') {
    if (!frame) return
    const sameKernel = !source || source === kernelSource.value
    if (frame.type === 'models.changed') {
      if (sameKernel) loadModels().catch(() => {})
      return
    }
    if (frame.type === 'session' && frame.session?.id) {
      const sessionIdValue = String(frame.session.id || '')
      if (frame.change === 'deleted') {
        delete sessionStatus[sessionIdValue]
        sessionProjectCache.delete(sessionIdValue)
        if (sameKernel) {
          resolveRunningProjects().catch(() => {})
          emit('session.changed', frame)
        }
        return
      }
      mergeSessionStatus(frame.session)
      const updatedAt = Date.parse(frame.session.updated_at || '')
      const fresh = Number.isFinite(updatedAt) && updatedAt >= bootedAt - 5000 && Date.now() - updatedAt < 5 * 60 * 1000
      if (frame.turn_ended) {
        const outcome = String(frame.outcome || frame.session.last_turn_outcome || '')
        const key = `turn:${frame.turn_id || sessionIdValue}`
        if (outcome === 'completed') markProjectCompletion(sessionIdValue, key)
        else if (outcome === 'failed') markProjectFailure(sessionIdValue, key)
        if (sameKernel && sessionIdValue === String(sessionId.value || '') && frame.session.activity !== 'turn') {
          if (state.agent?.status === 'running') state.agent = { ...state.agent, status: 'idle' }
          refreshPrompts().catch(() => {})
        }
      } else if (sameKernel && source !== 'opencode' && fresh && frame.change === 'updated' && frame.session.last_turn_outcome === 'completed' && frame.session.activity !== 'turn') {
        markProjectCompletion(sessionIdValue, `session:${sessionIdValue}:${frame.session.updated_at || frame.session.last_turn_outcome}`)
      }
      if (sameKernel) emit('session.changed', frame)
      return
    }
    if (sameKernel) updateStatusFromFrame(frame)
  }

  async function refreshSessionStatuses() {
    if (!api) return {}
    const items = await api.sessions()
    for (const item of items) mergeSessionStatus(item)
    return items
  }

  async function startGlobal() {
    if (!api) return false
    if (!globalOff) {
      globalOff = api.onEvent(payload => {
        if (payload?.sessionId) return
        handleGlobalFrame(payload?.frame, payload?.source || '')
      })
    }
    if (globalStarted) return true
    globalStarted = true
    try {
      await api.connect()
      if (globalRetryTimer) { clearTimeout(globalRetryTimer); globalRetryTimer = null }
      refreshSessionStatuses().catch(() => {})
      return true
    } catch {
      globalStarted = false
      if (!globalRetryTimer) {
        globalRetryTimer = setTimeout(() => {
          globalRetryTimer = null
          startGlobal().catch(() => {})
        }, 15000)
      }
      return false
    }
  }

  function statusFor(apiId) {
    return sessionStatus[String(apiId || '')] || null
  }

  async function deleteSession(apiId) {
    if (!api) throw new Error('Kimi 集成不可用')
    const id = String(apiId || '')
    if (!id) throw new Error('缺少会话 id')
    await api.deleteSession(id)
    delete sessionStatus[id]
    if (side.sessionId === id) resetSideForSession()
    if (sessionId.value === id) await closeSession()
    return true
  }

  function setKernelMode(_mode) {
    kernelMode.value = 'opencode'
    return 'opencode'
  }

  async function refreshStatus(force = false) {
    if (!api) return null
    const mode = kernelMode.value
    const serial = ++statusSerial
    statusLoading.value = true
    try {
      const next = await api.status(force)
      if (serial !== statusSerial || kernelMode.value !== mode) return next
      status.value = next
      if (status.value?.authenticated) {
        error.value = ''
        errorNotice.value = null
        if (!modelsLoaded) loadModels().catch(() => {})
        startGlobal().catch(() => {})
      }
      return status.value
    } catch (failure) {
      if (serial !== statusSerial || kernelMode.value !== mode) return status.value
      status.value = { connected: false, authenticated: false, error: errorMessage(failure) }
      return status.value
    } finally {
      if (serial === statusSerial) statusLoading.value = false
    }
  }

  function startStatusPolling() {
    stopStatusPolling()
    refreshStatus()
    timer = setInterval(() => refreshStatus(), STATUS_INTERVAL)
  }

  function stopStatusPolling() {
    if (timer) { clearInterval(timer); timer = null }
  }

  async function loadModels() {
    if (!api) return []
    const mode = kernelMode.value
    const serial = ++modelsSerial
    const [items, providers, fallback] = await Promise.all([
      api.models(),
      api.providers ? api.providers().catch(() => []) : Promise.resolve([]),
      api.defaultModel ? api.defaultModel().catch(() => null) : Promise.resolve(null)
    ])
    if (serial !== modelsSerial || kernelMode.value !== mode) return models.value
    const names = new Map((providers || []).map(provider => [String(provider.id || ''), String(provider.display_name || provider.id || '')]))
    models.value = (items || []).map(model => ({ ...model, provider_name: names.get(String(model.provider || '')) || String(model.provider || '') }))
    kernelDefault.value = fallback && fallback.model ? fallback : null
    modelsLoaded = true
    return models.value
  }

  async function loadKernelDefault() {
    if (!api?.defaultModel) return null
    const mode = kernelMode.value
    try {
      const row = await api.defaultModel()
      if (kernelMode.value !== mode) return kernelDefault.value
      kernelDefault.value = row && row.model ? row : null
    } catch {
      if (kernelMode.value === mode) kernelDefault.value = null
    }
    return kernelDefault.value
  }

  async function ensureWorkspace(root) {
    if (!api || !root) return ''
    const workspace = await api.ensureWorkspace(root)
    workspaceId.value = workspace?.id || ''
    return workspaceId.value
  }

  async function loadSkills(id = sessionId.value) {
    if (!api) return []
    const mode = kernelMode.value
    const target = String(id || '')
    const workspace = workspaceId.value
    const stillCurrent = () => kernelMode.value === mode && (target ? sessionId.value === target : workspaceId.value === workspace)
    try {
      let next = []
      if (target) next = await api.skills(target)
      else if (workspace) next = await api.workspaceSkills(workspace)
      else if (mode === 'opencode') next = await api.skills('')
      if (!stillCurrent()) return skills.value
      skills.value = Array.isArray(next) ? next : []
    } catch {
      if (stillCurrent()) skills.value = []
    }
    return skills.value
  }

  function resetSessionState(options = {}) {
    clearDeltas()
    clearCollapsedDeltas('main')
    state.turns = []
    state.agent = null
    state.context = null
    state.goal = null
    state.todo = []
    state.tasks = []
    state.interactions = []
    state.notices = []
    state.sessionEvent = null
    state.error = ''
    seeded.value = false
    hasOlderTurns.value = false
    streaming.value = false
    prompts.value = { active: null, queued: [] }
    if (!options.keepPending) pending.value = []
    error.value = ''
    errorNotice.value = null
  }

  function resetSideForSession() {
    sideSerial += 1
    clearCollapsedDeltas('side')
    const kept = deltaQueue.filter(entry => entry.scope !== 'side')
    deltaQueue = kept
    if (!kept.length && deltaTimer) { clearTimeout(deltaTimer); deltaTimer = null }
    side.open = false
    side.sessionId = ''
    side.agentId = ''
    side.pending = ''
    side.pendingId = ''
    side.sending = false
    side.error = ''
    sideState.turns = []
    sideState.agent = null
    sideState.context = null
    sideState.goal = null
    sideState.todo = []
    sideState.tasks = []
    sideState.interactions = []
    sideState.notices = []
    sideState.sessionEvent = null
    sideState.error = ''
    ignoreMainTurns = false
  }

  function hideSide() {
    side.open = false
    side.pending = ''
    side.pendingId = ''
    side.error = ''
    ignoreMainTurns = false
    collapsedDeltas.clearOpen('side')
  }

  async function attachSideAgent(target, agentId) {
    const serial = ++sideSerial
    const sameAttachment = () => serial === sideSerial && side.sessionId === target && side.agentId === agentId
    side.sessionId = target
    side.agentId = agentId
    side.open = true
    ignoreMainTurns = true
    ensureSideListener()
    await api.subscribe(target, ['main', agentId])
    if (!sameAttachment()) return false
    const data = await api.turns(target, { agentId, pageSize: 10 }).catch(() => null)
    if (!sameAttachment()) return false
    if (data?.turns) sideState.turns = mergeLiveTurns(sideState.turns, data.turns)
    const interactions = await api.interactions(target).catch(() => [])
    if (!sameAttachment()) return false
    sideState.interactions = (interactions || []).filter(item => item.agent_id === agentId)
    return true
  }

  async function startSideChat() {
    if (!api) throw new Error('Kimi 集成不可用')
    if (sideVisible.value) return true
    if (side.agentId && side.sessionId && side.sessionId === sessionId.value) {
      try {
        return await attachSideAgent(side.sessionId, side.agentId)
      } catch (failure) {
        side.error = errorMessage(failure)
      }
    }
    if (!sessionId.value) throw new Error('先打开一条 Kimi 对话')
    const target = sessionId.value
    side.error = ''
    const stored = sideAgents[target]
    if (stored) {
      resetSideForSession()
      try {
        return await attachSideAgent(target, stored)
      } catch {
        forgetSideAgent(target)
      }
    }
    try {
      resetSideForSession()
      const result = await api.startSideChat(target)
      const agentId = String(result?.agent_id || '')
      if (!agentId) throw new Error('Kimi 没有返回侧边会话')
      rememberSideAgent(target, agentId)
      return await attachSideAgent(target, agentId)
    } catch (failure) {
      side.error = errorMessage(failure)
      resetSideForSession()
      throw failure
    }
  }

  async function switchSideChat(agentId) {
    const target = side.sessionId === sessionId.value ? side.sessionId : sessionId.value
    if (!api || !target) throw new Error('先打开一条 Kimi 对话')
    const nextAgent = String(agentId || '')
    if (!nextAgent) return false
    if (sideVisible.value && side.agentId === nextAgent) return true
    resetSideForSession()
    rememberSideAgent(target, nextAgent)
    try {
      return await attachSideAgent(target, nextAgent)
    } catch (failure) {
      side.error = errorMessage(failure)
      resetSideForSession()
      throw failure
    }
  }

  async function startNewSideChat() {
    if (!api) throw new Error('Kimi 集成不可用')
    if (!sessionId.value) throw new Error('先打开一条 Kimi 对话')
    const target = sessionId.value
    side.error = ''
    resetSideForSession()
    try {
      const result = await api.startSideChat(target)
      const agentId = String(result?.agent_id || '')
      if (!agentId) throw new Error('Kimi 没有返回侧边会话')
      rememberSideAgent(target, agentId)
      return await attachSideAgent(target, agentId)
    } catch (failure) {
      side.error = errorMessage(failure)
      resetSideForSession()
      throw failure
    }
  }

  async function sendSide(text) {
    const value = String(text || '').trim()
    const target = sessionId.value || side.sessionId
    const agentId = String(side.agentId || '')
    if (!api || !target || !agentId || !value) return null
    const promptId = randomPromptId()
    side.sending = true
    side.pending = value
    side.pendingId = promptId
    side.error = ''
    try {
      const result = await api.submitPrompt(target, {
        content: [{ type: 'text', text: value }],
        agentId,
        promptId,
        model: side.model || undefined,
        thinking: side.thinking || undefined
      })
      labelSideAgent(target, agentId, value.slice(0, 60))
      return result
    } catch (failure) {
      if (side.sessionId === target && side.agentId === agentId) {
        side.error = errorMessage(failure)
        side.pending = ''
        side.pendingId = ''
      }
      throw failure
    } finally {
      side.sending = false
    }
  }

  function setSideModel(model) {
    side.model = String(model || '')
  }

  function setSideThinking(thinking) {
    side.thinking = String(thinking || '')
  }

  function sideModelLabel() {
    const id = side.model || sideState.agent?.model || ''
    if (!id) return '跟随会话'
    const model = models.value.find(item => item.model === id)
    return model?.display_name || id
  }

  async function stopSide() {
    const target = sessionId.value || side.sessionId
    if (!api || !target || !side.agentId) return false
    await api.cancel(target, side.agentId)
    side.sending = false
    if (side.sessionId === target && side.agentId) {
      if (sideState.agent?.status === 'running') sideState.agent = { ...sideState.agent, status: 'idle' }
      const lastTurn = sideState.turns[sideState.turns.length - 1]
      if (lastTurn?.status === 'running') {
        lastTurn.status = 'ended'
        lastTurn.outcome = lastTurn.outcome || 'interrupted'
        lastTurn.ended_at = lastTurn.ended_at || Date.now()
      }
    }
    return true
  }

  function closeSide() {
    hideSide()
  }

  async function closeSession(options = {}) {
    const previous = sessionId.value
    if (options.expectedSessionId !== undefined && previous !== options.expectedSessionId) return
    if (!options.fromOpen) openSerial += 1
    clearDeltas()
    if (previous && side.agentId && side.sessionId === previous) rememberSideAgent(previous, side.agentId)
    if (previous && !compactRestores.has(previous)) clearCompactionLocal(previous)
    const keepSide = Boolean(side.agentId && side.sessionId === previous)
    subscribeSerial += 1
    if (offEvent) { offEvent(); offEvent = null }
    sessionId.value = ''
    subscribed.value = false
    hasHistory.value = false
    resetSessionState(options)
    ignoreMainTurns = false
    if (api && previous) {
      if (keepSide) api.subscribe(previous, ['main', side.agentId]).catch(() => {})
      else api.unsubscribe(previous).catch(() => {})
    }
    await stopDraftSession()
  }

  async function openSession(id, options = {}) {
    if (!api) throw new Error('Kimi 集成不可用')
    const target = String(id || '')
    if (!target) return
    if (sessionId.value === target && subscribed.value) return
    const request = ++openSerial
    clearDeltas()
    await closeSession({ ...options, fromOpen: true })
    if (request !== openSerial) return
    sessionId.value = target
    hasHistory.value = Boolean(options.hasHistory)
    const serial = ++subscribeSerial
    const source = kernelSource.value
    offEvent = api.onEvent(payload => {
      if (serial !== subscribeSerial) return
      if (payload?.source && payload.source !== source) return
      if (!payload?.sessionId || payload.sessionId !== target) return
      handleFrame(payload?.frame)
    })
    try {
      const agents = side.sessionId === target && side.agentId ? ['main', side.agentId] : ['main']
      try {
        await api.subscribe(target, agents)
      } catch (failure) {
        await new Promise(resolve => setTimeout(resolve, 1200))
        if (serial !== subscribeSerial || request !== openSerial) return
        await api.subscribe(target, agents)
      }
      if (serial !== subscribeSerial || request !== openSerial) return
      subscribed.value = true
      error.value = ''
      errorNotice.value = null
      api.getSession(target).then(session => mergeSessionStatus(session)).catch(() => {})
      refreshInteractions().catch(() => {})
      await Promise.allSettled([refreshPrompts(), loadSkills(target)])
    } catch (failure) {
      if (serial === subscribeSerial) {
        error.value = errorMessage(failure)
        subscribed.value = false
      }
      throw failure
    }
  }

  function clearTransient() {
    collapsedDeltas.clearBuffers('main')
    state.turns = []
    pending.value = []
    seeded.value = false
    hasOlderTurns.value = false
  }

  async function seedTurns(options = {}) {
    if (!api || !sessionId.value) return []
    const target = sessionId.value
    const requested = Math.max(1, Number(options.pageSize) || 10)
    const data = await api.turns(target, { agentId: 'main', pageSize: requested, ...(Number.isInteger(options.beforeOrdinal) ? { beforeOrdinal: options.beforeOrdinal } : {}) })
    if (sessionId.value !== target) return []
    const incoming = Array.isArray(data?.turns) ? data.turns : []
    state.turns = orderTurns(mergeLiveTurns(state.turns, incoming))
    seeded.value = true
    hasOlderTurns.value = incoming.length >= requested
    return incoming
  }

  async function loadOlderTurns(step = 20) {
    if (!api || !sessionId.value) return { added: 0, hasMore: false }
    const target = sessionId.value
    const previous = Array.isArray(state.turns) ? state.turns.length : 0
    const size = Math.min(100, Math.max(previous + Math.max(1, Number(step) || 20), 12))
    const data = await api.turns(target, { agentId: 'main', pageSize: size })
    if (sessionId.value !== target) return { added: 0, hasMore: hasOlderTurns.value }
    const incoming = Array.isArray(data?.turns) ? data.turns : []
    state.turns = orderTurns(mergeLiveTurns(state.turns, incoming))
    const added = (state.turns || []).length - previous
    hasOlderTurns.value = added > 0 && incoming.length >= size
    return { added, hasMore: hasOlderTurns.value }
  }

  async function refreshPrompts() {
    const target = sessionId.value
    if (!api || !target) return prompts.value
    try {
      const next = await api.prompts(target)
      if (sessionId.value === target) prompts.value = next
    } catch { /* keep previous */ }
    return prompts.value
  }

  async function refreshInteractions() {
    if (!api || !sessionId.value) return []
    const target = sessionId.value
    const items = await api.interactions(target)
    if (sessionId.value !== target) return state.interactions
    const list = Array.isArray(items) ? items : []
    state.interactions = list.filter(item => !item?.agent_id || item.agent_id === 'main')
    const status = sessionStatus[target] || (sessionStatus[target] = { id: target, pendingInteraction: 'none' })
    const kinds = new Set(state.interactions.map(item => item?.kind))
    status.pendingInteraction = kinds.has('question') ? 'question' : kinds.has('approval') ? 'approval' : 'none'
    return state.interactions
  }

  async function watchTask(taskId, agentId = 'main') {
    if (!api || !sessionId.value) return false
    const id = String(taskId || '')
    if (!id) return false
    taskOutput[id] = { text: '', offset: 0 }
    await api.taskCommand('task.watch', { sessionId: sessionId.value, agentId, taskId: id, tailBytes: 65536 })
    return true
  }

  async function unwatchTask(taskId, agentId = 'main') {
    if (!api || !sessionId.value) return false
    try {
      await api.taskCommand('task.unwatch', { sessionId: sessionId.value, agentId, taskId: String(taskId || '') })
    } catch { /* watch already gone */ }
    return true
  }

  async function stopTask(taskId, agentId = 'main') {
    if (!api || !sessionId.value) return false
    await api.taskCommand('task.stop', { sessionId: sessionId.value, agentId, taskId: String(taskId || '') })
    return true
  }

  function draftAgentConfig() {
    const config = {}
    if (draft.model) config.model = draft.model
    if (draft.thinking) config.thinking = draft.thinking
    if (draft.permissionMode) config.permission_mode = draft.permissionMode
    if (kernelMode.value === 'kimi') {
      if (draft.planMode) config.plan_mode = true
      if (draft.swarmMode) config.swarm_mode = true
    }
    return config
  }

  async function startDraft(options = {}) {
    await closeSession()
    await stopDraftSession()
    draft.active = true
    draft.cwd = String(options.cwd || options.roots?.[0] || '')
    draft.roots = Array.isArray(options.roots) ? options.roots : []
    draft.title = ''
    draft.model = options.model !== undefined ? String(options.model || '') : (defaultModels[kernelMode.value] || '')
    draft.thinking = options.thinking !== undefined ? String(options.thinking || '') : defaultThinkingFor(kernelMode.value, draft.model)
    draft.permissionMode = options.permissionMode || defaultPermission.value
    draft.planMode = Boolean(options.planMode)
    draft.swarmMode = Boolean(options.swarmMode)
    draft.owner = String(options.owner || '')
    workspaceId.value = ''
    skills.value = []
    if (draft.cwd && api) {
      try {
        await ensureWorkspace(draft.cwd)
        await loadSkills('')
      } catch { /* skills stay empty for draft */ }
    }
  }

  async function stopDraftSession() {
    draft.active = false
    draft.cwd = ''
    draft.roots = []
    draft.title = ''
    draft.owner = ''
  }

  async function createSessionFromDraft() {
    if (!api) throw new Error('Kimi 集成不可用')
    if (!draft.cwd) throw new Error('请先选择项目目录')
    const config = draftAgentConfig()
    const session = await api.createSession({ cwd: draft.cwd, workspaceId: workspaceId.value || undefined, title: draft.title || undefined, agentConfig: config })
    if (!session?.id) throw new Error('Kimi 没有返回新会话')
    const owner = draft.owner
    draft.active = false
    await openSession(session.id, { keepPending: true, hasHistory: false })
    draft.owner = owner
    await loadSkills(session.id)
    return session
  }

  function attachmentPart(attachment) {
    if (!attachment?.fileId) return null
    if (attachment.kind === 'image' || attachment.kind === 'video') {
      return { type: attachment.kind, source: { kind: 'file', file_id: attachment.fileId } }
    }
    return { type: 'file', file_id: attachment.fileId, name: attachment.name, media_type: attachment.mediaType, size: attachment.size }
  }

  function contentParts(text) {
    const content = []
    if (String(text || '').trim()) content.push({ type: 'text', text: String(text).trim() })
    for (const attachment of attachments.value) {
      const part = attachmentPart(attachment)
      if (part) content.push(part)
    }
    return content
  }

  function isTimeoutFailure(failure) {
    return /超时|timeout|abort/i.test(errorMessage(failure))
  }

  function promptVisible(promptId) {
    const activeId = String(prompts.value?.active?.prompt_id || '')
    if (activeId && activeId === String(promptId)) return true
    return (prompts.value?.queued || []).some(item => String(item?.prompt_id || '') === String(promptId))
  }

  async function waitForDeliveredPrompt(beforeKeys, options, grace = 2600) {
    const delivered = () => promptVisible(options.promptId) || findDeliveredPrompt(state.turns, beforeKeys, options)
    if (delivered()) return true
    const until = Date.now() + grace
    while (Date.now() < until) {
      await new Promise(resolve => setTimeout(resolve, 140))
      if (delivered()) return true
    }
    return false
  }

  async function send(input = {}) {
    if (!api) throw new Error('Kimi 集成不可用')
    error.value = ''
    errorNotice.value = null
    const content = contentParts(input.text)
    const skillName = String(input.skill?.name || '').trim()
    if (!content.length && !skillName) return null
    const wanted = String(input.sessionId || '')
    if (!draft.active && wanted) {
      if (wanted !== sessionId.value) await openSession(wanted, { hasHistory: true })
      if (wanted !== sessionId.value) throw new Error('对话正在切换，请稍后重试')
    }
    if (!draft.active && !sessionId.value) throw new Error('没有可发送的会话')
    const skillsPayload = Array.isArray(input.skills) && input.skills.length ? input.skills : undefined
    const promptId = randomPromptId()
    const pendingSkills = skillName
      ? [{ id: skillName, name: skillName }]
      : (Array.isArray(input.skills) ? input.skills.map(skill => {
        const name = String(typeof skill === 'string' ? skill : skill?.name || skill?.id || '').trim()
        return name ? { id: name, name } : null
      }).filter(Boolean) : [])
    const pendingItem = {
      id: promptId,
      text: String(skillName ? (input.skill?.args || '') : (input.text || '')).trim(),
      at: Date.now(),
      attachments: attachments.value.map(item => ({ name: item.name, kind: item.kind, fileId: item.fileId, mediaType: item.mediaType })),
      skills: pendingSkills,
      steer: Boolean(input.steer),
      steerPhase: input.steer ? 'sending' : '',
      status: 'submitting'
    }
    pending.value.push(pendingItem)
    let target = sessionId.value
    const created = draft.active
    let beforeKeys = new Set()
    let previousStatus = null
    try {
      if (created) {
        const session = await createSessionFromDraft()
        target = session.id
      }
      previousStatus = sessionStatus[target] ? { ...sessionStatus[target] } : null
      pendingItem.sessionId = target
      mergeSessionStatus({ id: target, activity: 'turn' })
      beforeKeys = collectUserMessageKeys(state.turns)
      const profileOverride = promptProfileOverride(target)
      const result = skillName
        ? await api.activateSkill(target, { name: skillName, args: input.skill?.args || '', attachments: content.filter(part => part.type !== 'text') })
        : input.steer && !created
          ? await api.steerPrompt(target, { content, skills: skillsPayload, ...profileOverride })
          : await api.submitPrompt(target, { content, skills: skillsPayload, promptId, ...profileOverride })
      pendingItem.promptId = result?.prompt_id || promptId
      if (pendingItem.steer) pendingItem.steerPhase = 'accepted'
      pendingItem.status = result?.status === 'queued' ? 'queued' : 'submitted'
      if (sessionId.value === target) {
        attachments.value = []
        await refreshPrompts()
      }
      return { sessionId: target, promptId: result?.prompt_id || promptId, userMessageId: result?.user_message_id || '', created, status: result?.status || '', skill: Boolean(skillName) }
    } catch (failure) {
      if (isTimeoutFailure(failure)) {
        const delivered = await waitForDeliveredPrompt(beforeKeys, {
          text: pendingItem.text,
          promptId: pendingItem.promptId || promptId,
          allowAny: !pendingItem.text || Boolean(skillName || pendingItem.attachments.length)
        })
        if (delivered) {
          pending.value = pending.value.filter(item => item.id !== promptId)
          pendingItem.promptId = pendingItem.promptId || promptId
          if (sessionId.value === target) {
            attachments.value = []
            refreshPrompts().catch(() => {})
          }
          return { sessionId: target, promptId: pendingItem.promptId || promptId, userMessageId: '', created, status: 'submitted', skill: Boolean(skillName), reconciled: true }
        }
      }
      pending.value = pending.value.filter(item => item.id !== promptId)
      if (target) {
        if (previousStatus) sessionStatus[target] = previousStatus
        else if (sessionStatus[target]) sessionStatus[target].activity = 'idle'
      }
      if (created && target) {
        failure.createdSessionId = target
        failure.created = true
      }
      throw failure
    }
  }

  function reconcilePending(target) {
    const id = String(target || sessionId.value || '')
    if (!id) return
    const activeId = String(prompts.value?.active?.prompt_id || '')
    const live = new Set([activeId, ...(prompts.value?.queued || []).map(item => String(item?.prompt_id || ''))].filter(Boolean))
    pending.value = pending.value.filter(item => {
      if (!item.sessionId || item.sessionId !== id) return true
      if (item.status === 'submitting') return true
      const promptId = String(item.promptId || item.id || '')
      return promptId ? live.has(promptId) : false
    })
  }

  async function abort(promptId = '') {
    if (!api || !sessionId.value) return false
    const target = sessionId.value
    const id = promptId || prompts.value.active?.prompt_id
    if (!id) return false
    await api.abortPrompt(target, id)
    if (sessionId.value === target) {
      await refreshPrompts()
      reconcilePending(target)
    }
    return true
  }

  async function cancel() {
    if (!api || !sessionId.value) return false
    const target = sessionId.value
    await api.cancel(target)
    if (sessionId.value === target) {
      await refreshPrompts()
      reconcilePending(target)
    }
    return true
  }

  async function continueTurn(expected = '') {
    if (!api) throw new Error('Kimi 集成不可用')
    const wanted = String(expected || '')
    if (wanted && wanted !== sessionId.value) await openSession(wanted, { hasHistory: true })
    const target = sessionId.value
    if (!target) throw new Error('先打开一条 Kimi 对话')
    mergeSessionStatus({ id: target, activity: 'turn' })
    try {
      const result = await api.continueTurn(target)
      if (sessionId.value === target) await refreshPrompts()
      return result
    } catch (failure) {
      if (sessionStatus[target]) sessionStatus[target].activity = 'idle'
      throw failure
    }
  }

  async function steer(promptId) {
    if (!api || !sessionId.value || !promptId) return false
    await api.steerPrompts(sessionId.value, [promptId])
    await refreshPrompts()
    return true
  }

  async function resolveInteraction(interactionId, body) {
    if (!api || !sessionId.value) return false
    const target = sessionId.value
    const sideTarget = side.sessionId === target && side.agentId ? side.agentId : ''
    await api.resolveInteraction(target, interactionId, body)
    if (sessionId.value === target) await refreshInteractions()
    if (sideTarget && side.sessionId === target && side.agentId === sideTarget) {
      const items = await api.interactions(target).catch(() => null)
      if (items && side.sessionId === target && side.agentId === sideTarget) {
        sideState.interactions = (items || []).filter(item => item.agent_id === sideTarget)
      }
    }
    return true
  }

  async function fork(id, title) {
    if (!api) throw new Error('Kimi 集成不可用')
    return api.forkSession(id, title ? { title } : {})
  }

  async function compact() {
    if (!api || !sessionId.value) throw new Error('没有可压缩的会话')
    autoCompactLastAt = Date.now()
    autoCompactArmed = false
    return runCompaction(sessionId.value)
  }

  async function undo(turnId = '') {
    if (!api || !sessionId.value) throw new Error('没有可撤销的会话')
    const target = sessionId.value
    let targetTurn = String(turnId || '')
    let candidate = null
    if (!targetTurn) {
      const data = await api.turns(target, { agentId: 'main', pageSize: 5 }).catch(() => null)
      const turns = Array.isArray(data?.turns) ? data.turns : []
      candidate = [...turns].reverse().find(turn => turn && turn.status !== 'running' && (turn.items || []).some(item => item.type === 'user_message')) || null
      targetTurn = String(candidate?.turn_id || '')
    } else {
      candidate = (state.turns || []).find(turn => String(turn?.turn_id || '') === targetTurn) || null
    }
    if (!targetTurn) throw new Error('没有可撤回的回合')
    // Like Kimi Code's undo: the withdrawn user text goes back to the composer.
    const restoredText = withdrawnUserText(candidate)
    const result = await api.undo(target, { turnId: targetTurn, agentId: 'main' })
    const removed = new Set(((result && result.removed_turn_ids) || [targetTurn]).map(String))
    state.turns = state.turns.filter(turn => !removed.has(String(turn.turn_id)))
    refreshPrompts().catch(() => {})
    return { ...(result && typeof result === 'object' ? result : {}), restoredText }
  }

  async function generateTitle() {
    if (!api || !sessionId.value) throw new Error('没有可生成标题的会话')
    return api.generateTitle(sessionId.value)
  }

  async function updateMode(patch = {}) {
    if (kernelMode.value !== 'kimi') {
      const { plan_mode, swarm_mode, ...rest } = patch || {}
      patch = rest
    }
    if (draft.active) {
      if (patch.model !== undefined) draft.model = patch.model
      if (patch.thinking !== undefined) draft.thinking = patch.thinking
      if (patch.permission_mode !== undefined) draft.permissionMode = patch.permission_mode
      if (patch.plan_mode !== undefined) draft.planMode = Boolean(patch.plan_mode)
      if (patch.swarm_mode !== undefined) draft.swarmMode = Boolean(patch.swarm_mode)
      return null
    }
    if (!api || !sessionId.value) throw new Error('没有可更新的会话')
    const target = sessionId.value
    if (patch.model !== undefined || patch.thinking !== undefined) cancelCompactionRestore(target)
    if (patch.thinking === '') delete patch.thinking
    const result = await api.updateProfile(target, { agentConfig: patch })
    if (sessionId.value !== target) return result
    if (result?.agent && typeof result.agent === 'object') {
      applyKimiFrame(state, { type: 'agent', ...result.agent, session_id: target })
    }
    const agent = { ...(state.agent || {}) }
    if (!result?.agent) {
      if (patch.model !== undefined) {
        agent.model = String(patch.model)
        if (patch.thinking === undefined) agent.thinking = ''
      }
      if (patch.thinking !== undefined) agent.thinking = String(patch.thinking)
      if (patch.permission_mode !== undefined) agent.permission_mode = String(patch.permission_mode)
      if (patch.plan_mode !== undefined) agent.plan_mode = Boolean(patch.plan_mode)
      if (patch.swarm_mode !== undefined) agent.swarm_mode = Boolean(patch.swarm_mode)
    } else if (patch.model !== undefined && patch.thinking === undefined && result.agent.thinking === undefined) {
      agent.thinking = ''
    }
    state.agent = agent
    return result
  }

  async function addAttachment(input = {}) {
    if (!api) throw new Error('Kimi 集成不可用')
    const uploaded = await api.uploadFile(input)
    if (!uploaded?.id) throw new Error('附件上传失败')
    const attachment = {
      fileId: uploaded.id,
      name: uploaded.name || input.name || '附件',
      mediaType: uploaded.media_type || input.mediaType || '',
      size: Number(uploaded.size) || 0,
      kind: kindOf(uploaded.media_type, uploaded.name),
      previewUrl: input.previewUrl || ''
    }
    attachments.value = [...attachments.value, attachment]
    return attachment
  }

  function removeAttachment(index) {
    attachments.value = attachments.value.filter((_, current) => current !== index)
  }

  function clearAttachments() {
    attachments.value = []
  }

  async function mediaUrl(fileId, name, session = sessionId.value) {
    if (!api || !fileId) return ''
    const key = `${session || ''}:${fileId}`
    if (mediaUrls[key]) return mediaUrls[key]
    const result = await api.cacheFile({ fileId, name, sessionId: session || undefined })
    mediaUrls[key] = result?.url || ''
    return mediaUrls[key]
  }

  function mediaUrlFor(fileId, name, session = sessionId.value) {
    return mediaUrls[`${session || ''}:${fileId}`] || ''
  }

  const draftKey = key => `bong:kimi:draft:${key}`
  function saveDraft(key, payload) {
    try { localStorage.setItem(draftKey(key), JSON.stringify(payload)) } catch { /* storage can be disabled */ }
  }
  function loadDraft(key) {
    try {
      const value = localStorage.getItem(draftKey(key))
      return value ? JSON.parse(value) : null
    } catch { return null }
  }
  function dropDraft(key) {
    try { localStorage.removeItem(draftKey(key)) } catch { /* ignore */ }
  }

  function pushHistory(text) {
    const value = String(text || '').trim()
    if (!value) return
    try {
      const key = 'bong:kimi:history'
      const rows = JSON.parse(localStorage.getItem(key) || '[]')
      const next = [value, ...(Array.isArray(rows) ? rows.filter(item => item !== value) : [])].slice(0, 40)
      localStorage.setItem(key, JSON.stringify(next))
    } catch { /* ignore */ }
  }
  function history() {
    try {
      const rows = JSON.parse(localStorage.getItem('bong:kimi:history') || '[]')
      return Array.isArray(rows) ? rows : []
    } catch { return [] }
  }

  function dispose() {
    stopStatusPolling()
    if (globalRetryTimer) { clearTimeout(globalRetryTimer); globalRetryTimer = null }
    closeSession().catch(() => {})
    listeners.clear()
  }

  return {
    api,
    kernelMode,
    kernelLabel,
    kernelSource,
    setKernelMode,
    status,
    statusLoading,
    models,
    kernelDefault,
    loadKernelDefault,
    skills,
    workspaceId,
    sessionId,
    subscribed,
    seeded,
    hasOlderTurns,
    hasHistory,
    streaming,
    error,
    errorNotice,
    prompts,
    pending,
    attachments,
    sessionStatus,
    projectAlerts,
    failureProjects,
    runningProjects,
    runningSessions,
    rememberSessionProject,
    refreshRunningProjects,
    state,
    side,
    sideState,
    draft,
    messages,
    sideMessages,
    agent,
    interactionList,
    canWrite,
    busy,
    compacting,
    sideBusy,
    sideVisible,
    contextRatio,
    autoCompactThreshold,
    autoCompacting,
    setAutoCompactThreshold,
    compactModel,
    setCompactModel,
    defaultModels,
    setDefaultModel,
    setDefaultThinking,
    defaultPermission,
    setDefaultPermission,
    backgroundTasks,
    available,
    onFrame,
    startStatusPolling,
    stopStatusPolling,
    refreshStatus,
    startGlobal,
    refreshSessionStatuses,
    statusFor,
    deleteSession,
    clearProjectAlert,
    setChatVisible: value => { chatVisible.value = Boolean(value) },
    loadModels,
    ensureWorkspace,
    loadSkills,
    openSession,
    closeSession,
    setGroupOpen,
    clearGroupOpen,
    clearTransient,
    seedTurns,
    loadOlderTurns,
    refreshPrompts,
    refreshInteractions,
    watchTask,
    unwatchTask,
    stopTask,
    taskOutput,
    startDraft,
    stopDraftSession,
    send,
    abort,
    cancel,
    continueTurn,
    steer,
    resolveInteraction,
    fork,
    compact,
    undo,
    generateTitle,
    startSideChat,
    startNewSideChat,
    switchSideChat,
    sideHistoryFor,
    labelSideAgent,
    deleteSideAgent,
    sendSide,
    stopSide,
    hideSide,
    closeSide,
    setSideModel,
    setSideThinking,
    sideModelLabel,
    updateMode,
    addAttachment,
    removeAttachment,
    clearAttachments,
    mediaUrl,
    mediaUrlFor,
    saveDraft,
    loadDraft,
    dropDraft,
    pushHistory,
    history,
    dispose
  }
})
