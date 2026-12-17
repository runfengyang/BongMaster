<template>
  <svg
    class="habit-glyph"
    :class="`hg-${glyph}`"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <g class="ghost" v-html="markup" />
    <g v-html="markup" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  icon: { type: String, default: 'fas fa-fire' },
  size: { type: Number, default: 13 }
})

const KEY_BY_ICON = {
  'fas fa-fire': 'fire',
  'fas fa-book': 'book',
  'fas fa-dumbbell': 'dumbbell',
  'fas fa-running': 'run',
  'fas fa-meditation': 'meditation',
  'fas fa-music': 'music',
  'fas fa-code': 'code',
  'fas fa-pen': 'pen',
  'fas fa-heart': 'heart',
  'fas fa-star': 'star',
  'fas fa-moon': 'moon',
  'fas fa-sun': 'sun',
  'fas fa-leaf': 'leaf',
  'fas fa-coffee': 'coffee',
  'fas fa-glass-water': 'water',
  'fas fa-circle': 'fire'
}

const GLYPHS = {
  fire: `
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
    <circle class="hg-fill hg-ember" cx="12" cy="16" r="1.4"/>`,

  book: `
    <path d="M12 6.4c-1.5-1-3.4-1.5-5.3-1.5-.6 0-1.2.1-1.8.2v12c.6-.1 1.2-.2 1.8-.2 1.9 0 3.8.5 5.3 1.5 1.5-1 3.4-1.5 5.3-1.5.6 0 1.2.1 1.8.2v-12c-.6-.1-1.2-.2-1.8-.2-1.9 0-3.8.5-5.3 1.5Z"/>
    <path d="M12 6.4v12.5"/>
    <path class="hg-fill hg-bookmark" d="M15.4 5.2h3.2v5.4l-1.6-1-1.6 1Z"/>`,

  dumbbell: `
    <path d="M8.6 12h6.8"/>
    <rect x="5.9" y="8.4" width="2.7" height="7.2" rx="1"/>
    <rect x="15.4" y="8.4" width="2.7" height="7.2" rx="1"/>
    <rect class="hg-fill" x="10.1" y="10.3" width="3.8" height="3.4" rx="1"/>`,

  run: `
    <path d="M5 18.2c0-1.4.9-2.1 2.2-2.4l3.7-1c.6-.2 1-.6 1.3-1.1l1.2-2.2c.3-.5 1-.7 1.5-.4l1.7.9c.6.3.8.9.6 1.5l-.7 2.1 1.9.5c1.1.3 1.8 1.2 1.9 2.3v.3Z"/>
    <path class="hg-fill" d="M4.6 18.6h15.4a.9.9 0 0 1 0 1.8H4.6a.9.9 0 0 1 0-1.8Z"/>`,

  meditation: `
    <path d="M12 5.4c1.7 1.8 2.4 3.4 2.4 5.1 0 1.6-1.1 2.9-2.4 3.7-1.3-.8-2.4-2.1-2.4-3.7 0-1.7.7-3.3 2.4-5.1Z"/>
    <path d="M12 14.2c-1.9-1.3-4.2-1.5-6.3-.6.3 2.4 2.2 4.4 6.3 5.4 4.1-1 6-3 6.3-5.4-2.1-.9-4.4-.7-6.3.6Z"/>
    <circle class="hg-fill" cx="12" cy="12.4" r="1.2"/>`,

  music: `
    <path d="M11.6 16.4V5.4"/>
    <path d="M11.6 5.4c2.4 1 3.8 2.4 3.8 4.6"/>
    <ellipse class="hg-fill" cx="9.4" cy="16.6" rx="2.2" ry="1.7" transform="rotate(-16 9.4 16.6)"/>`,

  code: `
    <path class="hg-code-l" d="M8.6 8.4L4.8 12l3.8 3.6"/>
    <path class="hg-code-r" d="M15.4 8.4l3.8 3.6-3.8 3.6"/>
    <path class="hg-fill hg-code-slash" d="M12.6 6.2h2.1l-3.3 11.6H9.3z"/>`,

  pen: `
    <path d="M8.6 15.6l7-7 2.2 2.2-7 7-3.2 1z"/>
    <path class="hg-fill" d="M7.6 16.8l3.2-1-2.2-2.2z"/>
    <path d="M14.8 5.4l3.8 3.8"/>`,

  heart: `
    <path d="M12 19.6s-7.2-4.4-7.2-9.2a4.2 4.2 0 0 1 7.2-2.9 4.2 4.2 0 0 1 7.2 2.9c0 4.8-7.2 9.2-7.2 9.2Z"/>`,

  star: `
    <path d="M12 3.9l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>`,

  moon: `
    <path d="M14.8 4.2a7.8 7.8 0 1 0 0 15.6A8.4 8.4 0 0 1 14.8 4.2Z"/>
    <circle class="hg-fill hg-moon-dot" cx="18.8" cy="6" r="1.3"/>`,

  sun: `
    <g class="hg-sun-rays"><path d="M12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M18.2 5.8l-1.4 1.4M7.2 16.8l-1.4 1.4"/></g>
    <circle cx="12" cy="12" r="4.2"/>
    <circle class="hg-fill" cx="12" cy="12" r="1.9"/>`,

  leaf: `
    <path d="M19.4 4.6c-7 0-12.6 3-12.6 8.6 0 3 2.2 5.4 5.2 5.4 5.6 0 7.4-6.6 7.4-14Z"/>
    <path d="M6.8 19.4c2.4-4.2 5.2-7.2 9.2-9.6"/>
    <path class="hg-fill" d="M6.4 19.8l2.6-.8-1.8-1.8z"/>`,

  coffee: `
    <path d="M5.4 9.4h11.2v5.2a4.4 4.4 0 0 1-4.4 4.4H9.8a4.4 4.4 0 0 1-4.4-4.4Z"/>
    <path d="M16.6 10.4h1.4a2.6 2.6 0 0 1 0 5.2h-1.4"/>
    <g class="hg-steam"><path d="M8.4 6.4c-.9-1-.9-1.8 0-2.8M12 6.4c-.9-1-.9-1.8 0-2.8"/></g>
    <path class="hg-fill" d="M6.2 9.4h9.6v1.8H6.2z"/>`,

  water: `
    <path d="M7.2 4.6h9.6l-1 14.2a1.6 1.6 0 0 1-1.6 1.5H9.8a1.6 1.6 0 0 1-1.6-1.5Z"/>
    <path class="hg-fill hg-water-fill" d="M8 11.4h8l-.6 7.3a.8.8 0 0 1-.8.7H9.4a.8.8 0 0 1-.8-.7Z"/>`
}

const glyph = computed(() => KEY_BY_ICON[props.icon] || 'fire')
const markup = computed(() => GLYPHS[glyph.value] || '')
</script>

<style>
/* v-html 内容不参与 scoped 样式，统一挂在 .habit-glyph 命名空间 */
.habit-glyph {
  display: block;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
  overflow: visible;
}

.habit-glyph .ghost {
  opacity: 0.1;
  transform: translate(0.6px, 0.7px);
}

.habit-glyph .hg-fill {
  fill: currentColor;
  stroke: none;
}

.habit-glyph .hg-bookmark {
  transform-box: fill-box;
  transform-origin: top center;
}

.habit-glyph .hg-ember {
  transform-box: fill-box;
  transform-origin: center;
}

.habit-glyph .hg-moon-dot {
  transform-box: fill-box;
  transform-origin: center;
}

.habit-glyph .hg-sun-rays {
  transform-box: view-box;
  transform-origin: 12px 12px;
}

.habit-glyph .hg-steam {
  transform-box: view-box;
}

.habit-glyph .hg-water-fill {
  transform-box: fill-box;
  transform-origin: center bottom;
}

.habit-glyph .hg-code-l,
.habit-glyph .hg-code-r {
  transform-box: fill-box;
  transform-origin: center;
}

.habit-glyph .hg-leaf {
  transform-origin: 25% 85%;
}

@media (prefers-reduced-motion: no-preference) {
  .habit-glyph-host:hover .hg-ember,
  .habit-glyph-host:focus-visible .hg-ember { animation: hgEmber 560ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-bookmark,
  .habit-glyph-host:focus-visible .hg-bookmark { animation: hgBookmark 520ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-dumbbell,
  .habit-glyph-host:focus-visible .hg-dumbbell { animation: hgCurl 520ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-run,
  .habit-glyph-host:focus-visible .hg-run { animation: hgKick 460ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-meditation,
  .habit-glyph-host:focus-visible .hg-meditation { animation: hgBreathe 620ms ease-in-out; }

  .habit-glyph-host:hover .hg-music,
  .habit-glyph-host:focus-visible .hg-music { animation: hgMusic 500ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-code-l,
  .habit-glyph-host:focus-visible .hg-code-l { animation: hgCodeLeft 460ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-code-r,
  .habit-glyph-host:focus-visible .hg-code-r { animation: hgCodeRight 460ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-code-slash,
  .habit-glyph-host:focus-visible .hg-code-slash { animation: hgCodeBlink 520ms steps(2, end); }

  .habit-glyph-host:hover .hg-pen,
  .habit-glyph-host:focus-visible .hg-pen { animation: hgWrite 500ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-heart,
  .habit-glyph-host:focus-visible .hg-heart { animation: hgBeat 640ms ease-in-out; }

  .habit-glyph-host:hover .hg-star,
  .habit-glyph-host:focus-visible .hg-star { animation: hgTwinkle 560ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-moon,
  .habit-glyph-host:focus-visible .hg-moon { animation: hgMoon 520ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-moon-dot,
  .habit-glyph-host:focus-visible .hg-moon-dot { animation: hgMoonDot 520ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-sun-rays,
  .habit-glyph-host:focus-visible .hg-sun-rays { animation: hgRays 620ms ease-out; }

  .habit-glyph-host:hover .hg-sun .hg-fill,
  .habit-glyph-host:focus-visible .hg-sun .hg-fill { animation: hgSunCore 520ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-leaf,
  .habit-glyph-host:focus-visible .hg-leaf { animation: hgLeafSway 560ms var(--hg-spring, cubic-bezier(.34, 1.56, .64, 1)); }

  .habit-glyph-host:hover .hg-steam,
  .habit-glyph-host:focus-visible .hg-steam { animation: hgSteam 640ms ease-out; }

  .habit-glyph-host:hover .hg-water-fill,
  .habit-glyph-host:focus-visible .hg-water-fill { animation: hgSlosh 560ms ease-in-out; }
}

@keyframes hgEmber {
  0%, 100% { transform: scale(1) translateY(0); }
  25% { transform: scale(1.22) translateY(-0.5px); }
  55% { transform: scale(0.9) translateY(0.2px); }
  78% { transform: scale(1.1); }
}

@keyframes hgBookmark {
  0%, 100% { transform: rotate(0deg); }
  35% { transform: rotate(10deg); }
  65% { transform: rotate(-4deg); }
  85% { transform: rotate(2deg); }
}

@keyframes hgCurl {
  0%, 100% { transform: rotate(0deg); }
  40% { transform: rotate(-9deg); }
  70% { transform: rotate(2deg); }
}

@keyframes hgKick {
  0%, 100% { transform: translate(0, 0) rotate(0deg); }
  35% { transform: translate(1.2px, -1.4px) rotate(-4deg); }
  68% { transform: translate(0.2px, 0.2px) rotate(1deg); }
}

@keyframes hgBreathe {
  0%, 100% { transform: scale(1); }
  45% { transform: scale(1.07); }
  70% { transform: scale(0.99); }
}

@keyframes hgMusic {
  0%, 100% { transform: rotate(0deg); }
  35% { transform: rotate(-6deg); }
  68% { transform: rotate(2deg); }
}

@keyframes hgCodeLeft {
  0%, 100% { transform: translateX(0); }
  40% { transform: translateX(1px); }
}

@keyframes hgCodeRight {
  0%, 100% { transform: translateX(0); }
  40% { transform: translateX(-1px); }
}

@keyframes hgCodeBlink {
  0%, 100% { fill-opacity: 1; }
  50% { fill-opacity: 0.25; }
}

@keyframes hgWrite {
  0%, 100% { transform: rotate(0deg) translate(0, 0); }
  30% { transform: rotate(-8deg) translate(-0.4px, 0.6px); }
  60% { transform: rotate(-3deg) translate(0.4px, 0.2px); }
}

@keyframes hgBeat {
  0%, 100% { transform: scale(1); }
  18% { transform: scale(1.14); }
  34% { transform: scale(0.98); }
  52% { transform: scale(1.1); }
  70% { transform: scale(1); }
}

@keyframes hgTwinkle {
  0%, 100% { transform: rotate(0deg) scale(1); }
  40% { transform: rotate(18deg) scale(1.12); }
  70% { transform: rotate(-4deg) scale(0.98); }
}

@keyframes hgMoon {
  0%, 100% { transform: rotate(0deg); }
  40% { transform: rotate(-8deg); }
  70% { transform: rotate(2deg); }
}

@keyframes hgMoonDot {
  0%, 100% { transform: scale(1); }
  40% { transform: scale(1.5); }
  70% { transform: scale(0.9); }
}

@keyframes hgRays {
  0%, 100% { transform: rotate(0deg); }
  50% { transform: rotate(22deg); }
}

@keyframes hgSunCore {
  0%, 100% { transform: scale(1); }
  45% { transform: scale(1.2); }
}

@keyframes hgLeafSway {
  0%, 100% { transform: rotate(0deg); }
  40% { transform: rotate(7deg); }
  70% { transform: rotate(-3deg); }
}

@keyframes hgSteam {
  0%, 100% { transform: translateY(0); opacity: 1; }
  50% { transform: translateY(-1.6px); opacity: 0.55; }
}

@keyframes hgSlosh {
  0%, 100% { transform: translateX(0) skewX(0deg); }
  35% { transform: translateX(0.7px) skewX(5deg); }
  65% { transform: translateX(-0.4px) skewX(-3deg); }
}
</style>
