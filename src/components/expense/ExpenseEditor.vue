<template>
  <div class="overlay on" @click.self="$emit('close')">
    <div class="modal" role="dialog" aria-modal="true" :aria-label="current?.id ? '编辑报销' : '记一笔报销'">
      <div class="m-head">
        <h3>{{ current?.id ? '编辑报销' : '记一笔报销' }}</h3>
        <span class="sub">{{ current?.id ? '修改后立即同步台账与经费' : '手动记录 · 保存后可展开核对凭证' }}</span>
        <button type="button" class="close" aria-label="关闭" @click="$emit('close')">×</button>
      </div>
      <div class="m-body">
        <div class="q-amount">
          <span>¥</span>
          <input
            ref="amountRef"
            v-model="form.amount"
            type="text"
            inputmode="decimal"
            placeholder="0.00"
            aria-label="金额"
          >
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="exp-ed-date">费用发生日</label>
            <input id="exp-ed-date" v-model="form.spent_on" type="date">
          </div>
          <div class="field">
            <label for="exp-ed-fund">经费来源</label>
            <select id="exp-ed-fund" v-model="form.fund_id">
              <option value="">无经费</option>
              <option v-for="fund in store.funds.filter(f => f.id !== null)" :key="fund.id" :value="fund.id">{{ fund.name }}</option>
            </select>
          </div>
          <div class="field full">
            <ExpenseLabelInput v-model="form.item" label="事项" aria-label="事项" />
          </div>
          <div class="field full">
            <span class="flabel">状态</span>
            <div class="chip-row">
              <button
                v-for="status in statuses"
                :key="status"
                type="button"
                class="chip chip-status"
                :class="{ on: form.status === status }"
                @click="form.status = status"
              ><i></i>{{ status }}</button>
            </div>
          </div>
          <div class="field full">
            <span class="flabel">标签</span>
            <div class="chip-row">
              <button
                v-for="tag in store.tagCatalog"
                :key="tag.id"
                type="button"
                class="chip"
                :class="{ on: form.tag_ids.includes(tag.id) }"
                @click="toggleTag(tag.id)"
              >{{ tag.name }}</button>
              <button type="button" class="chip add" @click="startAddTag">＋ 新标签</button>
            </div>
            <div v-if="addingTag" class="inline-add">
              <input
                ref="tagInputRef"
                v-model="newTagName"
                type="text"
                placeholder="新标签名，例如：专利"
                aria-label="新标签名"
                @keydown.enter.prevent="confirmTag"
                @keydown.esc.prevent="cancelAddTag"
              >
              <button type="button" class="btn sm" @click="confirmTag">添加</button>
            </div>
          </div>
          <div class="field full">
            <ExpenseLabelInput v-model="form.note" label="备注（可选）" aria-label="备注" />
          </div>
        </div>
        <p style="margin:12px 0 0;color:var(--ink-5);font-size:11px">保存后可以在展开行里核对清单、拖入凭证、推进状态。</p>
      </div>
      <div class="m-foot">
        <span class="left">{{ current?.id ? `ID #${String(current.id).padStart(3, '0')}` : '报销台账 · 手动记录' }}</span>
        <button type="button" class="btn" @click="$emit('close')">取消</button>
        <button type="button" class="btn primary" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useExpenseStore } from '@stores/expense-store'
import ExpenseLabelInput from '@components/expense/ExpenseLabelInput.vue'
import { playExpenseSound } from '@utils/expense-motion'

const props = defineProps({ expense: { type: Object, default: null } })
const emit = defineEmits(['close', 'saved', 'error'])

const store = useExpenseStore()
const statuses = ['待凭证', '待提交', '审批中', '已到账', '已退回']
const todayKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const current = ref(props.expense ? { ...props.expense } : null)
const saving = ref(false)
const error = ref('')
const amountRef = ref(null)
const tagInputRef = ref(null)
const addingTag = ref(false)
const newTagName = ref('')

const defaultFundId = () => {
  if (store.activeFund && store.activeFund !== 'all' && store.activeFund !== 'none') return store.activeFund
  return store.activeFunds[0]?.id ?? ''
}
const form = reactive({
  amount: current.value?.amount ?? '',
  item: current.value?.item || '',
  fund_id: current.value ? (current.value.fund_id ?? '') : defaultFundId(),
  spent_on: current.value?.spent_on || todayKey(),
  status: current.value?.status || '待凭证',
  note: current.value?.note || '',
  tag_ids: (current.value?.tags || []).map(tag => tag.id)
})

const toggleTag = id => {
  playExpenseSound('tick', { volume: 0.2 })
  const index = form.tag_ids.indexOf(id)
  if (index >= 0) form.tag_ids.splice(index, 1)
  else form.tag_ids.push(id)
}

const startAddTag = async () => {
  addingTag.value = true
  await nextTick()
  tagInputRef.value?.focus()
}

const cancelAddTag = () => {
  addingTag.value = false
  newTagName.value = ''
}

const confirmTag = async () => {
  const name = newTagName.value.trim()
  if (!name) { cancelAddTag(); return }
  try {
    const existing = store.tagCatalog.find(tag => tag.name === name)
    const tag = existing || await store.createTag({ name })
    if (!form.tag_ids.includes(tag.id)) form.tag_ids.push(tag.id)
    playExpenseSound('latch', { volume: 0.2 })
    newTagName.value = ''
    addingTag.value = false
  } catch (err) {
    error.value = err.message || '创建标签失败'
    addingTag.value = false
  }
}

const save = async () => {
  if (saving.value) return
  const amount = Number(String(form.amount ?? '').replace(/,/g, ''))
  if (!Number.isFinite(amount) || amount <= 0) {
    playExpenseSound('tick', { volume: 0.22 })
    amountRef.value?.focus()
    emit('error', '请输入正确的金额')
    return
  }
  if (!form.item.trim()) {
    playExpenseSound('tick', { volume: 0.22 })
    emit('error', '请填写报销事项')
    return
  }
  saving.value = true
  error.value = ''
  playExpenseSound('tick', { volume: 0.28 })
  try {
    const edited = Boolean(current.value?.id)
    const payload = {
      amount,
      item: form.item,
      fund_id: form.fund_id === '' ? null : Number(form.fund_id),
      spent_on: form.spent_on,
      status: form.status,
      note: form.note,
      tag_ids: [...form.tag_ids]
    }
    if (edited) await store.update(current.value.id, payload)
    else await store.create(payload)
    playExpenseSound('landed', { volume: 0.34 })
    emit('saved', edited)
  } catch (err) {
    error.value = err.message || '保存失败'
    emit('error', error.value)
  } finally {
    saving.value = false
  }
}

const onKeydown = event => {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  nextTick(() => amountRef.value?.focus())
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
@font-face { font-family: 'Inter'; src: url('../../assets/inter-latin.woff2') format('woff2'); font-weight: 300 700; font-style: normal; font-display: swap; }
.overlay {
  --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif;
  --surface: #f7f7f6;
  --surface-2: #f1f1f0;
  --ink: #17181a;
  --ink-2: #3c3b37;
  --ink-3: #5c5b56;
  --ink-4: #6f6e68;
  --ink-5: #85847e;
  --pane-edge: rgba(23, 24, 26, 0.08);
  --pane-edge-strong: rgba(23, 24, 26, 0.14);
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px;
  overflow-y: auto;
  background: rgba(23, 24, 26, 0.28);
  backdrop-filter: blur(6px);
  font-family: var(--font-ui);
  animation: fadeIn 0.2s ease both;
}
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes modalIn { from { opacity: 0; transform: translateY(14px) scale(0.96); } to { opacity: 1; transform: none; } }
.modal {
  position: relative;
  inset: auto;
  height: auto;
  width: 100%;
  max-width: 580px;
  background: #fff;
  border-radius: 24px;
  overflow: hidden;
  box-shadow: 0 0 0 1px var(--pane-edge), 0 8px 20px rgba(23, 24, 26, 0.08), 0 32px 70px rgba(23, 24, 26, 0.18);
  animation: modalIn 0.36s cubic-bezier(0.34, 1.45, 0.64, 1) both;
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
  color: var(--ink);
  font-size: 13px;
  line-height: 1.4;
}
.m-head { display: flex; align-items: center; gap: 10px; padding: 20px 22px 12px; flex: none; }
.m-head h3 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -0.01em; }
.m-head .sub { color: var(--ink-5); font-size: 11.5px; }
.m-head .close { margin-left: auto; width: 30px; height: 30px; border: 0; border-radius: 50%; background: var(--surface); color: var(--ink-4); font-size: 17px; display: grid; place-items: center; cursor: pointer; transition: background 0.15s, color 0.15s, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); }
.m-head .close:hover { background: var(--surface-2); color: var(--ink); }
.m-head .close:active { transform: scale(0.88); }
.m-body { padding: 0 22px 18px; overflow-y: auto; }
.q-amount { display: flex; align-items: baseline; gap: 7px; padding: 9px 4px 9px; border-bottom: 1px solid var(--pane-edge); margin-bottom: 2px; }
.q-amount span { font-size: 20px; color: var(--ink-5); }
.q-amount input { flex: 1; border: 0; outline: 0; background: none; font: inherit; font-size: 32px; font-weight: 500; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; color: var(--ink); }
.q-amount input::placeholder { color: #c7c7c3; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px; }
.form-grid .full { grid-column: 1 / -1; }
.field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.field > label, .field > .flabel { color: var(--ink-4); font-size: 11.5px; }
.field input:not(.lbi-field), .field select, .field textarea { height: 38px; padding: 0 11px; border: 1px solid transparent; border-radius: 10px; background: var(--surface); font: inherit; font-size: 12.5px; color: var(--ink); outline: 0; width: 100%; transition: border-color 0.15s, background 0.15s, box-shadow 0.15s; }
.field input:focus, .field select:focus, .field textarea:focus { background: #fff; border-color: var(--ink); box-shadow: 0 0 0 3px rgba(23, 24, 26, 0.06); }
.chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { border: 0; background: var(--surface); border-radius: 999px; padding: 5px 11px; font: inherit; font-size: 12px; color: var(--ink-3); cursor: pointer; transition: background 0.16s, color 0.16s, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); }
.chip:hover { background: var(--surface-2); color: var(--ink); }
.chip:active { transform: scale(0.94); }
.chip.on { background: var(--ink); color: #fff; font-weight: 500; }
.chip-status { display: inline-flex; align-items: center; gap: 6px; }
.chip-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; opacity: 0.55; }
.chip.add { background: transparent; box-shadow: inset 0 0 0 1px var(--pane-edge-strong); color: var(--ink-4); }
.inline-add { display: flex; gap: 6px; margin-top: 8px; }
.inline-add input { flex: 1; height: 32px; padding: 0 10px; border: 1px solid var(--pane-edge); border-radius: 10px; background: #fff; font: inherit; font-size: 12px; outline: 0; }
.m-foot { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 14px 22px 18px; border-top: 1px solid var(--pane-edge); background: #fbfbfa; flex: none; }
.m-foot .left { margin-right: auto; color: var(--ink-5); font-size: 11px; }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 14px; border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff; color: var(--ink-2); font: inherit; font-size: 12.5px; font-weight: 500; white-space: nowrap; cursor: pointer; transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.15s, border-color 0.15s, color 0.15s; }
.btn:hover { background: var(--surface); border-color: var(--pane-edge-strong); color: var(--ink); }
.btn:active { transform: scale(0.95); }
.btn.primary { background: var(--ink); border-color: var(--ink); color: #fff; }
.btn.primary:hover { background: #2e2f33; border-color: #2e2f33; }
.btn.sm { height: 28px; padding: 0 11px; font-size: 11.5px; }
.m-foot .btn.primary { height: 34px; }
@media (prefers-reduced-motion: reduce) { .overlay, .modal { animation: none; } }
</style>
