<template>
  <button
    type="button"
    class="act-btn hold-btn"
    :class="{ holding, done }"
    title="按住删除"
    aria-label="按住删除"
    :style="{ '--hold': holdProgress }"
    @pointerdown="start"
    @pointerup="cancel"
    @pointerleave="cancel"
    @pointercancel="cancel"
    @click.stop.prevent
  >
    <svg viewBox="0 0 24 24" style="position:relative;z-index:1" aria-hidden="true">
      <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>
    </svg>
    <svg class="hold-ring" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.6"/></svg>
  </button>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { playExpenseSound } from '@utils/expense-motion'

const props = defineProps({ duration: { type: Number, default: 680 } })
const emit = defineEmits(['confirm'])
const holding = ref(false)
const done = ref(false)
const holdProgress = ref(0)
let raf = 0
let startedAt = 0

const cancel = () => {
  if (!holding.value) return
  holding.value = false
  cancelAnimationFrame(raf)
  holdProgress.value = 0
}
const step = ts => {
  if (!holding.value) return
  const p = Math.min(1, (ts - startedAt) / props.duration)
  holdProgress.value = p
  if (p >= 1) {
    holding.value = false
    done.value = true
    holdProgress.value = 1
    playExpenseSound('hush', { volume: 0.4 })
    emit('confirm')
    return
  }
  raf = requestAnimationFrame(step)
}
const start = event => {
  event.preventDefault()
  event.stopPropagation()
  if (holding.value || done.value) return
  holding.value = true
  startedAt = performance.now()
  playExpenseSound('tick', { volume: 0.2 })
  raf = requestAnimationFrame(step)
}
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<style scoped>
.act-btn {
  position: relative;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: none;
  color: #85847e;
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.act-btn:hover { background: #f1f1f0; color: #17181a; }
.act-btn:active { transform: scale(0.88); }
.act-btn svg { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.hold-btn { position: relative; overflow: hidden; }
.hold-btn .hold-ring { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); pointer-events: none; }
.hold-btn .hold-ring circle { fill: none; stroke: #b8431c; stroke-width: 2.2; stroke-dasharray: 35.2; stroke-dashoffset: 35.2; transition: stroke-dashoffset 0.08s linear; }
.hold-btn.holding { color: #b8431c; background: #fdf1ee; }
.hold-btn.holding .hold-ring circle { stroke-dashoffset: calc(35.2 * (1 - var(--hold, 0))); }
.hold-btn.done { color: #fff; background: #b8431c; }
</style>
