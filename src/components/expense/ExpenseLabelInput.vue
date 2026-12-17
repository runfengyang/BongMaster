<template>
  <div
    class="lbi"
    :data-up="up ? 'true' : 'false'"
    :data-focus="focused ? 'true' : 'false'"
    :data-filled="String(modelValue || '').length > 0 ? 'true' : 'false'"
  >
    <div ref="boxRef" class="lbi-box">
      <svg ref="svgRef" class="lbi-ring" aria-hidden="true"></svg>
      <label class="lbi-label" :for="inputId" @mousedown.prevent="input?.focus()">
        <span v-for="(ch, i) in labelChars" :key="i" :style="{ '--i': i }">{{ ch }}</span>
      </label>
      <input
        ref="input"
        :id="inputId"
        class="lbi-field"
        :type="type"
        :inputmode="inputMode"
        :value="modelValue"
        autocomplete="off"
        spellcheck="false"
        v-bind="$attrs"
        @focus="onFocus"
        @blur="onBlur"
        @input="$emit('update:modelValue', $event.target.value)"
        @keydown="$emit('keydown', $event)"
      />
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { playExpenseSound } from '@utils/expense-motion'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  label: { type: String, default: '' },
  type: { type: String, default: 'text' },
  inputMode: { type: String, default: undefined }
})
defineEmits(['update:modelValue', 'keydown'])

const inputId = `exp-lbi-${Math.random().toString(36).slice(2, 9)}`
const boxRef = ref(null)
const svgRef = ref(null)
const input = ref(null)
const focused = ref(false)
let observer = null

const labelChars = computed(() => [...props.label])
const up = computed(() => focused.value || String(props.modelValue ?? '').length > 0)

const draw = () => {
  const box = boxRef.value
  const svg = svgRef.value
  if (!box || !svg) return
  const W = Math.max(180, box.clientWidth || 320)
  const H = 52
  const r = 12
  const lx = 16
  const S = 0.78
  const IN = 0.75
  const labelEl = box.querySelector('.lbi-label')
  const lw = labelEl ? labelEl.offsetWidth || 40 : 40
  const x0 = Math.max(r * 0.6, lx - 5)
  const x1 = lx + lw * S + 5
  const a = r - IN
  const R = W - IN
  const B = H - IN
  const mid = W / 2
  const nm = (x0 + x1) / 2
  const gapL = `M${nm},${IN} L${x0},${IN}`
  const gapR = `M${nm},${IN} L${x1},${IN}`
  const right = `M${x1},${IN} L${W - r},${IN} A${a},${a} 0 0 1 ${R},${r} L${R},${H - r} A${a},${a} 0 0 1 ${W - r},${B} L${mid},${B}`
  const left = `M${x0},${IN} L${r},${IN} A${a},${a} 0 0 0 ${IN},${r} L${IN},${H - r} A${a},${a} 0 0 0 ${r},${B} L${mid},${B}`
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.innerHTML = `<path d="${right}"/><path d="${left}"/><path class="lbi-gap" d="${gapL}"/><path class="lbi-gap" d="${gapR}"/>`
  svg.querySelectorAll('.lbi-gap').forEach(p => {
    try { p.style.setProperty('--gap-len', p.getTotalLength().toFixed(2)) } catch { /* noop */ }
  })
  box.style.setProperty('--lbi-x', `${lx}px`)
}

const onFocus = () => { focused.value = true; playExpenseSound('tick', { volume: 0.16, pitch: 1.08 }) }
const onBlur = () => { focused.value = false }

onMounted(() => {
  draw()
  requestAnimationFrame(draw)
  if (typeof ResizeObserver !== 'undefined' && boxRef.value) {
    observer = new ResizeObserver(draw)
    observer.observe(boxRef.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => props.modelValue, () => requestAnimationFrame(draw))
defineExpose({ focus: () => input.value?.focus() })
</script>

<style scoped>
.lbi {
  position: relative;
  display: block;
  width: 100%;
  padding-top: 12px;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Helvetica Neue', Arial, sans-serif;
}
.lbi-box {
  position: relative;
  width: 100%;
  height: 52px;
  cursor: text;
}
.lbi-ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
  display: block;
}
.lbi-ring :deep(path) {
  fill: none;
  stroke: #b8b7b2;
  stroke-width: 1;
  stroke-linecap: butt;
  transition: stroke 220ms ease, stroke-width 220ms ease;
}
.lbi[data-focus="true"] .lbi-ring :deep(path) {
  stroke: #17181a;
  stroke-width: 1.5;
}
.lbi-ring :deep(.lbi-gap) {
  stroke-dasharray: var(--gap-len, 16) 999;
  stroke-dashoffset: 0;
  transition: stroke 220ms ease, stroke-width 220ms ease, stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1);
}
.lbi[data-up="true"] .lbi-ring :deep(.lbi-gap) {
  stroke-dashoffset: calc(var(--gap-len, 16) * -1);
}
.lbi-label {
  position: absolute;
  left: var(--lbi-x, 16px);
  top: 50%;
  font-size: 14px;
  line-height: 1;
  letter-spacing: -0.01em;
  white-space: pre;
  color: #85847e;
  transform-origin: left center;
  transform: translateY(-50%);
  transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1), color 220ms ease;
  pointer-events: none;
  user-select: none;
}
.lbi[data-up="true"] .lbi-label {
  transform: translateY(-50%) translateY(-26px) scale(0.78);
  color: #6f6e68;
}
.lbi[data-focus="true"] .lbi-label { color: #17181a; }
.lbi-label span { display: inline-block; }
.lbi[data-focus="true"] .lbi-label span {
  animation: lbi-hop 460ms cubic-bezier(0.3, 0.7, 0.3, 1) both;
  animation-delay: calc(var(--i) * 24ms);
}
.lbi-field {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0 0 0 var(--lbi-x, 16px);
  border: 0;
  margin: 0;
  border-radius: inherit;
  background: transparent;
  box-shadow: none;
  font: inherit;
  font-size: 14px;
  letter-spacing: -0.01em;
  color: #17181a;
  outline: none;
}
.lbi-field:focus { border: 0; background: transparent; box-shadow: none; outline: none; }
.lbi-box:hover .lbi-ring :deep(path) { stroke: #6f6e68; }
.lbi[data-focus="true"] .lbi-box:hover .lbi-ring :deep(path) { stroke: #17181a; stroke-width: 1.5; }
@keyframes lbi-hop {
  0% { transform: translateY(0); }
  38% { transform: translateY(-3px); }
  100% { transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .lbi-ring :deep(path), .lbi-ring :deep(.lbi-gap), .lbi-label { transition-duration: 160ms; }
  .lbi[data-focus="true"] .lbi-label span { animation: none; }
}
</style>
