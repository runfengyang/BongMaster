<template>
  <Teleport to="body">
    <Transition name="cqr">
      <div v-if="show" class="cqr-overlay" @click.self="close">
        <form class="cqr-card" role="dialog" aria-modal="true" aria-labelledby="cqr-title" @submit.prevent="save" @keydown.esc.prevent="close">
          <header class="cqr-head">
            <div>
              <span class="cqr-kicker">提醒事项</span>
              <h3 id="cqr-title">新建提醒事项</h3>
            </div>
            <button type="button" class="cqr-close" aria-label="关闭" @click="close">
              <i class="fas fa-times" aria-hidden="true"></i>
            </button>
          </header>

          <input
            ref="titleRef"
            v-model="title"
            class="cqr-title"
            type="text"
            placeholder="要提醒什么？"
            maxlength="200"
          >

          <div class="cqr-row">
            <label class="cqr-field">
              <span>日期</span>
              <input v-model="date" type="date">
            </label>
            <label v-if="store.lists.length > 1" class="cqr-field">
              <span>清单</span>
              <select v-model="listId">
                <option v-for="list in store.lists" :key="list.id" :value="list.id">{{ list.name }}</option>
              </select>
            </label>
          </div>

          <input v-model="notes" class="cqr-notes" type="text" placeholder="备注（可选）" maxlength="500">

          <p v-if="error" class="cqr-error">{{ error }}</p>

          <footer class="cqr-foot">
            <button type="button" class="cqr-cancel" @click="close">取消</button>
            <button type="submit" class="cqr-save" :disabled="!title.trim() || !date">{{ saving ? '保存中…' : '保存' }}</button>
          </footer>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { nextTick, ref, watch } from 'vue'
import { format } from 'date-fns'
import { useReminderStore } from '@stores/reminder-store'
import { useUndoStore } from '@stores/undo-store'

const props = defineProps({
  show: { type: Boolean, default: false },
  date: { type: String, default: '' }
})
const emit = defineEmits(['close'])

const store = useReminderStore()
const undoStore = useUndoStore()
const titleRef = ref(null)
const title = ref('')
const date = ref('')
const listId = ref(null)
const notes = ref('')
const error = ref('')
const saving = ref(false)

const today = () => format(new Date(), 'yyyy-MM-dd')

watch(() => props.show, async visible => {
  if (!visible) return
  title.value = ''
  notes.value = ''
  error.value = ''
  saving.value = false
  date.value = props.date || today()
  listId.value = store.defaultListId || store.lists[0]?.id || null
  await nextTick()
  titleRef.value?.focus()
})

const close = () => {
  if (saving.value) return
  emit('close')
}

const save = async () => {
  const value = title.value.trim()
  if (!value || !date.value || saving.value) {
    titleRef.value?.focus()
    return
  }
  saving.value = true
  error.value = ''
  try {
    const created = await store.createReminder({
      title: value,
      date: date.value,
      notes: notes.value.trim(),
      list_id: listId.value || store.defaultListId || undefined
    })
    if (!created) {
      error.value = store.error || '保存失败'
      return
    }
    undoStore.showUndo({
      message: `已添加提醒「${created.title || value}」`,
      undo: () => store.deleteReminder(created.id)
    })
    emit('close')
  } catch (err) {
    error.value = err.message || '保存失败'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.cqr-overlay {
  position: fixed;
  inset: 0;
  z-index: 1400;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgb(28 24 20 / 0.18);
  backdrop-filter: blur(2px);
}
.cqr-card {
  width: min(380px, calc(100vw - 32px));
  padding: 15px 16px 14px;
  border: 1px solid var(--bm-border-default, #e8e2d8);
  border-radius: 14px;
  background: var(--bm-bg-card, #fffdf9);
  box-shadow: 0 24px 64px rgb(35 28 20 / 0.2), 0 2px 8px rgb(35 28 20 / 0.06);
  font-family: var(--bm-font-ui);
  color: var(--bm-text-primary, #2d2822);
}
.cqr-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.cqr-kicker { display: block; color: var(--bm-text-muted, #9a9389); font-size: 9px; font-weight: 600; letter-spacing: .14em; text-transform: uppercase; }
.cqr-head h3 { margin: 3px 0 0; font-size: 15px; font-weight: 650; letter-spacing: -.01em; }
.cqr-close { width: 24px; height: 24px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--bm-text-muted, #9a9389); font-size: 11px; cursor: pointer; }
.cqr-close:hover { background: var(--bm-bg-hover, #f0eee6); color: var(--bm-text-primary, #2d2822); }
.cqr-title { width: 100%; height: 40px; margin-top: 13px; padding: 0 11px; border: 1px solid var(--bm-border-default, #e8e2d8); border-radius: 8px; outline: none; background: var(--bm-bg-sidebar, #f7f4ee); color: var(--bm-text-primary, #2d2822); font: inherit; font-size: 16px; font-weight: 600; }
.cqr-title:focus { border-color: color-mix(in srgb, var(--bm-accent-blue, #4f66a8) 55%, var(--bm-border-default, #e8e2d8)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--bm-accent-blue, #4f66a8) 10%, transparent); }
.cqr-title::placeholder { color: var(--bm-text-muted, #9a9389); font-weight: 500; }
.cqr-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin-top: 10px; }
.cqr-field { display: grid; gap: 4px; min-width: 0; }
.cqr-field > span { color: var(--bm-text-muted, #9a9389); font-size: 9px; font-weight: 600; letter-spacing: .1em; }
.cqr-field input, .cqr-field select, .cqr-notes { width: 100%; height: 30px; min-width: 0; padding: 0 8px; border: 1px solid var(--bm-border-default, #e8e2d8); border-radius: 7px; outline: none; background: var(--bm-bg-card, #fffdf9); color: var(--bm-text-primary, #2d2822); font: inherit; font-size: 11.5px; }
.cqr-field input:focus, .cqr-field select:focus, .cqr-notes:focus { border-color: color-mix(in srgb, var(--bm-accent-blue, #4f66a8) 45%, var(--bm-border-default, #e8e2d8)); }
.cqr-notes { margin-top: 9px; }
.cqr-notes::placeholder { color: var(--bm-text-muted, #9a9389); }
.cqr-error { margin: 8px 0 0; color: var(--bm-accent-danger, #b53333); font-size: 10.5px; }
.cqr-foot { display: flex; justify-content: flex-end; gap: 7px; margin-top: 14px; }
.cqr-cancel, .cqr-save { height: 30px; padding: 0 13px; border-radius: 7px; font: inherit; font-size: 11.5px; cursor: pointer; }
.cqr-cancel { border: 1px solid var(--bm-border-default, #e8e2d8); background: var(--bm-bg-card, #fffdf9); color: var(--bm-text-secondary, #56524b); }
.cqr-cancel:hover { background: var(--bm-bg-hover, #f0eee6); }
.cqr-save { border: 1px solid var(--bm-accent-blue, #4f66a8); background: var(--bm-accent-blue, #4f66a8); color: #fff; font-weight: 600; }
.cqr-save:hover { background: var(--bm-accent-blue-hover, #435a99); }
.cqr-save:disabled { opacity: .45; cursor: default; }
.cqr-enter-active, .cqr-leave-active { transition: opacity 140ms ease; }
.cqr-enter-from, .cqr-leave-to { opacity: 0; }
.cqr-enter-active .cqr-card, .cqr-leave-active .cqr-card { transition: transform 160ms cubic-bezier(.2,.8,.2,1); }
.cqr-enter-from .cqr-card, .cqr-leave-to .cqr-card { transform: translateY(6px) scale(.98); }
</style>
