<template>
  <div class="fund-overlay" @click.self="$emit('close')">
    <div class="fund-dialog" role="dialog" aria-modal="true" aria-label="管理经费">
      <header class="fund-head">
        <h3>{{ editingId ? '编辑经费' : '新增经费' }}</h3>
        <button type="button" class="fund-close" aria-label="关闭" @click="$emit('close')"><i class="fas fa-times" aria-hidden="true"></i></button>
      </header>

      <form class="fund-form" @submit.prevent="submit">
        <div class="fund-grid">
          <label class="fund-field">
            <span>名称</span>
            <input v-model="form.name" type="text" placeholder="国自然青年" aria-label="经费名称">
          </label>
          <label class="fund-field">
            <span>总额</span>
            <input v-model="form.budget" type="number" min="0" step="0.01" inputmode="decimal" placeholder="留空表示不限额" aria-label="总额">
          </label>
        </div>
        <div class="fund-grid">
          <label class="fund-field">
            <span>开始</span>
            <input v-model="form.start_date" type="date" aria-label="开始时间">
          </label>
          <label class="fund-field">
            <span>结束</span>
            <input v-model="form.end_date" type="date" aria-label="结束时间">
          </label>
        </div>
        <label class="fund-field">
          <span>备注（可选）</span>
          <input v-model="form.note" type="text" placeholder="项目编号、负责人…" aria-label="经费备注">
        </label>
        <div class="fund-form-actions">
          <button v-if="editingId" type="button" class="fund-btn" @click="resetForm">取消编辑</button>
          <span class="spacer"></span>
          <button type="submit" class="fund-btn is-primary" :disabled="!form.name.trim()">{{ editingId ? '保存修改' : '添加经费' }}</button>
        </div>
        <p v-if="error" class="fund-error">{{ error }}</p>
      </form>

      <div v-if="activeFunds.length" class="fund-group-head">在研 <span>{{ activeFunds.length }}</span></div>
      <ul v-if="activeFunds.length" class="fund-list">
        <li v-for="fund in activeFunds" :key="fund.id" class="fund-row" :class="{ editing: editingId === fund.id }">
          <div class="fund-info">
            <div class="fund-line">
              <b>{{ fund.name }}</b>
              <span v-if="fund.is_archived" class="fund-tag">已结题</span>
              <span v-if="fund.end_date" class="fund-range">{{ fund.start_date || '—' }} → {{ fund.end_date }}</span>
            </div>
            <div class="fund-usage">
              <span>已用 {{ money(fund.used) }}<template v-if="fund.budget"> / {{ money(fund.budget) }}</template></span>
              <span v-if="fund.budget" :class="{ over: fund.used > fund.budget }">剩 {{ money(fund.budget - fund.used) }}</span>
              <span v-else class="muted">未设总额</span>
            </div>
            <div v-if="fund.budget" class="fund-progress">
              <i class="paid" :style="{ width: percent(fund.paid, fund.budget) }"></i>
              <i class="pending" :style="{ width: percent(fund.pending, fund.budget) }"></i>
            </div>
            <div class="fund-meta">{{ fund.count }} 笔<template v-if="fund.note"> · {{ fund.note }}</template></div>
          </div>
          <button
            type="button"
            class="fund-mini"
            :title="fund.is_archived ? '取消结题' : '结题'"
            :aria-label="fund.is_archived ? '取消结题' : '结题'"
            @click="toggleArchive(fund)"
          ><i class="fas" :class="fund.is_archived ? 'fa-box-open' : 'fa-box-archive'" aria-hidden="true"></i></button>
          <button type="button" class="fund-mini" title="编辑" aria-label="编辑" @click="startEdit(fund)"><i class="fas fa-pen" aria-hidden="true"></i></button>
          <button type="button" class="fund-mini is-danger" :title="`删除 ${fund.name}`" :aria-label="`删除${fund.name}`" @click="removeFund(fund)"><i class="fas fa-trash" aria-hidden="true"></i></button>
        </li>
      </ul>

      <template v-if="closedFunds.length">
        <div class="fund-group-head is-closed">已结题 <span>{{ closedFunds.length }}</span></div>
        <ul class="fund-list is-closed">
          <li v-for="fund in closedFunds" :key="fund.id" class="fund-row is-closed" :class="{ editing: editingId === fund.id }">
            <div class="fund-info">
              <div class="fund-line">
                <b>{{ fund.name }}</b>
                <span class="fund-tag">{{ fund.is_archived && (!fund.end_date || fund.end_date >= today) ? '手动结题' : '已到期' }}</span>
                <span v-if="fund.end_date" class="fund-range">{{ fund.start_date || '—' }} → {{ fund.end_date }}</span>
              </div>
              <div class="fund-usage">
                <span>已用 {{ money(fund.used) }}<template v-if="fund.budget"> / {{ money(fund.budget) }}</template></span>
                <span>{{ fund.count }} 笔</span>
              </div>
            </div>
            <button
              type="button"
              class="fund-mini"
              title="取消结题"
              aria-label="取消结题"
              @click="toggleArchive(fund)"
            ><i class="fas fa-box-open" aria-hidden="true"></i></button>
            <button type="button" class="fund-mini is-danger" :title="`删除 ${fund.name}`" :aria-label="`删除${fund.name}`" @click="removeFund(fund)"><i class="fas fa-trash" aria-hidden="true"></i></button>
          </li>
        </ul>
      </template>

      <p v-if="!funds.length" class="fund-empty">还没有经费项目，先在上面建一个。</p>

      <p class="fund-hint">删除经费不会删掉报销记录，它们会回到「未指定」。</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useExpenseStore } from '@stores/expense-store'

const props = defineProps({
  initialEditId: { type: [Number, String], default: null }
})
defineEmits(['close'])

const store = useExpenseStore()
const editingId = ref(null)
const error = ref('')

const emptyForm = () => ({ name: '', budget: '', start_date: '', end_date: '', note: '' })
const form = reactive(emptyForm())

const funds = computed(() => store.funds.filter(fund => fund.id !== null))

onMounted(() => {
  const target = funds.value.find(fund => String(fund.id) === String(props.initialEditId))
  if (target) startEdit(target)
})
const activeFunds = computed(() => funds.value.filter(fund => !store.isClosedFund(fund)))
const closedFunds = computed(() => funds.value.filter(fund => store.isClosedFund(fund)))
const today = computed(() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})

const money = value => {
  const num = Number(value) || 0
  if (Math.abs(num) >= 10000) {
    const wan = num / 10000
    return `¥${Number.isInteger(wan) ? wan : wan.toFixed(1)}万`
  }
  return `¥${num.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}`
}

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

const toggleArchive = async fund => {
  error.value = ''
  try {
    await store.updateFund(fund.id, { is_archived: !fund.is_archived })
  } catch (err) {
    error.value = err.message || '操作失败'
  }
}

const submit = async () => {
  if (!form.name.trim()) return
  error.value = ''
  const payload = {
    name: form.name.trim(),
    budget: form.budget === '' ? 0 : Number(form.budget),
    start_date: form.start_date || null,
    end_date: form.end_date || null,
    note: form.note.trim()
  }
  try {
    if (editingId.value) await store.updateFund(editingId.value, payload)
    else await store.createFund(payload)
    resetForm()
  } catch (err) {
    error.value = err.message || '保存失败'
  }
}

const removeFund = async fund => {
  if (!window.confirm(`删除经费「${fund.name}」？它的 ${fund.count} 笔记录会变成「未指定」。`)) return
  error.value = ''
  try {
    await store.removeFund(fund.id)
    if (editingId.value === fund.id) resetForm()
  } catch (err) {
    error.value = err.message || '删除失败'
  }
}
</script>

<style scoped>
.fund-overlay {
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
.fund-dialog {
  width: min(520px, 100%);
  max-height: min(84vh, 720px);
  display: flex;
  flex-direction: column;
  padding: 16px 18px 14px;
  background: #fff;
  border: 1px solid #e8e2d8;
  border-radius: 14px;
  box-shadow: 0 26px 70px rgba(25, 22, 17, 0.22);
  font-family: var(--bm-font-family);
  color: #37352f;
}
.fund-head { display: flex; align-items: center; padding-bottom: 12px; }
.fund-head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.fund-close {
  margin-left: auto;
  width: 26px; height: 26px;
  display: grid; place-items: center;
  border: 0; border-radius: 6px;
  background: transparent; color: #9a9389; cursor: pointer;
}
.fund-close:hover { background: #f2eee8; color: #37352f; }

.fund-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid #eeeadf;
  border-radius: 10px;
  background: #fcfbf8;
}
.fund-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.fund-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.fund-field > span { color: #9a9389; font-size: 10px; }
.fund-field input {
  width: 100%;
  padding: 6px 9px;
  border: 1px solid #e8e2d8;
  border-radius: 7px;
  background: #fff;
  font: inherit;
  font-size: 12px;
  color: #37352f;
}
.fund-field input:focus { outline: 2px solid rgba(79, 102, 168, .22); border-color: #4f66a8; }
.fund-form-actions { display: flex; align-items: center; gap: 6px; }
.fund-form-actions .spacer { flex: 1; }
.fund-btn {
  padding: 6px 12px;
  border: 1px solid #e8e2d8; border-radius: 7px;
  background: #fff; color: #6f6a62;
  font: inherit; font-size: 11.5px; cursor: pointer;
}
.fund-btn:hover { background: #f4f1ea; color: #37352f; }
.fund-btn.is-primary { border-color: #4f66a8; background: #4f66a8; color: #fff; font-weight: 600; }
.fund-btn.is-primary:hover { background: #435a99; }
.fund-btn:disabled { opacity: .5; cursor: default; }

.fund-group-head {
  display: flex; align-items: baseline; gap: 6px;
  margin-top: 12px; padding: 0 2px 4px;
  color: #9a9389; font-size: 9.5px; letter-spacing: .06em;
}
.fund-group-head span { color: #b6afa5; }
.fund-group-head.is-closed { margin-top: 10px; padding-top: 8px; border-top: 1px solid #f2eee7; }

.fund-list { list-style: none; margin: 0; padding: 0; overflow: auto; flex: 1; }
.fund-list.is-closed { flex: 0 0 auto; }
.fund-list.is-closed .fund-row {
  opacity: .62;
  padding: 7px 2px;
  background: #f7f4ee;
  border-radius: 8px;
  margin-bottom: 2px;
}
.fund-list.is-closed .fund-row:hover { opacity: 1; }
.fund-list.is-closed .fund-line b { font-size: 11.5px; color: #6f6a62; }
.fund-list.is-closed .fund-usage { font-size: 10px; color: #b6afa5; }
.fund-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 2px;
  border-bottom: 1px solid #f4f0e8;
}
.fund-row:last-child { border-bottom: 0; }
.fund-row.editing { background: #f8f9fc; border-radius: 8px; padding: 10px 8px; }
.fund-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.fund-line { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.fund-line b { font-size: 12.5px; font-weight: 500; }
.fund-range { color: #b6afa5; font-size: 10px; white-space: nowrap; }
.fund-tag { padding: 1px 6px; border-radius: 999px; background: #f2eee6; color: #8a7a64; font-size: 9px; white-space: nowrap; }
.fund-usage { display: flex; align-items: baseline; gap: 10px; color: #6f6a62; font-size: 11px; font-variant-numeric: tabular-nums; }
.fund-usage .over { color: #a25743; font-weight: 600; }
.fund-usage .muted { color: #b6afa5; }
.fund-progress { display: flex; height: 4px; margin: 2px 0 1px; border-radius: 2px; background: #f0ece4; overflow: hidden; }
.fund-progress i { display: block; height: 100%; }
.fund-progress i.paid { background: #4f66a8; }
.fund-progress i.pending { background: #b9c5dd; }
.fund-meta { color: #b6afa5; font-size: 10px; }
.fund-empty { padding: 18px 2px; color: #b6afa5; font-size: 11.5px; }

.fund-mini {
  width: 26px; height: 26px;
  display: grid; place-items: center;
  border: 1px solid #e8e2d8; border-radius: 6px;
  background: #fff; color: #9a9389;
  font: inherit; font-size: 10px; cursor: pointer;
}
.fund-mini:hover { background: #f6f3ec; color: #37352f; }
.fund-mini.is-danger:hover { background: #f8ebe8; border-color: #f0d9d2; color: #a25743; }

.fund-error { margin: 6px 0 0; color: #a25743; font-size: 11px; }
.fund-hint { margin: 8px 0 0; color: #b6afa5; font-size: 10px; }
</style>
