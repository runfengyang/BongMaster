<template>
  <div ref="rootRef" class="nav-customizer">
    <button
      type="button"
      class="nav-customizer-toggle"
      :class="{ active: open }"
      title="自定义导航"
      aria-label="自定义导航"
      :aria-expanded="open"
      @click="open = !open"
    >
      <i class="fas fa-sliders" aria-hidden="true"></i>
    </button>

    <div v-if="open" class="nav-customizer-panel" role="dialog" aria-label="自定义导航">
      <header class="nc-head">
        <span>导航</span>
        <button type="button" class="nc-reset" @click="navStore.reset()">恢复默认</button>
      </header>

      <ul class="nc-list">
        <li
          v-for="item in navStore.all"
          :key="item.path"
          class="nc-row"
          :class="{ 'is-hidden': item.hidden, 'is-dragging': dragPath === item.path, 'is-over': overPath === item.path }"
          draggable="true"
          @dragstart="onDragStart($event, item)"
          @dragover.prevent="onDragOver(item)"
          @dragleave="onDragLeave(item)"
          @drop.prevent="onDrop(item)"
          @dragend="onDragEnd"
        >
          <button
            type="button"
            class="nc-grip"
            :aria-label="`移动${item.name}`"
            @keydown.up.prevent="navStore.moveBy(item.path, -1)"
            @keydown.down.prevent="navStore.moveBy(item.path, 1)"
          ><i class="fas fa-grip-vertical" aria-hidden="true"></i></button>
          <NavGlyph class="nc-icon" :name="item.glyph" :size="14" />
          <span class="nc-name">{{ item.name }}</span>
          <button
            type="button"
            class="nc-eye"
            :title="item.hidden ? '显示' : '隐藏'"
            :aria-label="item.hidden ? `显示${item.name}` : `隐藏${item.name}`"
            :aria-pressed="!item.hidden"
            @click="navStore.toggleHidden(item.path)"
          ><i class="fas" :class="item.hidden ? 'fa-eye-slash' : 'fa-eye'" aria-hidden="true"></i></button>
        </li>
      </ul>

      <p class="nc-hint">拖动排序 · 点眼睛隐藏 · 首页也可以用左上角图标进</p>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useNavStore } from '@stores/nav-store'
import NavGlyph from '@components/NavGlyph.vue'

const navStore = useNavStore()
const open = ref(false)
const dragPath = ref(null)
const overPath = ref(null)

const onDragStart = (event, item) => {
  dragPath.value = item.path
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', item.path)
  }
}

const onDragOver = item => {
  if (dragPath.value && dragPath.value !== item.path) overPath.value = item.path
}

const onDragLeave = item => {
  if (overPath.value === item.path) overPath.value = null
}

const onDrop = item => {
  if (dragPath.value) navStore.moveTo(dragPath.value, item.path)
  dragPath.value = null
  overPath.value = null
}

const onDragEnd = () => {
  dragPath.value = null
  overPath.value = null
}

const rootRef = ref(null)

const onPointerDown = event => {
  if (!open.value) return
  if (rootRef.value?.contains(event.target)) return
  open.value = false
}

onMounted(() => document.addEventListener('mousedown', onPointerDown))
onUnmounted(() => document.removeEventListener('mousedown', onPointerDown))

watch(open, value => {
  if (!value) {
    dragPath.value = null
    overPath.value = null
  }
})
</script>

<style scoped>
.nav-customizer-toggle {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: var(--bm-radius-md);
  color: var(--bm-text-secondary);
  font-size: 0.875rem;
  cursor: pointer;
  transition: all var(--bm-transition-fast);
}

.nav-customizer-toggle:hover {
  background: var(--bm-bg-hover);
  color: var(--bm-text-primary);
  transform: rotate(8deg) scale(1.05);
}

.nav-customizer-toggle.active {
  background: var(--bm-bg-hover);
  color: var(--bm-text-primary);
}

@media (prefers-reduced-motion: reduce) {
  .nav-customizer-toggle:hover { transform: none; }
}

.nav-customizer-panel {
  position: absolute;
  top: calc(100% + var(--bm-space-sm));
  right: 0;
  width: 252px;
  padding: var(--bm-space-sm);
  background: var(--bm-bg-card);
  border: 1px solid var(--bm-border-default);
  border-radius: var(--bm-radius-md);
  box-shadow: var(--bm-shadow-md);
  z-index: 1001;
}

.nc-head {
  display: flex;
  align-items: center;
  gap: var(--bm-space-sm);
  padding: var(--bm-space-sm) var(--bm-space-md);
  margin-bottom: var(--bm-space-xs);
  border-bottom: 1px solid var(--bm-border-subtle);
  color: var(--bm-text-muted);
  font-size: 0.75rem;
}

.nc-reset {
  margin-left: auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--bm-accent-blue);
  font-size: 0.72rem;
  cursor: pointer;
}

.nc-reset:hover {
  color: var(--bm-accent-blue-hover);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.nc-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.nc-row {
  display: flex;
  align-items: center;
  gap: var(--bm-space-sm);
  height: 32px;
  padding: 0 6px 0 2px;
  border-radius: var(--bm-radius-sm);
  color: var(--bm-text-secondary);
  font-size: 0.8125rem;
  cursor: grab;
  transition: background var(--bm-transition-fast), box-shadow var(--bm-transition-fast);
}

.nc-row:hover {
  background: var(--bm-bg-hover);
  color: var(--bm-text-primary);
}

.nc-row.is-dragging {
  opacity: 0.4;
  cursor: grabbing;
}

.nc-row.is-over {
  box-shadow: inset 0 2px 0 var(--bm-accent-blue);
}

.nc-row.is-hidden .nc-name,
.nc-row.is-hidden .nc-icon {
  color: var(--bm-text-tertiary);
}

.nc-row.is-hidden :deep(.bg-fill) {
  fill: var(--bm-text-tertiary);
}

.nc-row.is-hidden :deep(.bg-line) {
  stroke: var(--bm-text-tertiary);
}

.nc-grip {
  width: 16px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: none;
  color: var(--bm-text-tertiary);
  font-size: 0.7rem;
  cursor: grab;
}

.nc-grip:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--bm-accent-blue) 45%, transparent);
  outline-offset: 1px;
  border-radius: 3px;
}

.nc-icon {
  width: 14px;
  height: 14px;
  color: var(--bm-text-muted);
}

.nc-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nc-eye {
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--bm-text-muted);
  font-size: 0.7rem;
  cursor: pointer;
  transition: all var(--bm-transition-fast);
}

.nc-eye:hover {
  background: var(--bm-bg-active);
  color: var(--bm-text-primary);
}

.nc-row.is-hidden .nc-eye {
  color: var(--bm-text-tertiary);
}

.nc-hint {
  margin: var(--bm-space-xs) 0 0;
  padding: 7px var(--bm-space-md) 3px;
  border-top: 1px solid var(--bm-border-subtle);
  color: var(--bm-text-muted);
  font-size: 0.68rem;
  line-height: 1.5;
}
</style>
