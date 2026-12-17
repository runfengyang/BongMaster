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
  try {
    if (window.electronAPI?.writeClipboardText) {
      await window.electronAPI.writeClipboardText(String(text ?? ''))
      return true
    }
    await navigator.clipboard.writeText(String(text ?? ''))
    return true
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
