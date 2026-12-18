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

        <div class="pw-menu-item has-submenu" @mouseenter="openSub($event)">
          <i class="fas fa-circle-dot" aria-hidden="true"></i>
          <span>状态</span>
          <i class="fas fa-chevron-right caret" aria-hidden="true"></i>
          <div v-if="subOpen" class="pw-submenu" :style="subStyle">
            <button
              v-for="status in STATUSES"
              :key="status"
              type="button"
              class="pw-menu-item"
              :class="{ checked: item?.status === status }"
              @click="emitAction('status', { status })"
            >
              <span>{{ status }}</span>
              <i v-if="item?.status === status" class="fas fa-check" aria-hidden="true"></i>
            </button>
          </div>
        </div>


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
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({
  show: { type: Boolean, default: false },
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
  item: { type: Object, default: null }
})
const emit = defineEmits(['close', 'action'])

const STATUSES = ['进行中', '未开始', '已完成', '已暂停', '已中止']
const MENU_WIDTH = 200
const MENU_HEIGHT = 208
const SUB_WIDTH = 120

const subOpen = ref(false)
const subStyle = ref({})

const position = computed(() => ({
  left: Math.max(8, Math.min(props.x, window.innerWidth - MENU_WIDTH - 8)),
  top: Math.max(8, Math.min(props.y, window.innerHeight - MENU_HEIGHT - 8))
}))

const openSub = event => {
  const rect = event.currentTarget.getBoundingClientRect()
  const openLeft = rect.right + SUB_WIDTH + 10 > window.innerWidth
  subStyle.value = {
    left: openLeft ? 'auto' : `${MENU_WIDTH - 8}px`,
    right: openLeft ? `${MENU_WIDTH - 8}px` : 'auto',
    top: `${Math.min(rect.top - position.value.top, 60)}px`
  }
  subOpen.value = true
}

const emitAction = (name, payload) => {
  emit('action', name, props.item, payload)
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

watch(() => props.show, value => {
  if (!value) subOpen.value = false
})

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
  width: 196px;
  padding: 5px;
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 12px;
  background: #fff;
  color: var(--ink, #17181a);
  box-shadow: 0 16px 44px rgba(23, 24, 26, .16);
  font-family: var(--font-ui, 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif);
  font-size: 13px;
}
.pw-menu-item {
  position: static;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 27px;
  padding: 4px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-2, #3c3b37);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
  transition: background .14s ease, color .14s ease;
}
.pw-menu-item > i:first-child { width: 15px; text-align: center; font-size: 11px; opacity: .62; }
.pw-menu-item > span { flex: 1; min-width: 0; }
.pw-menu-item .caret { width: auto; font-size: 8px; opacity: .42; }
.pw-menu-item:hover { background: var(--surface, #f7f7f6); color: var(--ink, #17181a); }
.pw-menu-item.danger { color: var(--ember, #b8431c); }
.pw-menu-item.danger:hover { background: #fbeee8; color: var(--ember, #b8431c); }
.pw-menu-item.checked { font-weight: 500; color: var(--ink, #17181a); }
.pw-menu-divider { height: 1px; margin: 4px 4px; background: var(--line-soft, rgba(23, 24, 26, .055)); }

.pw-submenu {
  position: absolute;
  z-index: 2;
  width: 120px;
  padding: 4px;
  border: 1px solid var(--edge, rgba(23, 24, 26, .08));
  border-radius: 11px;
  background: #fff;
  box-shadow: 0 12px 32px rgba(23, 24, 26, .14);
}
.pw-submenu .pw-menu-item { min-height: 26px; }
.pw-submenu .pw-menu-item > i { width: auto; color: var(--ink-4, #6f6e68); opacity: 1; font-size: 10px; }
.pw-submenu .pw-menu-item:hover > i { color: var(--ink, #17181a); }

.pw-menu-enter-active, .pw-menu-leave-active { transition: opacity 120ms ease, transform 140ms cubic-bezier(.22, 1, .36, 1); }
.pw-menu-enter-from, .pw-menu-leave-to { opacity: 0; transform: scale(.97) translateY(-2px); }
</style>
