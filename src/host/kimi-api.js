// Transport for the BongMaster AI chat view: the OpenCode kernel lives in the
// Electron main process, and every call goes through electronAPI.aiCall.

import { mediaUrlForFileId } from './env'

export class KimiApiError extends Error {
  constructor(message, options = {}) {
    super(String(message || 'AI 请求失败'))
    this.name = 'KimiApiError'
    this.code = Number(options.code) || 0
    this.status = Number(options.status) || 0
  }
}

const listeners = new Set()
let listening = false
let bridgeUnsubscribe = null

function emit(payload) {
  for (const listener of listeners) {
    try { listener(payload) } catch { /* a listener must not break the stream */ }
  }
}

function ensureListener() {
  if (listening) return
  listening = true
  if (window.electronAPI?.aiOnEvent) {
    bridgeUnsubscribe = window.electronAPI.aiOnEvent(payload => emit(payload))
  }
}

export async function invoke(method, args = []) {
  ensureListener()
  if (!window.electronAPI?.aiCall) {
    throw new KimiApiError('AI 对话需要在 BongMaster 桌面应用中运行')
  }
  const result = await window.electronAPI.aiCall(String(method), Array.isArray(args) ? args : [])
  if (result && typeof result === 'object' && 'ok' in result) {
    if (result.ok) return result.value
    const detail = result.error || {}
    throw new KimiApiError(detail.message || 'AI 请求失败', { code: detail.code, status: detail.status })
  }
  return result
}

function fileIdFromMediaUrl(value) {
  const raw = String(value || '')
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol === 'bongmaster-media:') {
      const match = /^\/media\/([^/]+)$/.exec(url.pathname)
      return match ? decodeURIComponent(match[1]) : ''
    }
    const match = /\/api\/ai\/media\/([^/?#]+)/.exec(raw)
    return match ? decodeURIComponent(match[1]) : ''
  } catch {
    try { return decodeURIComponent(raw) } catch { return raw }
  }
}

async function uploadPayload(input = {}) {
  const name = String(input?.name || 'attachment')
  const mediaType = String(input?.mediaType || input?.blob?.type || '')
  let bytes = input?.buffer
  if (!bytes && input?.blob) bytes = new Uint8Array(await input.blob.arrayBuffer())
  if (!bytes) throw new KimiApiError('没有可上传的文件')
  if (bytes instanceof ArrayBuffer) bytes = new Uint8Array(bytes)
  if (ArrayBuffer.isView(bytes)) {
    const view = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    bytes = view.slice()
  } else if (Array.isArray(bytes)) {
    bytes = Uint8Array.from(bytes)
  }
  return { name, mediaType, buffer: bytes }
}

export const kimiApi = {
  available: true,

  async status(force = false) {
    return invoke('kimi.status', [Boolean(force)])
  },
  async restartServer() {
    return invoke('kimi.restartServer', [])
  },
  async connect() {
    return invoke('kimi.connect', [])
  },
  async subscribe(sessionId, agentIds = ['main']) {
    const id = String(sessionId || '')
    if (!id) throw new KimiApiError('缺少会话 id')
    return invoke('kimi.subscribe', [id, agentIds.map(String).filter(Boolean)])
  },
  async unsubscribe(sessionId) {
    const id = String(sessionId || '')
    if (!id) return true
    return invoke('kimi.unsubscribe', [id])
  },
  onEvent(callback) {
    ensureListener()
    listeners.add(callback)
    return () => listeners.delete(callback)
  },

  async sessions() {
    return invoke('kimi.sessions', [])
  },
  async getSession(sessionId) {
    return invoke('kimi.getSession', [sessionId])
  },
  async createSession(input = {}) {
    return invoke('kimi.createSession', [input])
  },
  async updateProfile(sessionId, input = {}) {
    return invoke('kimi.updateProfile', [sessionId, input])
  },
  async forkSession(sessionId, input = {}) {
    return invoke('kimi.forkSession', [sessionId, input])
  },
  async deleteSession(sessionId) {
    return invoke('kimi.deleteSession', [sessionId])
  },
  async archiveSession(sessionId) {
    return invoke('kimi.archiveSession', [sessionId])
  },
  async restoreSession(sessionId) {
    return invoke('kimi.restoreSession', [sessionId])
  },
  async turns(sessionId, options = {}) {
    const payload = { agentId: options.agentId || 'main' }
    if (options.pageSize !== undefined) payload.pageSize = options.pageSize
    if (Number.isInteger(options.beforeOrdinal)) payload.beforeOrdinal = options.beforeOrdinal
    return invoke('kimi.turns', [sessionId, payload])
  },
  async submitPrompt(sessionId, input = {}) {
    return invoke('kimi.submitPrompt', [sessionId, input])
  },
  async steerPrompt(sessionId, input = {}) {
    return invoke('kimi.steerPrompt', [sessionId, input])
  },
  async prompts(sessionId) {
    return invoke('kimi.prompts', [sessionId])
  },
  async steerPrompts(sessionId, promptIds) {
    return invoke('kimi.steerPrompts', [sessionId, promptIds])
  },
  async abortPrompt(sessionId, promptId) {
    return invoke('kimi.abortPrompt', [sessionId, promptId])
  },
  async cancel(sessionId, agentId) {
    return invoke('kimi.cancel', [sessionId, agentId])
  },
  async continueTurn(sessionId) {
    return invoke('kimi.continueTurn', [sessionId])
  },
  async contextSummary(sessionId, agentId = 'main') {
    return invoke('kimi.contextSummary', [sessionId, agentId || 'main'])
  },
  async contextItems(sessionId, options = {}) {
    return invoke('kimi.contextItems', [sessionId, options])
  },
  async startSideChat(sessionId) {
    return invoke('kimi.startSideChat', [sessionId])
  },
  async closeAgent(sessionId, agentId) {
    return invoke('kimi.closeAgent', [sessionId, agentId])
  },
  async compact(sessionId) {
    return invoke('kimi.compact', [sessionId])
  },
  async undo(sessionId, input = {}) {
    return invoke('kimi.undo', [sessionId, input])
  },
  async generateTitle(sessionId) {
    return invoke('kimi.generateTitle', [sessionId])
  },
  async skills(sessionId) {
    const rows = await invoke('kimi.skills', [sessionId])
    return Array.isArray(rows) ? rows : []
  },
  async activateSkill(sessionId, input = {}) {
    return invoke('kimi.activateSkill', [sessionId, input])
  },
  async workspaceSkills(workspaceId) {
    const rows = await invoke('kimi.workspaceSkills', [workspaceId])
    return Array.isArray(rows) ? rows : []
  },
  async interactions(sessionId) {
    const rows = await invoke('kimi.interactions', [sessionId])
    return Array.isArray(rows) ? rows : []
  },
  async resolveInteraction(sessionId, interactionId, body) {
    return invoke('kimi.resolveInteraction', [sessionId, interactionId, body])
  },
  async taskCommand(type, input = {}) {
    return invoke('kimi.taskCommand', [type, input])
  },

  async models() {
    const rows = await invoke('kimi.models', [])
    return Array.isArray(rows) ? rows : []
  },
  async defaultModel() {
    return invoke('kimi.defaultModel', [])
  },
  async saveConversationText(name, content) {
    return invoke('kimi.saveText', [name, content])
  },
  async providers() {
    const rows = await invoke('kimi.providers', [])
    return Array.isArray(rows) ? rows : []
  },
  async authStatus() {
    return invoke('kimi.authStatus', [])
  },
  async providerDetail(id) {
    return invoke('kimi.providerDetail', [id])
  },
  async providerSave(input = {}) {
    return invoke('kimi.providerSave', [input])
  },
  async providerDelete(id) {
    return invoke('kimi.providerDelete', [id])
  },
  async ensureWorkspace(root) {
    return invoke('kimi.ensureWorkspace', [root])
  },
  async suggestFiles(input = {}) {
    return invoke('kimi.suggestFiles', [input])
  },

  async uploadFile(input = {}) {
    const payload = await uploadPayload(input)
    return invoke('kimi.uploadFile', [payload])
  },
  async cacheFile(input = {}) {
    const fileId = String(input.fileId || '')
    if (!fileId) return { url: '' }
    return { url: mediaUrlForFileId(fileId) }
  },
  async copyImageFile(url) {
    const fileId = fileIdFromMediaUrl(url)
    if (fileId && window.electronAPI?.copyChatImage) {
      return window.electronAPI.copyChatImage(fileId)
    }
    return false
  },
  async saveImageFile(url, name) {
    const fileId = fileIdFromMediaUrl(url)
    if (fileId && window.electronAPI?.saveChatImage) {
      return window.electronAPI.saveChatImage(fileId, name || 'image')
    }
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = String(name || 'image')
    anchor.rel = 'noopener'
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    return { canceled: false }
  },

  async syncSessions() {
    return true
  },
  async projectForSource() {
    return null
  },
  async setMode() {
    return 'opencode'
  }
}

export default kimiApi
