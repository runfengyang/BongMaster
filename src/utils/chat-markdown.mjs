import { Marked } from 'marked'
import DOMPurify from 'dompurify'
import katex from 'katex'
import hljs from 'highlight.js/lib/common'

const katexOptions = { throwOnError: false, trust: false, strict: 'ignore' }
const inlinePattern = /^\\\(((?:\\(?!\)).|[^\\])*?)\\\)/
const displayPattern = /^\\\[((?:\\(?!\])[\s\S]|[^\\])*?)\\\]/

// 模型输出的 LaTeX 常用 \VIX、\VRP 这类未定义宏；KaTeX 默认会把它们渲染成红色源码。
// 先按报错逐个替换为 \mathrm{...} 重试，其余错误再回退到 KaTeX 原生容错。
function renderKatex(tex, options = {}) {
  let source = String(tex ?? '')
  for (let attempt = 0; attempt < 16; attempt += 1) {
    try {
      return katex.renderToString(source, { ...katexOptions, ...options, throwOnError: true })
    } catch (error) {
      const match = /Undefined control sequence: \\([A-Za-z]+)/.exec(String(error?.message || ''))
      if (!match) break
      const command = match[1]
      const next = source.replace(new RegExp(`\\\\${command}(?![A-Za-z])`, 'g'), `\\mathrm{${command}}`)
      if (next === source) break
      source = next
    }
  }
  return katex.renderToString(source, { ...katexOptions, ...options, throwOnError: false })
}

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
    return renderKatex(token.text, { displayMode: token.displayMode })
  }
}

// marked-katex-extension 要求 $...$ 前后必须是空格/少数标点，中文里「（$t+1$）」这种写法会
// 跳过起始 $ 并误把后面的 $ 配成一对，导致整段变成 KaTeX 红色解析错误。这里放宽边界：
// 允许中文和常见标点紧贴公式，只排除 ASCII 字母/数字紧贴（避免把 $5 和 $10 当公式）。
const dollarInlinePattern = /^\$(?![\s$])((?:\\.|[^\\\n$])+?)\$(?![A-Za-z0-9$])/
const doubleDollarPattern = /^\$\$([\s\S]+?)\$\$/

const dollarKatex = {
  name: 'dollarKatex',
  level: 'inline',
  start(src) {
    let offset = 0
    while (offset < src.length) {
      let index = src.indexOf('$', offset)
      if (index < 0) return undefined
      while (index >= 0 && isEscapedDollar(src, index)) index = src.indexOf('$', index + 1)
      if (index < 0) return undefined
      const rest = src.slice(index)
      if (rest.startsWith('$$')) {
        if (doubleDollarPattern.test(rest)) return index
        offset = index + 2
        continue
      }
      if ((index === 0 || !/[\\A-Za-z0-9$]/.test(src[index - 1])) && dollarInlinePattern.test(rest)) return index
      offset = index + 1
    }
    return undefined
  },
  tokenizer(src) {
    if (src.startsWith('$$')) {
      const match = doubleDollarPattern.exec(src)
      if (!match) return
      const text = match[1].trim()
      if (!text) return
      return { type: 'dollarKatex', raw: match[0], text, displayMode: true }
    }
    const match = dollarInlinePattern.exec(src)
    if (!match) return
    const text = match[1].trim()
    if (!text) return
    return { type: 'dollarKatex', raw: match[0], text, displayMode: false }
  },
  renderer(token) {
    return renderKatex(token.text, { displayMode: token.displayMode })
  }
}

function isEscapedDollar(src, index) {
  let count = 0
  for (let cursor = index - 1; cursor >= 0 && src[cursor] === '\\'; cursor -= 1) count += 1
  return count % 2 === 1
}

const dollarDisplay = {
  name: 'dollarDisplay',
  level: 'block',
  tokenizer(src) {
    if (!src.startsWith('$$')) return
    const match = /^\$\$([\s\S]+?)\$\$(?:\n|$)/.exec(src)
    if (!match) return
    const text = match[1].trim()
    if (!text) return
    return { type: 'dollarDisplay', raw: match[0], text }
  },
  renderer(token) {
    return `${renderKatex(token.text, { displayMode: true })}\n`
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
chatMarked.use({ extensions: [parenKatex, dollarDisplay, dollarKatex, localFileLink, lenientStrong] })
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
      return `\n\n<div class="bp-chat-math-block">${renderKatex(String(tex).trim(), { displayMode: true })}</div>\n\n`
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
