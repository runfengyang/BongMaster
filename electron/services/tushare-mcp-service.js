const fs = require('fs')
const path = require('path')
const { Client } = require('@modelcontextprotocol/sdk/client/index.js')
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js')

const SETTINGS_FILE = 'investment-tushare-mcp.json'
const DEFAULT_TIMEOUT_MSEC = 30000
const READ_TIMEOUT_MSEC = 120000
const MAX_ATTEMPTS = 3
const RETRY_BASE_DELAY = 1500
const SECRET_KEYS = ['token', 'key', 'apikey', 'api_key', 'secret', 'password', 'access_token', 'auth']
const SECRET_PATTERN = new RegExp(`\\b(${SECRET_KEYS.join('|')})=[^&\\s"'<>]+`, 'gi')
const CLIENT_INFO = { name: 'bongmaster-investment', version: '1.0.0' }
const DEFAULT_HISTORY_DAYS = 1500
const LATEST_LOOKBACK_DAYS = 730

class TushareMcpError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'TushareMcpError'
    this.transient = Boolean(options.transient)
    this.cause = options.cause
  }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const pad2 = n => String(n).padStart(2, '0')
const localDateString = (date = new Date()) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
const compactDate = iso => String(iso || '').replace(/-/g, '')

const isoDate = value => {
  const text = String(value ?? '').trim()
  if (/^\d{8}$/.test(text)) return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  return ''
}

const toFiniteNumber = value => {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

const schemaProperties = tool => {
  const schema = tool && tool.inputSchema && typeof tool.inputSchema === 'object' ? tool.inputSchema : {}
  const rawProps = schema.properties && typeof schema.properties === 'object' ? schema.properties : {}
  const properties = {}
  for (const [name, value] of Object.entries(rawProps)) {
    properties[name] = value && typeof value === 'object' ? value.type : undefined
  }
  return {
    properties,
    required: Array.isArray(schema.required) ? schema.required.map(String) : []
  }
}

const unwrapEndpointInput = input => {
  const text = String(input ?? '').trim()
  if (!text) throw new TushareMcpError('请输入 Tushare MCP 服务地址。')
  if (!text.startsWith('{')) return { url: text }
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new TushareMcpError('MCP 配置 JSON 无法解析，请检查是否复制完整。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new TushareMcpError('MCP 配置 JSON 格式不正确。')
  }
  if (typeof parsed.url === 'string') return { url: parsed.url }
  const servers = parsed.mcpServers && typeof parsed.mcpServers === 'object' ? parsed.mcpServers : null
  if (servers && !Array.isArray(servers)) {
    const preferred = servers.tushareMcp || servers.tushare || Object.values(servers).find(item => item && typeof item === 'object' && /tushare/i.test(String(item.name || '')))
    const entry = preferred || Object.values(servers).find(item => item && typeof item === 'object' && typeof item.url === 'string')
    if (entry && typeof entry.url === 'string') return { url: entry.url }
  }
  throw new TushareMcpError('未在配置 JSON 中找到 MCP 服务地址（url）。')
}

class TushareMcpService {
  constructor(options = {}) {
    this.rootDir = options.rootDir || process.cwd()
    this.settingsPath = options.settingsPath || path.join(this.rootDir, SETTINGS_FILE)
    this.timeout = Number(options.timeout) || DEFAULT_TIMEOUT_MSEC
    this.attempts = Math.max(1, Number(options.attempts) || MAX_ATTEMPTS)
    this.clientFactory = typeof options.clientFactory === 'function' ? options.clientFactory : null
    this._tools = null
    this._toolsUrl = ''
  }

  validateEndpoint(raw) {
    const text = String(raw ?? '').trim()
    if (!text) throw new TushareMcpError('MCP 服务地址不能为空。')
    if (text.length > 2048) throw new TushareMcpError('MCP 服务地址过长（上限 2048 字符）。')
    if (/\s/.test(text) || /[\u0000-\u001f]/.test(text)) {
      throw new TushareMcpError('MCP 服务地址不能包含空白或控制字符。')
    }
    let parsed
    try {
      parsed = new URL(text)
    } catch {
      throw new TushareMcpError('MCP 服务地址格式不正确。')
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new TushareMcpError('MCP 服务地址只接受 http:// 或 https://。')
    }
    if (!parsed.hostname) throw new TushareMcpError('MCP 服务地址缺少主机名。')
    if (parsed.username || parsed.password) {
      throw new TushareMcpError('请把凭证放在地址的查询参数里，不要在主机前嵌入用户名或密码。')
    }
    if (parsed.hash) throw new TushareMcpError('MCP 服务地址不能带 #fragment。')
    return text
  }

  maskEndpoint(url) {
    try {
      const parsed = new URL(url)
      const port = parsed.port ? `:${parsed.port}` : ''
      const suffix = parsed.search ? '?…（已隐藏）' : ''
      return `${parsed.protocol}//${parsed.hostname}${port}${parsed.pathname || '/'}${suffix}`
    } catch {
      return '已配置'
    }
  }

  loadEndpoint() {
    if (!fs.existsSync(this.settingsPath)) return {}
    try {
      const stored = JSON.parse(fs.readFileSync(this.settingsPath, 'utf-8'))
      const url = stored && typeof stored.url === 'string' ? stored.url.trim() : ''
      if (!url) return {}
      this.validateEndpoint(url)
      return { url, savedUtc: stored.saved_utc || stored.savedUtc || '' }
    } catch {
      return {}
    }
  }

  status() {
    const stored = this.loadEndpoint()
    if (!stored.url) {
      return {
        configured: false,
        source: 'investment_tushare_mcp',
        storage: '0600 local file',
        note: '尚未配置 Tushare MCP 服务地址'
      }
    }
    const parsed = new URL(stored.url)
    return {
      configured: true,
      scheme: parsed.protocol.replace(':', ''),
      host: parsed.hostname,
      port: parsed.port || null,
      hasQueryCredential: Boolean(parsed.search),
      masked: this.maskEndpoint(stored.url),
      savedUtc: stored.savedUtc || '',
      source: 'investment_tushare_mcp',
      storage: '0600 local file',
      note: '地址由用户在本页填写保存；查询串里的凭证只在本机进程内使用，不回显、不进日志。'
    }
  }

  saveEndpoint(input) {
    const { url: rawUrl } = unwrapEndpointInput(input)
    const url = this.validateEndpoint(rawUrl)
    const dir = path.dirname(this.settingsPath)
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
    try { fs.chmodSync(dir, 0o700) } catch { /* ignore */ }
    const payload = JSON.stringify({ url, saved_utc: new Date().toISOString() }, null, 2)
    const tempPath = path.join(dir, `.tushare_mcp_${process.pid}_${Date.now()}.tmp`)
    try {
      fs.writeFileSync(tempPath, payload, { encoding: 'utf-8', mode: 0o600 })
      try { fs.chmodSync(tempPath, 0o600) } catch { /* ignore */ }
      fs.renameSync(tempPath, this.settingsPath)
      try { fs.chmodSync(this.settingsPath, 0o600) } catch { /* ignore */ }
    } catch (error) {
      try { fs.unlinkSync(tempPath) } catch { /* ignore */ }
      throw new TushareMcpError(`保存 MCP 设置失败：${error.message}`)
    }
    this._tools = null
    this._toolsUrl = ''
    return this.status()
  }

  clearEndpoint() {
    let removed = false
    try {
      if (fs.existsSync(this.settingsPath)) {
        fs.unlinkSync(this.settingsPath)
        removed = true
      }
    } catch (error) {
      throw new TushareMcpError(`删除 MCP 设置失败：${error.message}`)
    }
    this._tools = null
    this._toolsUrl = ''
    return { removed, ...this.status() }
  }

  scrub(text, url = '') {
    let cleaned = String(text ?? '')
    const target = url || (this.loadEndpoint().url || '')
    if (target) {
      try {
        const parsed = new URL(target)
        cleaned = cleaned.split(target).join(this.maskEndpoint(target))
        if (parsed.search) cleaned = cleaned.split(parsed.search).join('…（已隐藏）')
        cleaned = cleaned.split(parsed.search.slice(1)).join('…（已隐藏）')
      } catch { /* ignore */ }
    }
    return cleaned.replace(SECRET_PATTERN, '$1=…（已隐藏）')
  }

  scrubErrorMessage(error) {
    if (!error) return '操作失败'
    let text = error.message || String(error)
    if (error instanceof AggregateError && Array.isArray(error.errors) && error.errors.length) {
      text = error.errors.map(item => item && item.message ? item.message : String(item)).join('; ')
    }
    text = text.replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/i, '')
    text = text.replace(/^MCP 会话失败：/, '')
    return this.scrub(text)
  }

  describeError(error) {
    if (!error) return '未知错误'
    if (error instanceof AggregateError && Array.isArray(error.errors) && error.errors.length) {
      if (error.errors.length === 1) return this.describeError(error.errors[0])
      return error.errors.map(item => this.describeError(item)).join('; ')
    }
    if (error.cause && error.cause !== error && (!error.message || /fetch failed/i.test(error.message))) {
      const cause = this.describeError(error.cause)
      return cause === '未知错误' ? (error.message || '未知错误') : cause
    }
    const text = String(error.message || error).trim()
    if (!text) return error.name || '未知错误'
    return error.name && !text.startsWith(error.name) ? `${error.name}: ${text}` : text
  }

  isTransientError(error) {
    if (!error) return false
    const status = Number(error.status ?? error.code ?? error.response?.status)
    if (status === 429 || (status >= 500 && status < 600)) return true
    const text = `${error.code || ''} ${error.message || ''}`.toLowerCase()
    if (/econnreset|etimedout|econnrefused|enotfound|eai_again|fetch failed|network|socket|aborted|timeout|und_err/.test(text)) return true
    if (error.cause && error.cause !== error) return this.isTransientError(error.cause)
    if (error instanceof AggregateError && Array.isArray(error.errors)) return error.errors.some(item => this.isTransientError(item))
    return false
  }

  async createClientSession(action) {
    const stored = this.loadEndpoint()
    if (!stored.url) {
      throw new TushareMcpError('尚未配置 Tushare MCP 服务地址：请在投资页「配置 MCP」中填写并保存。')
    }
    const url = stored.url
    let client
    let transport
    try {
      if (this.clientFactory) {
        const created = await this.clientFactory(url)
        client = created.client || created
        transport = created.transport || null
      } else {
        client = new Client(CLIENT_INFO, { capabilities: {} })
        transport = new StreamableHTTPClientTransport(new URL(url))
        await client.connect(transport, { timeout: this.timeout })
      }
      return await action(client)
    } catch (error) {
      if (error instanceof TushareMcpError) {
        throw new TushareMcpError(error.message, { transient: error.transient, cause: error })
      }
      const message = this.scrub(this.describeError(error), url)
      throw new TushareMcpError(`MCP 会话失败：${message}`, { transient: this.isTransientError(error), cause: error })
    } finally {
      try { if (client && typeof client.close === 'function') await client.close() } catch { /* ignore */ }
    }
  }

  async listTools(force = false) {
    const stored = this.loadEndpoint()
    if (!stored.url) {
      throw new TushareMcpError('尚未配置 Tushare MCP 服务地址：请在投资页「配置 MCP」中填写并保存。')
    }
    if (!force && this._tools && this._toolsUrl === stored.url) return [...this._tools.values()]
    const result = await this.createClientSession(client => client.listTools(undefined, { timeout: this.timeout }))
    const tools = {}
    for (const tool of (result && result.tools) || []) {
      const schema = schemaProperties(tool)
      tools[tool.name] = {
        name: tool.name,
        description: String(tool.description || '').trim().slice(0, 200),
        properties: schema.properties,
        required: schema.required
      }
    }
    this._tools = tools
    this._toolsUrl = stored.url
    return Object.values(tools)
  }

  adaptArguments(tool, argumentsObject) {
    const info = this._tools && this._tools[tool]
    const declared = info ? info.properties || {} : {}
    if (!Object.keys(declared).length) return { ...argumentsObject }
    const adapted = {}
    for (const [name, value] of Object.entries(argumentsObject)) {
      if (!(name in declared)) {
        if (name === 'fields') continue
        throw new TushareMcpError(`工具 ${tool} 未声明参数 ${name}（服务器声明：${Object.keys(declared).sort().join(', ')}）`)
      }
      const kind = declared[name]
      adapted[name] = name === 'fields' && ['string', 'str'].includes(kind) && Array.isArray(value)
        ? value.join(',')
        : value
    }
    const missing = (info && info.required ? info.required : []).filter(name => !(name in adapted))
    if (missing.length) {
      throw new TushareMcpError(`工具 ${tool} 要求必填参数 ${missing.join(', ')}，当前调用未提供。`)
    }
    return adapted
  }

  unwrapPayload(payload, depth = 0) {
    if (depth > 8) throw new TushareMcpError('MCP 响应嵌套过深，无法识别。')
    if (typeof payload === 'string') {
      const text = payload.trim()
      if (!text) return null
      try {
        return this.unwrapPayload(JSON.parse(text), depth + 1)
      } catch (error) {
        if (error instanceof SyntaxError) return payload
        throw error
      }
    }
    if (Array.isArray(payload)) return payload
    if (!payload || typeof payload !== 'object') return payload
    const keys = Object.keys(payload)
    const keySet = new Set(keys)
    if ('code' in payload && keys.every(key => ['code', 'msg', 'data', 'request_id'].includes(key))) {
      const code = payload.code
      const ok = code === null || code === undefined || code === 0 || code === 1 || code === '0' || code === '1'
      if (!ok) throw new TushareMcpError(String(payload.msg || 'Tushare 接口返回错误。'))
      if ('data' in payload) return this.unwrapPayload(payload.data, depth + 1)
      throw new TushareMcpError(`Tushare 接口只返回了状态码 ${String(code)}，没有数据体。`)
    }
    if (keySet.has('items') || keySet.has('rows')) return payload
    for (const key of ['result', 'content', 'text', 'payload', 'response']) {
      if (keySet.size === 1 && keySet.has(key)) return this.unwrapPayload(payload[key], depth + 1)
      if (keySet.has(key) && keys.every(item => item === key || ['code', 'msg', 'isError', 'meta', 'jsonrpc', 'id'].includes(item))) {
        return this.unwrapPayload(payload[key], depth + 1)
      }
    }
    if (!keys.length) return null
    return payload
  }

  extractRows(payload) {
    const value = this.unwrapPayload(payload)
    if (value === null || value === undefined) return []
    if (Array.isArray(value)) {
      if (!value.length) return []
      if (value.every(row => row && typeof row === 'object' && !Array.isArray(row))) return value
      throw new TushareMcpError('Tushare MCP 返回了非表格数据。')
    }
    if (typeof value !== 'object') throw new TushareMcpError('Tushare MCP 返回了无法识别的响应格式。')
    const items = value.items
    const fields = value.fields
    if (Array.isArray(items) && Array.isArray(fields)) {
      return items
        .filter(item => Array.isArray(item))
        .map(item => Object.fromEntries(fields.map((field, index) => [field, item[index]])))
    }
    if (Array.isArray(items) && items.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
      return items
    }
    if (Array.isArray(value.rows)) return this.extractRows(value.rows)
    if (!Object.keys(value).length) return []
    throw new TushareMcpError(`无法识别的表格响应（响应字段：${Object.keys(value).sort().slice(0, 8).join(', ')}）`)
  }

  decodeResult(result) {
    const texts = Array.isArray(result && result.content)
      ? result.content
        .filter(item => item && item.type === 'text' && item.text)
        .map(item => item.text)
      : []
    if (result && result.isError) {
      throw new TushareMcpError(texts.join('\n').trim() || 'Tushare MCP 工具返回了错误。')
    }
    if (result && result.structuredContent !== undefined && result.structuredContent !== null) {
      return result.structuredContent
    }
    if (!texts.length) {
      throw new TushareMcpError('Tushare MCP 返回了没有内容的成功响应，无法区分“没有数据”与“响应丢失”，按失败处理。')
    }
    const parsed = []
    for (const text of texts) {
      const stripped = String(text || '').trim()
      if (!stripped) continue
      try {
        parsed.push(JSON.parse(stripped))
      } catch { /* keep parsing other blocks */ }
    }
    if (parsed.length === 1) return parsed[0]
    if (parsed.length > 1) return parsed
    throw new TushareMcpError('Tushare MCP 返回了无法解析的响应格式。')
  }

  async callRows(tool, argumentsObject = {}) {
    const stored = this.loadEndpoint()
    if (!stored.url) {
      throw new TushareMcpError('尚未配置 Tushare MCP 服务地址：请在投资页「配置 MCP」中填写并保存。')
    }
    if (!this._tools || this._toolsUrl !== stored.url) await this.listTools()
    const payloadArguments = this.adaptArguments(tool, argumentsObject)
    let lastError = null
    for (let attempt = 0; attempt < this.attempts; attempt += 1) {
      try {
        const result = await this.createClientSession(client => client.callTool(
          { name: tool, arguments: payloadArguments },
          undefined,
          { timeout: READ_TIMEOUT_MSEC }
        ))
        return this.extractRows(this.decodeResult(result))
      } catch (error) {
        lastError = error instanceof TushareMcpError
          ? error
          : new TushareMcpError(this.scrubErrorMessage(error), { transient: this.isTransientError(error), cause: error })
        if (!lastError.transient || attempt === this.attempts - 1) throw lastError
        const delay = RETRY_BASE_DELAY * (attempt + 1) * (0.75 + Math.random() * 0.5)
        await sleep(delay)
      }
    }
    throw lastError || new TushareMcpError('Tushare MCP 调用失败。')
  }

  async testConnection() {
    const tools = await this.listTools(true)
    const names = tools.map(tool => tool.name)
    const probe = ['trade_cal', 'daily', 'stock_basic'].find(name => names.includes(name))
    if (!probe) {
      throw new TushareMcpError(`该地址没有可用的行情工具（已发现：${names.slice(0, 12).join(', ') || '无'}）`)
    }
    const args = { start_date: '20240101', end_date: '20240110' }
    if (probe === 'daily') args.ts_code = '000001.SZ'
    const query = { ...args, ...(probe !== 'trade_cal' ? { fields: ['ts_code', 'trade_date'] } : {}) }
    const rows = await this.callRows(probe, query)
    return {
      ok: true,
      tools: names.slice(0, 40),
      toolCount: names.length,
      probeTool: probe,
      probeRows: rows.length,
      summary: `连接成功：发现 ${names.length} 个工具，${probe} 探测返回 ${rows.length} 行。`
    }
  }

  normalizeFundCode(input) {
    const raw = String(input ?? '').trim().toUpperCase().replace(/\s+/g, '')
    if (!raw) return null
    let match = raw.match(/^(\d{6})(?:\.(OF|SH|SZ))?$/)
    let clean = ''
    let suffix = ''
    if (match) {
      clean = match[1]
      suffix = match[2] || ''
    } else {
      match = raw.match(/^(OF|SH|SZ)(\d{6})$/)
      if (!match) return null
      suffix = match[1]
      clean = match[2]
    }
    if (!suffix) {
      if (/^5/.test(clean)) suffix = 'SH'
      else if (/^(15|16|18)/.test(clean)) suffix = 'SZ'
      else suffix = 'OF'
    }
    const market = suffix === 'OF' ? 'O' : 'E'
    return { clean, suffix, tsCode: `${clean}.${suffix}`, market }
  }

  async fetchFundHistory(input, options = {}) {
    const info = this.normalizeFundCode(input)
    if (!info) throw new TushareMcpError(`基金代码格式不正确：${String(input ?? '').trim() || '空'}`)
    const stored = this.loadEndpoint()
    if (!stored.url) {
      throw new TushareMcpError('尚未配置 Tushare MCP 服务地址：请在投资页「配置 MCP」中填写并保存。')
    }
    const days = Math.min(Math.max(Number(options.days) || DEFAULT_HISTORY_DAYS, 30), 1500)
    const endDate = localDateString()
    const start = new Date()
    start.setDate(start.getDate() - days)
    const startDate = localDateString(start)
    const args = {
      ts_code: info.tsCode,
      start_date: compactDate(startDate),
      end_date: compactDate(endDate)
    }
    const errors = []
    let quoteRows = []
    let navRows = []
    if (info.market === 'E') {
      try {
        quoteRows = await this.callRows('fund_daily', args)
      } catch (error) {
        errors.push(error)
      }
    }
    try {
      navRows = await this.callRows('fund_nav', args)
    } catch (error) {
      errors.push(error)
    }
    if (errors.length && !quoteRows.length && !navRows.length) {
      throw errors[0]
    }
    const mapRows = (rows, dateKey, valueKey) => {
      const map = new Map()
      for (const row of rows) {
        if (!row || typeof row !== 'object') continue
        const date = isoDate(row[dateKey])
        const nav = toFiniteNumber(row[valueKey])
        if (!date || nav === null || nav < 0) continue
        map.set(date, nav)
      }
      return [...map.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, nav]) => ({ date, nav }))
    }
    const quoteSeries = mapRows(quoteRows, 'trade_date', 'close')
    const navSeries = mapRows(navRows, 'nav_date', 'unit_nav')
    const useQuote = info.market === 'E' && quoteSeries.length > 0
    const series = useQuote ? quoteSeries : navSeries
    return {
      code: info.clean,
      tsCode: info.tsCode,
      market: info.market,
      seriesSource: useQuote ? 'quote' : 'nav',
      rows: series,
      range: { start: startDate, end: endDate }
    }
  }

  async fetchLatestNavs(items = [], options = {}) {
    const stored = this.loadEndpoint()
    if (!stored.url) {
      return { configured: false, results: [], error: '尚未配置 Tushare MCP 服务地址：请在投资页「配置 MCP」中填写并保存。' }
    }
    const input = Array.isArray(items) ? items : []
    const results = []
    const seen = new Map()
    const days = Number(options.days) || LATEST_LOOKBACK_DAYS
    for (const item of input) {
      const holdingId = item && item.holdingId !== undefined ? item.holdingId : null
      const rawCode = item && item.code ? String(item.code).trim() : ''
      if (!rawCode) {
        results.push({ holdingId, code: '', ok: false, error: '缺少基金代码' })
        continue
      }
      const info = this.normalizeFundCode(rawCode)
      if (!info) {
        results.push({ holdingId, code: rawCode, ok: false, error: '基金代码格式不正确' })
        continue
      }
      try {
        let entry = seen.get(info.clean)
        if (!entry) {
          entry = this.fetchFundHistory(info.tsCode, { days })
          seen.set(info.clean, entry)
        }
        const history = await entry
        const latest = history.rows[history.rows.length - 1]
        if (!latest) {
          results.push({ holdingId, code: rawCode, tsCode: history.tsCode, ok: false, error: 'Tushare MCP 未返回最新净值' })
          continue
        }
        results.push({
          holdingId,
          code: rawCode,
          tsCode: history.tsCode,
          ok: true,
          nav: latest.nav,
          date: latest.date,
          seriesSource: history.seriesSource
        })
      } catch (error) {
        results.push({ holdingId, code: rawCode, ok: false, error: this.scrubErrorMessage(error) })
      }
    }
    return { configured: true, results }
  }
}

module.exports = { TushareMcpService, TushareMcpError }
