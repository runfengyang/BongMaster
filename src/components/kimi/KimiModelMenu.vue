<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  models: { type: Array, default: () => [] },
  current: { type: String, default: '' },
  thinking: { type: String, default: '' },
  storageKey: { type: String, default: 'bong:kimi:recent-models' },
  anchor: { type: Object, default: null }
})
const emit = defineEmits(['pick', 'thinking', 'close'])

const query = ref('')
const input = ref(null)
const providerOpen = ref(false)
const effortOpen = ref(false)
const providerFilter = ref('')
const menuRoot = ref(null)
const flyoutHover = ref(false)
const effortHover = ref(false)
const hoveredModel = ref(null)
const tipTop = ref(0)
const flyoutOnLeft = ref(false)
const menuStyle = ref({ position: 'fixed', left: '8px', bottom: '80px', right: 'auto', zIndex: 1500 })
let flyoutTimer = null

const providerLabel = model => model?.provider_name || model?.provider || '其他'
const currentProvider = computed(() => { const model = props.models.find(item => item.model === props.current); return model ? providerLabel(model) : '' })
const activeModel = computed(() => props.models.find(item => item.model === props.current) || null)
const efforts = computed(() => Array.isArray(activeModel.value?.support_efforts) ? activeModel.value.support_efforts : [])
const effectiveThinking = computed(() => String(props.thinking || activeModel.value?.default_effort || ''))
const thinkingDisplay = computed(() => {
  const value = effectiveThinking.value
  if (!value) return '—'
  return value.length <= 4 ? value.charAt(0).toUpperCase() + value.slice(1) : value
})

function recent() {
  try {
    const rows = JSON.parse(localStorage.getItem(props.storageKey || 'bong:kimi:recent-models') || '[]')
    return Array.isArray(rows) ? rows : []
  } catch { return [] }
}

function remember(id) {
  try {
    const rows = recent().filter(item => item !== id)
    localStorage.setItem(props.storageKey || 'bong:kimi:recent-models', JSON.stringify([id, ...rows].slice(0, 6)))
  } catch { /* ignore */ }
}

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return props.models.filter(model => {
    if (!needle) return true
    return [model.display_name, model.model, model.provider, model.provider_name].filter(Boolean).some(value => String(value).toLowerCase().includes(needle))
  })
})

const groups = computed(() => {
  const map = new Map()
  for (const model of filtered.value) {
    const provider = providerLabel(model)
    if (!map.has(provider)) map.set(provider, [])
    map.get(provider).push(model)
  }
  return [...map.entries()].map(([provider, items]) => ({ provider, items }))
})

const visibleGroups = computed(() => {
  if (query.value.trim()) return groups.value
  return providerFilter.value ? groups.value.filter(group => group.provider === providerFilter.value) : groups.value
})

const providers = computed(() => {
  const rows = []
  for (const model of props.models) {
    const provider = providerLabel(model)
    if (!rows.includes(provider)) rows.push(provider)
  }
  return rows
})

const recentModels = computed(() => {
  const ids = recent()
  if (props.current && !ids.includes(props.current)) ids.unshift(props.current)
  const byId = new Map(props.models.map(model => [model.model, model]))
  return ids.map(id => byId.get(id)).filter(Boolean).slice(0, 4)
})

function pick(model) {
  remember(model.model)
  emit('pick', model.model)
  emit('close')
}

function pickEffort(level) {
  emit('thinking', level)
  emit('close')
}

function placeFlyout() {
  const element = menuRoot.value
  if (!element) return
  const rect = element.getBoundingClientRect()
  flyoutOnLeft.value = window.innerWidth - rect.right < 230
}

function setProvider(provider) {
  providerFilter.value = provider
  placeFlyout()
}

function cancelFlyoutClose() {
  clearTimeout(flyoutTimer)
}

function scheduleFlyoutClose() {
  clearTimeout(flyoutTimer)
  flyoutTimer = setTimeout(() => {
    flyoutHover.value = false
    effortHover.value = false
    providerOpen.value = false
    effortOpen.value = false
  }, 160)
}

function enterProvider() {
  cancelFlyoutClose()
  hoveredModel.value = null
  flyoutHover.value = true
  effortHover.value = false
  placeFlyout()
}

const showProviderFlyout = computed(() => providerOpen.value || flyoutHover.value)

function formatContext(value) {
  const size = Number(value) || 0
  if (!size) return ''
  if (size >= 1000000) return `${Math.round(size / 1000000)}M`
  if (size >= 1000) return `${Math.round(size / 1000)}K`
  return String(size)
}

function modelCapabilities(model) {
  const caps = Array.isArray(model?.capabilities) ? model.capabilities : []
  const rows = []
  const context = formatContext(model?.max_context_size)
  if (context) rows.push(`${context} 上下文`)
  if (caps.includes('tool_use')) rows.push('工具调用')
  if (caps.includes('thinking')) rows.push('思考')
  if (caps.includes('image_in')) rows.push('图片输入')
  return rows
}

function showModelTip(model, event) {
  const menu = menuRoot.value
  if (!menu) return
  placeFlyout()
  const menuRect = menu.getBoundingClientRect()
  const targetRect = event.currentTarget.getBoundingClientRect()
  tipTop.value = Math.max(4, Math.round(targetRect.top - menuRect.top))
  hoveredModel.value = model
}

function hideModelTip() {
  hoveredModel.value = null
}
const showEffortFlyout = computed(() => effortOpen.value || effortHover.value)

function enterEffort() {
  cancelFlyoutClose()
  hoveredModel.value = null
  effortHover.value = true
  flyoutHover.value = false
  placeFlyout()
}

function toggleProvider() {
  hoveredModel.value = null
  providerOpen.value = !providerOpen.value
  if (providerOpen.value) effortOpen.value = false
}

function toggleEffort() {
  hoveredModel.value = null
  effortOpen.value = !effortOpen.value
  if (effortOpen.value) providerOpen.value = false
}

function effortLabel(level) {
  const value = String(level || '')
  return value.length <= 4 ? value.charAt(0).toUpperCase() + value.slice(1) : value
}

function focus() {
  nextTick(() => input.value?.focus())
}

function onMenuKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    emit('close')
    return
  }
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
  const items = [...(menuRoot.value?.querySelectorAll('[role="menuitem"]:not(:disabled), .bp-kimi-model-subitem:not(:disabled), .bp-kimi-model-action:not(:disabled)') || [])]
  if (!items.length) return
  event.preventDefault()
  const current = items.indexOf(document.activeElement)
  const next = (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length
  items[next]?.focus()
}

function positionMenu() {
  const trigger = props.anchor?.$el || props.anchor
  const host = trigger?.closest?.('.bp-kimi-composer')
  const rect = (host || trigger)?.getBoundingClientRect?.()
  if (!rect) return
  const pad = 8
  const width = Math.min(220, window.innerWidth - pad * 2)
  const rightEdge = Math.min(rect.right - 8, window.innerWidth - pad)
  const left = Math.max(pad, rightEdge - width)
  const bottom = Math.max(pad, Math.min(window.innerHeight - pad, window.innerHeight - (rect.bottom - 43)))
  menuStyle.value = { position: 'fixed', left: `${Math.round(left)}px`, bottom: `${Math.round(bottom)}px`, right: 'auto', zIndex: 1500 }
}
function onWindowResize() {
  if (props.open) positionMenu()
}

watch([showProviderFlyout, showEffortFlyout], ([provider, effort]) => {
  if (provider || effort) hoveredModel.value = null
})
watch([query, providerFilter], () => { hoveredModel.value = null })

watch(() => props.open, async value => {
  if (!value) return
  query.value = ''
  providerOpen.value = false
  effortOpen.value = false
  flyoutHover.value = false
  effortHover.value = false
  providerFilter.value = currentProvider.value
  positionMenu()
  await nextTick()
  positionMenu()
  placeFlyout()
  focus()
})

onMounted(() => window.addEventListener('resize', onWindowResize))
onUnmounted(() => {
  window.removeEventListener('resize', onWindowResize)
  clearTimeout(flyoutTimer)
})
</script>

<template>
  <Teleport to="body">
  <div v-if="open" ref="menuRoot" class="bp-kimi-menu bp-kimi-model-menu" :style="menuStyle" role="menu" aria-label="选择模型" @keydown="onMenuKeydown">
    <div class="bp-kimi-model-scroll">
      <template v-if="recentModels.length && !query">
        <p class="bp-kimi-model-heading">最近使用</p>
        <button v-for="model in recentModels" :key="`recent-${model.model}`" type="button" role="menuitem" class="bp-kimi-model-recent" @mouseenter="showModelTip(model, $event)" @mouseleave="hideModelTip" @click="pick(model)">
          <span class="bp-kimi-model-copy">
            <span class="bp-kimi-model-title">{{ model.display_name || model.model }}</span>
            <span class="bp-kimi-model-provider">{{ providerLabel(model) }}</span>
          </span>
          <svg v-if="model.model === current" class="bp-kimi-model-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>
        </button>
        <div class="bp-kimi-model-divider"></div>
      </template>

      <template v-for="group in visibleGroups" :key="group.provider">
        <p class="bp-kimi-model-heading">{{ group.provider }}</p>
        <button v-for="model in group.items" :key="model.model" type="button" role="menuitem" class="bp-kimi-model-item" @mouseenter="showModelTip(model, $event)" @mouseleave="hideModelTip" @click="pick(model)">
          <span class="bp-kimi-model-title">{{ model.display_name || model.model }}</span>
          <svg v-if="model.model === current" class="bp-kimi-model-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>
        </button>
      </template>
      <p v-if="!visibleGroups.length" class="bp-kimi-model-empty">没有匹配的模型</p>
    </div>

    <div class="bp-kimi-model-actions">
      <div class="bp-kimi-model-divider"></div>
      <button type="button" class="bp-kimi-model-action" :aria-expanded="showProviderFlyout" @mouseenter="enterProvider" @mouseleave="scheduleFlyoutClose" @focus="enterProvider" @click="enterProvider">
        <span>切换供应商</span>
        <span class="bp-kimi-model-action-value">
          {{ providerFilter || currentProvider || '全部' }}
          <svg class="bp-kimi-model-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </span>
      </button>
      <div v-if="showProviderFlyout" class="bp-kimi-model-sub is-flyout" :class="{ 'is-left': flyoutOnLeft }" @mouseenter="enterProvider" @mouseleave="scheduleFlyoutClose">
        <p class="bp-kimi-model-heading">供应商</p>
        <button v-for="provider in providers" :key="provider" type="button" class="bp-kimi-model-subitem" :class="{ active: provider === providerFilter }" @click="setProvider(provider)">
          <span>{{ provider }}</span>
          <svg v-if="provider === providerFilter" class="bp-kimi-model-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>
        </button>
      </div>

      <button type="button" class="bp-kimi-model-action" :disabled="!efforts.length" :aria-expanded="showEffortFlyout" @mouseenter="enterEffort" @mouseleave="scheduleFlyoutClose" @focus="enterEffort" @click="enterEffort">
        <span>思考强度</span>
        <span class="bp-kimi-model-action-value">
          {{ thinkingDisplay }}
          <svg v-if="efforts.length" class="bp-kimi-model-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </span>
      </button>
      <div v-if="showEffortFlyout && efforts.length" class="bp-kimi-model-sub is-flyout" :class="{ 'is-left': flyoutOnLeft }" @mouseenter="enterEffort" @mouseleave="scheduleFlyoutClose">
        <p class="bp-kimi-model-heading">思考强度</p>
        <button v-for="level in efforts" :key="level" type="button" class="bp-kimi-model-subitem" :class="{ active: level === effectiveThinking }" @click="pickEffort(level)">
          <span>{{ effortLabel(level) }}</span>
          <svg v-if="level === effectiveThinking" class="bp-kimi-model-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>
        </button>
      </div>
    </div>

    <div v-if="hoveredModel && !showProviderFlyout && !showEffortFlyout" class="bp-kimi-model-tip" :class="{ 'is-left': flyoutOnLeft }" :style="{ top: `${tipTop}px` }" aria-hidden="true">
      <strong>{{ hoveredModel.display_name || hoveredModel.model }}</strong>
      <span class="bp-kimi-model-tip-provider">{{ providerLabel(hoveredModel) }}</span>
      <p v-for="row in modelCapabilities(hoveredModel)" :key="row"><span>✓</span>{{ row }}</p>
    </div>
    <label class="bp-kimi-model-search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
      <input ref="input" v-model="query" type="search" placeholder="搜索模型" aria-label="搜索模型">
    </label>
  </div>
  </Teleport>
</template>

<style scoped>
.bp-kimi-menu { position: absolute; z-index: 40; border: 1px solid var(--bm-border-default); background: var(--bm-bg-card); box-shadow: 0 20px 55px -18px rgb(16 32 51 / .30), 0 2px 8px rgb(16 32 51 / .06); overflow: hidden; }
.bp-kimi-model-menu { right: 8px; bottom: 43px; display: flex; flex-direction: column; width: min(220px, calc(100vw - 32px)); max-height: min(560px, 65vh); border-radius: 18px; overflow: visible; animation: kimi-menu-in var(--kimi-duration-base) var(--kimi-ease-out); }
.bp-kimi-model-scroll { flex: 1 1 auto; min-height: 80px; max-height: min(340px, 46vh); overflow: auto; padding: 7px 4px 2px 6px; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--bm-text-muted) 30%, transparent) transparent; }
.bp-kimi-model-scroll::-webkit-scrollbar { width: 7px; }
.bp-kimi-model-scroll { -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 9px, #000 calc(100% - 12px), transparent 100%); mask-image: linear-gradient(to bottom, transparent 0, #000 9px, #000 calc(100% - 12px), transparent 100%); }
.bp-kimi-model-scroll::-webkit-scrollbar-track { background: transparent; margin: 8px 0; }
.bp-kimi-model-scroll::-webkit-scrollbar-thumb { border: 2px solid transparent; border-radius: 999px; background: color-mix(in srgb, var(--bm-text-muted) 32%, transparent); background-clip: padding-box; }
.bp-kimi-model-scroll::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--bm-text-muted) 55%, transparent); background-clip: padding-box; }
.bp-kimi-model-actions { position: relative; flex: none; padding: 0 8px 4px; background: var(--bm-bg-card); border-radius: 0 0 18px 18px; }
.bp-kimi-model-heading { margin: 3px 8px 2px; color: var(--bm-text-muted); font-size: 10.5px; line-height: 1.35; }
.bp-kimi-model-recent { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 8px; border: 0; border-radius: 9px; background: transparent; text-align: left; }
.bp-kimi-model-recent:hover { background: var(--bm-bg-hover); }
.bp-kimi-model-copy { display: flex; flex-direction: column; gap: 1px; flex: 1; min-width: 0; }
.bp-kimi-model-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--bm-text-primary); font-size: 13.5px; line-height: 1.4; }
.bp-kimi-model-provider { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--bm-text-muted); font-size: 11px; line-height: 1.35; }
.bp-kimi-model-item { display: flex; align-items: center; gap: 8px; min-width: 0; width: 100%; padding: 5px 8px; border: 0; border-radius: 9px; background: transparent; color: var(--bm-text-primary); font-size: 13.5px; text-align: left; }
.bp-kimi-model-item .bp-kimi-model-title { flex: 1; min-width: 0; }
.bp-kimi-model-item:hover { background: var(--bm-bg-hover); }
.bp-kimi-model-check { width: 15px; height: 15px; flex: none; color: var(--bm-accent-blue); }
.bp-kimi-model-divider { height: 1px; margin: 6px 6px; background: var(--bm-border-subtle); }
.bp-kimi-model-empty { margin: 16px 8px; color: var(--bm-text-muted); font-size: 11px; text-align: center; }
.bp-kimi-model-action { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 6px 8px; border: 0; border-radius: 9px; background: transparent; color: var(--bm-text-primary); font-size: 12.5px; text-align: left; }
.bp-kimi-model-action:hover:not(:disabled) { background: var(--bm-bg-hover); }
.bp-kimi-model-action:disabled { opacity: .55; }
.bp-kimi-model-action-value { display: inline-flex; align-items: center; gap: 3px; color: var(--bm-text-secondary); font-size: 11px; }
.bp-kimi-model-chevron { width: 13px; height: 13px; color: var(--bm-text-muted); }
.bp-kimi-model-sub { padding: 1px 4px 5px 9px; }
.bp-kimi-model-sub.is-flyout { position: absolute; bottom: 4px; left: calc(100% + 10px); z-index: 5; width: 138px; max-height: 280px; overflow: auto; padding: 5px; border: 1px solid var(--bm-border-default); border-radius: 12px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md, 0 14px 40px rgb(0 0 0 / .18)); }
.bp-kimi-model-sub.is-flyout.is-left { left: auto; right: calc(100% + 10px); }
.bp-kimi-model-sub.is-flyout .bp-kimi-model-heading { margin: 3px 6px 3px; }
.bp-kimi-menu.bp-kimi-model-menu { right: 8px; bottom: 43px; display: flex; flex-direction: column; width: min(220px, calc(100vw - 32px)); max-height: min(560px, 65vh); border-radius: 18px; overflow: visible; background: var(--bm-bg-card); box-shadow: 0 20px 55px -18px rgb(16 32 51 / .30), 0 2px 8px rgb(16 32 51 / .06); animation: kimi-menu-in var(--kimi-duration-base) var(--kimi-ease-out); }
.bp-kimi-model-tip { position: absolute; left: calc(100% + 10px); z-index: 6; width: 176px; padding: 9px 10px; border: 1px solid var(--bm-border-default); border-radius: 12px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md, 0 14px 40px rgb(0 0 0 / .16)); pointer-events: none; }
.bp-kimi-model-tip.is-left { left: auto; right: calc(100% + 10px); }
.bp-kimi-model-tip strong { display: block; overflow: hidden; color: var(--bm-text-primary); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.bp-kimi-model-tip-provider { display: block; margin-top: 1px; color: var(--bm-text-muted); font-size: 11px; }
.bp-kimi-model-tip p { display: flex; align-items: baseline; gap: 5px; margin: 4px 0 0; color: var(--bm-text-secondary); font-size: 11.5px; }
.bp-kimi-model-tip p span { color: var(--bm-text-muted); font-size: 10px; }
.bp-kimi-model-subitem { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; padding: 4px 7px; border: 0; border-radius: 7px; background: transparent; color: var(--bm-text-secondary); font-size: 12px; text-align: left; }
.bp-kimi-model-subitem:hover { background: var(--bm-bg-hover); color: var(--bm-text-primary); }
.bp-kimi-model-subitem.active { color: var(--bm-text-primary); }
.bp-kimi-model-sub.is-efforts { display: flex; flex-wrap: wrap; gap: 4px; padding: 0 9px 7px 9px; }
.bp-kimi-model-effort { height: 24px; padding: 0 9px; border: 1px solid var(--bm-border-subtle); border-radius: 999px; background: transparent; color: var(--bm-text-secondary); font-size: 10px; }
.bp-kimi-model-effort:hover { background: var(--bm-bg-hover); }
.bp-kimi-model-effort.active { border-color: var(--bm-accent-blue); background: var(--bm-accent-blue); color: #fff; }
.bp-kimi-model-search { display: flex; align-items: center; gap: 7px; height: 38px; padding: 0 12px; border-top: 1px solid var(--bm-border-subtle); color: var(--bm-text-muted); }
.bp-kimi-model-search svg { width: 14px; height: 14px; flex: none; }
.bp-kimi-model-search input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: 0; background: transparent; color: var(--bm-text-primary); font-size: 12px; }
.bp-kimi-model-search input::placeholder { color: var(--bm-text-muted); }
.bp-kimi-model-search input::-webkit-search-cancel-button { display: none; }
@media (prefers-reduced-motion: reduce) { .bp-kimi-model-menu { animation: none; } }

/* ── bencho-ui · model menu skin (teleported, self-contained tokens) ── */
.bp-kimi-menu.bp-kimi-model-menu {
  --ink: #17181a;
  --ink-2: #3c3b37;
  --ink-3: #5c5b56;
  --ink-4: #6f6e68;
  --ink-5: #85847e;
  --surface: #f7f7f6;
  --surface-2: #f1f1f0;
  --surface-3: #ecebe7;
  --edge: rgba(23, 24, 26, .08);
  --line-soft: rgba(23, 24, 26, .055);
  --bm-text-primary: var(--ink);
  --bm-text-secondary: var(--ink-3);
  --bm-text-muted: var(--ink-5);
  --bm-bg-card: #fff;
  --bm-bg-hover: var(--surface);
  --bm-border-default: var(--edge);
  --bm-border-subtle: var(--line-soft);
  --bm-accent-blue: var(--ink);
  --bm-font-body: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif;
  width: min(232px, calc(100vw - 32px));
  border: 1px solid var(--edge);
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05);
  font-family: var(--bm-font-body);
}
.bp-kimi-model-menu .bp-kimi-model-scroll { padding: 6px 4px 2px 6px; scrollbar-color: rgba(23, 24, 26, .16) transparent; }
.bp-kimi-model-menu .bp-kimi-model-actions { background: #fff; border-radius: 0 0 14px 14px; padding: 0 5px 5px; }
.bp-kimi-model-menu .bp-kimi-model-heading { margin: 3px 8px 2px; color: var(--ink-5); font-size: 9.5px; font-weight: 500; }
.bp-kimi-model-menu .bp-kimi-model-recent,
.bp-kimi-model-menu .bp-kimi-model-item { padding: 5px 8px; border-radius: 8px; }
.bp-kimi-model-menu .bp-kimi-model-recent:hover,
.bp-kimi-model-menu .bp-kimi-model-item:hover { background: var(--surface); }
.bp-kimi-model-menu .bp-kimi-model-title { color: var(--ink); font-size: 11.5px; font-weight: 500; }
.bp-kimi-model-menu .bp-kimi-model-provider { color: var(--ink-5); font-size: 9.5px; }
.bp-kimi-model-menu .bp-kimi-model-check { width: 12px; height: 12px; color: var(--ink); }
.bp-kimi-model-menu .bp-kimi-model-divider { height: 1px; margin: 5px 6px; background: var(--line-soft); }
.bp-kimi-model-menu .bp-kimi-model-action { min-height: 30px; padding: 5px 8px; border-radius: 8px; color: var(--ink-2); font-size: 11px; }
.bp-kimi-model-menu .bp-kimi-model-action:hover:not(:disabled) { background: var(--surface); color: var(--ink); }
.bp-kimi-model-menu .bp-kimi-model-action-value { color: var(--ink-4); font-size: 10px; }
.bp-kimi-model-menu .bp-kimi-model-chevron { width: 10px; height: 10px; color: var(--ink-5); }
.bp-kimi-model-menu .bp-kimi-model-sub.is-flyout { border: 1px solid var(--edge); border-radius: 12px; background: #fff; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05); }
.bp-kimi-model-menu .bp-kimi-model-subitem { min-height: 27px; padding: 4px 7px; border-radius: 7px; color: var(--ink-3); font-size: 11px; }
.bp-kimi-model-menu .bp-kimi-model-subitem:hover { background: var(--surface); color: var(--ink); }
.bp-kimi-model-menu .bp-kimi-model-subitem.active { color: var(--ink); font-weight: 500; }
.bp-kimi-model-menu .bp-kimi-model-tip { border: 1px solid var(--edge); border-radius: 12px; background: #fff; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05); }
.bp-kimi-model-menu .bp-kimi-model-tip strong { color: var(--ink); font-size: 11.5px; font-weight: 500; }
.bp-kimi-model-menu .bp-kimi-model-tip-provider { color: var(--ink-5); font-size: 9.5px; }
.bp-kimi-model-menu .bp-kimi-model-tip p { color: var(--ink-3); font-size: 10px; }
.bp-kimi-model-menu .bp-kimi-model-tip p span { color: var(--ink-4); }
.bp-kimi-model-menu .bp-kimi-model-search { height: 34px; padding: 0 10px; border-top: 1px solid var(--line-soft); color: var(--ink-4); }
.bp-kimi-model-menu .bp-kimi-model-search svg { width: 12px; height: 12px; }
.bp-kimi-model-menu .bp-kimi-model-search input { color: var(--ink); font-size: 11px; }
.bp-kimi-model-menu .bp-kimi-model-search input::placeholder { color: var(--ink-5); }
</style>
