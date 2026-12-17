<template>
  <span class="roll-wrap" :aria-label="text">
    <span
      v-for="(ch, i) in chars"
      :key="`${gen}-${i}`"
      class="roll-wheel"
      aria-hidden="true"
    >
      <span class="roll-digit" :class="{ 'roll-in': animate && changed.has(i) }" :style="{ '--d': i }">{{ ch }}</span>
    </span>
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  text: { type: [String, Number], default: '' }
})

const source = computed(() => String(props.text ?? ''))
const chars = computed(() => [...source.value])
let previous = source.value
const gen = ref(1)
const animate = ref(false)
const changed = ref(new Set())

watch(source, next => {
  if (next === previous) return
  const prevChars = [...previous]
  const nextChars = [...next]
  const lengthChanged = prevChars.length !== nextChars.length
  const positions = new Set()
  nextChars.forEach((ch, i) => {
    if (lengthChanged || prevChars[i] !== ch) positions.add(i)
  })
  changed.value = positions
  animate.value = true
  previous = next
  gen.value += 1
}, { flush: 'sync' })
</script>

<style scoped>
.roll-wrap {
  display: inline-flex;
  overflow: hidden;
  height: 1.15em;
  line-height: 1.15em;
  font-variant-numeric: tabular-nums;
}
.roll-wheel {
  display: inline-block;
  height: 1.15em;
  overflow: hidden;
  line-height: 1.15em;
}
.roll-digit {
  display: block;
  line-height: 1.15em;
}
.roll-digit.roll-in {
  animation: expenseDigitRoll 460ms cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: calc(var(--d, 0) * 18ms);
  will-change: filter, transform;
}
@keyframes expenseDigitRoll {
  0% { opacity: 0; transform: translateY(72%); filter: blur(3.5px); }
  60% { opacity: 1; filter: blur(1.12px); }
  100% { opacity: 1; transform: none; filter: blur(0); }
}
@media (prefers-reduced-motion: reduce) {
  .roll-digit.roll-in { animation: none; }
}
</style>
