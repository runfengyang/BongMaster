<script setup>
import { computed, nextTick, ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  items: { type: Array, default: () => [] },
  activeIndex: { type: Number, default: 0 },
  query: { type: String, default: '' }
})
const emit = defineEmits(['pick', 'hover', 'close'])
const body = ref(null)
const thumb = ref(null)
const fade = ref('')

function pieces(value, query) {
  const source = String(value || '')
  const needle = query.trim().toLowerCase()
  if (!needle) return [{ text: source, hit: false }]
  const at = source.toLowerCase().indexOf(needle)
  if (at < 0) return [{ text: source, hit: false }]
  return [
    { text: source.slice(0, at), hit: false },
    { text: source.slice(at, at + needle.length), hit: true },
    { text: source.slice(at + needle.length), hit: false }
  ].filter(part => part.text)
}

const rows = computed(() => props.items.map((item, index) => {
  const previous = props.items[index - 1]
  const skill = item.type === 'skill'
  return {
    item,
    index,
    header: skill
      ? (!previous || previous.type !== 'skill' ? { text: '技能', after: index > 0 } : null)
      : (index === 0 ? { text: '命令', after: false } : null),
    name: pieces(item.name, props.query),
    desc: pieces(item.description, props.query)
  }
}))

function syncScroll() {
  const element = body.value
  if (!element) return
  const max = element.scrollHeight - element.clientHeight
  if (max < 2) { thumb.value = null; fade.value = ''; return }
  const height = Math.max(24, (element.clientHeight * element.clientHeight) / element.scrollHeight)
  thumb.value = { top: (element.scrollTop / max) * (element.clientHeight - height), height }
  const above = element.scrollTop > 1
  const below = element.scrollTop < max - 1
  if (above && below) fade.value = 'linear-gradient(to bottom, transparent 0, #000 16px, #000 calc(100% - 16px), transparent 100%)'
  else if (above) fade.value = 'linear-gradient(to bottom, transparent 0, #000 16px)'
  else fade.value = 'linear-gradient(to bottom, #000 calc(100% - 16px), transparent 100%)'
}

watch([() => props.open, () => props.items, () => props.activeIndex], async () => {
  if (!props.open) return
  await nextTick()
  body.value?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' })
  syncScroll()
}, { deep: false })
</script>

<template>
  <div v-if="open" class="bp-kimi-menu bp-kimi-slash" role="listbox" aria-label="命令与技能" @mousedown.prevent>
    <div class="bp-kimi-slash-frame">
      <div
        ref="body"
        class="bp-kimi-slash-scroll"
        :style="{ maskImage: fade, WebkitMaskImage: fade }"
        @scroll="syncScroll"
      >
        <template v-for="row in rows" :key="`${row.item.type}:${row.item.id}`">
          <p v-if="row.header" class="bp-kimi-slash-label" :class="{ 'is-after': row.header.after }">{{ row.header.text }}</p>
          <button
            type="button"
            role="option"
            class="bp-kimi-slash-row"
            :class="{ 'is-active': row.index === activeIndex }"
            :aria-selected="row.index === activeIndex"
            @pointermove="emit('hover', row.index)"
            @mousedown.prevent="emit('pick', row.item)"
          >
            <svg v-if="row.item.type === 'skill'" class="bp-kimi-slash-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.15" aria-hidden="true">
              <path d="M9.4 2.2H5a1.6 1.6 0 0 0-1.6 1.6v8.4A1.6 1.6 0 0 0 5 13.8h6a1.6 1.6 0 0 0 1.6-1.6V5.4Z"/>
              <path d="M9.4 2.2v3.2h3.2M5.8 8.4h4.4M5.8 10.8h3"/>
            </svg>
            <span class="bp-kimi-slash-name">
              <template v-for="(part, index) in row.name" :key="index">
                <span v-if="part.hit" class="bp-kimi-slash-hit">{{ part.text }}</span>
                <template v-else>{{ part.text }}</template>
              </template>
            </span>
            <span v-if="row.item.description" class="bp-kimi-slash-desc">
              <template v-for="(part, index) in row.desc" :key="index">
                <span v-if="part.hit" class="bp-kimi-slash-hit">{{ part.text }}</span>
                <template v-else>{{ part.text }}</template>
              </template>
            </span>
          </button>
        </template>
        <p v-if="!rows.length" class="bp-kimi-slash-empty">无匹配命令</p>
      </div>
      <span v-if="thumb" class="bp-kimi-slash-thumb" :style="{ top: `${thumb.top}px`, height: `${thumb.height}px` }" aria-hidden="true"></span>
    </div>
    <footer v-if="rows.length" class="bp-kimi-slash-hints" aria-hidden="true">
      <span><kbd>↑</kbd><kbd>↓</kbd> 切换</span>
      <span><kbd>↵</kbd> 选择</span>
      <span><kbd>Tab</kbd> 补全</span>
      <span><kbd>Esc</kbd> 关闭</span>
    </footer>
  </div>
</template>

<style scoped>
.bp-kimi-menu.bp-kimi-slash { position: absolute; z-index: 40; left: 0; right: 0; bottom: calc(100% + 6px); width: auto; padding: 6px 12px; border: 1px solid var(--bm-border-default); border-radius: 12px; background: color-mix(in srgb, var(--bm-bg-card) 97%, transparent); box-shadow: 0 18px 50px rgb(0 0 0 / .16), 0 2px 8px rgb(0 0 0 / .06); }
.bp-kimi-slash-frame { position: relative; }
.bp-kimi-slash-scroll { max-height: 228px; margin: 0 -6px; padding: 0 6px; overflow-y: auto; scrollbar-width: none; }
.bp-kimi-slash-scroll::-webkit-scrollbar { display: none; }
.bp-kimi-slash-thumb { position: absolute; right: 3px; width: 3px; border-radius: 999px; background: color-mix(in srgb, var(--bm-text-primary) 16%, transparent); pointer-events: none; transition: background var(--kimi-duration-fast) var(--kimi-ease-out); }
.bp-kimi-slash:hover .bp-kimi-slash-thumb { background: color-mix(in srgb, var(--bm-text-primary) 40%, transparent); }
.bp-kimi-slash-label { margin: 0 -6px; padding: 4px 8px 2px; color: var(--bm-text-muted); font: 600 12px/1.25 var(--bm-font-body); }
.bp-kimi-slash-label.is-after { margin-top: 8px; }
.bp-kimi-slash-row { display: flex; align-items: baseline; gap: 8px; margin: 0 -6px; padding: 3px 10px; border: 0; border-radius: 6px; background: transparent; color: var(--bm-text-primary); text-align: left; font: 13.5px/1.5 var(--bm-font-body); }
.bp-kimi-slash-row + .bp-kimi-slash-row { margin-top: 1px; }
.bp-kimi-slash-row:hover, .bp-kimi-slash-row.is-active { background: color-mix(in srgb, var(--bm-text-primary) 5%, transparent); }
.bp-kimi-slash-icon { flex: none; align-self: center; width: 14px; height: 14px; color: var(--bm-text-muted); }
.bp-kimi-slash-row:hover .bp-kimi-slash-icon, .bp-kimi-slash-row.is-active .bp-kimi-slash-icon { color: var(--bm-text-secondary); }
.bp-kimi-slash-name { flex: none; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.bp-kimi-slash-hit { font-weight: 700; }
.bp-kimi-slash-desc { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--bm-text-muted); font-size: 13px; }
.bp-kimi-slash-empty { margin: 0; padding: 7px 4px; color: var(--bm-text-muted); font-size: 12.5px; }
.bp-kimi-slash-hints { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin: 6px -12px 0; padding: 6px 12px 0; border-top: 1px solid var(--bm-border-subtle); color: var(--bm-text-muted); font-size: 11.5px; }
.bp-kimi-slash-hints span { display: inline-flex; align-items: center; gap: 3px; }
.bp-kimi-slash-hints kbd { padding: 0; border: 0; border-radius: 0; background: transparent; color: var(--bm-text-secondary); font: 11px var(--bm-font-data); box-shadow: none; }

/* ── bencho-ui · compact slash menu skin ── */
.bp-kimi-menu.bp-kimi-slash { padding: 6px 10px; border: 1px solid var(--edge, rgba(23, 24, 26, .08)); border-radius: 12px; background: #fff; box-shadow: 0 14px 36px -10px rgba(23, 24, 26, .18), 0 2px 6px rgba(23, 24, 26, .05); font-family: var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif); }
.bp-kimi-slash-label { margin: 0 -4px; padding: 4px 8px 2px; color: var(--ink-5, #85847e); font: 500 9.5px/1.25 var(--font-ui, sans-serif); }
.bp-kimi-slash-label.is-after { margin-top: 7px; }
.bp-kimi-slash-row { gap: 7px; margin: 0 -4px; padding: 5px 9px; border-radius: 8px; color: var(--ink-2, #3c3b37); font: 11.5px/1.45 var(--font-ui, sans-serif); }
.bp-kimi-slash-row:hover, .bp-kimi-slash-row.is-active { background: var(--surface, #f7f7f6); color: var(--ink, #17181a); }
.bp-kimi-slash-icon { width: 12px; height: 12px; color: var(--ink-4, #6f6e68); }
.bp-kimi-slash-name { font-weight: 500; }
.bp-kimi-slash-desc { color: var(--ink-5, #85847e); font-size: 10.5px; }
.bp-kimi-slash-empty { padding: 8px 4px; color: var(--ink-5, #85847e); font-size: 11px; }
.bp-kimi-slash-hints { gap: 4px 10px; margin: 6px -10px 0; padding: 6px 10px 0; border-top: 1px solid var(--line-soft, rgba(23, 24, 26, .055)); color: var(--ink-5, #85847e); font-size: 9.5px; }
.bp-kimi-slash-hints kbd { color: var(--ink-4, #6f6e68); font: 9.5px var(--font-mono, monospace); }
.bp-kimi-slash-thumb { background: rgba(23, 24, 26, .14); }
.bp-kimi-slash:hover .bp-kimi-slash-thumb { background: rgba(23, 24, 26, .32); }
</style>
