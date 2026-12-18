<script setup>
import { computed } from 'vue'
import { useKimiLiveStore } from '../../stores/kimi-live-store'
import { errorMessage } from '../../host/env'

const store = useKimiLiveStore()
const emit = defineEmits(['login'])
const status = computed(() => store.status)
const busy = computed(() => store.busy)
const kernelLabel = computed(() => store.kernelLabel || 'Kimi')
const state = computed(() => {
  if (!status.value) return { key: 'checking', label: `检查 ${kernelLabel.value}…`, short: '检查中' }
  if (status.value.authenticated) return { key: 'online', label: `${kernelLabel.value} 已连接`, short: '已连接' }
  if (status.value.connected) return { key: 'auth', label: `${kernelLabel.value} 需要配置`, short: '需配置' }
  return { key: 'offline', label: `${kernelLabel.value} 本地服务未启动`, short: '未启动' }
})
const detail = computed(() => {
  const value = status.value
  if (!value) return ''
  if (value.authenticated) return [value.product, value.version, `${value.host}:${value.port}`].filter(Boolean).join(' · ')
  return value.error || ''
})
const title = computed(() => detail.value ? `${state.value.label}\n${detail.value}` : state.value.label)

async function activate() {
  if (state.value.key === 'auth') {
    emit('login')
    return
  }
  if (state.value.key === 'offline') {
    try {
      await store.api?.restartServer?.()
      await store.refreshStatus(true)
      return
    } catch (failure) {
      store.error = errorMessage(failure)
    }
  }
  await store.refreshStatus(true)
}
</script>

<template>
  <button type="button" class="bp-kimi-dot" :class="[`is-${state.key}`, { 'is-busy': busy }]" :data-tooltip="title" :aria-label="state.label" @click="activate">
    <span class="bp-kimi-dot-mark" aria-hidden="true"></span>
    <span class="bp-kimi-dot-text">{{ state.short }}</span>
  </button>
</template>

<style scoped>
.bp-kimi-dot {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  flex: none;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--surface-2, #f1f1f0);
  color: var(--ink-4, #6f6e68);
  font-family: var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease, border-color 150ms ease;
}
.bp-kimi-dot-text { display: inline-block; line-height: 1; }
.bp-kimi-dot::after {
  content: attr(data-tooltip);
  position: absolute;
  top: calc(100% + 7px);
  left: -4px;
  z-index: 90;
  max-width: 236px;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--ink, #17181a);
  color: #fff;
  font: 10.5px/1.45 var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif);
  white-space: pre-line;
  text-align: left;
  opacity: 0;
  transform: translateY(-2px);
  pointer-events: none;
  box-shadow: 0 6px 18px rgb(23 24 26 / .18);
  transition: opacity 120ms ease, transform 120ms ease;
}
.bp-kimi-dot:hover::after, .bp-kimi-dot:focus-visible::after { opacity: 1; transform: none; }
.bp-kimi-dot:hover { filter: brightness(.97); }
.bp-kimi-dot-mark { position: relative; width: 6px; height: 6px; flex: none; border-radius: 50%; background: currentColor; transition: background 180ms ease; }
.bp-kimi-dot.is-online { background: var(--ok-soft, #e9f5ee); color: var(--ok, #15803d); }
.bp-kimi-dot.is-online .bp-kimi-dot-mark { background: currentColor; }
.bp-kimi-dot.is-online.is-busy .bp-kimi-dot-mark::after { content: ''; position: absolute; inset: -1px; border-radius: 50%; background: currentColor; opacity: .35; animation: kimi-dot-pulse 1.4s var(--kimi-ease-out, cubic-bezier(.16, 1, .3, 1)) infinite; }
.bp-kimi-dot.is-auth { background: var(--gold-soft, #f8f1e2); color: var(--gold, #8a6a25); }
.bp-kimi-dot.is-offline { background: var(--surface-2, #f1f1f0); color: var(--ink-4, #6f6e68); }
.bp-kimi-dot.is-checking { background: var(--surface-2, #f1f1f0); color: var(--ink-5, #85847e); }
@media (prefers-reduced-motion: reduce) {
  .bp-kimi-dot.is-online.is-busy .bp-kimi-dot-mark::after { animation: none; }
  .bp-kimi-dot::after { transition: none; }
}
</style>
