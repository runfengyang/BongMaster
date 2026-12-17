<script setup>
import { computed } from 'vue'
import { kimiTextEffectForSeed } from '../../utils/kimi-loader.mjs'

const props = defineProps({
  label: { type: String, default: '' },
  seed: { type: String, default: 'kimi' },
  color: { type: String, default: '' }
})

const effect = computed(() => kimiTextEffectForSeed(props.seed))
const chars = computed(() => [...props.label])
const rootStyle = computed(() => (props.color ? { '--kimi-marker-color': props.color } : null))
const TIMED_EFFECTS = new Set(['focus', 'marker', 'jelly', 'rewrite'])

function delayFor(i) {
  const gaps = Math.max(1, chars.value.length - 1)
  const per = effect.value === 'focus' ? Math.min(0.16, 1.2 / gaps)
    : effect.value === 'marker' ? Math.min(0.13, 0.42 / gaps)
      : effect.value === 'jelly' ? Math.min(0.15, 1.1 / gaps)
        : effect.value === 'rewrite' ? Math.min(0.11, 0.48 / gaps)
          : 0
  return per * i
}

function charStyle(i) {
  const style = { '--i': i }
  if (TIMED_EFFECTS.has(effect.value)) style.animationDelay = `${delayFor(i).toFixed(3)}s`
  return style
}
</script>

<template>
  <span v-if="label" class="kimi-status-text" :style="rootStyle">
    <span v-if="effect === 'shimmer'" class="kimi-status-shimmer">{{ label }}</span>
    <span v-else-if="effect === 'rewrite'" class="kimi-status-rewrite">
      <span class="kimi-status-ghost" aria-hidden="true">{{ label }}</span>
      <span class="kimi-status-live">
        <span v-for="(ch, i) in chars" :key="i" class="kimi-status-ch kimi-status-rewrite-char" :style="charStyle(i)">{{ ch }}</span>
      </span>
      <span class="kimi-status-caret" aria-hidden="true"></span>
    </span>
    <template v-else>
      <span v-for="(ch, i) in chars" :key="i" class="kimi-status-ch" :class="`kimi-status-${effect}`" :style="charStyle(i)">{{ ch }}</span>
    </template>
  </span>
</template>

<style scoped>
.kimi-status-text {
  display: inline-flex;
  align-items: baseline;
  white-space: nowrap;
}
.kimi-status-ch { display: inline-block; }

/* wave */
.kimi-status-wave {
  animation: kimiStatusWave 2.2s cubic-bezier(.45, 0, .25, 1) infinite;
  animation-delay: calc(var(--i) * .12s);
}

/* flip */
.kimi-status-flip {
  transform-origin: 50% 50%;
  animation: kimiStatusFlip 3s cubic-bezier(.5, 0, .2, 1) infinite;
  animation-delay: calc(var(--i) * .14s);
}

/* focus */
.kimi-status-focus {
  color: var(--bm-text-primary);
  opacity: .68;
  animation: kimiStatusFocus 2.4s cubic-bezier(.4, 0, .2, 1) infinite;
  will-change: filter, opacity;
}
@keyframes kimiStatusFocus {
  0%, 70%, 100% { opacity: .68; filter: blur(.04em); }
  8%, 56% { opacity: 1; filter: blur(0); }
}

/* marker */
.kimi-status-marker {
  position: relative;
  z-index: 0;
  color: color-mix(in srgb, var(--bm-text-primary) 58%, transparent);
  animation: kimiStatusMarkerText 3.2s cubic-bezier(.4, 0, .2, 1) infinite;
}
.kimi-status-marker::before {
  content: "";
  position: absolute;
  z-index: -1;
  left: -.015em;
  right: -.015em;
  top: .2em;
  bottom: .17em;
  background: color-mix(in srgb, var(--kimi-marker-color, var(--bm-accent-blue)) 22%, transparent);
  transform: scaleX(0);
  transform-origin: left center;
  opacity: 0;
  animation: kimiStatusMarkerBar 3.2s cubic-bezier(.4, 0, .2, 1) infinite;
  animation-delay: inherit;
}
.kimi-status-marker:first-child::before { border-radius: .22em 0 0 .22em; }
.kimi-status-marker:last-child::before { border-radius: 0 .22em .22em 0; }
.kimi-status-marker:only-child::before { border-radius: .22em; }
@keyframes kimiStatusMarkerText {
  0%, 12%, 100% { color: color-mix(in srgb, var(--bm-text-primary) 58%, transparent); }
  20%, 84% { color: var(--bm-text-primary); }
}
@keyframes kimiStatusMarkerBar {
  0%, 8% { transform: scaleX(0); opacity: 0; }
  10% { opacity: 1; }
  20%, 78% { transform: scaleX(1); opacity: 1; }
  86%, 100% { transform: scaleX(1); opacity: 0; }
}

/* twinkle */
.kimi-status-twinkle {
  color: var(--bm-text-primary);
  animation-name: kimiStatusTwinkle;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
.kimi-status-twinkle:nth-child(4n+1) { animation-duration: 3.3s; animation-delay: -.2s; }
.kimi-status-twinkle:nth-child(4n+2) { animation-duration: 4.2s; animation-delay: -2.1s; }
.kimi-status-twinkle:nth-child(4n+3) { animation-duration: 3.8s; animation-delay: -3s; }
.kimi-status-twinkle:nth-child(4n+4) { animation-duration: 4.7s; animation-delay: -1.2s; }
@keyframes kimiStatusTwinkle {
  0%, 58%, 100% { opacity: .6; }
  72%, 80% { opacity: 1; }
}

/* jelly */
.kimi-status-jelly {
  color: var(--bm-text-primary);
  transform-origin: 50% 88%;
  animation: kimiStatusJelly 2.8s cubic-bezier(.45, .05, .25, 1) infinite;
}
@keyframes kimiStatusJelly {
  0%, 68%, 100% { transform: translateY(0) scale(1, 1); opacity: .72; }
  74% { transform: translateY(.07em) scale(1.03, .82); opacity: 1; }
  80% { transform: translateY(-.06em) scale(.985, 1.1); opacity: 1; }
  86% { transform: translateY(.012em) scale(1.01, .975); opacity: 1; }
  92% { transform: translateY(0) scale(1, 1); opacity: 1; }
}

/* rewrite */
.kimi-status-rewrite {
  position: relative;
  display: inline-grid;
  align-items: baseline;
}
.kimi-status-rewrite > * { grid-area: 1 / 1; }
.kimi-status-ghost { visibility: hidden; }
.kimi-status-live { display: inline-flex; white-space: nowrap; }
.kimi-status-rewrite-char {
  color: var(--bm-text-primary);
  animation: kimiStatusRewriteChar 3.4s linear infinite;
}
.kimi-status-caret {
  position: absolute;
  top: 50%;
  left: 0;
  width: 1.5px;
  height: 1.12em;
  z-index: 1;
  transform: translateY(-50%);
  border-radius: 1px;
  background: var(--bm-text-primary);
  animation: kimiStatusRewriteCaret 3.4s linear infinite;
}
@keyframes kimiStatusRewriteChar {
  0%, 1% { opacity: 0; }
  3%, 82% { opacity: 1; }
  86%, 100% { opacity: 0; }
}
@keyframes kimiStatusRewriteCaret {
  0% { left: 0%; opacity: 1; }
  15% { left: 100%; opacity: 1; }
  20% { left: 100%; opacity: 0; }
  25% { opacity: 1; }
  31% { opacity: 0; }
  36% { opacity: 1; }
  42% { opacity: 0; }
  47% { opacity: 1; }
  80% { left: 100%; opacity: 1; }
  86%, 100% { left: 100%; opacity: 0; }
}

/* shimmer */
.kimi-status-shimmer {
  background-image: linear-gradient(100deg,
    var(--bm-text-muted) 0%,
    var(--bm-text-muted) 42%,
    var(--bm-text-primary) 50%,
    var(--bm-text-muted) 58%,
    var(--bm-text-muted) 100%);
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: kimiStatusShimmer 2.6s ease-in-out infinite;
}

@keyframes kimiStatusWave {
  0%, 55%, 100% { transform: translateY(0); opacity: .78; }
  18% { transform: translateY(-1px); opacity: 1; }
}
@keyframes kimiStatusFlip {
  0%, 64%, 100% { transform: rotateX(0); opacity: .88; }
  72% { transform: rotateX(75deg); opacity: .45; }
  80% { transform: rotateX(0); opacity: 1; }
}
@keyframes kimiStatusShimmer {
  0% { background-position: 180% 0; }
  60%, 100% { background-position: -80% 0; }
}

@media (prefers-reduced-motion: reduce) {
  .kimi-status-wave,
  .kimi-status-flip,
  .kimi-status-focus,
  .kimi-status-marker,
  .kimi-status-marker::before,
  .kimi-status-twinkle,
  .kimi-status-jelly,
  .kimi-status-rewrite-char,
  .kimi-status-caret,
  .kimi-status-shimmer { animation: none; }
  .kimi-status-shimmer { color: inherit; background: none; }
  .kimi-status-focus { opacity: .85; filter: none; }
  .kimi-status-marker { color: var(--bm-text-primary); }
  .kimi-status-marker::before { display: none; }
  .kimi-status-twinkle { opacity: 1; }
  .kimi-status-jelly { opacity: 1; transform: none; }
  .kimi-status-rewrite-char { opacity: 1; }
  .kimi-status-caret { display: none; }
}
</style>
