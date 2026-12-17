const INLINE_SKIP = new Set(['BUTTON', 'SCRIPT', 'STYLE'])
const BLOCK_TAGS = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'FIGURE', 'FIGCAPTION'])

function childrenOf(node) {
  if (!node) return []
  if (node.childNodes) return [...node.childNodes]
  if (node.children) return [...node.children]
  return []
}

function attr(node, name) {
  if (!node?.getAttribute) return ''
  return String(node.getAttribute(name) || '')
}

function classesOf(node) {
  return attr(node, 'class').split(/\s+/).filter(Boolean)
}

function querySelector(node, selector) {
  return node?.querySelector ? node.querySelector(selector) : null
}

function querySelectorAll(node, selector) {
  return node?.querySelectorAll ? [...node.querySelectorAll(selector)] : []
}

function convertChildren(node) {
  let text = ''
  for (const child of childrenOf(node)) text += convertNode(child)
  return text
}

function convertNode(node) {
  if (!node) return ''
  if (node.nodeType === 3) return String(node.nodeValue ?? node.textContent ?? '')
  if (node.nodeType !== 1) return ''
  const tag = String(node.nodeName || '').toUpperCase()
  if (INLINE_SKIP.has(tag)) return ''
  const classes = classesOf(node)
  if (classes.includes('bp-chat-actions') || classes.includes('bp-chat-attachments')) return ''

  if (classes.includes('katex-display')) {
    const tex = querySelector(node, 'annotation')?.textContent
    return tex ? `\n\n$$\n${String(tex).trim()}\n$$\n\n` : ''
  }
  if (classes.includes('katex')) {
    const tex = querySelector(node, 'annotation')?.textContent
    return tex ? `$${String(tex).trim()}$` : ''
  }
  if (classes.includes('katex-html') || classes.includes('katex-mathml')) return ''

  const inner = () => convertChildren(node)
  if (tag === 'BR') return '\n'
  if (tag === 'HR') return '\n\n---\n\n'
  if (tag === 'STRONG' || tag === 'B') return `**${inner().trim()}**`
  if (tag === 'EM' || tag === 'I') return `*${inner().trim()}*`
  if (tag === 'DEL' || tag === 'S') return `~~${inner().trim()}~~`
  if (tag === 'CODE') return `\`${inner()}\``
  if (tag === 'PRE') {
    const code = String(node.textContent || '').replace(/\n$/, '')
    const lang = (/(?:language-)([\w+-]+)/.exec(attr(querySelector(node, 'code'), 'class')) || [])[1] || ''
    return `\n\n\`\`\`${lang}\n${code}\n\`\`\`\n\n`
  }
  if (/^H[1-6]$/.test(tag)) return `\n\n${'#'.repeat(Number(tag[1]))} ${inner().trim()}\n\n`
  if (tag === 'A') {
    const href = attr(node, 'href')
    const text = inner().trim()
    return href && !href.startsWith('#') ? `[${text}](${href})` : text
  }
  if (tag === 'IMG') {
    const src = attr(node, 'src')
    return src ? `![${attr(node, 'alt')}](${src})` : ''
  }
  if (tag === 'BLOCKQUOTE') {
    const text = inner().trim()
    return text ? `\n\n${text.split('\n').map(line => `> ${line}`).join('\n')}\n\n` : ''
  }
  if (tag === 'UL' || tag === 'OL') {
    const items = childrenOf(node).filter(child => String(child.nodeName || '').toUpperCase() === 'LI')
    const lines = items.map((item, index) => {
      const text = convertChildren(item).trim().replace(/\n+/g, ' ')
      return `${tag === 'OL' ? `${index + 1}.` : '-'} ${text}`
    })
    return lines.length ? `\n\n${lines.join('\n')}\n\n` : ''
  }
  if (tag === 'TABLE') return tableToMarkdown(node)
  if (BLOCK_TAGS.has(tag)) {
    const text = inner().trim()
    return text ? `\n\n${text}\n\n` : ''
  }
  return inner()
}

function tableToMarkdown(table) {
  const rows = querySelectorAll(table, 'tr').map(row => childrenOf(row)
    .filter(cell => ['TD', 'TH'].includes(String(cell.nodeName || '').toUpperCase()))
    .map(cell => convertChildren(cell).trim().replace(/\|/g, '\\|').replace(/\n+/g, ' ')))
  if (!rows.length) return ''
  const header = rows[0]
  const lines = [`| ${header.join(' | ')} |`, `| ${header.map(() => '---').join(' | ')} |`]
  for (const row of rows.slice(1)) lines.push(`| ${row.join(' | ')} |`)
  return `\n\n${lines.join('\n')}\n\n`
}

export function htmlToMarkdown(root) {
  return convertChildren(root)
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
