const BOUNDARY = /[\s\u3000\u4e00-\u9fff\u3040-\u30ff，。！？；：、（）()【】\[\]{}<>,.!?;:]/

function isBoundary(char) {
  return !char || BOUNDARY.test(char)
}

export function slashTokenAt(value, caret) {
  const text = String(value || '')
  const position = Math.max(0, Math.min(text.length, Number(caret) || 0))
  const before = text.slice(0, position)
  const match = /\/[^\s/]*$/.exec(before)
  if (!match) return null
  const start = position - match[0].length
  if (start > 0 && !isBoundary(before[start - 1])) return null
  return { start, end: position, query: match[0].slice(1) }
}

export function replaceSlashToken(value, token, name) {
  const text = String(value || '')
  if (!token) return { value: text, caret: text.length }
  const before = text.slice(0, token.start)
  const after = text.slice(token.end)
  const inserted = `/${name}`
  const trailing = !after ? ' ' : /^\s/.test(after) ? '' : ' '
  const next = `${before}${inserted}${trailing}${after}`
  return { value: next, caret: before.length + inserted.length + trailing.length }
}

function skillKey(value) {
  if (value && typeof value === 'object') return String(value.name || value.id || '').trim()
  return String(value || '').trim()
}

export function extractSkillInvocation(value, skills = []) {
  const text = String(value || '')
  if (!text) return null
  const byName = new Map()
  for (const skill of skills || []) {
    const name = skillKey(skill)
    if (name && !byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), name)
  }
  if (!byName.size) return null
  const pattern = /\/([^\s/，。！？；：、（）()【】\[\],.!?;:]+)/g
  let match
  while ((match = pattern.exec(text))) {
    const start = match.index
    const end = start + match[0].length
    if (start > 0 && !isBoundary(text[start - 1])) continue
    if (end < text.length && !isBoundary(text[end])) continue
    const name = byName.get(match[1].toLowerCase())
    if (!name) continue
    const before = text.slice(0, start)
    const after = text.slice(end)
    const args = `${before} ${after}`.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim()
    return { skill: { name, args }, text: args, start, end }
  }
  return null
}
