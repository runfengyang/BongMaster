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
  if (!status.value) return { key: 'checking', label: `检查 ${kernelLabel.value}…` }
  if (status.value.authenticated) return { key: 'online', label: `${kernelLabel.value} 已连接` }
  if (status.value.connected) return { key: 'auth', label: `${kernelLabel.value} 需要配置` }
  return { key: 'offline', label: `${kernelLabel.value} 本地服务未启动` }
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
  </button>
</template>

<style scoped>
.bp-kimi-dot { position: relative; display: inline-grid; place-items: center; width: 16px; height: 16px; flex: none; padding: 0; border: 0; border-radius: 50%; background: transparent; transition: background 150ms ease; }
.bp-kimi-dot::after { content: attr(data-tooltip); position: absolute; top: calc(100% + 7px); left: -4px; z-index: 90; max-width: 236px; padding: 5px 8px; border-radius: 6px; background: var(--bm-text-primary); color: #fff; font: 10.5px/1.45 var(--bm-font-body); white-space: pre-line; text-align: left; opacity: 0; transform: translateY(-2px); pointer-events: none; box-shadow: 0 4px 14px rgb(55 53 47 / .18); transition: opacity 120ms ease, transform 120ms ease; }
.bp-kimi-dot:hover::after, .bp-kimi-dot:focus-visible::after { opacity: 1; transform: none; }
.bp-kimi-dot:hover { background: var(--bm-bg-hover); }
.bp-kimi-dot-mark { width: 7px; height: 7px; border-radius: 50%; background: var(--bm-text-muted); transition: background 180ms ease, box-shadow 180ms ease; }
.bp-kimi-dot.is-online .bp-kimi-dot-mark { position: relative; background: #22c55e; box-shadow: 0 0 0 2px color-mix(in srgb, #22c55e 20%, transparent); }
.bp-kimi-dot.is-online.is-busy .bp-kimi-dot-mark { background: var(--bm-accent-blue); box-shadow: 0 0 0 2px color-mix(in srgb, var(--bm-accent-blue) 18%, transparent); }
.bp-kimi-dot.is-online.is-busy .bp-kimi-dot-mark::after { content: ''; position: absolute; inset: 0; border-radius: 50%; background: color-mix(in srgb, var(--bm-accent-blue) 40%, transparent); animation: kimi-dot-pulse 1.4s var(--kimi-ease-out) infinite; }
.bp-kimi-dot.is-auth .bp-kimi-dot-mark { background: #f59e0b; box-shadow: 0 0 0 2px color-mix(in srgb, #f59e0b 18%, transparent); }
.bp-kimi-dot.is-offline .bp-kimi-dot-mark { background: var(--bm-text-muted); }
@media (prefers-reduced-motion: reduce) {
  .bp-kimi-dot.is-online.is-busy .bp-kimi-dot-mark::after { animation: none; }
  .bp-kimi-dot::after { transition: none; }
}
</style>
