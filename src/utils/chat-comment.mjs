export function formatCommentMessage(quote, comment) {
  const source = String(quote ?? '').replace(/\r\n?/g, '\n')
  const lines = source.split('\n')
  const quoted = lines.map(line => (line ? `> ${line}` : '>')).join('\n')
  const body = String(comment ?? '').trim()
  if (!quoted.trim()) return body
  return body ? `${quoted}\n\n评论：${body}` : quoted
}

export function commentQuoteExcerpt(quote, limit = 22) {
  const text = String(quote ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return '引用'
  const chars = Array.from(text)
  return chars.length > limit ? `${chars.slice(0, limit).join('')}…` : text
}

export function parseCommentSegments(content) {
  const raw = String(content ?? '')
  if (!raw) return []
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const segments = []
  let textLines = []
  const flushText = () => {
    const text = textLines.join('\n').replace(/^\n+|\n+$/g, '')
    if (text) segments.push({ type: 'text', text })
    textLines = []
  }
  let index = 0
  while (index < lines.length) {
    if (/^>/.test(lines[index])) {
      let end = index
      while (end < lines.length && /^>/.test(lines[end])) end += 1
      let next = end
      while (next < lines.length && !lines[next].trim()) next += 1
      const match = next < lines.length ? /^评论[：:]\s*(.*)$/.exec(lines[next]) : null
      if (match) {
        flushText()
        const quote = lines
          .slice(index, end)
          .map(line => line.replace(/^>\s?/, ''))
          .join('\n')
          .trim()
        const comment = [match[1], ...lines.slice(next + 1)].join('\n').trim()
        segments.push({ type: 'comment', quote, comment })
        index = lines.length
        continue
      }
    }
    textLines.push(lines[index])
    index += 1
  }
  flushText()
  return segments
}
