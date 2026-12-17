<template>
  <svg class="bm-stat-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <g class="ghost" v-html="markup" />
    <g v-html="markup" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true }
})

const GLYPHS = {
  projects: `
    <path d="M3.5 7.5a2 2 0 0 1 2-2h3.8a1 1 0 0 1 .8.4l1.4 1.8h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2Z"/>
    <path class="acc ic-tab" d="M3.5 7.5a2 2 0 0 1 2-2h3.8a1 1 0 0 1 .8.4l1.4 1.8H3.5Z"/>`,

  tasks: `
    <rect x="4.5" y="4.6" width="15" height="16.4" rx="2"/>
    <path class="ic-clip" d="M9 3.2h6a1 1 0 0 1 1 1v2.2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4.2a1 1 0 0 1 1-1Z"/>
    <path class="accline ic-check" pathLength="1" d="M8.4 13.4l2.6 2.6 5-5.6"/>`,

  overdue: `
    <circle cx="11.5" cy="12.5" r="7.8"/>
    <g class="ic-hands"><path d="M11.5 8.5v4.3l3 1.8"/></g>
    <circle class="acc ic-dot" cx="18.8" cy="6" r="2.1"/>`,

  duetoday: `
    <rect x="3.5" y="5.5" width="17" height="15" rx="2.2"/>
    <path d="M3.8 9.9h16.4"/>
    <g class="ic-rings"><path d="M8 3.4v3.7M16 3.4v3.7"/></g>
    <rect class="acc ic-cell" x="9.6" y="13.4" width="4.8" height="4.2" rx="1.1"/>`,

  week: `
    <path d="M3.5 4.5v15.2a.8.8 0 0 0 .8.8h16.2"/>
    <g class="ic-chart">
      <path class="ic-line" pathLength="1" d="M6.8 16.2l3.4-4 3.4 2.6 5.2-6.6"/>
      <circle class="ic-ring" cx="19.2" cy="8" r="1.9"/>
      <circle class="acc ic-dot" cx="19.2" cy="8" r="1.9"/>
    </g>`,

  month: `
    <circle cx="12" cy="12" r="8.4"/>
    <path class="accline ic-check" pathLength="1" d="M8.2 12.3l2.6 2.6 5-5.6"/>`
}

const markup = computed(() => GLYPHS[props.name] || '')
</script>

<style>
/* v-html 内容不参与 scoped 样式，统一用 .bm-stat-glyph 命名空间挂全局 */
.bm-stat-glyph {
  display: block;
  width: 22px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  overflow: visible;
}

.bm-stat-glyph .ghost {
  opacity: 0.12;
  transform: translate(0.8px, 0.9px);
}

.bm-stat-glyph .acc {
  fill: var(--stat-accent, var(--bm-accent-blue));
  stroke: none;
}

.bm-stat-glyph .accline {
  fill: none;
  stroke: var(--stat-accent, var(--bm-accent-blue));
  stroke-width: 1.9;
}

.bm-stat-glyph .ic-ring {
  fill: none;
  stroke: var(--stat-accent, var(--bm-accent-blue));
  opacity: 0;
}

.bm-stat-glyph .ic-check,
.bm-stat-glyph .ic-line {
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
}

.bm-stat-glyph .ic-tab {
  transform-box: fill-box;
  transform-origin: center bottom;
}

.bm-stat-glyph .ic-cell,
.bm-stat-glyph .ic-dot,
.bm-stat-glyph .ic-ring {
  transform-box: fill-box;
  transform-origin: center;
}

.bm-stat-glyph .ic-clip {
  transform-box: fill-box;
  transform-origin: center;
}

.bm-stat-glyph .ic-hands {
  transform-box: view-box;
  transform-origin: 11.5px 12.5px;
}

.bm-stat-glyph .ic-rings {
  transform-box: view-box;
}
</style>
