function activitySummary(items) {
  const tools = items.filter(item => item.role === 'tool')
  const rules = [
    { match: name => ['Bash', 'exec', 'exec_command', 'shell', 'local_shell'].includes(name), label: count => `运行了 ${count} 条命令` },
    { match: name => ['Read', 'read_file', 'view_image'].includes(name), label: count => `读取了 ${count} 个文件` },
    { match: name => ['Edit', 'Write', 'MultiEdit', 'apply_patch', 'patch'].includes(name), label: count => `编辑了 ${count} 处` },
    { match: name => ['Grep', 'Glob', 'web_search', 'search'].includes(name), label: count => `搜索了 ${count} 次` },
    { match: name => ['Agent', 'spawn_agent', 'agent'].includes(name), label: count => `执行了 ${count} 次代理任务` },
    { match: name => ['update_plan', 'update_todo'].includes(name), label: count => `更新了 ${count} 次计划` },
    { match: name => ['Skill', 'skill'].includes(name), label: count => `使用了 ${count} 个 Skill` }
  ]
  const parts = []
  const counted = new Set()
  for (const rule of rules) {
    const count = tools.filter(item => !counted.has(item) && rule.match(item.tool_name || '')).length
    if (!count) continue
    tools.filter(item => !counted.has(item) && rule.match(item.tool_name || '')).forEach(item => counted.add(item))
    parts.push(rule.label(count))
  }
  const remaining = tools.length - counted.size
  if (remaining) parts.push(`执行了 ${remaining} 次工具调用`)
  const failed = items.filter(item => item.metadata?.status === 'error').length
  const summary = parts.join(' · ') || '工具输出'
  return failed ? `${summary}（${failed} 失败）` : summary
}

export function selectChatRange(ids, anchorId, targetId) {
  const anchor = ids.indexOf(anchorId)
  const target = ids.indexOf(targetId)
  if (anchor < 0 || target < 0) return [targetId]
  const [start, end] = anchor <= target ? [anchor, target] : [target, anchor]
  return ids.slice(start, end + 1)
}

const CONTENT_ANCHOR_MIN = 12
const DUPLICATE_TIME_WINDOW = 5000

function turnKey(message) {
  return Number(message?.metadata?.ordinal ?? message?.metadata?.turnId) || 0
}

function normalizedContent(message) {
  return String(message?.content || '').replace(/\s+/g, ' ').trim()
}

function bodyKey(message) {
  const role = String(message?.role || '')
  if (role !== 'assistant' && role !== 'reasoning' && role !== 'tool' && role !== 'error') return ''
  const content = normalizedContent(message)
  if (!content) return ''
  const step = Number(message?.metadata?.step) || 0
  // 撤回后本地索引的 turnId 会和服务端 ordinal 错位，长内容改为按内容对齐，避免同一段话显示两遍
  if (content.length >= CONTENT_ANCHOR_MIN) return `${role}|${step}|${content}`
  const turn = turnKey(message)
  return turn ? `${role}|${turn}|${step}|${content}` : ''
}

function isInterruptedStepMessage(message) {
  const code = String(message?.metadata?.code || '').toLowerCase()
  const content = normalizedContent(message)
  if (code === 'aborted' && /^step interrupted$/i.test(content)) return true
  return /^step interrupted$/i.test(content)
}

function userKey(message) {
  const content = normalizedContent(message)
  if (content.length >= CONTENT_ANCHOR_MIN) return `user|${content}`
  return `${turnKey(message)}:${content}`
}

const historyKeyCache = new WeakMap()

const BLANK_CONTENT = /[\s\u200B-\u200D\uFEFF]/g

export function isBlankContent(value) {
  return !String(value || '').replace(BLANK_CONTENT, '').length
}

function conversationWeight(message) {
  if (!message) return 0
  const role = message.role
  if (role === 'user') return 1
  if (role === 'assistant') {
    if (message.metadata?.phase === 'commentary') return 0
    return isBlankContent(message.content) ? 0 : 1
  }
  if (role === 'compaction' || role === 'error') return isBlankContent(message.content) ? 0 : 1
  return 0
}

export function countConversationMessages(messages = []) {
  let count = 0
  for (const message of messages || []) count += conversationWeight(message)
  return count
}

export function selectMessageWindow(messages = [], { budget = 24, pinned = 0 } = {}) {
  const list = messages || []
  const total = list.length
  const tail = Math.max(0, Math.min(total, Number(pinned) || 0))
  const end = total - tail
  let start = end
  let count = 0
  let turnEnd = end
  while (turnEnd > 0 && count < budget) {
    let cursor = turnEnd - 1
    while (cursor >= 0 && list[cursor]?.role !== 'user') cursor -= 1
    const turnStart = cursor >= 0 ? cursor : 0
    for (let index = turnStart; index < turnEnd; index += 1) count += conversationWeight(list[index])
    start = turnStart
    turnEnd = turnStart
  }
  const hidden = start > 0 ? list.slice(0, start) : []
  return { messages: start > 0 ? list.slice(start) : list, hiddenCount: countConversationMessages(hidden) }
}

export function mergeChatMessages(history = [], live = []) {
  const rows = history || []
  const cached = historyKeyCache.get(rows)
  let keys = cached && cached.count === rows.length ? cached : null
  if (!keys) {
    const seenUsers = new Map()
    const seenBody = new Map()
    const remember = (map, key, message) => {
      if (!key) return
      const at = Number(message?.created_at) || 0
      const list = map.get(key)
      if (list) list.push(at)
      else map.set(key, [at])
    }
    for (const message of rows) {
      if (message?.role === 'user') remember(seenUsers, userKey(message), message)
      remember(seenBody, bodyKey(message), message)
    }
    keys = { count: rows.length, seenUsers, seenBody }
    historyKeyCache.set(rows, keys)
  }
  const seen = (map, key, message) => {
    const list = map.get(key)
    if (!list) return false
    const at = Number(message?.created_at) || 0
    if (!at || list.some(time => !time)) return true
    return list.some(time => Math.abs(at - time) < DUPLICATE_TIME_WINDOW)
  }
  const merged = (live || []).filter(message => {
    if (!message) return false
    const key = bodyKey(message)
    if (key && seen(keys.seenBody, key, message)) return false
    if (message?.role !== 'user') return true
    return !seen(keys.seenUsers, userKey(message), message)
  })
  return [...rows, ...merged]
}

export function buildChatTranscript(messages) {
  const transcript = []
  const reasoningByTurn = new Map()
  const commentaryByTurn = new Map()
  const activityByTurn = new Map()
  for (const message of messages || []) {
    if (!message || !['user', 'assistant', 'reasoning', 'tool', 'tool_result', 'compaction', 'error'].includes(message.role)) continue
    if (message.role === 'tool' && ['sleep'].includes(message.tool_name)) continue
    // CLI 会为工具边界插入仅含零宽空格的占位消息，渲染出来是一段段空白
    if ((message.role === 'assistant' || message.role === 'reasoning') && isBlankContent(message.content)) continue
    if (message.role === 'compaction') {
      transcript.push({ type: 'compaction', key: `compaction-${message.seq}`, message })
      continue
    }
    if (message.role === 'error') {
      if (isInterruptedStepMessage(message)) continue
      transcript.push({ type: 'error', key: `error-${message.seq}`, message })
      continue
    }
    if (message.role === 'reasoning') {
      const turnId = String(message.metadata?.turnId || '')
      const key = turnId || `reasoning-${message.seq}`
      const existing = reasoningByTurn.get(key)
      if (existing) {
        existing.items.push(message)
        existing.summary = `思考过程 · ${existing.items.length} 段`
        continue
      }
      const group = { type: 'reasoning-group', key: `reasoning-${turnId || message.seq}`, items: [message], summary: '思考过程' }
      reasoningByTurn.set(key, group)
      transcript.push(group)
      continue
    }
    if (message.role === 'assistant' && message.metadata?.phase === 'commentary') {
      const turnId = String(message.metadata?.turnId || '')
      const key = turnId || `commentary-${message.seq}`
      const existing = commentaryByTurn.get(key)
      if (existing) {
        existing.items.push(message)
        existing.summary = `过程更新 · ${existing.items.length} 条`
        continue
      }
      const group = { type: 'commentary-group', key: `commentary-${turnId || message.seq}`, items: [message], summary: '过程更新' }
      commentaryByTurn.set(key, group)
      transcript.push(group)
      continue
    }
    if (message.role === 'tool' || message.role === 'tool_result') {
      const turnId = String(message.metadata?.turnId || '')
      const step = Number(message.metadata?.step) || 0
      const groupKey = turnId || `step:${step || message.seq}`
      const createdAt = message.created_at || message.metadata?.createdAt || null
      const previous = activityByTurn.get(groupKey)
      if (previous) {
        previous.items.push(message)
        previous.summary = activitySummary(previous.items)
        previous.lastAt = createdAt || previous.lastAt
      } else {
        const group = {
          type: 'activity',
          key: `activity-${groupKey}`,
          groupKey,
          items: [message],
          summary: activitySummary([message]),
          lastAt: createdAt
        }
        activityByTurn.set(groupKey, group)
        transcript.push(group)
      }
      continue
    }
    if (message.role === 'user' && Array.isArray(message.metadata?.skills)) {
      message.metadata.skills.forEach((skill, index) => {
        const name = typeof skill === 'string' ? skill.trim() : String(skill?.name || skill?.id || '').trim()
        if (!name) return
        transcript.push({
          type: 'skill',
          key: `skill-${message.seq}-${index}`,
          message: {
            ...message,
            content: name,
            metadata: { ...(message.metadata || {}), display: { ...(message.metadata?.display || {}), skill_name: name } }
          }
        })
      })
    }
    transcript.push({ type: message.role, key: `${message.role}-${message.seq}`, message })
  }
  const last = transcript[transcript.length - 1]
  return transcript.filter(item => item.type !== 'error' || item === last)
}
