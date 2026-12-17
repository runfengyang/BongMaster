<script setup>
import { nextTick, ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  items: { type: Array, default: () => [] },
  activeIndex: { type: Number, default: 0 },
  loading: { type: Boolean, default: false }
})
const emit = defineEmits(['pick'])
const body = ref(null)

watch([() => props.open, () => props.activeIndex], async () => {
  if (!props.open) return
  await nextTick()
  body.value?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' })
})
</script>

<template>
  <div v-if="open" class="bp-kimi-menu bp-kimi-mention-menu" role="listbox" aria-label="引用文件">
    <div ref="body" class="bp-kimi-menu-body">
      <p v-if="loading && !items.length" class="bp-kimi-menu-empty">正在查找文件…</p>
      <button
        v-for="(item, index) in items"
        :key="item.path"
        type="button"
        role="option"
        class="bp-kimi-mention-row"
        :class="{ 'is-active': index === activeIndex }"
        :aria-selected="index === activeIndex"
        @mousedown.prevent="emit('pick', item)"
      >
        <span class="bp-kimi-mention-name">{{ item.name || item.path }}</span>
        <span class="bp-kimi-mention-path">{{ item.path }}</span>
      </button>
      <p v-if="!loading && !items.length" class="bp-kimi-menu-empty">没有匹配的文件</p>
    </div>
    <footer class="bp-kimi-menu-foot"><span class="bp-kimi-menu-hint">↑↓ 选择 · Enter 插入</span></footer>
  </div>
</template>

<style scoped>
.bp-kimi-menu { position: absolute; z-index: 40; width: min(460px, 86vw); border: 1px solid var(--bm-border-default); border-radius: 10px; background: var(--bm-bg-card); box-shadow: var(--bm-shadow-md, 0 18px 50px rgb(0 0 0 / .18)); overflow: hidden; }
.bp-kimi-mention-menu { left: 8px; bottom: calc(100% + 8px); }
.bp-kimi-menu-body { max-height: 280px; overflow: auto; padding: 5px 6px; }
.bp-kimi-mention-row { display: flex; align-items: baseline; gap: 8px; width: 100%; padding: 6px 7px; border: 0; border-radius: 6px; background: transparent; text-align: left; font-size: 11px; }
.bp-kimi-mention-row:hover, .bp-kimi-mention-row.is-active { background: var(--bm-bg-hover); }
.bp-kimi-mention-name { flex: none; color: var(--bm-text-primary); font-weight: 600; }
.bp-kimi-mention-path { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--bm-text-muted); font: 9px var(--bm-font-data); }
.bp-kimi-menu-empty { margin: 14px 8px; color: var(--bm-text-muted); font-size: 11px; text-align: center; }
.bp-kimi-menu-foot { display: flex; justify-content: flex-end; padding: 4px 8px 6px; border-top: 1px solid var(--bm-border-subtle); }
.bp-kimi-menu-hint { color: var(--bm-text-muted); font-size: 9px; }
</style>
