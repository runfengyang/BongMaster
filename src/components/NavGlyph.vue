<template>
  <svg
    class="bm-glyph"
    :class="'bm-glyph-' + name"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <g class="bm-glyph-ghost" v-html="markup" />
    <g v-html="markup" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 16 }
})

const GLYPHS = {
  overview: `
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.9"/>
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.9"/>
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.9"/>
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.9"/>
    <rect class="bg-fill bm-g-tile" x="4.4" y="4.4" width="5.2" height="5.2" rx="1.4"/>`,

  projects: `
    <path d="M3.5 7.5a2 2 0 0 1 2-2h3.8a1 1 0 0 1 .8.4l1.4 1.8h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2Z"/>
    <path class="bg-fill bm-g-tab" d="M3.5 7.5a2 2 0 0 1 2-2h3.8a1 1 0 0 1 .8.4l1.4 1.8H3.5Z"/>`,

  calendar: `
    <rect x="3.5" y="5.5" width="17" height="15" rx="2.2"/>
    <path d="M3.8 9.9h16.4M8 3.4v3.7M16 3.4v3.7"/>
    <circle class="bg-fill bm-g-dot" cx="12" cy="14.9" r="1.7"/>`,

  finance: `
    <path class="bg-fill bm-g-wallet-card" d="M8.4 4.2h6.8a1.3 1.3 0 0 1 1.3 1.3v1.2H8.4Z"/>
    <rect class="bm-g-wallet-body" x="4.3" y="6.2" width="15.4" height="13.2" rx="2.6"/>
    <path class="bm-g-wallet-flap" d="M19.7 11.8h-4.6a2.7 2.7 0 0 0 0 5.4h4.6"/>
    <circle class="bg-fill bm-g-wallet-dot" cx="14.8" cy="14.5" r="1.25"/>`,

  expenses: `
    <path d="M4.6 3.5h14.8v16.1l-2.47-1.6-2.47 1.6-2.46-1.6-2.47 1.6-2.47-1.6-2.46 1.6Z"/>
    <path d="M8.4 9.7h7.2"/>
    <rect class="bg-fill bm-g-bar" x="8.4" y="13.4" width="7.2" height="1.8" rx=".9"/>`,

  tasks: `
    <rect x="4" y="4" width="16" height="16" rx="3.6"/>
    <path class="bg-line bm-g-check" pathLength="1" d="M8.3 12.3l2.5 2.5 4.9-5.4"/>`,

  reminders: `
    <g class="bm-g-bell">
      <path d="M12 4.1c-3.2 0-5.8 2.6-5.8 5.8 0 3.4-.8 4.9-1.6 5.9-.5.6-.1 1.3.7 1.3h13.4c.8 0 1.2-.7.7-1.3-.8-1-1.6-2.5-1.6-5.9 0-3.2-2.6-5.8-5.8-5.8Z"/>
      <circle class="bg-fill" cx="12" cy="18.6" r="1.5"/>
    </g>`,

  habits: `
    <rect class="bm-g-bar-rise bm-g-bar-rise-1" x="3.6" y="14.2" width="4.4" height="5.6" rx="1.5"/>
    <rect class="bm-g-bar-rise bm-g-bar-rise-2" x="9.8" y="10.4" width="4.4" height="9.4" rx="1.5"/>
    <rect class="bg-fill bm-g-bar-rise bm-g-bar-rise-3" x="16" y="6.6" width="4.4" height="13.2" rx="1.5"/>`,

  notepad: `
    <g class="bm-g-page">
      <path d="M6.8 3.5h7.3l5.4 5.3V19a2 2 0 0 1-2 2H6.8a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z"/>
      <path class="bg-fill bm-g-fold" d="M14.1 3.6v5.2h5.3Z"/>
    </g>`,

  entertainment: `
    <g class="bm-g-die">
      <rect x="4" y="4" width="16" height="16" rx="3.8"/>
      <circle cx="8.4" cy="8.4" r="1.1" fill="currentColor" stroke="none" opacity=".45"/>
      <circle class="bg-fill bm-g-pip" cx="12" cy="12" r="1.2"/>
      <circle cx="15.6" cy="15.6" r="1.1" fill="currentColor" stroke="none" opacity=".45"/>
    </g>`,

  ai: `
    <path d="M5 4.4h14a2.6 2.6 0 0 1 2.6 2.6v9a2.6 2.6 0 0 1-2.6 2.6h-6.3L7.3 21v-2.4H5a2.6 2.6 0 0 1-2.6-2.6V7A2.6 2.6 0 0 1 5 4.4Z"/>
    <circle class="bm-g-token bm-g-token-1" cx="7.3" cy="11.5" r="1.15"/>
    <circle class="bm-g-token bm-g-token-2" cx="11.1" cy="11.5" r="1.15"/>
    <path class="bg-fill bm-g-spark" d="M15.9 8.4c.4 1.95 1.15 2.7 3.1 3.1-1.95.4-2.7 1.15-3.1 3.1-.4-1.95-1.15-2.7-3.1-3.1 1.95-.4 2.7-1.15 3.1-3.1Z"/>`
}

const markup = computed(() => GLYPHS[props.name] || '')
</script>
