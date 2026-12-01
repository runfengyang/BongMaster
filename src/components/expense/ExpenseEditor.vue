<template>
  <div class="expense-overlay" @click.self="$emit('close')">
    <div class="expense-dialog" role="dialog" aria-modal="true" :aria-label="current?.id ? '编辑报销' : '记一笔报销'">
      <header class="expense-dialog-head">
        <h3>{{ current?.id ? '编辑报销' : '记一笔' }}</h3>
        <button type="button" class="expense-close" aria-label="关闭" @click="$emit('close')"><i class="fas fa-times" aria-hidden="true"></i></button>
      </header>

      <div class="expense-body">
        <div class="expense-amount-row">
          <label class="expense-amount-field">
            <span>金额</span>
            <div class="expense-amount-input">
              <i>¥</i>
              <input ref="amountRef" v-model="form.amount" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" aria-label="金额">
            </div>
          </label>
          <label class="expense-field">
            <span>费用发生日</span>
            <input v-model="form.spent_on" type="date" aria-label="费用发生日">
          </label>
        </div>

        <label class="expense-field">
          <span>事项</span>
          <input v-model="form.item" type="text" placeholder="例如：顺丰寄样品" aria-label="事项">
        </label>

        <label class="expense-field">
          <span>经费来源</span>
          <select v-model="form.fund_id" aria-label="经费来源">
            <option :value="''">无经费</option>
            <option v-for="fund in store.funds.filter(f => f.id !== null)" :key="fund.id" :value="fund.id">{{ fund.name }}</option>
          </select>
        </label>

        <div class="expense-field">
          <span>状态</span>
          <div class="expense-statuses">
            <button
              v-for="status in statuses"
              :key="status"
              type="button"
              class="expense-status-btn"
              :class="{ on: form.status === status }"
              @click="form.status = status"
            >{{ status }}</button>
          </div>
        </div>

        <div v-if="showDates" class="expense-two-col">
          <label v-if="form.status === '审批中' || form.status === '已到账'" class="expense-field">
            <span>提交日</span>
            <input v-model="form.submitted_on" type="date" aria-label="提交日">
          </label>
          <label v-if="form.status === '已到账'" class="expense-field">
            <span>到账日</span>
            <input v-model="form.reimbursed_on" type="date" aria-label="到账日">
          </label>
        </div>

        <div class="expense-field">
          <span>标签</span>
          <div class="expense-tags">
            <button
              v-for="tag in store.tagCatalog"
              :key="tag.id"
              type="button"
              class="expense-tag"
              :class="{ on: form.tag_ids.includes(tag.id) }"
              @click="toggleTag(tag.id)"
              @contextmenu.prevent.stop="openTagMenu($event, tag)"
            >{{ tag.name }}</button>
            <input
              v-if="addingTag"
              ref="tagInputRef"
              v-model="newTagName"
              type="text"
              class="expense-tag-input"
              placeholder="新标签"
              aria-label="新标签名"
              @keydown.enter.prevent="confirmTag"
              @keydown.esc.prevent="addingTag = false"
              @blur="confirmTag"
            >
            <button v-else type="button" class="expense-tag-add" @click="startAddTag">+ 新标签</button>
          </div>
        </div>

        <label class="expense-field">
          <span>备注（可选）</span>
          <textarea v-model="form.note" rows="2" placeholder="发票号、经办人、报销单号…" aria-label="备注"></textarea>
        </label>

        <section class="expense-receipts">
          <div class="expense-receipts-head">
            <span>报销凭证</span>
            <span v-if="current?.receipts?.length" class="expense-receipts-count">{{ current.receipts.length }} 个文件</span>
            <button
              v-if="current?.id && current.receipts?.length"
              type="button"
              class="expense-icon-btn"
              title="把这一笔的凭证打包导出"
              aria-label="导出这一笔的全部凭证"
              @click="exportReceipts"
            >
              <i class="fas fa-file-export" aria-hidden="true"></i>
            </button>
            <button v-if="current?.id" type="button" class="expense-upload" :disabled="uploading" @click="pickReceipts">
              <i class="fas" :class="uploading ? 'fa-spinner fa-spin' : 'fa-plus'" aria-hidden="true"></i>
              {{ uploading ? '上传中…' : '上传' }}
            </button>
          </div>

          <p v-if="!current?.id" class="expense-receipts-hint">保存后可以补发票和收据，直接拖到列表里的那一行也行。</p>
          <p v-else-if="!current.receipts?.length" class="expense-receipts-hint">还没有凭证，点右上角上传，或把文件拖到台账里的这一行。</p>

          <ul v-else class="expense-receipt-list">
            <li v-for="receipt in current.receipts" :key="receipt.id" class="expense-receipt">
              <i class="fas fa-file-invoice expense-receipt-icon" aria-hidden="true"></i>
              <template v-if="renamingId === receipt.id">
                <input
                  ref="renameInputRef"
                  v-model="renameValue"
                  type="text"
                  class="expense-rename-input"
                  aria-label="凭证文件名"
                  @keydown.enter.prevent="commitRename(receipt)"
                  @keydown.esc.prevent="cancelRename"
                  @blur="commitRename(receipt)"
                >
              </template>
              <template v-else>
                <button type="button" class="expense-receipt-name" :title="receipt.original_filename" @click="openReceipt(receipt)">
                  {{ receipt.original_filename }}
                </button>
                <span class="expense-receipt-size">{{ fileSize(receipt.file_size) }}</span>
                <button type="button" class="expense-receipt-act" title="下载到本地" aria-label="下载" @click="saveReceipt(receipt)">
                  <i class="fas fa-download" aria-hidden="true"></i>
                </button>
                <button type="button" class="expense-receipt-act" title="重命名" aria-label="重命名" @click="startRename(receipt)">
                  <i class="fas fa-pen" aria-hidden="true"></i>
                </button>
                <button type="button" class="expense-receipt-act is-danger" title="删除" aria-label="删除凭证" @click="deleteReceipt(receipt)">
                  <i class="fas fa-times" aria-hidden="true"></i>
                </button>
              </template>
            </li>
          </ul>
        </section>

        <p v-if="error" class="expense-error">{{ error }}</p>
      </div>

      <footer class="expense-dialog-foot">
        <button v-if="current?.id" type="button" class="expense-delete" :disabled="saving" @click="removeRecord">删除</button>
        <span class="spacer"></span>
        <button type="button" class="expense-cancel" @click="$emit('close')">取消</button>
        <button type="button" class="expense-save" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存' }}</button>
      </footer>
    </div>
  </div>

  <Teleport to="body">
    <div
      v-if="tagMenu.show"
      class="expense-tag-menu"
      :style="{ left: `${tagMenu.x}px`, top: `${tagMenu.y}px` }"
      role="menu"
      @click.stop
      @contextmenu.prevent
    >
      <div v-if="tagMenu.renaming" class="expense-tag-menu-rename">
        <input
          ref="tagRenameRef"
          v-model="tagMenu.draft"
          type="text"
          aria-label="标签名称"
          @keydown.enter.prevent="commitTagRename"
          @keydown.esc.prevent.stop="closeTagMenu"
        >
      </div>
      <template v-else>
        <button type="button" class="expense-tag-menu-item" @click="startTagRename">
          <i class="fas fa-pen" aria-hidden="true"></i>
          <span>编辑标签</span>
        </button>
        <button type="button" class="expense-tag-menu-item is-danger" @click="deleteTagFromMenu">
          <i class="fas fa-trash" aria-hidden="true"></i>
          <span>删除标签</span>
        </button>
      </template>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useExpenseStore } from '@stores/expense-store'
import { useUndoStore } from '@stores/undo-store'

const props = defineProps({
  expense: { type: Object, default: null }
})
const emit = defineEmits(['close', 'saved'])

const store = useExpenseStore()
const undoStore = useUndoStore()
const statuses = ['待凭证', '待提交', '审批中', '已到账', '已退回']
const todayKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const current = ref(props.expense ? { ...props.expense } : null)
const saving = ref(false)
const uploading = ref(false)
const error = ref('')
const amountRef = ref(null)
const tagInputRef = ref(null)
const renameInputRef = ref(null)
const addingTag = ref(false)
const newTagName = ref('')
const renamingId = ref(null)
const renameValue = ref('')
const tagMenu = reactive({ show: false, x: 0, y: 0, tag: null, renaming: false, draft: '' })
const tagRenameRef = ref(null)
let tagMenuOpenedAt = 0

const form = reactive({
  amount: current.value?.amount ?? '',
  item: current.value?.item || '',
  fund_id: current.value?.fund_id ?? '',
  spent_on: current.value?.spent_on || todayKey(),
  status: current.value?.status || '待凭证',
  submitted_on: current.value?.submitted_on || '',
  reimbursed_on: current.value?.reimbursed_on || '',
  note: current.value?.note || '',
  tag_ids: (current.value?.tags || []).map(tag => tag.id)
})

const showDates = computed(() => ['审批中', '已到账'].includes(form.status))

const fileSize = bytes => {
  const value = Number(bytes) || 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

const toggleTag = id => {
  const index = form.tag_ids.indexOf(id)
  if (index >= 0) form.tag_ids.splice(index, 1)
  else form.tag_ids.push(id)
}

const closeTagMenu = () => {
  tagMenu.show = false
  tagMenu.tag = null
  tagMenu.renaming = false
  tagMenu.draft = ''
  document.removeEventListener('click', closeTagMenuOnOutside, true)
  document.removeEventListener('keydown', closeTagMenuOnEscape)
}

const closeTagMenuOnOutside = event => {
  if (Date.now() - tagMenuOpenedAt < 150) return
  if (event.target.closest('.expense-tag-menu')) return
  closeTagMenu()
}

const closeTagMenuOnEscape = event => {
  if (event.key !== 'Escape' || !tagMenu.show) return
  event.stopPropagation()
  closeTagMenu()
}

const openTagMenu = (event, tag) => {
  if (!tag) return
  tagMenu.show = false
  tagMenu.x = Math.max(8, Math.min(event.clientX, window.innerWidth - 168))
  tagMenu.y = Math.max(8, Math.min(event.clientY, window.innerHeight - 92))
  tagMenu.tag = tag
  tagMenu.renaming = false
  tagMenu.draft = tag.name || ''
  tagMenuOpenedAt = Date.now()
  tagMenu.show = true
  document.addEventListener('click', closeTagMenuOnOutside, true)
  document.addEventListener('keydown', closeTagMenuOnEscape)
}

const startTagRename = async () => {
  if (!tagMenu.tag) return
  tagMenu.renaming = true
  tagMenu.draft = tagMenu.tag.name || ''
  await nextTick()
  tagRenameRef.value?.focus()
  tagRenameRef.value?.select()
}

const commitTagRename = async () => {
  const tag = tagMenu.tag
  const name = tagMenu.draft.trim()
  if (!tag) return
  if (!name) { closeTagMenu(); return }
  if (name !== tag.name) {
    try {
      await store.updateTag(tag.id, { name })
    } catch (err) {
      error.value = err.message || '标签重命名失败'
    }
  }
  closeTagMenu()
}

const deleteTagFromMenu = async () => {
  const tag = tagMenu.tag
  if (!tag) return
  if (!window.confirm(`删除标签「${tag.name}」？记录本身不会删，只是不再带这个标签。`)) return
  try {
    await store.removeTag(tag.id)
    const index = form.tag_ids.indexOf(tag.id)
    if (index >= 0) form.tag_ids.splice(index, 1)
  } catch (err) {
    error.value = err.message || '删除标签失败'
  } finally {
    closeTagMenu()
  }
}

const startAddTag = async () => {
  addingTag.value = true
  await nextTick()
  tagInputRef.value?.focus()
}

const confirmTag = async () => {
  const name = newTagName.value.trim()
  if (!name) {
    addingTag.value = false
    return
  }
  try {
    const existing = store.tagCatalog.find(tag => tag.name === name)
    const tag = existing || await store.createTag({ name })
    if (!form.tag_ids.includes(tag.id)) form.tag_ids.push(tag.id)
    newTagName.value = ''
    addingTag.value = false
  } catch (err) {
    error.value = err.message || '创建标签失败'
    addingTag.value = false
  }
}

const save = async () => {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const payload = {
      amount: Number(form.amount) || 0,
      item: form.item,
      fund_id: form.fund_id === '' ? null : Number(form.fund_id),
      spent_on: form.spent_on,
      status: form.status,
      submitted_on: form.submitted_on,
      reimbursed_on: form.reimbursed_on,
      note: form.note,
      tag_ids: [...form.tag_ids]
    }
    if (current.value?.id) await store.update(current.value.id, payload)
    else await store.create(payload)
    emit('saved')
  } catch (err) {
    error.value = err.message || '保存失败'
  } finally {
    saving.value = false
  }
}

const removeRecord = async () => {
  if (!current.value?.id || saving.value) return
  const snapshot = { id: current.value.id, name: current.value.item, amount: current.value.amount }
  saving.value = true
  try {
    await store.remove(snapshot.id)
    undoStore.showUndo({
      message: `已删除「${snapshot.name}」¥${(Number(snapshot.amount) || 0).toFixed(2)}`,
      undo: () => store.restore(snapshot.id)
    })
    emit('saved')
  } catch (err) {
    error.value = err.message || '删除失败'
  } finally {
    saving.value = false
  }
}

const pickReceipts = async () => {
  if (!current.value?.id || uploading.value) return
  uploading.value = true
  error.value = ''
  try {
    const picked = await window.electronAPI.pickExpenseReceipts()
    if (!picked || picked.cancelled) return
    for (const file of picked) await store.addReceipt(current.value.id, file)
    current.value = store.items.find(item => item.id === current.value.id) || current.value
  } catch (err) {
    error.value = err.message || '上传失败'
  } finally {
    uploading.value = false
  }
}

const openReceipt = receipt => {
  window.electronAPI.openExpenseReceipt(receipt.id)
}

const exportReceipts = async () => {
  if (!current.value?.id) return
  try {
    const result = await window.electronAPI.exportExpenseReceipts(current.value.id)
    if (result?.success) error.value = ''
  } catch (err) {
    error.value = err.message || '导出失败'
  }
}

const saveReceipt = async receipt => {
  try {
    const result = await window.electronAPI.saveExpenseReceipt(receipt.id)
    if (result?.success) error.value = ''
  } catch (err) {
    error.value = err.message || '下载失败'
  }
}

const startRename = async receipt => {
  renamingId.value = receipt.id
  renameValue.value = receipt.original_filename
  await nextTick()
  const input = Array.isArray(renameInputRef.value) ? renameInputRef.value[0] : renameInputRef.value
  input?.focus()
  input?.select()
}

const cancelRename = () => {
  renamingId.value = null
  renameValue.value = ''
}

const commitRename = async receipt => {
  if (renamingId.value !== receipt.id) return
  const name = renameValue.value.trim()
  if (!name || name === receipt.original_filename) {
    cancelRename()
    return
  }
  try {
    await store.renameReceipt(receipt.id, name)
    current.value = store.items.find(item => item.id === current.value.id) || current.value
  } catch (err) {
    error.value = err.message || '重命名失败'
  } finally {
    cancelRename()
  }
}

const deleteReceipt = async receipt => {
  if (!window.confirm(`删除凭证「${receipt.original_filename}」？`)) return
  try {
    await store.removeReceipt(receipt.id)
    current.value = store.items.find(item => item.id === current.value.id) || current.value
  } catch (err) {
    error.value = err.message || '删除失败'
  }
}

const onKeydown = event => {
  if (event.key === 'Escape' && renamingId.value === null && !tagMenu.show) emit('close')
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  nextTick(() => amountRef.value?.focus())
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  document.removeEventListener('click', closeTagMenuOnOutside, true)
  document.removeEventListener('keydown', closeTagMenuOnEscape)
})
</script>

<style scoped>
.expense-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(37, 34, 29, 0.32);
  backdrop-filter: blur(3px);
}
.expense-dialog {
  width: min(520px, 100%);
  max-height: min(86vh, 760px);
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e8e2d8;
  border-radius: 14px;
  box-shadow: 0 26px 70px rgba(25, 22, 17, 0.22);
  font-family: var(--bm-font-family);
  color: #37352f;
}
.expense-dialog-head {
  display: flex;
  align-items: center;
  padding: 16px 18px 12px;
  border-bottom: 1px solid #f1ede6;
}
.expense-dialog-head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.expense-close {
  margin-left: auto;
  width: 26px; height: 26px;
  display: grid; place-items: center;
  border: 0; border-radius: 6px;
  background: transparent; color: #9a9389; cursor: pointer;
}
.expense-close:hover { background: #f2eee8; color: #37352f; }

.expense-body { padding: 16px 18px; overflow: auto; display: flex; flex-direction: column; gap: 13px; }
.expense-amount-row { display: grid; grid-template-columns: 1fr 168px; gap: 12px; }
.expense-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.expense-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.expense-field > span { color: #9a9389; font-size: 10.5px; }
.expense-field input,
.expense-field textarea,
.expense-field select {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #e8e2d8;
  border-radius: 8px;
  background: #fff;
  color: #37352f;
  font: inherit;
  font-size: 12.5px;
}
.expense-field select { appearance: auto; }
.expense-field textarea { resize: vertical; }
.expense-field input:focus,
.expense-field textarea:focus,
.expense-field select:focus { outline: 2px solid rgba(79, 102, 168, 0.28); border-color: #4f66a8; }
.expense-amount-input {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 10px;
  border: 1px solid #e8e2d8; border-radius: 8px;
}
.expense-amount-input i { color: #9a9389; font-style: normal; font-size: 14px; }
.expense-amount-input input { border: 0; padding: 0; font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums; }
.expense-amount-input input:focus { outline: none; }
.expense-amount-input:focus-within { border-color: #4f66a8; box-shadow: 0 0 0 3px rgba(79, 102, 168, 0.12); }

.expense-statuses { display: flex; flex-wrap: wrap; gap: 6px; }
.expense-status-btn {
  padding: 5px 11px;
  border: 1px solid #e8e2d8; border-radius: 999px;
  background: #fff; color: #6f6a62;
  font: inherit; font-size: 11.5px; cursor: pointer;
}
.expense-status-btn:hover { border-color: #d4dbe9; color: #37352f; }
.expense-status-btn.on { border-color: #4f66a8; background: #eef1f8; color: #4f66a8; font-weight: 600; }

.expense-tags { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.expense-tag {
  padding: 4px 10px;
  border: 1px solid #e8e2d8; border-radius: 999px;
  background: #fff; color: #6f6a62;
  font: inherit; font-size: 11px; cursor: pointer;
}
.expense-tag:hover { border-color: #cfd6e6; }
.expense-tag.on { border-color: #98a6c9; background: #eef1f8; color: #4f66a8; }
.expense-tag-add {
  padding: 4px 9px;
  border: 1px dashed #ddd5c6; border-radius: 999px;
  background: transparent; color: #b6afa5;
  font: inherit; font-size: 11px; cursor: pointer;
}
.expense-tag-add:hover { border-color: #4f66a8; color: #4f66a8; }
.expense-tag-input {
  width: 96px; padding: 4px 9px;
  border: 1px solid #4f66a8; border-radius: 999px;
  font: inherit; font-size: 11px;
}
.expense-tag-input:focus { outline: 2px solid rgba(79, 102, 168, .2); }

.expense-receipts { padding-top: 12px; border-top: 1px solid #f1ede6; }
.expense-receipts-head { display: flex; align-items: center; gap: 8px; }
.expense-receipts-head > span:first-child { color: #9a9389; font-size: 10.5px; }
.expense-receipts-count { color: #b6afa5; font-size: 10px; }
.expense-icon-btn {
  margin-left: auto;
  width: 26px; height: 26px;
  display: grid; place-items: center;
  border: 1px solid #e8e2d8; border-radius: 7px;
  background: #fff; color: #9a9389;
  font-size: 10.5px; cursor: pointer;
}
.expense-icon-btn:hover { background: #f6f7fb; border-color: #d4dbe9; color: #4f66a8; }
.expense-icon-btn + .expense-upload { margin-left: 0; }
.expense-upload {
  margin-left: auto;
  display: inline-flex; align-items: center; gap: 5px;
  padding: 4px 10px;
  border: 1px solid #e8e2d8; border-radius: 7px;
  background: #fff; color: #4f66a8;
  font: inherit; font-size: 11px; cursor: pointer;
}
.expense-upload:hover { background: #f6f7fb; border-color: #d4dbe9; }
.expense-upload:disabled { opacity: .6; cursor: default; }
.expense-receipts-hint { margin: 8px 0 0; color: #b6afa5; font-size: 10.5px; }
.expense-receipt-list { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; }
.expense-receipt { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f6f2ec; }
.expense-receipt:last-child { border-bottom: 0; }
.expense-receipt-icon { color: #b6afa5; font-size: 11px; }
.expense-receipt-name {
  flex: 1; min-width: 0;
  padding: 0; border: 0; background: none;
  color: #37352f; font: inherit; font-size: 11.5px;
  text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  cursor: pointer;
}
.expense-receipt-name:hover { color: #4f66a8; text-decoration: underline; text-underline-offset: 2px; }
.expense-receipt-size { color: #b6afa5; font-size: 10px; }
.expense-receipt-act {
  width: 20px; height: 20px;
  display: grid; place-items: center;
  border: 0; border-radius: 5px;
  background: none; color: #cfc7ba; font-size: 9.5px; cursor: pointer;
}
.expense-receipt-act:hover { background: #f2eee8; color: #37352f; }
.expense-receipt-act.is-danger:hover { background: #f8ebe8; color: #a25743; }
.expense-rename-input {
  flex: 1; min-width: 0;
  padding: 3px 7px;
  border: 1px solid #4f66a8; border-radius: 6px;
  font: inherit; font-size: 11.5px;
}
.expense-error { margin: 0; color: #a25743; font-size: 11px; }

.expense-dialog-foot { display: flex; align-items: center; gap: 8px; padding: 12px 18px 16px; border-top: 1px solid #f1ede6; }
.expense-dialog-foot .spacer { flex: 1; }
.expense-cancel, .expense-save, .expense-delete {
  height: 32px; padding: 0 14px;
  border-radius: 8px; font: inherit; font-size: 12px; cursor: pointer;
}
.expense-cancel { border: 1px solid #e8e2d8; background: #fff; color: #6f6a62; }
.expense-cancel:hover { background: #f6f3ec; color: #37352f; }
.expense-save { border: 1px solid #4f66a8; background: #4f66a8; color: #fff; font-weight: 600; }
.expense-save:hover { background: #435a99; }
.expense-save:disabled { opacity: .6; cursor: default; }
.expense-delete { border: 1px solid transparent; background: transparent; color: #a25743; padding: 0 6px; }
.expense-delete:hover { background: #f8ebe8; }

.expense-tag-menu {
  position: fixed;
  z-index: 2100;
  width: 160px;
  padding: 5px;
  border: 1px solid #e8e2d8;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 12px 34px rgba(25, 22, 17, 0.18);
  font-family: var(--bm-font-family);
}

.expense-tag-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 28px;
  padding: 5px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #37352f;
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}

.expense-tag-menu-item i { width: 14px; text-align: center; font-size: 11px; color: #9a9389; }
.expense-tag-menu-item:hover { background: #f2eee8; }
.expense-tag-menu-item.is-danger { color: #c0392b; }
.expense-tag-menu-item.is-danger i { color: #c0392b; }
.expense-tag-menu-item.is-danger:hover { background: #fdecea; }

.expense-tag-menu-rename { padding: 2px; }

.expense-tag-menu-rename input {
  width: 100%;
  padding: 5px 7px;
  border: 1px solid #4f66a8;
  border-radius: 6px;
  color: #37352f;
  font: inherit;
  font-size: 12.5px;
}

.expense-tag-menu-rename input:focus { outline: 2px solid rgba(79, 102, 168, 0.2); }
</style>
