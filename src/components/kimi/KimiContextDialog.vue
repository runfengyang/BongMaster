<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useKimiLiveStore } from '../../stores/kimi-live-store'
import { errorMessage } from '../../host/env'

const AUTO_COMPACT_RATIO = 0.85
const RESERVED_TOKENS = 50000
const PALETTE = ['#3d7fbd', '#6f8fd6', '#8e7cc3', '#c99a4a', '#4fa88b', '#d57e8f', '#7d95ab', '#b68768']

const ROLE_LABELS = {
  system: '系统提示词',
  definition: '工具定义',
  user: '用户消息',
  reminder: '系统提醒',
  skill: '技能',
  assistant: '模型回复',
  tool: '工具结果',
  compaction: '压缩摘要',
  unknown: '其他'
}

const props = defineProps({
  open: { type: Boolean, default: false },
  sessionId: { type: String, default: '' },
  agentId: { type: String, default: 'main' },
  modelLabel: { type: String, default: '' },
  modelId: { type: String, default: '' },
  models: { type: Array, default: () => [] },
  fallbackTokens: { type: Number, default: 0 },
  fallbackMax: { type: Number, default: 0 },
  compacting: { type: Boolean, default: false },
  canCompact: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'compact', 'pick-model'])

const store = useKimiLiveStore()
const loading = ref(false)
const error = ref('')
const summary = ref(null)
const mode = ref('used')
const expanded = ref('')
const itemsLoading = ref('')
const itemsError = reactive({})
const itemsCache = reactive({})
const itemsTotal = reactive({})
const windowOpen = ref(false)
const barEl = ref(null)
let serial = 0
let itemsSerial = 0
let dragCleanup = null

const api = computed(() => store.api)

const used = computed(() => {
  const value = Number(summary.value?.tokens?.used)
  return Number.isFinite(value) && value > 0 ? value : Number(props.fallbackTokens) || 0
})
const max = computed(() => {
  const value = Number(summary.value?.tokens?.max)
  return Number.isFinite(value) && value > 0 ? value : Number(props.fallbackMax) || 0
})
const ratio = computed(() => (max.value > 0 ? Math.max(0, Math.min(1, used.value / max.value)) : 0))
const remaining = computed(() => Math.max(0, max.value - used.value))
const percentText = computed(() => {
  const value = ratio.value * 100
  if (value <= 0) return '0'
  if (value < 10) return value.toFixed(1).replace(/\.0$/, '')
  return String(Math.round(value))
})
const reserved = computed(() => (max.value > RESERVED_TOKENS ? RESERVED_TOKENS : 0))
const kernelThresholdPct = computed(() => {
  if (max.value <= 0) return AUTO_COMPACT_RATIO * 100
  const ratioLimit = max.value * AUTO_COMPACT_RATIO
  const reservedLimit = reserved.value > 0 ? max.value - reserved.value : max.value
  return (Math.min(ratioLimit, reservedLimit) / max.value) * 100
})
const customThreshold = computed(() => {
  const value = Number(store.autoCompactThreshold)
  return Number.isFinite(value) && value > 0 ? value : null
})
const maxDragPct = computed(() => Math.max(1, kernelThresholdPct.value))
const minDragPct = computed(() => Math.min(50, maxDragPct.value))
const thresholdPct = computed(() => {
  if (customThreshold.value == null) return kernelThresholdPct.value
  return Math.min(maxDragPct.value, Math.max(minDragPct.value, customThreshold.value * 100))
})
const thresholdLabel = computed(() => `${thresholdPct.value.toFixed(1).replace(/\.0$/, '')}%`)
const thresholdDraggable = computed(() => max.value > 0 && maxDragPct.value - minDragPct.value >= 0.5)

const groups = computed(() => {
  const rows = Array.isArray(summary.value?.groups) ? summary.value.groups : []
  const total = used.value || rows.reduce((sum, row) => sum + (Number(row.tokens) || 0), 0) || 1
  return rows
    .map(row => {
      const role = String(row.role || 'unknown')
      const tokens = Number(row.tokens) || 0
      return {
        role,
        label: ROLE_LABELS[role] || role,
        count: Number(row.count) || 0,
        tokens,
        usedShare: total > 0 ? tokens / total : 0,
        windowShare: max.value > 0 ? tokens / max.value : 0
      }
    })
    .filter(row => row.tokens > 0)
    .sort((a, b) => b.tokens - a.tokens)
    .map((row, index) => ({ ...row, color: PALETTE[index % PALETTE.length] }))
})

const barBase = computed(() => {
  if (mode.value === 'window') return max.value || 1
  const sum = groups.value.reduce((total, row) => total + row.tokens, 0)
  return used.value || sum || 1
})

const modelGroups = computed(() => {
  const map = new Map()
  for (const model of props.models || []) {
    const provider = model.provider_name || model.provider || '其他'
    if (!map.has(provider)) map.set(provider, [])
    map.get(provider).push(model)
  }
  return [...map.entries()].map(([provider, items]) => ({ provider, items }))
})

const compactModelPref = computed(() => store.compactModel || { model: '', thinking: '' })
const compactTarget = computed(() => (props.models || []).find(model => model.model === compactModelPref.value.model) || null)
const compactEfforts = computed(() => (Array.isArray(compactTarget.value?.support_efforts) ? compactTarget.value.support_efforts : []))
function effortLabel(level) {
  const value = String(level || '')
  return value.length <= 4 ? value.charAt(0).toUpperCase() + value.slice(1) : value
}
const compactSummary = computed(() => {
  if (!compactModelPref.value.model) return '跟随主模型'
  const name = compactTarget.value?.display_name || compactTarget.value?.model || compactModelPref.value.model
  const level = compactModelPref.value.thinking || compactTarget.value?.default_effort || ''
  return level ? `${name} · ${effortLabel(level)}` : name
})
function onPickCompactModel(event) {
  const modelId = String(event.target.value || '')
  if (!modelId) { store.setCompactModel({ model: '', thinking: '' }); return }
  const model = (props.models || []).find(item => item.model === modelId)
  const efforts = Array.isArray(model?.support_efforts) ? model.support_efforts : []
  const keep = compactModelPref.value.thinking
  const thinking = efforts.length ? (efforts.includes(keep) ? keep : (model.default_effort || efforts[0])) : ''
  store.setCompactModel({ model: modelId, thinking })
}
function onPickCompactThinking(event) {
  store.setCompactModel({ model: compactModelPref.value.model, thinking: String(event.target.value || '') })
}

function trimZeros(value) {
  return value.replace(/\.?0+$/, '')
}

function formatTokens(value) {
  const size = Math.max(0, Number(value) || 0)
  if (size >= 1000000) return `${trimZeros((size / 1000000).toFixed(2))}M`
  if (size >= 1000) return `${trimZeros((size / 1000).toFixed(1))}k`
  return String(Math.round(size))
}

function sharePercent(share) {
  const value = Math.max(0, Number(share) || 0) * 100
  if (value >= 100) return '100%'
  if (value >= 10) return `${value.toFixed(1).replace(/\.0$/, '')}%`
  return `${value.toFixed(2)}%`
}

function groupShare(group) {
  return mode.value === 'window' ? group.windowShare : group.usedShare
}

function barWidth(group) {
  return Math.max(0, Math.min(100, (group.tokens / barBase.value) * 100))
}

function previewText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim()
}

function applyThresholdPct(pct) {
  if (!thresholdDraggable.value) return
  const maxPct = maxDragPct.value
  const minPct = minDragPct.value
  const clamped = Math.max(minPct, Math.min(maxPct, pct))
  if (clamped >= maxPct - 0.1) {
    store.setAutoCompactThreshold(null)
    return
  }
  const snapped = Math.min(maxPct, Math.max(minPct, Math.round(clamped)))
  if (snapped >= maxPct - 0.1) {
    store.setAutoCompactThreshold(null)
    return
  }
  store.setAutoCompactThreshold(snapped / 100)
}

function dragFromClientX(clientX) {
  const rect = barEl.value?.getBoundingClientRect()
  if (!rect?.width) return
  applyThresholdPct(((clientX - rect.left) / rect.width) * 100)
}

function stopDrag() {
  if (dragCleanup) {
    dragCleanup()
    dragCleanup = null
  }
}

function beginDrag(event) {
  if (!thresholdDraggable.value) return
  event.preventDefault()
  dragFromClientX(event.clientX)
  stopDrag()
  const move = moveEvent => dragFromClientX(moveEvent.clientX)
  const up = () => stopDrag()
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  dragCleanup = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }
}

function onBarPointerDown(event) {
  if (event.button !== 0) return
  beginDrag(event)
}

function onHandleKey(event) {
  if (!thresholdDraggable.value) return
  const step = event.shiftKey ? 5 : 1
  if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
    event.preventDefault()
    event.stopPropagation()
    applyThresholdPct(thresholdPct.value - step)
  } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    event.preventDefault()
    event.stopPropagation()
    applyThresholdPct(thresholdPct.value + step)
  }
}

async function loadSummary() {
  const request = ++serial
  if (!props.sessionId || !api.value?.contextSummary) {
    summary.value = null
    error.value = ''
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    const data = await api.value.contextSummary(props.sessionId, props.agentId || 'main')
    if (request !== serial) return
    summary.value = data && typeof data === 'object' ? data : null
  } catch (failure) {
    if (request !== serial) return
    error.value = errorMessage(failure)
  } finally {
    if (request === serial) loading.value = false
  }
}

function resetItems() {
  itemsSerial += 1
  expanded.value = ''
  itemsLoading.value = ''
  for (const key of Object.keys(itemsCache)) delete itemsCache[key]
  for (const key of Object.keys(itemsTotal)) delete itemsTotal[key]
  for (const key of Object.keys(itemsError)) delete itemsError[key]
}

async function toggleGroup(role) {
  if (expanded.value === role) {
    expanded.value = ''
    return
  }
  expanded.value = role
  if (itemsCache[role]) return
  await loadItems(role)
}

async function loadItems(role) {
  if (!props.sessionId || !api.value?.contextItems) {
    itemsError[role] = '没有可读取的会话上下文'
    return
  }
  const request = ++itemsSerial
  const session = props.sessionId
  itemsLoading.value = role
  itemsError[role] = ''
  try {
    const data = await api.value.contextItems(session, {
      agentId: props.agentId || 'main',
      role,
      limit: 40,
      offset: 0
    })
    if (request !== itemsSerial || session !== props.sessionId) return
    const items = Array.isArray(data?.items) ? data.items : []
    itemsCache[role] = items
    itemsTotal[role] = Number(data?.total) || items.length
  } catch (failure) {
    if (request === itemsSerial && session === props.sessionId) itemsError[role] = errorMessage(failure)
  } finally {
    if (request === itemsSerial) itemsLoading.value = ''
  }
}

function onPickModel(event) {
  const next = String(event.target.value || '')
  if (!next || next === props.modelId) return
  emit('pick-model', next)
}

function onKeydown(event) {
  if (!props.open || event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  emit('close')
}

function onPointerDown(event) {
  if (!props.open) return
  const target = event.target
  if (target?.closest?.('.bp-ctx-pop, .bp-kimi-context-btn')) return
  emit('close')
}

watch(() => props.open, open => {
  if (!open) {
    windowOpen.value = false
    stopDrag()
    resetItems()
    return
  }
  mode.value = 'used'
  resetItems()
  loadSummary()
}, { immediate: true })

watch(() => props.sessionId, () => {
  resetItems()
  if (props.open) loadSummary()
})

watch(() => props.modelId, () => {
  resetItems()
  if (props.open) loadSummary()
})

watch(() => props.compacting, (next, previous) => {
  if (previous && !next && props.open) loadSummary()
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown, true)
  document.addEventListener('pointerdown', onPointerDown, true)
})
onBeforeUnmount(() => {
  stopDrag()
  window.removeEventListener('keydown', onKeydown, true)
  document.removeEventListener('pointerdown', onPointerDown, true)
})
</script>

<template>
  <div v-if="open" class="bp-ctx-pop" role="dialog" aria-label="上下文">
    <header class="ctx-head">
      <h3>上下文</h3>
      <div class="ctx-head-actions">
        <button type="button" class="ctx-icon" title="重新读取" aria-label="重新读取" :disabled="loading" @click="loadSummary">
          <svg :class="{ 'is-spin': loading }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.34 5.66"/><path d="M20 4v7h-7"/></svg>
        </button>
        <button type="button" class="ctx-icon" title="关闭" aria-label="关闭" @click="emit('close')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </div>
    </header>

    <div class="ctx-hero">
      <div class="ctx-percent">{{ percentText }}<span>%</span></div>
      <div class="ctx-nums">
        <strong>{{ formatTokens(used) }} / {{ formatTokens(max) }} tokens</strong>
        <span>剩余 {{ formatTokens(remaining) }}</span>
      </div>
    </div>

    <div class="ctx-bar-wrap">
      <span class="ctx-threshold" :style="{ left: `${thresholdPct}%` }">自动压缩 {{ thresholdLabel }}</span>
      <div ref="barEl" class="ctx-bar" :class="{ 'is-draggable': thresholdDraggable }" role="group" aria-label="上下文用量" @pointerdown="onBarPointerDown">
        <i class="ctx-fill" :style="{ width: `${ratio * 100}%` }"></i>
        <span class="ctx-marker" :style="{ left: `${thresholdPct}%` }"></span>
        <button
          type="button"
          class="ctx-handle"
          :style="{ left: `${thresholdPct}%` }"
          role="slider"
          aria-label="自动压缩阈值"
          :aria-valuemin="minDragPct"
          :aria-valuemax="maxDragPct"
          :aria-valuenow="Math.round(thresholdPct * 10) / 10"
          :aria-valuetext="thresholdLabel"
          :title="thresholdDraggable ? `拖动设置自动压缩阈值（当前 ${thresholdLabel}）` : undefined"
          :disabled="!thresholdDraggable"
          @pointerdown.stop.prevent="beginDrag"
          @keydown="onHandleKey"
        ></button>
      </div>
    </div>
    <div class="ctx-meta">
      <span>自动压缩已开启<template v-if="customThreshold"> · 已自定义</template></span>
      <span v-if="reserved">回复预留 {{ formatTokens(reserved) }}</span>
    </div>

    <div class="ctx-sec-head">
      <span class="ctx-sec-title">占用构成</span>
      <div class="ctx-toggle" role="tablist" aria-label="占用统计方式">
        <button type="button" role="tab" :aria-selected="mode === 'used'" :class="{ active: mode === 'used' }" @click="mode = 'used'">占已用</button>
        <button type="button" role="tab" :aria-selected="mode === 'window'" :class="{ active: mode === 'window' }" @click="mode = 'window'">占窗口</button>
      </div>
    </div>

    <div v-if="groups.length" class="ctx-comp" aria-hidden="true">
      <i v-for="group in groups" :key="group.role" :style="{ width: `${barWidth(group)}%`, background: group.color }"></i>
    </div>
    <p v-if="!groups.length" class="ctx-empty">{{ loading ? '正在读取…' : '暂无占用数据' }}</p>
    <ul v-else class="ctx-legend">
      <li v-for="group in groups" :key="group.role">
        <button type="button" class="ctx-legend-item" :class="{ active: expanded === group.role }" :aria-expanded="expanded === group.role" @click="toggleGroup(group.role)">
          <span class="ctx-dot" :style="{ background: group.color }"></span>
          <span class="ctx-name">{{ group.label }}</span>
          <span class="ctx-tok">{{ formatTokens(group.tokens) }}</span>
          <span class="ctx-pct">{{ sharePercent(groupShare(group)) }}</span>
        </button>
      </li>
    </ul>

    <div v-if="expanded" class="ctx-detail">
      <div class="ctx-detail-head">
        <span><span class="ctx-dot" :style="{ background: (groups.find(group => group.role === expanded) || {}).color }"></span>{{ (groups.find(group => group.role === expanded) || {}).label || expanded }}<small v-if="itemsTotal[expanded]"> · {{ itemsTotal[expanded] }} 项</small></span>
        <button type="button" class="ctx-detail-close" title="收起" aria-label="收起" @click="expanded = ''">×</button>
      </div>
      <p v-if="itemsLoading === expanded" class="ctx-empty">正在读取…</p>
      <p v-else-if="itemsError[expanded]" class="ctx-error">{{ itemsError[expanded] }}<button type="button" class="ctx-link" @click="loadItems(expanded)">重试</button></p>
      <div v-else class="ctx-items">
        <div v-for="(entry, index) in itemsCache[expanded] || []" :key="entry.id || index" class="ctx-item">
          <span class="ctx-item-preview" :title="previewText(entry.preview)"><strong v-if="entry.name">{{ entry.name }}</strong>{{ previewText(entry.preview) || '（无预览）' }}</span>
          <span class="ctx-item-tokens">{{ formatTokens(entry.tokens) }}</span>
        </div>
        <p v-if="itemsTotal[expanded] > (itemsCache[expanded] || []).length" class="ctx-empty">还有 {{ itemsTotal[expanded] - (itemsCache[expanded] || []).length }} 项</p>
      </div>
    </div>

    <p v-if="error" class="ctx-error">读取失败：{{ error }}<button type="button" class="ctx-link" @click="loadSummary">重试</button></p>

    <div v-if="windowOpen" class="ctx-window">
      <div class="ctx-window-row"><span>当前模型</span><strong>{{ modelLabel || modelId || '未加载模型' }}</strong></div>
      <div class="ctx-window-row"><span>窗口大小</span><strong>{{ formatTokens(max) }} tokens</strong></div>
      <div class="ctx-window-row"><span>自动压缩</span><strong>{{ thresholdLabel }}</strong></div>
      <label class="ctx-window-select">
        <span>切换模型</span>
        <select :value="modelId" @change="onPickModel">
          <option v-if="!modelId" value="">{{ store.kernelDefault?.display_name || store.kernelDefault?.model || '未加载模型' }}</option>
          <optgroup v-for="group in modelGroups" :key="group.provider" :label="group.provider">
            <option v-for="model in group.items" :key="model.model" :value="model.model">{{ model.display_name || model.model }} · {{ formatTokens(model.max_context_size) }}</option>
          </optgroup>
        </select>
      </label>
      <div class="ctx-window-row ctx-window-compact-head"><span>压缩模型</span><strong>{{ compactSummary }}</strong></div>
      <div class="ctx-window-selects">
        <label class="ctx-window-select">
          <span>模型</span>
          <select :value="compactModelPref.model" aria-label="压缩模型" @change="onPickCompactModel">
            <option value="">跟随主模型</option>
            <optgroup v-for="group in modelGroups" :key="group.provider" :label="group.provider">
              <option v-for="model in group.items" :key="model.model" :value="model.model">{{ model.display_name || model.model }}</option>
            </optgroup>
          </select>
        </label>
        <label class="ctx-window-select">
          <span>强度</span>
          <select :value="compactModelPref.thinking" aria-label="压缩强度" :disabled="!compactModelPref.model || !compactEfforts.length" @change="onPickCompactThinking">
            <option v-if="!compactModelPref.model" value="">跟随主模型</option>
            <option v-else-if="!compactEfforts.length" value="">—</option>
            <option v-for="level in compactEfforts" :key="level" :value="level">{{ effortLabel(level) }}</option>
          </select>
        </label>
      </div>
    </div>

    <footer class="ctx-actions">
      <button type="button" class="ctx-primary" :disabled="compacting || !canCompact" @click="emit('compact')">
        {{ compacting ? '正在压缩…' : '压缩上下文' }}
      </button>
      <button type="button" class="ctx-ghost" :aria-expanded="windowOpen" @click="windowOpen = !windowOpen">窗口设置</button>
    </footer>
  </div>
</template>

<style scoped>
.bp-ctx-pop { position: absolute; right: 8px; bottom: 43px; z-index: 42; display: flex; width: min(356px, calc(100vw - 28px)); max-height: min(70vh, 620px); flex-direction: column; gap: 10px; overflow: auto; padding: 16px 16px 14px; border: 1px solid var(--bm-border-default); border-radius: 18px; background: var(--bm-bg-card); box-shadow: 0 20px 55px -18px rgb(16 32 51 / .30), 0 2px 8px rgb(16 32 51 / .06); animation: bp-ctx-pop-in 180ms cubic-bezier(.2, .8, .2, 1) both; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--bm-text-muted) 30%, transparent) transparent; }
.ctx-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ctx-head h3 { margin: 0; color: var(--bm-text-primary); font: 600 15px/1.2 var(--bm-font-display); letter-spacing: -.01em; }
.ctx-head-actions { display: flex; align-items: center; gap: 4px; }
.ctx-icon { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); cursor: pointer; transition: background 140ms ease, color 140ms ease; }
.ctx-icon:hover:not(:disabled) { background: color-mix(in srgb, var(--bm-bg-sidebar) 80%, transparent); color: var(--bm-text-primary); }
.ctx-icon:disabled { cursor: default; }
.ctx-icon svg { width: 14px; height: 14px; }
.ctx-icon .is-spin { animation: bp-ctx-spin 1s linear infinite; }
.ctx-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.ctx-percent { color: var(--bm-text-primary); font: 650 34px/.95 var(--bm-font-display); letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
.ctx-percent span { margin-left: 2px; color: var(--bm-text-secondary); font-size: 17px; font-weight: 550; letter-spacing: 0; }
.ctx-nums { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; padding-bottom: 2px; color: var(--bm-text-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.ctx-nums strong { color: var(--bm-text-primary); font-size: 11.5px; font-weight: 600; }
.ctx-bar-wrap { position: relative; padding-top: 20px; }
.ctx-threshold { position: absolute; top: 1px; transform: translateX(-50%); color: var(--bm-text-muted); font-size: 10.5px; line-height: 1.3; white-space: nowrap; }
.ctx-bar { position: relative; height: 8px; border-radius: 999px; background: color-mix(in srgb, var(--bm-text-muted) 16%, transparent); }
.ctx-bar.is-draggable { cursor: ew-resize; touch-action: none; }
.ctx-fill { position: absolute; inset: 0 auto 0 0; max-width: 100%; border-radius: 999px; background: linear-gradient(90deg, color-mix(in srgb, var(--bm-accent-blue) 74%, #fff), var(--bm-accent-blue)); transition: width 320ms cubic-bezier(.2, .8, .2, 1); }
.ctx-marker { position: absolute; top: -3px; bottom: -3px; width: 1.5px; background: var(--bm-text-secondary); opacity: .55; transform: translateX(-50%); pointer-events: none; }
.ctx-handle { position: absolute; top: 50%; width: 16px; height: 16px; padding: 0; border: 2px solid var(--bm-bg-card); border-radius: 50%; background: var(--bm-accent-blue); transform: translate(-50%, -50%); box-shadow: 0 1px 4px rgb(16 32 51 / .26); cursor: ew-resize; touch-action: none; transition: transform 120ms ease, box-shadow 120ms ease; }
.ctx-handle:hover:not(:disabled), .ctx-handle:focus-visible { transform: translate(-50%, -50%) scale(1.14); box-shadow: 0 0 0 4px color-mix(in srgb, var(--bm-accent-blue) 18%, transparent), 0 2px 6px rgb(16 32 51 / .24); outline: none; }
.ctx-handle:disabled { opacity: 0; pointer-events: none; }
.ctx-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--bm-text-muted); font-size: 10.5px; }
.ctx-sec-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ctx-sec-title { color: var(--bm-text-secondary); font-size: 12px; font-weight: 600; }
.ctx-toggle { display: inline-flex; padding: 2px; border-radius: 999px; background: color-mix(in srgb, var(--bm-bg-sidebar) 76%, transparent); }
.ctx-toggle button { height: 22px; padding: 0 9px; border: 0; border-radius: 999px; background: transparent; color: var(--bm-text-muted); font-size: 10.5px; cursor: pointer; transition: background 140ms ease, color 140ms ease; }
.ctx-toggle button:hover { color: var(--bm-text-primary); }
.ctx-toggle button.active { background: var(--bm-bg-card); color: var(--bm-text-primary); font-weight: 600; box-shadow: 0 1px 4px rgb(16 32 51 / .10); }
.ctx-comp { display: flex; width: 100%; height: 8px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--bm-text-muted) 14%, transparent); }
.ctx-comp i { height: 100%; flex: none; transition: width 280ms cubic-bezier(.2, .8, .2, 1); }
.ctx-empty { margin: 0; padding: 2px 0; color: var(--bm-text-muted); font-size: 11.5px; line-height: 1.5; }
.ctx-legend { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 6px; margin: 0; padding: 0; list-style: none; }
.ctx-legend li { min-width: 0; }
.ctx-legend-item { display: flex; align-items: center; gap: 4px; width: 100%; min-width: 0; padding: 4px 4px; border: 0; border-radius: 7px; background: transparent; color: var(--bm-text-primary); font: inherit; text-align: left; cursor: pointer; transition: background 120ms ease; }
.ctx-legend-item:hover, .ctx-legend-item.active { background: color-mix(in srgb, var(--bm-bg-sidebar) 76%, transparent); }
.ctx-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; }
.ctx-name { min-width: 0; flex: 1; overflow: hidden; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.ctx-tok { flex: none; color: var(--bm-text-muted); font-size: 9.5px; font-variant-numeric: tabular-nums; }
.ctx-pct { flex: none; min-width: 31px; color: var(--bm-text-secondary); font-size: 10px; text-align: right; font-variant-numeric: tabular-nums; }
.ctx-detail { display: flex; flex-direction: column; gap: 4px; padding: 8px 9px; border-radius: 10px; background: color-mix(in srgb, var(--bm-bg-sidebar) 68%, transparent); }
.ctx-detail-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--bm-text-secondary); font-size: 11px; font-weight: 600; }
.ctx-detail-head > span { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }
.ctx-detail-head small { color: var(--bm-text-muted); font-weight: 400; }
.ctx-detail-close { width: 20px; height: 20px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--bm-text-muted); font-size: 14px; line-height: 1; cursor: pointer; }
.ctx-detail-close:hover { background: var(--bm-bg-card); color: var(--bm-text-primary); }
.ctx-items { display: flex; max-height: 148px; flex-direction: column; gap: 1px; overflow: auto; }
.ctx-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 3px 0; }
.ctx-item-preview { min-width: 0; display: -webkit-box; overflow: hidden; color: var(--bm-text-secondary); font-size: 10.5px; line-height: 1.45; word-break: break-word; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.ctx-item-preview strong { margin-right: 5px; color: var(--bm-text-primary); font-weight: 600; }
.ctx-item-tokens { flex: none; color: var(--bm-text-muted); font-size: 10px; font-variant-numeric: tabular-nums; line-height: 1.5; }
.ctx-error { margin: 0; color: #b91c1c; font-size: 11px; line-height: 1.5; }
.ctx-link { margin-left: 5px; padding: 0; border: 0; background: transparent; color: var(--bm-accent-blue); font: inherit; text-decoration: underline; cursor: pointer; }
.ctx-window { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px solid var(--bm-border-subtle); }
.ctx-window-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--bm-text-secondary); font-size: 11.5px; }
.ctx-window-row strong { color: var(--bm-text-primary); font-weight: 600; font-variant-numeric: tabular-nums; }
.ctx-window-select { display: flex; flex-direction: column; gap: 5px; color: var(--bm-text-secondary); font-size: 11.5px; }
.ctx-window-select select { width: 100%; height: 30px; padding: 0 8px; border: 1px solid var(--bm-border-default); border-radius: 8px; background: var(--bm-bg-card); color: var(--bm-text-primary); font-size: 11.5px; }
.ctx-window-select select:disabled { opacity: .5; }
.ctx-window-compact-head { margin-top: 2px; padding-top: 8px; border-top: 1px solid var(--bm-border-subtle); }
.ctx-window-selects { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, .85fr); gap: 6px; }
.ctx-actions { display: flex; gap: 8px; margin-top: 2px; }
.ctx-primary, .ctx-ghost { display: inline-flex; flex: 1; align-items: center; justify-content: center; height: 34px; padding: 0 12px; border: 0; border-radius: 999px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: background 140ms ease, filter 140ms ease, transform 100ms ease, opacity 140ms ease; }
.ctx-primary { background: var(--bm-accent-blue); color: #fff; }
.ctx-primary:hover:not(:disabled) { filter: brightness(1.06); }
.ctx-primary:active:not(:disabled), .ctx-ghost:active { transform: scale(.985); }
.ctx-primary:disabled { opacity: .55; cursor: default; }
.ctx-ghost { background: color-mix(in srgb, var(--bm-bg-sidebar) 78%, transparent); color: var(--bm-text-secondary); }
.ctx-ghost:hover { background: color-mix(in srgb, var(--bm-bg-sidebar) 100%, transparent); color: var(--bm-text-primary); }
.ctx-legend-item:focus-visible, .ctx-icon:focus-visible, .ctx-toggle button:focus-visible, .ctx-primary:focus-visible, .ctx-ghost:focus-visible, .ctx-detail-close:focus-visible { outline: 2px solid color-mix(in srgb, var(--bm-accent-blue) 55%, transparent); outline-offset: 1px; }
@keyframes bp-ctx-pop-in { from { opacity: 0; transform: translateY(6px) scale(.985); } }
@keyframes bp-ctx-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .bp-ctx-pop { animation: none; }
  .ctx-fill, .ctx-comp i, .ctx-primary, .ctx-ghost, .ctx-legend-item, .ctx-toggle button, .ctx-handle { transition: none; }
  .is-spin { animation: none !important; }
}
</style>
