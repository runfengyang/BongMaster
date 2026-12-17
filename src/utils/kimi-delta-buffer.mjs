function groupKeyOf(item, turnId) {
  if (!item || !turnId) return ''
  if (item.type === 'reasoning') return `reasoning-${turnId}`
  if (item.type === 'tool_call' || item.type === 'tool' || item.type === 'tool_result') return `activity-${turnId}`
  return ''
}

export function createCollapsedDeltaBuffer() {
  const pending = new Map()
  const expanded = new Set()

  function buffer(target, frame, scope) {
    if (!frame || frame.type !== 'item.delta' || !frame.item_id) return false
    const turnId = String(frame.turn_id || '')
    if (!turnId) return false
    const turns = Array.isArray(target?.turns) ? target.turns : []
    const turn = turns.find(entry => String(entry?.turn_id || '') === turnId)
    const item = turn?.items?.find(entry => entry?.item_id === frame.item_id)
    const group = groupKeyOf(item, turnId)
    if (!group) return false
    if (expanded.has(`${scope}:${group}`)) return false
    const field = ['text', 'input_text', 'output'].includes(frame.field) ? frame.field : 'text'
    // 先把第一段非空文字放进状态，思考摘要和“工作中”状态需要它
    if (item.type === 'reasoning' && field === 'text' && !String(item.text || '').trim()) return false
    const mapKey = `${scope}|${turnId}|${frame.item_id}|${field}`
    const delta = String(frame.delta || '')
    const existing = pending.get(mapKey)
    if (existing) existing.chunks.push(delta)
    else pending.set(mapKey, { scope, group, turnId, itemId: String(frame.item_id), field, state: target, chunks: [delta] })
    return true
  }

  function takeGroup(scope, group) {
    const out = []
    for (const [key, entry] of [...pending]) {
      if (entry.scope !== scope || entry.group !== group) continue
      pending.delete(key)
      out.push({ state: entry.state, turnId: entry.turnId, itemId: entry.itemId, field: entry.field, delta: entry.chunks.join('') })
    }
    return out
  }

  function setOpen(scope, key, open) {
    if (!key) return []
    const full = `${scope}:${key}`
    if (!open) {
      expanded.delete(full)
      return []
    }
    expanded.add(full)
    return takeGroup(scope, key)
  }

  function dropItem(scope, turnId, itemId) {
    const tid = String(turnId || '')
    const iid = String(itemId || '')
    if (!tid || !iid) return
    for (const [key, entry] of [...pending]) {
      if (entry.scope === scope && entry.turnId === tid && entry.itemId === iid) pending.delete(key)
    }
  }

  function clearBuffers(scope) {
    for (const [key, entry] of [...pending]) {
      if (!scope || entry.scope === scope) pending.delete(key)
    }
  }

  function clearOpen(scope) {
    for (const key of [...expanded]) {
      if (!scope || key.startsWith(`${scope}:`)) expanded.delete(key)
    }
  }

  return { buffer, setOpen, dropItem, clearBuffers, clearOpen }
}
