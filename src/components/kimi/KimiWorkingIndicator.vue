<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { kimiLoaderForSeed } from '../../utils/kimi-loader.mjs'
import { mountOrb } from '../../utils/thinking-orb.js'
import KimiStatusText from './KimiStatusText.vue'

const props = defineProps({
  label: { type: String, default: '工作中…' },
  detail: { type: String, default: '' },
  idle: { type: Boolean, default: false },
  seed: { type: String, default: 'kimi' },
  color: { type: String, default: '' },
  since: { type: Number, default: 0 }
})

const ORB_LOOKS = {
  idle: { state: 'idle', variant: 'default' },
  working: { state: 'working', variant: 'default' },
  'working-gyro': { state: 'working', variant: 'gyro' },
  reasoning: { state: 'reasoning', variant: 'default' },
  'reasoning-twins': { state: 'reasoning', variant: 'twins' },
  searching: { state: 'searching', variant: 'default' },
  'searching-lighthouse': { state: 'searching', variant: 'lighthouse' },
  background: { state: 'background', variant: 'default' },
  'background-spiral': { state: 'background', variant: 'spiral' },
  retrying: { state: 'retrying', variant: 'default' },
  'retrying-surge': { state: 'retrying', variant: 'surge' },
  compacting: { state: 'compacting', variant: 'default' },
  'compacting-squeeze': { state: 'compacting', variant: 'squeeze' },
  'compacting-fuse': { state: 'compacting', variant: 'fuse' },
  waiting: { state: 'waiting', variant: 'default' },
  using: { state: 'using', variant: 'default' },
  'using-tap': { state: 'using', variant: 'tap' },
  'using-scroll': { state: 'using', variant: 'scroll' },
  'using-type': { state: 'using', variant: 'type' },
  'using-zoom': { state: 'using', variant: 'zoom' },
  'using-snap': { state: 'using', variant: 'snap' },
  'using-record': { state: 'using', variant: 'record' }
}

const CSS_LOADERS = {
  'css-01': { cls: 'wi-ld01' },
  'css-02': { cls: 'wi-ld02' },
  'css-03': { cls: 'wi-ld03' },
  'css-04': { cls: 'wi-ld04' }
}

const loader = computed(() => {
  const id = kimiLoaderForSeed(props.seed)
  const orb = ORB_LOOKS[id]
  if (orb) return { type: 'orb', ...orb }
  const css = CSS_LOADERS[id]
  if (css) return { type: 'css', ...css }
  return { type: 'orb', ...ORB_LOOKS.waiting }
})

const now = ref(Date.now())
const elapsed = computed(() => (props.since ? Math.max(0, Math.round((now.value - props.since) / 1000)) : 0))
let ticker = null

watch(() => props.since, value => {
  clearInterval(ticker)
  ticker = null
  now.value = Date.now()
  if (value) ticker = setInterval(() => { now.value = Date.now() }, 1000)
}, { immediate: true })

const orbEl = ref(null)
let orb = null

function mountLoader() {
  orb?.destroy()
  orb = null
  if (props.idle || loader.value.type !== 'orb' || !orbEl.value) return
  orb = mountOrb(orbEl.value, { state: loader.value.state, variant: loader.value.variant, size: 24, speed: 1, label: props.label })
}

onMounted(mountLoader)
watch(() => [props.idle, loader.value], () => nextTick(mountLoader))
onBeforeUnmount(() => {
  orb?.destroy()
  orb = null
  clearInterval(ticker)
})
</script>

<template>
  <div class="bp-kimi-working" :class="{ idle }" role="status">
    <span v-if="idle" class="wi-bot" :style="color ? { '--bot-body': color } : null" aria-hidden="true">
      <span class="wi-shadow"></span>
      <span class="wi-head">
        <span class="wi-face">
          <span class="wi-eyes">
            <span class="wi-eye wi-eye--left"></span>
            <span class="wi-eye wi-eye--right"></span>
          </span>
        </span>
      </span>
    </span>
    <span v-else-if="loader.type === 'css'" class="wi-css-slot" aria-hidden="true">
      <span v-if="loader.cls === 'wi-ld01'" class="wi-ld wi-ld01"><i v-for="n in 9" :key="n"></i></span>
      <span v-else-if="loader.cls === 'wi-ld02'" class="wi-ld wi-ld02"><i v-for="n in 5" :key="n"></i></span>
      <span v-else-if="loader.cls === 'wi-ld03'" class="wi-ld wi-ld03"><span class="wi-ld03-ring"><b v-for="n in 8" :key="n"></b></span></span>
      <span v-else class="wi-ld wi-ld04"><i v-for="n in 3" :key="n"></i></span>
    </span>
    <svg v-else ref="orbEl" class="wi-orb" aria-hidden="true"></svg>
    <span v-if="label || detail" class="wi-label">
      <KimiStatusText v-if="label" :label="label" :seed="seed" :color="color" />
      <span v-if="detail" aria-hidden="true"> · {{ detail }}</span>
    </span>
    <span v-if="elapsed" class="wi-time">{{ elapsed }} 秒</span>
  </div>
</template>

<style scoped>
.bp-kimi-working {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--bm-text-muted);
  font-size: 13.5px;
  line-height: 1.5;
  user-select: none;
}
.wi-time {
  color: color-mix(in srgb, var(--bm-text-muted) 78%, transparent);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  margin-left: 1px;
}
.wi-label {
  display: inline-flex;
  align-items: baseline;
  white-space: nowrap;
}
.wi-orb {
  width: 24px;
  height: 24px;
  flex: none;
  color: var(--bm-text-primary);
  overflow: visible;
}
.wi-css-slot {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex: none;
  color: var(--bm-text-primary);
  font-size: 24px;
}

/* ---------- 早期 CSS 加载动效：潮汐点阵 / 刻度呼吸 / 环上信标 / 翻页 ---------- */
.wi-ld { position: relative; display: inline-block; width: 1em; height: 1em; vertical-align: middle; color: currentColor; flex: none; }
.wi-ld i, .wi-ld b, .wi-ld span { display: block; }

.wi-ld01 { display: grid; grid-template-columns: repeat(3, 1fr); gap: .085em; padding: .1em; }
.wi-ld01 i { border-radius: 50%; background: currentColor; animation: wiLd01 2.4s cubic-bezier(.45, .05, .25, 1) infinite; }
.wi-ld01 i:nth-child(1) { animation-delay: 0s; }
.wi-ld01 i:nth-child(2) { animation-delay: .09s; }
.wi-ld01 i:nth-child(3) { animation-delay: .18s; }
.wi-ld01 i:nth-child(4) { animation-delay: .09s; }
.wi-ld01 i:nth-child(5) { animation-delay: .18s; }
.wi-ld01 i:nth-child(6) { animation-delay: .27s; }
.wi-ld01 i:nth-child(7) { animation-delay: .18s; }
.wi-ld01 i:nth-child(8) { animation-delay: .27s; }
.wi-ld01 i:nth-child(9) { animation-delay: .36s; }
@keyframes wiLd01 {
  0%, 56%, 100% { transform: scale(.5); opacity: .26; }
  14% { transform: scale(1); opacity: 1; }
  26% { transform: scale(.62); opacity: .5; }
  38% { transform: scale(.52); opacity: .3; }
}

.wi-ld02 { display: flex; align-items: center; justify-content: center; gap: .075em; }
.wi-ld02 i { width: .055em; border-radius: .03em; background: currentColor; animation: wiLd02 2s cubic-bezier(.45, 0, .25, 1) infinite; }
.wi-ld02 i:nth-child(1) { height: .26em; animation-delay: 0s; }
.wi-ld02 i:nth-child(2) { height: .42em; animation-delay: -.12s; }
.wi-ld02 i:nth-child(3) { height: .58em; animation-delay: -.24s; }
.wi-ld02 i:nth-child(4) { height: .42em; animation-delay: -.36s; }
.wi-ld02 i:nth-child(5) { height: .26em; animation-delay: -.48s; }
@keyframes wiLd02 {
  0%, 42%, 100% { transform: scaleY(.38); opacity: .28; }
  18% { transform: scaleY(1); opacity: 1; }
}

.wi-ld03 .wi-ld03-ring { position: absolute; inset: 0; animation: wiLd03 2.6s cubic-bezier(.5, .1, .3, .9) infinite; }
.wi-ld03 b { position: absolute; left: 50%; top: 50%; width: .09em; height: .09em; margin: -.045em 0 0 -.045em; border-radius: 50%; background: currentColor; opacity: .2; transform: rotate(var(--a)) translateY(-.355em); }
.wi-ld03 b:nth-child(1) { --a: 0deg; opacity: .95; }
.wi-ld03 b:nth-child(2) { --a: 45deg; opacity: .5; }
.wi-ld03 b:nth-child(3) { --a: 90deg; opacity: .26; }
.wi-ld03 b:nth-child(4) { --a: 135deg; }
.wi-ld03 b:nth-child(5) { --a: 180deg; }
.wi-ld03 b:nth-child(6) { --a: 225deg; }
.wi-ld03 b:nth-child(7) { --a: 270deg; }
.wi-ld03 b:nth-child(8) { --a: 315deg; }
@keyframes wiLd03 { to { transform: rotate(1turn); } }

.wi-ld04 i { position: absolute; width: .62em; height: .125em; border-radius: .035em; background: currentColor; animation: wiLd04 2.6s cubic-bezier(.55, .06, .28, 1) infinite; }
.wi-ld04 i:nth-child(1) { left: 17%; bottom: .15em; --o: .94; animation-delay: 0s; }
.wi-ld04 i:nth-child(2) { left: 19%; bottom: .36em; --o: .66; animation-delay: .16s; }
.wi-ld04 i:nth-child(3) { left: 21%; bottom: .57em; --o: .44; animation-delay: .32s; }
@keyframes wiLd04 {
  0%, 12% { transform: translate(0, 0); opacity: var(--o); }
  26% { transform: translateY(-.03em); opacity: var(--o); }
  44% { transform: translate(.54em, -.02em); opacity: 0; }
  45% { transform: translate(-.16em, .15em); opacity: 0; }
  60% { transform: translate(0, 0); opacity: var(--o); }
  100% { transform: translate(0, 0); opacity: var(--o); }
}

/* ---------- idle robot ---------- */
.wi-bot {
  --bot-body: var(--bm-accent-blue);
  --bot-eye: #fff;
  position: relative;
  width: 28px;
  height: 25px;
  flex: none;
}
.wi-head {
  position: absolute;
  bottom: 3px;
  left: 0;
  width: 24px;
  height: 16px;
  border: 1px solid color-mix(in srgb, var(--bot-body) 80%, #000);
  border-radius: 4px;
  background: var(--bot-body);
  box-shadow: inset 0 -2px 0 rgb(0 0 0 / .08);
}
.wi-face {
  position: absolute;
  inset: 3px 4px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 2px;
}
.wi-eyes {
  display: flex;
  gap: 5px;
  align-items: center;
  justify-content: center;
  transform: translateY(-.5px);
}
.wi-eye {
  width: 3px;
  height: 4.5px;
  border-radius: 1px;
  background: var(--bot-eye);
}
.wi-shadow {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  width: 18px;
  height: 3px;
  margin: 0 auto;
  border-radius: 50%;
  background: rgb(0 0 0 / .12);
}

@media (prefers-reduced-motion: reduce) {
  .wi-orb { animation: none; }
  .wi-ld, .wi-ld * { animation-play-state: paused !important; }
}

/* ── bencho-ui · compact working pill ── */
.bp-kimi-working {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 11px 0 9px;
  border-radius: 999px;
  background: var(--surface, #f7f7f6);
  color: var(--ink-3, #5c5b56);
  font-family: var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif);
  font-size: 11px;
  line-height: 1.4;
}
.bp-kimi-working.idle { background: transparent; padding: 0; }
.wi-orb { width: 16px; height: 16px; color: var(--ink-2, #3c3b37); }
.wi-css-slot { width: 16px; height: 16px; color: var(--ink-2, #3c3b37); font-size: 16px; }
.wi-bot { transform: scale(.78); transform-origin: center; --bot-body: var(--ink-3, #5c5b56); }
.wi-time { margin-left: 1px; color: var(--ink-5, #85847e); font: 9.5px var(--font-mono, 'SFMono-Regular', Menlo, monospace); font-variant-numeric: tabular-nums; }
.wi-label { color: var(--ink-3, #5c5b56); font-size: 11px; font-weight: 500; }
</style>
