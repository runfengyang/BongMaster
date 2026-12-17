const FILE_CHANGE_TOOLS = new Set(['Write', 'write_file', 'write', 'Edit', 'edit_file', 'MultiEdit', 'apply_patch', 'patch', 'str_replace', 'edit'])
const TODO_TOOLS = new Set(['TodoList', 'update_plan', 'update_todo', 'TodoWrite'])
const BASH_TOOLS = new Set(['Bash', 'exec', 'exec_command', 'shell', 'local_shell'])
const READ_TOOLS = new Set(['Read', 'read_file', 'view_image'])
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'apply_patch', 'patch'])
const SEARCH_TOOLS = new Set(['Grep', 'Glob', 'web_search', 'search'])
const AGENT_TOOLS = new Set(['Agent', 'spawn_agent', 'agent'])

export function formatDuration(value) {
  const milliseconds = Number(value) || 0
  if (milliseconds <= 0) return ''
  const seconds = Math.max(1, Math.round(milliseconds / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m${seconds % 60 ? `${seconds % 60}s` : ''}`
  return `${Math.floor(minutes / 60)}h${minutes % 60 ? `${minutes % 60}m` : ''}`
}

export function toolTitle(message) {
  if (message.role === 'tool_result') return '工具输出'
  const name = message.tool_name || '工具'
  return {
    Bash: '运行',
    exec: '运行',
    exec_command: '运行',
    shell: '运行',
    Read: '读取',
    read_file: '读取',
    view_image: '查看',
    Edit: '编辑',
    Write: '写入',
    MultiEdit: '批量编辑',
    apply_patch: '修改',
    patch: '修改',
    Grep: '搜索',
    Glob: '查找',
    web_search: '搜索',
    update_plan: '待办',
    TodoList: '当前进度',
    Agent: '代理',
    Skill: 'Skill'
  }[name] || name
}

export function todoItemsOf(message) {
  const display = message?.metadata?.display
  if (display && display.kind === 'todo_list' && Array.isArray(display.items)) return display.items
  let args = {}
  try { args = JSON.parse(message?.content || '{}') } catch { args = {} }
  for (const key of ['todos', 'items', 'plan']) {
    if (Array.isArray(args[key]) && args[key].length && typeof args[key][0] === 'object') return args[key]
  }
  return []
}

export function toolSubtitle(message) {
  const display = message.metadata?.display || {}
  if (display.command) return String(display.command)
  if (display.path) return String(display.path)
  const todos = todoItemsOf(message)
  if (todos.length) {
    const done = todos.filter(item => ['done', 'completed'].includes(String(item.status || ''))).length
    return `${todos.length} 项 · ${done} 完成`
  }
  let args = {}
  try { args = JSON.parse(message.content || '{}') } catch { args = {} }
  const known = String(args.command || args.file_path || args.path || args.pattern || args.query || args.url || args.name || '').trim()
  if (known) return known
  const firstLine = String(message.content || '').split('\n').map(line => line.trim()).find(Boolean) || ''
  return firstLine.length > 96 ? `${firstLine.slice(0, 96)}…` : firstLine
}

export function toolIcon(message) {
  const name = String(message.tool_name || '')
  if (BASH_TOOLS.has(name)) return 'bash'
  if (READ_TOOLS.has(name)) return 'read'
  if (EDIT_TOOLS.has(name)) return 'edit'
  if (SEARCH_TOOLS.has(name)) return 'search'
  if (TODO_TOOLS.has(name)) return 'todo'
  if (AGENT_TOOLS.has(name)) return 'agent'
  return 'tool'
}

export function toolResult(message) {
  if (message.role === 'tool_result') return message.content
  return message.metadata?.result || ''
}

function countTextLines(value) {
  const text = String(value ?? '')
  return text ? text.split('\n').length : 0
}

function patchStats(patch) {
  let additions = 0
  let deletions = 0
  for (const line of String(patch || '').split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++')) additions += 1
    else if (line.startsWith('-') && !line.startsWith('---')) deletions += 1
  }
  return { additions, deletions }
}

function toolChangeStats(tool) {
  let args = {}
  try { args = JSON.parse(tool.content || '{}') } catch { args = {} }
  const name = String(tool.tool_name || '')
  if (name === 'apply_patch' || name === 'patch') return patchStats(args.patch || args.diff || args.input || args.content)
  if (name === 'MultiEdit') {
    let additions = 0
    let deletions = 0
    for (const edit of Array.isArray(args.edits) ? args.edits : []) {
      additions += countTextLines(edit.new_string)
      deletions += countTextLines(edit.old_string)
    }
    return { additions, deletions }
  }
  if (name === 'Edit' || name === 'edit_file' || name === 'str_replace' || name === 'edit') {
    return { additions: countTextLines(args.new_string || args.new_str), deletions: countTextLines(args.old_string || args.old_str) }
  }
  return { additions: countTextLines(args.content || args.file_text), deletions: 0 }
}

function toolFilePath(tool) {
  if (tool.metadata?.display?.path) return String(tool.metadata.display.path)
  let args = {}
  try { args = JSON.parse(tool.content || '{}') } catch { args = {} }
  return String(args.path || args.file_path || '').trim()
}

export function summarizeFileChanges(items) {
  const files = new Map()
  for (const tool of items || []) {
    if (tool.role !== 'tool') continue
    if (tool.metadata?.status === 'error') continue
    if (!FILE_CHANGE_TOOLS.has(String(tool.tool_name || ''))) continue
    const path = toolFilePath(tool)
    if (!path) continue
    const stat = toolChangeStats(tool)
    const entry = files.get(path) || { path, name: path.split('/').pop() || path, dir: path.split('/').slice(-2, -1)[0] || '', additions: 0, deletions: 0 }
    entry.additions += stat.additions
    entry.deletions += stat.deletions
    files.set(path, entry)
  }
  return [...files.values()]
}
