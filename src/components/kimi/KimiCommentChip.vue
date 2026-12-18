<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref } from 'vue'
import { commentQuoteExcerpt } from '../../utils/chat-comment.mjs'

const props = defineProps({
  quote: { type: String, default: '' },
  comment: { type: String, default: '' },
  removable: { type: Boolean, default: false }
})
defineEmits(['remove'])

const chip = ref(null)
const tip = ref(null)
const visible = ref(false)
const pos = reactive({ left: '0px', top: '0px', placement: 'top', arrow: '16px' })
const excerpt = computed(() => commentQuoteExcerpt(props.quote, 22))
let listening = false

function hide() {
  visible.value = false
  if (listening) {
    window.removeEventListener('scroll', hide, true)
    listening = false
  }
}

async function show() {
  visible.value = true
  if (!listening) {
    window.addEventListener('scroll', hide, true)
    listening = true
  }
  await nextTick()
  if (!visible.value) return
  const anchor = chip.value
  const tipEl = tip.value
  if (!anchor || !tipEl) return
  const rect = anchor.getBoundingClientRect()
  const width = tipEl.offsetWidth || 320
  const height = tipEl.offsetHeight || 100
  let placement = 'top'
  let top = rect.top - height - 10
  if (top < 8) {
    placement = 'bottom'
    top = rect.bottom + 10
  }
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
  pos.left = `${left}px`
  pos.top = `${top}px`
  pos.placement = placement
  pos.arrow = `${Math.max(14, Math.min(rect.left + rect.width / 2 - left, width - 14))}px`
}

onBeforeUnmount(hide)
</script>

<template>
  <span
    ref="chip"
    class="bp-comment-chip"
    :class="{ 'is-removable': removable }"
    tabindex="0"
    role="note"
    @mouseenter="show"
    @mouseleave="hide"
    @focus="show"
    @blur="hide"
    @click.stop="show"
    @keydown.escape.stop="hide"
  >
    <svg class="bp-comment-chip-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4v7a4 4 0 0 0 4 4h9"/><path d="m15 11 4 4-4 4"/></svg>
    <span class="bp-comment-chip-quote">{{ excerpt }}</span>
    <span class="bp-comment-chip-sep" aria-hidden="true">|</span>
    <span class="bp-comment-chip-label">评论:</span>
    <button v-if="removable" type="button" class="bp-comment-chip-remove" title="移除评论" aria-label="移除评论" @click.stop="$emit('remove')">×</button>
    <Teleport to="body">
      <div
        v-if="visible"
        ref="tip"
        class="bp-comment-tip-pop"
        :class="`is-${pos.placement}`"
        :style="{ left: pos.left, top: pos.top, '--bp-comment-arrow': pos.arrow }"
        role="tooltip"
      >
        <p class="bp-comment-tip-label">引用</p>
        <p class="bp-comment-tip-quote">{{ quote }}</p>
        <div class="bp-comment-tip-divider"></div>
        <p class="bp-comment-tip-label">评论</p>
        <p class="bp-comment-tip-body" :class="{ 'is-empty': !comment }">{{ comment || '在输入框中输入评论…' }}</p>
      </div>
    </Teleport>
  </span>
</template>

<style scoped>
.bp-comment-chip { position: relative; display: inline-flex; align-items: center; gap: 4px; max-width: 100%; padding: 2px 8px; border-radius: 7px; background: color-mix(in srgb, var(--bm-accent-blue) 9%, transparent); color: var(--bm-accent-blue); font: 500 13px/1.55 var(--bm-font-ui); vertical-align: baseline; white-space: nowrap; cursor: default; outline: none; }
.bp-comment-chip:hover, .bp-comment-chip:focus-visible { background: color-mix(in srgb, var(--bm-accent-blue) 15%, transparent); }
.bp-comment-chip.is-removable { padding-right: 4px; }
.bp-comment-chip-icon { width: 12px; height: 12px; flex: none; opacity: .85; }
.bp-comment-chip-quote { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.bp-comment-chip-sep { flex: none; opacity: .45; }
.bp-comment-chip-label { flex: none; opacity: .85; }
.bp-comment-chip-remove { display: inline-grid; place-items: center; width: 16px; height: 16px; flex: none; margin-left: 1px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: inherit; font-size: 13px; line-height: 1; opacity: .55; }
.bp-comment-chip-remove:hover { background: color-mix(in srgb, var(--bm-accent-blue) 14%, transparent); opacity: 1; }
.bp-comment-tip-pop { position: fixed; z-index: 1000; width: max-content; max-width: min(340px, calc(100vw - 16px)); padding: 10px 12px; border-radius: 10px; background: #2b2a26; color: #f5f5f4; box-shadow: 0 10px 28px rgb(0 0 0 / .24); white-space: normal; text-align: left; pointer-events: none; }
.bp-comment-tip-pop::after { position: absolute; left: var(--bp-comment-arrow, 16px); width: 10px; height: 10px; background: #2b2a26; content: ''; transform: translateX(-50%) rotate(45deg); }
.bp-comment-tip-pop.is-top::after { bottom: -5px; }
.bp-comment-tip-pop.is-bottom::after { top: -5px; }
.bp-comment-tip-label { margin: 0 0 3px; color: rgb(255 255 255 / .58); font: 500 11px/1.4 var(--bm-font-ui); }
.bp-comment-tip-quote { margin: 0; color: #f5f5f4; font: 400 13px/1.6 var(--bm-font-ui); white-space: pre-wrap; overflow-wrap: anywhere; }
.bp-comment-tip-divider { height: 1px; margin: 8px 0; background: rgb(255 255 255 / .14); }
.bp-comment-tip-body { margin: 0; color: #f5f5f4; font: 400 13px/1.6 var(--bm-font-ui); white-space: pre-wrap; overflow-wrap: anywhere; }
.bp-comment-tip-body.is-empty { color: rgb(255 255 255 / .5); }
</style>
