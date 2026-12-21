function timeOf(value) {
  if (value == null || value === '') return null
  const numeric = Number(value)
  if (Number.isFinite(numeric) && numeric > 0) return numeric
  const parsed = Date.parse(String(value))
  return Number.isFinite(parsed) ? parsed : null
}

function textOf(value) {
  return typeof value === 'string' ? value : ''
}

function toolStatus(item) {
  if (item.status !== 'ended') return 'running'
  const outcome = String(item.outcome || '')
  if (outcome === 'failed' || outcome === 'error' || outcome === 'interrupted') return 'error'
  return 'done'
}

function durationOf(item) {
  const started = timeOf(item.started_at)
  const ended = timeOf(item.ended_at)
  if (started && ended && ended >= started) return ended - started
  return Number(item.duration_ms) || 0
}

function attachmentOf(entry) {
  if (!entry || typeof entry !== 'object') return null
  return {
    name: String(entry.name || '附件'),
    fileId: String(entry.file_id || entry.fileId || ''),
    kind: String(entry.kind || 'file'),
    ordinal: Number(entry.ordinal) || 0,
    mediaType: String(entry.media_type || entry.mediaType || '')
  }
}

function skillOf(entry) {
  if (typeof entry === 'string') {
    const name = entry.trim()
    return name ? { id: name, name } : null
  }
  if (!entry || typeof entry !== 'object') return null
  const id = String(entry.id || entry.name || '').trim()
  const name = String(entry.name || entry.id || '').trim()
  return id || name ? { id: id || name, name: name || id } : null
}

function hideAttachmentNames(text, attachments) {
  const value = String(text || '').trim()
  if (!value) return ''
  const files = (attachments || []).filter(attachment => attachment.kind !== 'image')
  if (!files.length) return value
  const lines = value.split(/\s+/).filter(Boolean)
  if (!lines.length) return value
  const names = new Set(files.map(attachment => String(attachment.name || '').trim()).filter(Boolean))
  return lines.every(line => names.has(line)) ? '' : value
}

function normalizePromptText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

export function collectUserMessageKeys(turns = []) {
  const keys = new Set()
  for (const turn of turns || []) {
    const turnId = String(turn?.turn_id || '')
    for (const item of turn?.items || []) {
      if (String(item?.type || '') !== 'user_message') continue
      keys.add(`${turnId}:${String(item.item_id || item.text || '')}`)
    }
  }
  return keys
}

export function findDeliveredPrompt(turns = [], beforeKeys = new Set(), options = {}) {
  const expected = normalizePromptText(options.text)
  const promptId = String(options.promptId || '')
  const allowAny = Boolean(options.allowAny)
  for (const turn of turns || []) {
    const turnId = String(turn?.turn_id || '')
    for (const item of turn?.items || []) {
      if (String(item?.type || '') !== 'user_message') continue
      const key = `${turnId}:${String(item.item_id || item.text || '')}`
      if (beforeKeys.has(key)) continue
      const ids = Array.isArray(item.prompt_ids) ? item.prompt_ids.map(String) : []
      if (promptId && ids.includes(promptId)) return true
      if (expected && normalizePromptText(item.text) === expected) return true
      if (allowAny) return true
    }
  }
  return false
}

// Text to put back into the composer after undoing a turn (Kimi Code's undo
// behaviour): the last user message of that turn, as shown in the transcript.
export function withdrawnUserText(turn) {
  if (!turn || typeof turn !== 'object') return ''
  const rows = turnsToMessages([turn])
  const user = rows.find(message => message.role === 'user' && String(message.content || '').trim())
  return user ? String(user.content || '') : ''
}

export function turnsToMessages(turns = []) {
  const messages = []
  let seq = 0
  const list = Array.isArray(turns) ? turns : []
  for (let turnIndex = 0; turnIndex < list.length; turnIndex += 1) {
    const turn = list[turnIndex]
    const turnId = String(turn?.turn_id || '')
    const ordinal = Number(turn?.ordinal ?? turn?.turn_number) || 0
    const turnMetadata = { ...(turnId ? { turnId } : {}), ...(ordinal ? { ordinal } : {}) }
    for (const item of turn?.items || []) {
      const type = String(item?.type || '')
      const step = Number(item.step_index) || 0
      if (type === 'user_message') {
        const attachments = (item.attachments || []).map(attachmentOf).filter(Boolean)
        const images = attachments.filter(attachment => attachment.kind === 'image')
        const origin = item.origin && typeof item.origin === 'object' ? item.origin : {}
        const originKind = String(origin.kind || '')
        const skillTrigger = String(origin.trigger || '')
        if ((originKind === 'skill' || originKind === 'skill_activation') && skillTrigger && skillTrigger !== 'user-slash') continue
        const originSkillName = originKind === 'skill' || originKind === 'skill_activation' ? String(origin.name || origin.skillName || '').trim() : ''
        const skillOrigin = originSkillName ? skillOf({ id: originSkillName, name: originSkillName }) : null
        const skills = (Array.isArray(item.skills) ? item.skills : []).map(skillOf).filter(Boolean)
        if (skillOrigin && !skills.some(skill => skill.name === skillOrigin.name)) skills.push(skillOrigin)
        let content = textOf(item.text)
        if (skillOrigin) content = String(origin.args ?? origin.skillArgs ?? '').trim()
        else if (attachments.some(attachment => attachment.kind !== 'image')) content = hideAttachmentNames(content, attachments)
        const promptIds = Array.isArray(item.prompt_ids) ? item.prompt_ids.map(String) : []
        const steered = item.placement === 'steer'
        messages.push({
          seq: seq++,
          role: 'user',
          content,
          created_at: timeOf(item.created_at),
          metadata: {
            ...turnMetadata,
            step,
            images,
            attachments,
            promptIds,
            steered: steered || undefined,
            steerPhase: steered ? (promptIds.length > 0 ? 'injected' : 'sending') : undefined,
            skills
          }
        })
        continue
      }
      if (type === 'assistant_message') {
        messages.push({
          seq: seq++,
          role: 'assistant',
          content: textOf(item.text),
          created_at: timeOf(item.created_at),
          metadata: { ...turnMetadata, step }
        })
        continue
      }
      if (type === 'reasoning') {
        messages.push({
          seq: seq++,
          role: 'reasoning',
          content: textOf(item.text),
          created_at: timeOf(item.started_at || item.created_at),
          metadata: { ...turnMetadata, step, durationMs: durationOf(item) }
        })
        continue
      }
      if (type === 'tool_call') {
        const input = typeof item.input === 'string' ? item.input : JSON.stringify(item.input ?? {}, null, 2)
        messages.push({
          seq: seq++,
          role: 'tool',
          tool_name: String(item.name || 'tool'),
          content: String(input || '').slice(0, 4000),
          created_at: timeOf(item.started_at || item.created_at),
          metadata: {
            ...turnMetadata,
            step,
            toolCallId: String(item.item_id || ''),
            status: toolStatus(item),
            result: textOf(item.output).slice(0, 8000),
            display: item.display || null,
            error: item.error ? String(item.error.message || item.error || '') : '',
            durationMs: durationOf(item),
            interactionId: String(item.interaction_id || ''),
            taskId: String(item.task_id || '')
          }
        })
        continue
      }
      if (type === 'notification') {
        const content = [textOf(item.title), textOf(item.body)].filter(Boolean).join('\n')
        if (content) {
          messages.push({
            seq: seq++,
            role: 'assistant',
            content,
            created_at: timeOf(item.created_at),
            metadata: { ...turnMetadata, phase: 'commentary', notificationType: String(item.notification_type || ''), severity: String(item.severity || '') }
          })
        }
        continue
      }
      if (type === 'system' && item.summary) {
        messages.push({
          seq: seq++,
          role: 'compaction',
          content: textOf(item.summary),
          created_at: timeOf(item.created_at),
          metadata: {
            ...turnMetadata,
            tokensBefore: Number(item.tokens_before) || 0,
            tokensAfter: Number(item.tokens_after) || 0,
            compactedCount: Number(item.compacted_count) || 0
          }
        })
      }
    }
    if (turn?.error && turnIndex === list.length - 1) {
      const errorCode = String(turn.error.code || '').toLowerCase()
      const errorMessage = textOf(turn.error.message)
      if (!(errorCode === 'aborted' && /^step interrupted$/i.test(errorMessage))) {
        messages.push({
          seq: seq++,
          role: 'error',
          content: errorMessage || '本轮对话失败',
          created_at: timeOf(turn.ended_at || turn.updated_at),
          metadata: {
            ...turnMetadata,
            code: String(turn.error.code || ''),
            providerCode: String(turn.error.provider_error_code || ''),
            retryable: Boolean(turn.error.retryable)
          }
        })
      }
    }
  }
  return messages
}

function upsertById(list, value, key = 'item_id') {
  const index = list.findIndex(item => item?.[key] && item[key] === value[key])
  if (index >= 0) list.splice(index, 1, { ...list[index], ...value })
  else list.push(value)
  return list
}

function turnOf(state, turnId) {
  const id = String(turnId || '')
  let turn = state.turns.find(item => item.turn_id === id)
  if (!turn) {
    turn = { turn_id: id, status: 'running', items: [] }
    state.turns.push(turn)
  }
  if (!Array.isArray(turn.items)) turn.items = []
  return turn
}

function interactionIndex(state, id) {
  return state.interactions.findIndex(item => item?.interaction_id === id)
}

export function applyKimiFrame(state, frame) {
  if (!state || !frame || !frame.type) return
  const type = frame.type
  if (type === 'turns') {
    state.turns = Array.isArray(frame.turns) ? frame.turns : []
    return
  }
  if (type === 'turns.removed') {
    const remove = new Set((frame.turn_ids || []).map(String))
    state.turns = state.turns.filter(turn => !remove.has(String(turn.turn_id)))
    return
  }
  if (type === 'turns.failed') {
    state.error = String(frame.msg || '这段对话无法加载')
    return
  }
  if (type === 'turn.started' || type === 'turn.ended') {
    const incoming = frame.turn || {}
    const turn = turnOf(state, incoming.turn_id || frame.turn_id)
    const items = turn.items
    Object.assign(turn, incoming, { items })
    return
  }
  if (type === 'item.started' || type === 'item.ended') {
    if (!frame.item) return
    const turn = turnOf(state, frame.turn_id)
    const existing = turn.items.find(entry => entry?.item_id === frame.item.item_id)
    const next = existing ? { ...existing, ...frame.item } : frame.item
    if (existing?.text && !next.text) next.text = existing.text
    upsertById(turn.items, next)
    return
  }
  if (type === 'item.updated') {
    const turn = turnOf(state, frame.turn_id)
    const item = turn.items.find(entry => entry?.item_id === frame.item_id)
    if (item && frame.set && typeof frame.set === 'object') Object.assign(item, frame.set)
    return
  }
  if (type === 'item.delta') {
    if (!frame.item_id || !frame.delta) return
    const turn = turnOf(state, frame.turn_id)
    let item = turn.items.find(entry => entry?.item_id === frame.item_id)
    if (!item) {
      item = { item_id: frame.item_id, type: frame.item_type || 'assistant_message', status: 'running' }
      turn.items.push(item)
    }
    const field = ['text', 'input_text', 'output'].includes(frame.field) ? frame.field : 'text'
    item[field] = String(item[field] || '') + String(frame.delta)
    return
  }
  if (type === 'item.removed') {
    const turn = turnOf(state, frame.turn_id)
    turn.items = turn.items.filter(item => item?.item_id !== frame.item_id)
    return
  }
  if (type === 'agent') {
    const previous = state.agent || {}
    const nextRevision = Number(frame.profile_revision)
    const previousRevision = Number(previous.profile_revision)
    if (frame.profile_revision !== undefined && frame.profile_revision !== null && Number.isFinite(nextRevision)
      && previous.profile_revision !== undefined && previous.profile_revision !== null && Number.isFinite(previousRevision)
      && nextRevision < previousRevision) {
      const { model, missing_model, thinking, permission_mode, plan_mode, swarm_mode, tower_mode, profile_revision, ...latest } = frame
      state.agent = { ...previous, ...latest }
      return
    }
    state.agent = { ...previous, ...frame }
    return
  }
  if (type === 'context') {
    state.context = { tokens: Number(frame.context_tokens) || 0, max: Number(frame.max_context_tokens) || 0 }
    return
  }
  if (type === 'goal') {
    state.goal = frame.goal || null
    return
  }
  if (type === 'todo') {
    state.todo = Array.isArray(frame.items) ? frame.items : []
    return
  }
  if (type === 'task.list') {
    state.tasks = Array.isArray(frame.tasks) ? frame.tasks : []
    return
  }
  if (type === 'task') {
    const tasks = Array.isArray(state.tasks) ? [...state.tasks] : []
    const index = tasks.findIndex(item => item?.task_id === frame.task_id)
    const next = { ...frame }
    delete next.type
    if (index >= 0) tasks.splice(index, 1, { ...tasks[index], ...next })
    else tasks.push(next)
    state.tasks = tasks
    return
  }
  if (type === 'interaction') {
    const index = interactionIndex(state, frame.interaction_id)
    if (frame.status === 'pending') {
      if (index >= 0) state.interactions.splice(index, 1, frame)
      else state.interactions.push(frame)
    } else if (index >= 0) {
      state.interactions.splice(index, 1)
    }
    return
  }
  if (type === 'notice') {
    state.notices.push({
      level: String(frame.level || 'info'),
      title: String(frame.title || ''),
      detail: String(frame.detail || ''),
      code: String(frame.code || ''),
      at: Date.now()
    })
    if (state.notices.length > 20) state.notices.splice(0, state.notices.length - 20)
    return
  }
  if (type === 'session') {
    state.sessionEvent = frame
  }
}

export function mergePolledTurns(baseTurns, incomingTurns) {
  const merged = Array.isArray(baseTurns) ? [...baseTurns] : []
  for (const turn of incomingTurns || []) {
    if (!turn?.turn_id) continue
    const index = merged.findIndex(item => item?.turn_id === turn.turn_id)
    if (index < 0) {
      merged.push(turn)
      continue
    }
    const existing = merged[index]
    if (!Array.isArray(existing.items)) existing.items = []
    const byId = new Map(existing.items.map(item => [item?.item_id, item]))
    for (const item of turn.items || []) {
      if (!item?.item_id) continue
      const previous = byId.get(item.item_id)
      if (!previous) {
        existing.items.push(item)
        byId.set(item.item_id, item)
        continue
      }
      if (!previous.text && item.text) previous.text = item.text
    }
    if (!existing.status && turn.status) existing.status = turn.status
  }
  return merged
}

export function mergeLiveTurns(baseTurns, incomingTurns) {
  const merged = Array.isArray(baseTurns) ? [...baseTurns] : []
  for (const turn of incomingTurns || []) {
    const index = merged.findIndex(item => item?.turn_id === turn?.turn_id)
    if (index >= 0) {
      const items = Array.isArray(merged[index].items) ? merged[index].items : []
      const incomingItems = Array.isArray(turn.items) ? turn.items : []
      const byId = new Map(items.map(item => [item?.item_id, item]))
      for (const item of incomingItems) {
        if (!item?.item_id) continue
        const previous = byId.get(item.item_id)
        const next = { ...(previous || {}), ...item }
        if (previous?.text && item.text && item.text.length < previous.text.length) next.text = previous.text
        byId.set(item.item_id, next)
      }
      merged[index] = { ...merged[index], ...turn, items: [...byId.values()] }
    } else {
      merged.push(turn)
    }
  }
  return merged
}
