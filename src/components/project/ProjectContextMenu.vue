<template>
  <Teleport to="body">
    <Transition name="pw-menu">
      <div
        v-if="show"
        class="pw-context-menu"
        :style="{ left: `${position.left}px`, top: `${position.top}px` }"
        role="menu"
        @click.stop
        @contextmenu.prevent
      >
        <button type="button" class="pw-menu-item" @click="emitAction('open')">
          <i class="fas fa-arrow-right-to-bracket" aria-hidden="true"></i>
          <span>打开</span>
        </button>
        <button type="button" class="pw-menu-item" @click="emitAction('edit')">
          <i class="fas fa-pen" aria-hidden="true"></i>
          <span>编辑</span>
        </button>
        <button type="button" class="pw-menu-item" @click="emitAction('archive')">
          <i class="fas" :class="item?.is_archived ? 'fa-box-open' : 'fa-box-archive'" aria-hidden="true"></i>
          <span>{{ item?.is_archived ? '取消归档' : '归档' }}</span>
        </button>
        <div class="pw-menu-divider"></div>
        <button type="button" class="pw-menu-item danger" @click="emitAction('delete')">
          <i class="fas fa-trash" aria-hidden="true"></i>
          <span>删除</span>
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  show: { type: Boolean, default: false },
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
  item: { type: Object, default: null }
})
const emit = defineEmits(['close', 'action'])

const MENU_WIDTH = 200
const MENU_HEIGHT = 168

const position = computed(() => ({
  left: Math.max(8, Math.min(props.x, window.innerWidth - MENU_WIDTH - 8)),
  top: Math.max(8, Math.min(props.y, window.innerHeight - MENU_HEIGHT - 8))
}))

const emitAction = name => {
  emit('action', name, props.item)
  emit('close')
}

const onPointerDown = event => {
  if (!props.show) return
  if (event.target.closest('.pw-context-menu')) return
  emit('close')
}
const onKeydown = event => {
  if (props.show && event.key === 'Escape') emit('close')
}

onMounted(() => {
  document.addEventListener('mousedown', onPointerDown)
  document.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onPointerDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.pw-context-menu {
  position: fixed;
  z-index: 1400;
  width: 200px;
  padding: 5px;
  border: 1px solid var(--bm-border-default);
  border-radius: var(--bm-radius-md);
  background: var(--bm-bg-card);
  color: var(--bm-text-primary);
  box-shadow: var(--bm-shadow-lg);
  font-family: var(--bm-font-family);
}
.pw-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 26px;
  padding: 4px 8px;
  border: 0;
  border-radius: var(--bm-radius-sm);
  background: transparent;
  color: var(--bm-text-primary);
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.pw-menu-item i { width: 15px; text-align: center; font-size: 11px; opacity: .75; }
.pw-menu-item:hover { background: var(--bm-accent-blue); color: #fff; }
.pw-menu-item.danger { color: var(--bm-accent-danger); }
.pw-menu-item.danger:hover { background: var(--bm-accent-danger); color: #fff; }
.pw-menu-divider { height: 1px; margin: 4px 2px; background: var(--bm-border-subtle); }
.pw-menu-enter-active, .pw-menu-leave-active { transition: opacity 120ms ease, transform 120ms ease; }
.pw-menu-enter-from, .pw-menu-leave-to { opacity: 0; transform: scale(.97) translateY(-2px); }
</style>
