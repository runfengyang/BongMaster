const assert = require('node:assert/strict')
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { OpenCodeKernelService } = require('../electron/services/opencode-kernel-service')

function startMockProvider() {
  const requests = []
  const server = http.createServer((req, res) => {
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => {
      let payload = {}
      try { payload = JSON.parse(body) } catch { payload = {} }
      requests.push({ url: req.url, body, payload })
      const messages = Array.isArray(payload.messages) ? payload.messages : []
      const hasToolResult = messages.some(message => message.role === 'tool')
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' })
      const send = value => res.write(`data: ${JSON.stringify(value)}\n\n`)
      const base = { id: 'chatcmpl-check', object: 'chat.completion.chunk', created: Math.floor(Date.now() / 1000), model: 'mock-model' }
      if (!hasToolResult) {
        send({ ...base, choices: [{ index: 0, delta: { role: 'assistant', tool_calls: [{ index: 0, id: 'call_check', type: 'function', function: { name: 'shell', arguments: JSON.stringify({ command: 'echo mock-hello' }) } }] }, finish_reason: null }] })
        send({ ...base, choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] })
      } else {
        send({ ...base, choices: [{ index: 0, delta: { role: 'assistant', content: 'Mock ' }, finish_reason: null }] })
        send({ ...base, choices: [{ index: 0, delta: { content: 'answer done.' }, finish_reason: null }] })
        send({ ...base, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 120, completion_tokens: 45, total_tokens: 165 } })
      }
      res.write('data: [DONE]\n\n')
      res.end()
    })
  })
  return new Promise(resolve => {
    server.requests = requests
    server.listen(0, '127.0.0.1', () => resolve(server))
  })
}

async function waitFor(fn, timeout = 10000, interval = 100) {
  const until = Date.now() + timeout
  while (Date.now() < until) {
    if (await fn()) return true
    await new Promise(resolve => setTimeout(resolve, interval))
  }
  return false
}

async function main() {
  const server = await startMockProvider()
  const port = server.address().port
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bong-opencode-check-'))
  const profile = path.join(tmp, 'profile')
  fs.mkdirSync(path.join(profile, 'config', 'opencode'), { recursive: true })
  fs.writeFileSync(path.join(profile, 'config', 'opencode', 'opencode.json'), JSON.stringify({
    $schema: 'https://opencode.ai/config.json',
    model: 'mock/mock-model',
    providers: {
      mock: {
        name: 'Mock',
        package: '@opencode/ai/providers/openai-compatible',
        settings: { baseURL: `http://127.0.0.1:${port}/v1`, apiKey: 'test' },
        models: { 'mock-model': { name: 'Mock Model', capabilities: { tools: true, input: ['text'], output: ['text'] }, limit: { context: 128000, output: 8000 } } }
      }
    }
  }, null, 2))
  const events = []
  const service = new OpenCodeKernelService({
    profileDir: profile,
    home: tmp,
    resolveBinary: () => path.resolve(__dirname, '..', 'vendor', 'opencode-runtime', 'opencode'),
    onEvent: (sessionId, frame) => { events.push({ sessionId, frame }) }
  })
  try {
    const status = await service.status(true)
    assert.equal(status.connected, true, status.error)
    assert.ok(status.version, 'OpenCode version should be reported')

    let models = []
    assert.ok(await waitFor(async () => {
      models = await service.listModels()
      return models.some(model => model.model === 'mock/mock-model')
    }, 8000, 250), 'mock model should be listed')
    assert.ok(!models.some(model => model.provider === 'opencode'), 'bundled opencode provider should be disabled by default')
    const mappedDefault = service.mapModelRow({ providerID: 'mock', modelID: 'm', name: 'M', variants: [{ id: 'low' }, { id: 'high' }], experimental: { defaultVariant: 'high' }, limit: { context: 1000 } })
    assert.equal(mappedDefault.default_effort, 'high', 'mapModelRow should expose experimental.defaultVariant as default_effort')
    assert.equal(service.mapModelRow({ providerID: 'mock', modelID: 'm', variants: [{ id: 'low' }], experimental: { defaultVariant: 'max' } }).default_effort, '', 'unknown defaultVariant should not be reported')
    const kernelDefault = await service.defaultModel()
    assert.equal(kernelDefault?.model, 'mock/mock-model', 'defaultModel should expose /api/model/default')
    const normalizedConfig = JSON.parse(fs.readFileSync(path.join(profile, 'config', 'opencode', 'opencode.json'), 'utf8'))
    assert.ok(normalizedConfig.disabled_providers.includes('opencode'), 'profile config should disable opencode provider')
    assert.ok(normalizedConfig.providers.mock.models['mock-model'].capabilities.input.includes('pdf'), 'existing custom provider should gain PDF/image attachment capability')

    const workdir = path.join(tmp, 'project')
    fs.mkdirSync(workdir, { recursive: true })
    const session = await service.createSession({ cwd: workdir, title: 'check session', agentConfig: { model: 'mock/mock-model' } })
    assert.ok(session.id)
    assert.equal(session.thinking, '', 'OpenCode variant "default" should normalize to empty thinking')

    let skills = []
    assert.ok(await waitFor(async () => {
      skills = await service.listSkills(session.id)
      return skills.some(skill => skill.name === 'bongmaster')
    }, 6000, 250), 'bundled bongmaster skill should be discovered')

    const side = await service.startSideChat(session.id)
    const sideSession = await service.getSession(side.agent_id)
    assert.equal(sideSession.parent_id, null, 'side chat should be an independent session')
    assert.ok(!(await service.listSessions()).some(item => item.id === side.agent_id), 'side chat should stay out of main session list')
    const rawSide = await service.apiData('GET', `/api/session/${encodeURIComponent(side.agent_id)}`)
    const sideRules = rawSide?.permissions || []
    assert.ok(sideRules.some(rule => rule.action === '*' && rule.effect === 'deny'), 'side chat should deny tools by default')
    assert.ok(!sideRules.some(rule => (rule.action === 'edit' || rule.action === 'shell') && rule.effect === 'allow'), 'side chat must not allow edit or shell')
    assert.ok(sideRules.some(rule => rule.action === 'read' && rule.effect === 'allow'), 'side chat should stay able to read files')

    assert.equal(await service.subscribe(session.id, ['main']), true)
    await service.request('PATCH', `/api/session/${encodeURIComponent(side.agent_id)}`, { body: { permissions: [{ action: '*', resource: '*', effect: 'allow' }] } })
    service.permissionSynced.delete(side.agent_id)
    await service.subscribe(session.id, ['main', side.agent_id])
    assert.ok(await waitFor(async () => {
      const existingSide = await service.apiData('GET', `/api/session/${encodeURIComponent(side.agent_id)}`)
      return (existingSide?.permissions || []).some(rule => rule.action === '*' && rule.effect === 'deny')
    }, 4000), 'existing side session should be locked read-only when attached')
    assert.ok(await waitFor(() => events.some(event => event.sessionId === session.id && event.frame.type === 'agent' && event.frame.agent_id === side.agent_id && event.frame.status === 'idle'), 4000), 'side subscribe should emit initial idle agent state')
    await new Promise(resolve => setTimeout(resolve, 400))
    await service.updateSession(session.id, { agentConfig: { permission_mode: 'auto' } })
    assert.equal(service.permissionModeOf(session.id), 'auto')
    assert.ok(JSON.parse(fs.readFileSync(path.join(profile, 'permission-modes.json'), 'utf8'))[session.id] === 'auto')
    assert.ok(events.some(event => event.sessionId === session.id && event.frame.type === 'agent' && event.frame.permission_mode === 'auto'), 'permission mode update should emit agent frame')
    const beforeResubscribe = events.length
    service.unsubscribe(session.id)
    assert.equal(await service.subscribe(session.id, ['main']), true)
    assert.ok(await waitFor(() => events.slice(beforeResubscribe).some(event => event.sessionId === session.id && event.frame.type === 'agent' && event.frame.permission_mode === 'auto'), 4000), 'initial agent state should include saved permission mode')

    const prompt = await service.submitPrompt(session.id, { content: [{ type: 'text', text: 'run echo' }], promptId: 'msg_check' })
    assert.ok(prompt.prompt_id)
    assert.ok(await waitFor(() => events.some(event => event.frame.type === 'turn.ended' && event.sessionId === session.id), 12000), 'turn should end')

    service.deliveredTurnBySession.set(session.id, 'msg_stale_steer')
    service.lastTurnBySession.set(session.id, 'msg_stale_steer')
    assert.equal((await service.listPrompts(session.id)).active, null, 'idle session must not report a stale active prompt')
    service.deliveredTurnBySession.delete(session.id)
    service.lastTurnBySession.delete(session.id)
    const steeredTurns = await service.convertMessagesToTurns([
      { id: 'msg_u1', type: 'user', text: 'first', time: { created: 1 } },
      { id: 'msg_a1', type: 'assistant', time: { created: 2, completed: 3 }, content: [{ type: 'text', text: 'done' }] },
      { id: 'msg_u2', type: 'user', text: 'steer', time: { created: 4 } },
      { id: 'msg_a2', type: 'assistant', time: { created: 5, completed: 6 }, content: [{ type: 'text', text: 'done2' }] }
    ], { sessionId: session.id })
    assert.deepEqual(steeredTurns.map(turn => turn.status), ['ended', 'ended'], 'all turns should settle when execution is idle')

    assert.ok(await waitFor(() => events.some(event => event.sessionId === '' && event.frame.type === 'session' && event.frame.turn_ended && event.frame.outcome === 'completed'), 4000), 'global session frame should mark turn completion')
    const staleSession = service.mapSession({ id: 'ses_stale', title: 'stale', time: { created: 1, updated: 2, busy: 1, idle: 0 } })
    assert.equal(staleSession.activity, 'idle', 'stale busy timestamp should not keep a session running')
    service.liveOf('ses_live').executing = true
    const liveSession = service.mapSession({ id: 'ses_live', title: 'live', time: { created: 1, updated: 2, busy: 1, idle: 0 } })
    assert.equal(liveSession.activity, 'turn', 'locally observed execution should mark a session running')
    service.liveOf('ses_live').executing = false

    const deltas = events.filter(event => event.frame.type === 'item.delta' && event.sessionId === session.id)
    assert.ok(deltas.some(event => String(event.frame.delta || '').includes('Mock')), 'streaming text delta should be emitted')
    assert.ok(events.some(event => event.frame.type === 'item.started' && event.frame.item?.type === 'tool_call'), 'tool item should be emitted')

    const turns = (await service.getTurns(session.id, { agentId: 'main' })).turns
    assert.equal(turns.length, 1)
    const items = turns[0].items
    assert.ok(items.some(item => item.type === 'user_message' && item.text === 'run echo'))
    const tool = items.find(item => item.type === 'tool_call')
    assert.ok(tool, 'tool_call item should be converted')
    assert.equal(tool.status, 'ended')
    assert.equal(tool.outcome, 'completed')
    assert.ok(String(tool.output || '').includes('mock-hello'))
    assert.ok(items.some(item => item.type === 'assistant_message' && item.text.includes('Mock answer done.')))
    const liveTextIds = new Set(events
      .filter(event => event.sessionId === session.id && (event.frame.type === 'item.started' || event.frame.type === 'item.ended') && event.frame.item?.type === 'assistant_message')
      .map(event => event.frame.item.item_id))
    const historyTextIds = items.filter(item => item.type === 'assistant_message').map(item => item.item_id)
    assert.ok(historyTextIds.length > 0 && historyTextIds.every(id => liveTextIds.has(id)), `history assistant item ids should match live item ids (${historyTextIds.join(',')} vs ${[...liveTextIds].join(',')})`)

    const sync = await service.getSessionSync(session.id)
    assert.ok(sync.messages.some(message => message.role === 'assistant' && message.content.includes('Mock answer done.')))
    assert.ok(sync.messages.some(message => message.role === 'tool' && message.toolName === 'Bash'))
    assert.ok(Array.isArray(sync.usage) && sync.usage.some(row => row.model === 'mock/mock-model' && row.input + row.output + row.cacheRead + row.cacheWrite > 0), 'assistant token usage should be returned for statistics')

    const context = await service.getContextSummary(session.id, 'main')
    assert.ok(Number(context.tokens?.max) > 0, 'context window should be reported')

    const formId = 'frm_check_question'
    await service.request('POST', `/api/session/${encodeURIComponent(session.id)}/form`, {
      body: {
        id: formId,
        title: 'Questions',
        metadata: { kind: 'question' },
        fields: [
          {
            key: 'q0',
            title: 'Layout',
            description: 'Which footer view should be the reference?',
            type: 'string',
            custom: true,
            options: [
              { value: 'Form', label: 'Form', description: 'Inspect the canonical Form footer' },
              { value: 'Prompt', label: 'Prompt', description: 'Return to the normal composer' }
            ]
          },
          {
            key: 'q1',
            title: 'Checks',
            description: 'Pick formatting previews',
            type: 'multiselect',
            custom: true,
            options: [
              { value: 'Diff', label: 'Diff', description: 'Emit an edit diff' },
              { value: 'Subagent', label: 'Subagent', description: 'Emit a subagent card' }
            ]
          }
        ]
      }
    })
    const formEvent = () => events.find(event => event.sessionId === session.id && event.frame.type === 'interaction' && event.frame.interaction_id === `form:${formId}` && event.frame.status === 'pending')
    assert.ok(await waitFor(() => Boolean(formEvent()), 5000), 'OpenCode question form should surface as a pending interaction')
    const interaction = formEvent().frame
    assert.equal(interaction.kind, 'question')
    assert.equal(interaction.request.questions.length, 2)
    assert.equal(interaction.request.questions[0].header, 'Layout')
    assert.equal(interaction.request.questions[0].question, 'Which footer view should be the reference?')
    assert.equal(interaction.request.questions[0].multi_select, false)
    assert.equal(interaction.request.questions[0].allow_other, true, 'question tool custom answers should expose the free-text input')
    assert.equal(interaction.request.questions[0].other_label, '其他（自定义回答）')
    assert.equal(interaction.request.questions[0].body, '')
    assert.deepEqual(interaction.request.questions[0].options.map(option => option.id), ['Form', 'Prompt'])
    assert.equal(interaction.request.questions[1].multi_select, true)
    assert.equal(interaction.request.questions[1].allow_other, true)

    const listedInteractions = await service.listInteractions(session.id)
    assert.ok(listedInteractions.some(item => item.interaction_id === `form:${formId}` && item.kind === 'question'), 'pending question form should be listed when refreshing interactions')

    await service.resolveInteraction(session.id, `form:${formId}`, {
      kind: 'question',
      answers: {
        q0: { kind: 'single', option_id: 'Form' },
        q1: { kind: 'multi_with_other', option_ids: ['Diff'], other_text: 'Custom' }
      }
    })
    assert.ok(await waitFor(() => events.some(event => event.sessionId === session.id && event.frame.type === 'interaction' && event.frame.interaction_id === `form:${formId}` && event.frame.status === 'resolved'), 5000), 'resolved question form should emit a resolved interaction')
    const pendingForms = await service.apiData('GET', `/api/session/${encodeURIComponent(session.id)}/form`)
    assert.ok(!(Array.isArray(pendingForms) ? pendingForms : []).some(form => form.id === formId), 'answered form should be removed from pending forms')

    const skipFormId = 'frm_check_skip'
    await service.request('POST', `/api/session/${encodeURIComponent(session.id)}/form`, {
      body: {
        id: skipFormId,
        title: 'Questions',
        metadata: { kind: 'question' },
        fields: [{ key: 'q0', title: 'Skip', description: 'Skip this?', type: 'string', custom: true, options: [{ value: 'Yes', label: 'Yes' }] }]
      }
    })
    assert.ok(await waitFor(() => events.some(event => event.sessionId === session.id && event.frame.type === 'interaction' && event.frame.interaction_id === `form:${skipFormId}` && event.frame.status === 'pending'), 5000), 'second question form should surface')
    await service.resolveInteraction(session.id, `form:${skipFormId}`, { kind: 'question', answers: { q0: { kind: 'skipped' } } })
    assert.ok(await waitFor(() => events.some(event => event.sessionId === session.id && event.frame.type === 'interaction' && event.frame.interaction_id === `form:${skipFormId}` && event.frame.status === 'resolved'), 5000), 'skipped question form should be resolved')

    const pdfUpload = await service.uploadFile({ buffer: Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n'), name: 'check.pdf', mediaType: 'application/pdf' })
    const beforePdf = server.requests.length
    await service.submitPrompt(session.id, {
      content: [
        { type: 'text', text: 'read the attached pdf' },
        { type: 'file', file_id: pdfUpload.id, name: pdfUpload.name, media_type: 'application/pdf' }
      ],
      promptId: 'msg_pdf_check'
    })
    assert.ok(await waitFor(() => server.requests.length > beforePdf, 6000), 'PDF prompt should reach the provider')
    const pdfBody = server.requests[server.requests.length - 1].body
    assert.ok(pdfBody.includes('application/pdf'), 'PDF attachment should be forwarded to the model when capability is enabled')
    assert.ok(!pdfBody.includes('does not support pdf input'), 'PDF should not be replaced by a capability error')
    const pdfSync = await service.getSessionSync(session.id)
    const pdfUser = pdfSync.messages.find(message => message.role === 'user' && message.content.includes('read the attached pdf'))
    assert.ok(pdfUser, 'user message with PDF attachment should be synced')
    assert.ok(pdfUser.metadata.attachments.some(attachment => attachment.name === 'check.pdf' && attachment.kind === 'file'), 'synced user message should keep file attachments for display')

    const undo = await service.undoSession(session.id, { turnId: turns[0].turn_id })
    assert.deepEqual(undo.removed_turn_ids, [turns[0].turn_id])
    assert.equal((await service.getTurns(session.id, { agentId: 'main' })).turns.length, 0)

    service.saveCustomProvider({
      id: 'relay-check',
      name: 'Relay Check',
      baseURL: `http://127.0.0.1:${port}/v1`,
      apiKey: 'test',
      attachments: false,
      modelsText: 'relay-model | Relay Model | 64000'
    })
    service.saveCustomProvider({
      id: 'relay-resp',
      name: 'Relay Responses',
      protocol: 'openai_responses',
      baseURL: `http://127.0.0.1:${port}/v1`,
      apiKey: 'test',
      models: [{ id: 'resp-model', name: 'Resp Model', context: 256000 }]
    })
    const savedRelay = service.listCustomProviders()
    const chatProvider = savedRelay.find(provider => provider.id === 'relay-check')
    assert.ok(chatProvider && chatProvider.protocol === 'openai_chat', 'chat completions custom provider should be saved')
    assert.ok(chatProvider.models.some(model => model.id === 'relay-model' && model.name === 'Relay Model' && model.context === 64000), 'custom provider model metadata should be kept')
    const respProvider = savedRelay.find(provider => provider.id === 'relay-resp')
    assert.ok(respProvider && respProvider.protocol === 'openai_responses', 'responses custom provider should be saved')
    assert.equal(respProvider.attachments, true, 'custom providers should enable image/PDF input by default')
    assert.ok(respProvider.models.some(model => Array.isArray(model.input) && model.input.includes('pdf')), 'custom provider models should declare PDF input')
    assert.equal(chatProvider.attachments, false, 'attachment capability should be configurable')
    assert.deepEqual(chatProvider.models[0].input, ['text'], 'disabled attachment capability should stay text-only')
    await service.restartServer()
    let relayModels = []
    assert.ok(await waitFor(async () => {
      relayModels = await service.listModels()
      return relayModels.some(model => model.model === 'relay-check/relay-model') && relayModels.some(model => model.model === 'relay-resp/resp-model')
    }, 8000, 250), 'custom provider models should be listed after restart')
    service.removeCustomProvider('relay-check')
    service.removeCustomProvider('relay-resp')
    assert.ok(!service.listCustomProviders().some(provider => provider.id === 'relay-check' || provider.id === 'relay-resp'), 'custom provider should be removed')

    const clearedRoutes = []
    const originalApiData = service.apiData
    const originalRequest = service.request
    service.apiData = async function (method, route, options) {
      if (method === 'GET' && route.endsWith('/inbox')) {
        return [
          { id: 'queued_check_1', type: 'user', payload: { text: '继续' } },
          { id: 'queued_check_other', type: 'system', payload: {} }
        ]
      }
      return originalApiData.call(service, method, route, options)
    }
    service.request = async function (method, route, options) {
      if (method === 'POST' && route.includes('/interrupt')) return { interrupted: true }
      if (method === 'DELETE' && route.includes('/inbox/')) {
        clearedRoutes.push(route)
        return { ok: true }
      }
      return originalRequest.call(service, method, route, options)
    }
    try {
      await service.cancelSession(session.id)
      assert.ok(clearedRoutes.some(route => route.endsWith('/inbox/queued_check_1')), 'manual stop should clear queued user prompts')
      assert.ok(!clearedRoutes.some(route => route.endsWith('/inbox/queued_check_other')), 'non-user inbox entries should be kept')
    } finally {
      delete service.apiData
      delete service.request
    }

    console.log('opencode kernel check passed')
  } finally {
    service.dispose()
    server.close()
    await new Promise(resolve => setTimeout(resolve, 250))
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
