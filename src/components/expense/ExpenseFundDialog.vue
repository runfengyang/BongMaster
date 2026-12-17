<template>
  <div class="overlay on" @click.self="$emit('close')">
    <div class="modal wide" role="dialog" aria-modal="true" aria-label="管理经费">
      <div class="m-head">
        <h3>{{ editingId ? '编辑经费' : '经费管理' }}</h3>
        <span class="sub">新建经费、查看预算使用</span>
        <button type="button" class="close" aria-label="关闭" @click="$emit('close')">×</button>
      </div>
      <div class="m-body">
        <div class="fund-form-grid">
          <div class="field full">
            <ExpenseLabelInput v-model="form.name" label="经费名称" aria-label="经费名称" />
          </div>
          <div class="field">
            <label for="fund-budget">预算总额（留空表示不限额）</label>
            <input id="fund-budget" v-model="form.budget" type="text" inputmode="decimal" placeholder="例如 30000">
          </div>
          <div class="field">
            <label for="fund-end">结束日期（可选）</label>
            <input id="fund-end" v-model="form.end_date" type="date">
          </div>
          <div class="field full">
            <label for="fund-note">备注（可选）</label>
            <input id="fund-note" v-model="form.note" type="text" placeholder="项目编号、负责人…">
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">
          <button v-if="editingId" type="button" class="btn sm" @click="resetForm">取消编辑</button>
          <button type="button" class="btn primary sm" :disabled="saving" @click="submit">{{ editingId ? '保存修改' : '添加经费' }}</button>
        </div>
        <div style="margin-top:16px;font-size:11.5px;color:var(--ink-5)">现有经费</div>
        <div class="fund-list">
          <div v-for="fund in activeFunds" :key="fund.id" class="fund-manage-row">
            <div class="info">
              <b>{{ fund.name }}</b>
              <small>
                {{ fund.budget > 0 ? `已用 ¥${money0(fund.used)} / 预算 ¥${money0(fund.budget)} · ${percent(fund.used, fund.budget)}` : `已用 ¥${money0(fund.used)} · 未设预算` }}
                · {{ fund.count }} 笔{{ fund.end_date ? ` · 至 ${fund.end_date}` : '' }}{{ fund.note ? ` · ${fund.note}` : '' }}
              </small>
              <div v-if="fund.budget > 0" class="bar"><i :style="{ width: percent(fund.used, fund.budget) }"></i></div>
            </div>
            <HoldDeleteButton @confirm="removeFund(fund)" />
          </div>
          <p v-if="!activeFunds.length" style="margin:6px 0 0;color:var(--ink-5);font-size:11.5px">还没有经费项目，先在上面建一个。</p>
        </div>
        <p v-if="error" style="margin:10px 0 0;color:#b8431c;font-size:11px">{{ error }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useExpenseStore } from '@stores/expense-store'
import ExpenseLabelInput from '@components/expense/ExpenseLabelInput.vue'
import HoldDeleteButton from '@components/expense/HoldDeleteButton.vue'
import { playExpenseSound } from '@utils/expense-motion'

const props = defineProps({ initialEditId: { type: [Number, String], default: null } })
const emit = defineEmits(['close', 'notify'])
const store = useExpenseStore()
const editingId = ref(null)
const error = ref('')
const saving = ref(false)

const emptyForm = () => ({ name: '', budget: '', start_date: '', end_date: '', note: '' })
const form = reactive(emptyForm())
const funds = computed(() => store.funds.filter(fund => fund.id !== null))
const activeFunds = computed(() => funds.value.filter(fund => !store.isClosedFund(fund)))

const money0 = n => Number(Number(n) || 0).toLocaleString('zh-CN', { maximumFractionDigits: 0 })
const percent = (value, budget) => {
  if (!budget) return '0%'
  return `${Math.min(100, Math.round((value / budget) * 100))}%`
}
const resetForm = () => {
  Object.assign(form, emptyForm())
  editingId.value = null
  error.value = ''
}
const startEdit = fund => {
  editingId.value = fund.id
  Object.assign(form, {
    name: fund.name,
    budget: fund.budget ? String(fund.budget) : '',
    start_date: fund.start_date || '',
    end_date: fund.end_date || '',
    note: fund.note || ''
  })
  error.value = ''
}
const submit = async () => {
  if (saving.value) return
  const name = form.name.trim()
  if (!name) {
    error.value = '请填写经费名称'
    emit('notify', '请填写经费名称', 'check')
    playExpenseSound('tick', { volume: 0.2 })
    return
  }
  saving.value = true
  error.value = ''
  playExpenseSound('tick', { volume: 0.26 })
  const payload = {
    name: form.name.trim(),
    budget: form.budget === '' ? 0 : Number(form.budget),
    start_date: form.start_date || null,
    end_date: form.end_date || null,
    note: form.note.trim()
  }
  try {
    if (editingId.value) {
      await store.updateFund(editingId.value, payload)
      emit('notify', `已更新经费「${name}」`, 'check')
    } else {
      await store.createFund(payload)
      emit('notify', `已新建经费「${name}」`, 'plus')
    }
    playExpenseSound('landed', { volume: 0.32 })
    resetForm()
  } catch (err) {
    error.value = err.message || '保存失败'
  } finally {
    saving.value = false
  }
}
const removeFund = async fund => {
  error.value = ''
  try {
    await store.removeFund(fund.id)
    if (editingId.value === fund.id) resetForm()
    emit('notify', `已删除经费「${fund.name}」`, 'trash')
  } catch (err) {
    error.value = err.message || '删除失败'
  }
}

const onKeydown = event => { if (event.key === 'Escape') emit('close') }
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  const target = funds.value.find(fund => String(fund.id) === String(props.initialEditId))
  if (target) startEdit(target)
  nextTick(() => { /* label inputs draw themselves */ })
})
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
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
.modal.wide { max-width: 600px; }
.m-head { display: flex; align-items: center; gap: 10px; padding: 20px 22px 12px; flex: none; }
.m-head h3 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -0.01em; }
.m-head .sub { color: var(--ink-5); font-size: 11.5px; }
.m-head .close { margin-left: auto; width: 30px; height: 30px; border: 0; border-radius: 50%; background: var(--surface); color: var(--ink-4); font-size: 17px; display: grid; place-items: center; cursor: pointer; transition: background 0.15s, color 0.15s, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); }
.m-head .close:hover { background: var(--surface-2); color: var(--ink); }
.m-head .close:active { transform: scale(0.88); }
.m-body { padding: 0 22px 18px; overflow-y: auto; }
.fund-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding-top: 4px; }
.field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.field.full { grid-column: 1 / -1; }
.field > label { color: var(--ink-4); font-size: 11.5px; }
.field input:not(.lbi-field) { height: 38px; padding: 0 11px; border: 1px solid transparent; border-radius: 10px; background: var(--surface); font: inherit; font-size: 12.5px; color: var(--ink); outline: 0; width: 100%; transition: border-color 0.15s, background 0.15s, box-shadow 0.15s; }
.field input:focus:not(.lbi-field) { background: #fff; border-color: var(--ink); box-shadow: 0 0 0 3px rgba(23, 24, 26, 0.06); }
.fund-list { margin-top: 8px; display: flex; flex-direction: column; gap: 4px; }
.fund-manage-row { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 12px; background: var(--surface); }
.fund-manage-row .info { flex: 1; min-width: 0; }
.fund-manage-row b { display: block; font-size: 12.5px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fund-manage-row small { display: block; margin-top: 2px; color: var(--ink-5); font-size: 10.5px; }
.fund-manage-row .bar { height: 4px; margin-top: 6px; border-radius: 999px; background: #e6e6e3; overflow: hidden; }
.fund-manage-row .bar i { display: block; height: 100%; border-radius: 999px; background: var(--ink); transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 14px; border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff; color: var(--ink-2); font: inherit; font-size: 12.5px; font-weight: 500; white-space: nowrap; cursor: pointer; transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.15s, border-color 0.15s, color 0.15s; }
.btn:hover { background: var(--surface); border-color: var(--pane-edge-strong); color: var(--ink); }
.btn:active { transform: scale(0.95); }
.btn.primary { background: var(--ink); border-color: var(--ink); color: #fff; }
.btn.primary:hover { background: #2e2f33; border-color: #2e2f33; }
.btn.sm { height: 28px; padding: 0 11px; font-size: 11.5px; }
.btn:disabled { opacity: 0.5; cursor: default; }
@media (prefers-reduced-motion: reduce) { .overlay, .modal { animation: none; } }
</style>
