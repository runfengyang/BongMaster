<template>
  <Teleport to="body">
    <Transition name="exp-menu">
      <div
        v-if="show"
        class="exp-context-menu"
        :style="{ left: `${position.left}px`, top: `${position.top}px` }"
        role="menu"
        @click.stop
        @contextmenu.prevent
      >
        <button type="button" class="exp-menu-item" @click="emitAction('edit')">
          <i class="fas fa-pen" aria-hidden="true"></i>
          <span>编辑</span>
        </button>

        <div class="exp-menu-item has-submenu" @mouseenter="openSub('status', $event)">
          <i class="fas fa-circle-dot" aria-hidden="true"></i>
          <span>状态</span>
          <i class="fas fa-chevron-right caret" aria-hidden="true"></i>
          <div v-if="activeSub === 'status'" class="exp-submenu" :style="subStyle">
            <button
              v-for="status in STATUSES"
              :key="status"
              type="button"
              class="exp-menu-item"
              :class="{ checked: item?.status === status }"
              @click="emitAction('status', { status })"
            >
              <span>{{ status }}</span>
              <i v-if="item?.status === status" class="fas fa-check" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div class="exp-menu-item has-submenu" @mouseenter="openSub('fund', $event)">
          <i class="fas fa-wallet" aria-hidden="true"></i>
          <span>经费</span>
          <i class="fas fa-chevron-right caret" aria-hidden="true"></i>
          <div v-if="activeSub === 'fund'" class="exp-submenu" :style="subStyle">
            <button
              type="button"
              class="exp-menu-item"
              :class="{ checked: !item?.fund_id }"
              @click="emitAction('fund', { fundId: null })"
            >
              <span>无经费</span>
              <i v-if="!item?.fund_id" class="fas fa-check" aria-hidden="true"></i>
            </button>
            <button
              v-for="fund in funds"
              :key="fund.id"
              type="button"
              class="exp-menu-item"
              :class="{ checked: item?.fund_id === fund.id }"
              @click="emitAction('fund', { fundId: fund.id })"
            >
              <span>{{ fund.name }}</span>
              <i v-if="item?.fund_id === fund.id" class="fas fa-check" aria-hidden="true"></i>
            </button>
            <p v-if="!funds.length" class="exp-submenu-empty">还没有经费</p>
          </div>
        </div>

        <div class="exp-menu-item has-submenu" @mouseenter="openSub('tags', $event)">
          <i class="fas fa-tag" aria-hidden="true"></i>
          <span>标签</span>
          <i class="fas fa-chevron-right caret" aria-hidden="true"></i>
          <div v-if="activeSub === 'tags'" class="exp-submenu" :style="subStyle">
            <button
              v-for="tag in tags"
              :key="tag.id"
              type="button"
              class="exp-menu-item"
              :class="{ checked: hasTag(tag.id) }"
              @click="emitAction('toggle-tag', { tagId: tag.id })"
            >
              <span>{{ tag.name }}</span>
              <i v-if="hasTag(tag.id)" class="fas fa-check" aria-hidden="true"></i>
            </button>
            <p v-if="!tags.length" class="exp-submenu-empty">还没有标签</p>
          </div>
        </div>

        <button type="button" class="exp-menu-item" @click="emitAction('duplicate')">
          <i class="fas fa-clone" aria-hidden="true"></i>
          <span>复制</span>
        </button>

        <div class="exp-menu-divider"></div>

        <button type="button" class="exp-menu-item" @click="emitAction('upload')">
          <i class="fas fa-paperclip" aria-hidden="true"></i>
          <span>上传凭证…</span>
        </button>
        <button
          type="button"
          class="exp-menu-item"
          :class="{ 'is-disabled': !item?.receipts?.length }"
          :disabled="!item?.receipts?.length"
          @click="emitAction('export')"
        >
          <i class="fas fa-file-export" aria-hidden="true"></i>
          <span>导出凭证{{ item?.receipts?.length ? `（${item.receipts.length}）` : '' }}</span>
        </button>

        <div class="exp-menu-divider"></div>

        <button type="button" class="exp-menu-item danger" @click="emitAction('delete')">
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
  item: { type: Object, default: null },
  tags: { type: Array, default: () => [] },
  funds: { type: Array, default: () => [] }
})
const emit = defineEmits(['close', 'action'])

const STATUSES = ['待凭证', '待提交', '审批中', '已到账', '已退回']
const MENU_WIDTH = 224
const MENU_HEIGHT = 300
const SUB_WIDTH = 150

const activeSub = ref(null)
const subStyle = ref({})

const position = computed(() => ({
  left: Math.max(8, Math.min(props.x, window.innerWidth - MENU_WIDTH - 8)),
  top: Math.max(8, Math.min(props.y, window.innerHeight - MENU_HEIGHT - 8))
}))

const hasTag = tagId => Boolean(props.item?.tags?.some(tag => tag.id === tagId))

const openSub = (name, event) => {
  const rect = event.currentTarget.getBoundingClientRect()
  const subHeight = name === 'tags'
    ? Math.min(260, Math.max(44, props.tags.length * 25 + 16))
    : name === 'fund'
      ? Math.min(260, Math.max(44, (props.funds.length + 1) * 25 + 16))
      : STATUSES.length * 25 + 16
  const openLeft = rect.right + SUB_WIDTH + 10 > window.innerWidth
  const top = Math.max(0, Math.min(
    rect.top - position.value.top,
    window.innerHeight - 8 - subHeight - position.value.top
  ))
  subStyle.value = {
    left: openLeft ? 'auto' : `${MENU_WIDTH - 10}px`,
    right: openLeft ? `${MENU_WIDTH - 10}px` : 'auto',
    top: `${top}px`
  }
  activeSub.value = name
}

const emitAction = (name, payload) => {
  emit('action', name, props.item, payload)
  emit('close')
}

const onPointerDown = event => {
  if (!props.show) return
  if (event.target.closest('.exp-context-menu')) return
  emit('close')
}

const onKeydown = event => {
  if (props.show && event.key === 'Escape') emit('close')
}

watch(() => props.show, value => {
  if (!value) activeSub.value = null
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
.exp-context-menu {
  position: fixed;
  z-index: 1400;
  width: 224px;
  padding: 5px;
  border: 1px solid var(--bm-border-default);
  border-radius: var(--bm-radius-md);
  background: var(--bm-bg-card);
  color: var(--bm-text-primary);
  box-shadow: var(--bm-shadow-lg);
  font-family: var(--bm-font-family);
}
.exp-menu-item {
  position: static;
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
.exp-menu-item > i:first-child { width: 15px; text-align: center; font-size: 11px; opacity: .75; }
.exp-menu-item > span { flex: 1; min-width: 0; }
.exp-menu-item .caret { width: auto; font-size: 8px; opacity: .45; }
.exp-menu-item:hover,
.exp-menu-item.has-submenu:hover { background: var(--bm-accent-blue); color: #fff; }
.exp-menu-item.danger { color: var(--bm-accent-danger); }
.exp-menu-item.danger:hover { background: var(--bm-accent-danger); color: #fff; }
.exp-menu-item.is-disabled { color: var(--bm-text-tertiary); cursor: default; }
.exp-menu-item.is-disabled:hover { background: transparent; color: var(--bm-text-tertiary); }
.exp-menu-item.checked { font-weight: 600; }

.exp-submenu {
  position: absolute;
  z-index: 2;
  width: 150px;
  max-height: 260px;
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--bm-border-default);
  border-radius: var(--bm-radius-md);
  background: var(--bm-bg-card);
  box-shadow: var(--bm-shadow-lg);
}
.exp-submenu .exp-menu-item { min-height: 25px; }
.exp-submenu .exp-menu-item > i { width: auto; color: var(--bm-accent-blue); opacity: 1; font-size: 10px; }
.exp-submenu .exp-menu-item:hover > i { color: #fff; }
.exp-submenu-empty { margin: 0; padding: 6px 8px; color: var(--bm-text-tertiary); font-size: 11px; }
.exp-menu-divider { height: 1px; margin: 4px 2px; background: var(--bm-border-subtle); }
.exp-menu-enter-active,
.exp-menu-leave-active { transition: opacity 120ms ease, transform 120ms ease; }
.exp-menu-enter-from,
.exp-menu-leave-to { opacity: 0; transform: scale(.97) translateY(-2px); }

@media (prefers-reduced-motion: reduce) {
  .exp-menu-enter-active,
  .exp-menu-leave-active { transition: none; }
}
</style>
