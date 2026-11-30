<template>
  <button
    ref="rootRef"
    type="button"
    class="work-press"
    :class="{ 'is-pressing': pressing, 'is-success': success, 'is-canceled': canceled }"
    :disabled="disabled"
    :aria-label="`按住两秒${label}打卡`"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="cancel"
    @pointercancel="cancel"
    @contextmenu.prevent
    @keydown="onKeyDown"
    @keyup="onKeyUp"
    @blur="cancel"
  >
    <span class="work-press-fill" aria-hidden="true"></span>
    <span class="work-press-text">{{ label }}</span>
    <span class="work-press-text work-press-over" aria-hidden="true">{{ label }}</span>
  </button>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const HOLD_MS = 1400

defineProps({
  label: { type: String, required: true },
  disabled: { type: Boolean, default: false }
})
const emit = defineEmits(['complete'])

const rootRef = ref(null)
const pressing = ref(false)
const success = ref(false)
const canceled = ref(false)
let frame = 0
let startedAt = 0
let pointerId = null
let active = false

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches

const setProgress = value => rootRef.value?.style.setProperty('--p', String(value))
const clearMotion = () => {
  const el = rootRef.value
  if (!el) return
  el.style.transform = ''
  el.style.boxShadow = ''
}

const stop = () => {
  active = false
  pressing.value = false
  if (frame) window.cancelAnimationFrame(frame)
  frame = 0
  if (pointerId !== null) {
    try { rootRef.value?.releasePointerCapture(pointerId) } catch { /* 已自动释放 */ }
    pointerId = null
  }
}

const finish = () => {
  stop()
  clearMotion()
  setProgress(1)
  success.value = true
  emit('complete')
  window.setTimeout(() => {
    success.value = false
    if (!active) setProgress(0)
  }, 620)
}

const cancel = () => {
  if (!active) return
  stop()
  clearMotion()
  setProgress(0)
  canceled.value = true
  window.setTimeout(() => { canceled.value = false }, 240)
}

const tick = now => {
  if (!active) return
  const progress = Math.min(1, (now - startedAt) / HOLD_MS)
  setProgress(progress)
  if (progress >= 1) {
    finish()
    return
  }
  const el = rootRef.value
  if (el && !reduceMotion()) {
    const t = now / 1000
    const amp = (0.6 + progress * 4.4) * 0.7
    const freq = 28 + progress * 26
    const x = Math.sin(t * freq) * amp
    const y = Math.cos(t * freq * 1.23) * amp * 0.55
    const rotate = Math.sin(t * 17) * amp * 0.16
    el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${rotate.toFixed(2)}deg)`
    el.style.boxShadow = `0 0 ${(8 + progress * 12).toFixed(1)}px rgba(79, 102, 168, ${(0.06 + progress * 0.2).toFixed(3)})`
  }
  frame = window.requestAnimationFrame(tick)
}

const begin = () => {
  if (active) return
  clearMotion()
  setProgress(0)
  active = true
  pressing.value = true
  success.value = false
  canceled.value = false
  startedAt = performance.now()
  frame = window.requestAnimationFrame(tick)
}

const onPointerDown = event => {
  if (event.button !== 0 || rootRef.value?.disabled) return
  begin()
  pointerId = event.pointerId
  try { rootRef.value?.setPointerCapture(event.pointerId) } catch { /* 不支持捕获时退化为普通按下 */ }
}

const onPointerMove = event => {
  if (!active || event.pointerId !== pointerId) return
  const rect = rootRef.value?.getBoundingClientRect()
  if (!rect) return
  const padding = 14
  const outside = event.clientX < rect.left - padding || event.clientX > rect.right + padding ||
    event.clientY < rect.top - padding || event.clientY > rect.bottom + padding
  if (outside) cancel()
}

const onKeyDown = event => {
  if (event.key !== ' ' && event.key !== 'Enter') return
  event.preventDefault()
  if (!event.repeat && !rootRef.value?.disabled) begin()
}

const onKeyUp = event => {
  if (event.key === ' ' || event.key === 'Enter') cancel()
}

onMounted(() => window.addEventListener('blur', cancel))
onBeforeUnmount(() => {
  stop()
  window.removeEventListener('blur', cancel)
})
</script>

<style scoped>
.work-press {
  --p: 0;
  position: relative;
  width: 128px;
  min-width: 96px;
  height: 36px;
  flex: 0 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid #dfe4f0;
  border-radius: 999px;
  background: #eef1f8;
  overflow: hidden;
  font: inherit;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  outline: none;
  will-change: transform;
  transition: border-color 160ms ease, box-shadow 160ms ease;
}
.work-press.is-pressing { transition: none; }
.work-press:focus-visible { outline: 2px solid rgba(79, 102, 168, 0.35); outline-offset: 2px; }
.work-press:disabled { opacity: 0.55; cursor: default; }
.work-press-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: calc(var(--p) * 100%);
  background: linear-gradient(90deg, #4f66a8, #435a99);
  transition: width 50ms linear;
}
.work-press.is-pressing .work-press-fill { transition: none; }
.work-press-text {
  position: relative;
  z-index: 2;
  color: #4f66a8;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.work-press-over {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  clip-path: inset(0 calc((1 - var(--p)) * 100%) 0 0);
  pointer-events: none;
}
.work-press.is-success { animation: work-press-pop 360ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.work-press.is-canceled { animation: work-press-settle 220ms ease; }
@keyframes work-press-pop {
  0% { transform: scale(1); }
  40% { transform: scale(1.06); }
  100% { transform: scale(1); }
}
@keyframes work-press-settle {
  0% { transform: scale(0.97); }
  100% { transform: scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .work-press { will-change: auto; }
  .work-press.is-success,
  .work-press.is-canceled { animation: none; }
}
</style>
