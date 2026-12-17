import { Marked } from 'marked'
import DOMPurify from 'dompurify'
import katex from 'katex'
import markedKatex from 'marked-katex-extension'
import hljs from 'highlight.js/lib/common'

const katexOptions = { throwOnError: false, trust: false, strict: 'ignore' }
const inlinePattern = /^\\\(((?:\\(?!\)).|[^\\])*?)\\\)/
const displayPattern = /^\\\[((?:\\(?!\])[\s\S]|[^\\])*?)\\\]/

const parenKatex = {
  name: 'parenKatex',
  level: 'inline',
  start(src) {
    const inline = src.indexOf('\\(')
    const display = src.indexOf('\\[')
    if (inline < 0) return display < 0 ? undefined : display
    if (display < 0) return inline
    return Math.min(inline, display)
  },
  tokenizer(src) {
    const display = src.startsWith('\\[')
    const match = (display ? displayPattern : inlinePattern).exec(src)
    if (!match) return
    return { type: 'parenKatex', raw: match[0], text: match[1].trim(), displayMode: display }
  },
  renderer(token) {
    return katex.renderToString(token.text, { ...katexOptions, displayMode: token.displayMode })
  }
}

const FILE_EXTENSIONS = 'pdf|tex|md|markdown|py|r|do|ado|csv|tsv|xlsx?|docx?|pptx?|json|html?|css|scss|js|mjs|ts|tsx|jsx|vue|log|ipynb|png|jpe?g|svg|yaml|yml|toml|sh|bib'
const localFilePattern = new RegExp(`^((?:\\.{1,2}\\/|\\/)?(?:[\\w.@-]+\\/)+[\\w.@-]+\\.(?:${FILE_EXTENSIONS}))(?=$|[\\s，。；、,.;:)）\\]】])`, 'i')
const localFileStart = new RegExp(`(?:^|[\\s(（])((?:\\.{1,2}\\/|\\/)?(?:[\\w.@-]+\\/)+[\\w.@-]+\\.(?:${FILE_EXTENSIONS}))(?=$|[\\s，。；、,.;:)）\\]】])`, 'i')

const lenientStrong = {
  name: 'strong',
  level: 'inline',
  start(src) {
    const index = src.indexOf('**')
    return index >= 0 ? index : undefined
  },
  tokenizer(src) {
    const match = /^\*\*([\s\S]+?)\*\*/.exec(src)
    if (!match) return
    return { type: 'strong', raw: match[0], text: match[1], tokens: this.lexer.inlineTokens(match[1]) }
  },
  renderer(token) {
    return `<strong>${this.parser.parseInline(token.tokens)}</strong>`
  }
}

const localFileLink = {
  name: 'localFileLink',
  level: 'inline',
  start(src) {
    const match = localFileStart.exec(src)
    return match ? match.index + match[0].indexOf(match[1]) : undefined
  },
  tokenizer(src) {
    const match = localFilePattern.exec(src)
    if (!match) return
    const path = match[1]
    return { type: 'localFileLink', raw: match[0], path }
  },
  renderer(token) {
    const path = String(token.path || '')
    return `<a href="#" class="bp-chat-file-link" draggable="true" data-chat-file="${encodeURIComponent(path)}">${path}</a>`
  }
}

const chatMarked = new Marked({ gfm: true, breaks: true })
chatMarked.use({ extensions: [parenKatex, localFileLink, lenientStrong] })
chatMarked.use(markedKatex(katexOptions))
chatMarked.use({
  renderer: {
    code({ text, lang }) {
      const requested = String(lang || '').trim().split(/\s+/)[0].toLowerCase()
      const language = requested && hljs.getLanguage(requested) ? requested : 'plaintext'
      let highlighted
      try {
        highlighted = hljs.highlight(text, { language, ignoreIllegals: true }).value
      } catch {
        highlighted = hljs.highlight(text, { language: 'plaintext' }).value
      }
      const label = language.replace(/[^a-z0-9_-]/g, '') || 'text'
      return `<div class="bp-chat-code"><div class="bp-chat-code-head"><span>${label}</span><button type="button" data-copy-code="" aria-label="复制代码">复制</button></div><pre><code class="hljs language-${label}">${highlighted}</code></pre></div>`
    }
  }
})

function renderDisplayMath(content) {
  const stash = []
  const masked = content
    .replace(/(^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\2\s*$)/gm, match => {
      const key = `\u0000code${stash.length}\u0000`
      stash.push(match)
      return key
    })
    .replace(/(`+)([\s\S]*?)\1/g, match => {
      const key = `\u0000code${stash.length}\u0000`
      stash.push(match)
      return key
    })
  const prepared = masked.replace(/(?<!\\)\\\[([\s\S]*?)\\\]/g, (raw, tex) => {
    try {
      return `\n\n<div class="bp-chat-math-block">${katex.renderToString(String(tex).trim(), { ...katexOptions, displayMode: true })}</div>\n\n`
    } catch {
      return raw
    }
  })
  return stash.length ? prepared.replace(/\u0000code(\d+)\u0000/g, (_, index) => stash[Number(index)]) : prepared
}

export function renderChatMarkdownSource(content) {
  if (!content || typeof content !== 'string') return ''
  return chatMarked.parse(renderDisplayMath(content))
}

const markdownCache = new Map()
const MARKDOWN_CACHE_LIMIT = 300

export function renderChatMarkdown(content) {
  if (!content || typeof content !== 'string') return ''
  const cached = markdownCache.get(content)
  if (cached !== undefined) return cached
  let html
  try {
    html = DOMPurify.sanitize(renderChatMarkdownSource(content))
  } catch {
    html = DOMPurify.sanitize(content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
  }
  if (markdownCache.size >= MARKDOWN_CACHE_LIMIT) markdownCache.delete(markdownCache.keys().next().value)
  markdownCache.set(content, html)
  return html
}
