// Host bindings for the BongMaster AI chat view.

export function errorMessage(error) {
  return String(error?.message || error)
    .replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
}

export function droppedFilePath() {
  return ''
}

export async function readClipboard() {
  try {
    if (window.electronAPI?.readClipboardText) return await window.electronAPI.readClipboardText()
    return await navigator.clipboard.readText()
  } catch {
    return ''
  }
}

export async function writeClipboard(text) {
  const value = String(text ?? '')
  try {
    if (window.electronAPI?.writeClipboardText) {
      await window.electronAPI.writeClipboardText(value)
      return true
    }
  } catch { /* fall through to web clipboard */ }
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch { /* fall through to execCommand */ }
  try {
    const area = document.createElement('textarea')
    area.value = value
    area.setAttribute('readonly', '')
    area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none'
    document.body.appendChild(area)
    area.focus()
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return Boolean(ok)
  } catch {
    return false
  }
}

export function openExternal(url) {
  if (!url) return
  const value = String(url)
  if (window.electronAPI?.openExternal) {
    window.electronAPI.openExternal(value).catch(() => {})
    return
  }
  window.open(value, '_blank', 'noopener')
}

export function openLocalPath(path) {
  const value = String(path || '')
  if (!value) return
  if (window.electronAPI?.openPath) {
    window.electronAPI.openPath(value).catch(() => {})
    return
  }
}

export function mediaUrlForFileId(fileId) {
  const id = String(fileId || '')
  if (!id) return ''
  return `bongmaster-media://media/${encodeURIComponent(id)}`
}
