<template>
  <div class="fade-in bm-page fund-archive-page">
    <div class="ex-shell">
      <div class="ex-toolbar">
        <div class="fund-title">
          <button type="button" class="fund-back" aria-label="返回报销台账" @click="$router.push('/expenses')">
            <i class="fas fa-arrow-left" aria-hidden="true"></i>
          </button>
          <h1 class="bm-tab-title">已结题的经费</h1>
          <span class="fund-count">{{ funds.length }} 个</span>
        </div>
        <div class="fund-actions">
          <button type="button" class="bm-btn bm-btn-ghost" @click="dialogOpen = true">管理经费</button>
        </div>
      </div>

      <div class="ex-body">
        <p class="fund-hint">
          结束日期已过或手动结题的经费会收在这里，不再出现在台账左侧、也不计入总预算与已用百分比；记录和统计仍然完整保留。
        </p>

        <div v-if="funds.length" class="fund-list">
          <div v-for="fund in funds" :key="fund.id" class="fund-block">
          <div class="fund-row" :class="{ expanded: expandedId === fund.id }">
            <button type="button" class="fund-toggle" :aria-expanded="expandedId === fund.id" :aria-label="`${fund.name} 的报销事项`" @click="toggle(fund.id)">
              <i class="fas" :class="expandedId === fund.id ? 'fa-chevron-down' : 'fa-chevron-right'" aria-hidden="true"></i>
            </button>
            <div class="fund-main">
              <div class="fund-line">
                <b>{{ fund.name }}</b>
                <span v-if="fund.end_date" class="fund-range">{{ fund.start_date || '—' }} → {{ fund.end_date }}</span>
                <span class="fund-tag">{{ fund.is_archived && fund.end_date && fund.end_date < today ? '已结题' : (fund.is_archived ? '手动结题' : '已到期') }}</span>
              </div>
              <div class="fund-stats">
                <span>已用 {{ money(fund.used) }}<template v-if="fund.budget"> / {{ money(fund.budget) }}</template></span>
                <span v-if="fund.budget" :class="{ over: fund.used > fund.budget }">剩 {{ money(fund.budget - fund.used) }}</span>
                <span>{{ fund.count }} 笔</span>
                <span v-if="fund.note" class="fund-note">{{ fund.note }}</span>
              </div>
            </div>
            <button type="button" class="fund-btn" @click="restore(fund)">取消结题</button>
            <button type="button" class="fund-btn is-danger" @click="remove(fund)">删除</button>
          </div>

          <ul v-if="expandedId === fund.id" class="fund-expenses">
            <li v-for="item in itemsOf(fund.id)" :key="item.id">
              <button type="button" class="fund-expense" @click="openExpense(item)">
                <span class="fe-date">{{ item.spent_on?.slice(5) }}</span>
                <span class="fe-name">{{ item.item }}</span>
                <span class="fe-status" :class="statusClass(item.status)">{{ item.status }}</span>
                <span class="fe-amount">¥{{ (Number(item.amount) || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</span>
              </button>
            </li>
            <li v-if="!itemsOf(fund.id).length" class="fe-empty">这个经费下还没有报销记录</li>
          </ul>
          </div>
        </div>
        <p v-else class="fund-empty">还没有结题的经费</p>

        <p v-if="error" class="fund-error">{{ error }}</p>
      </div>
    </div>

    <ExpenseFundDialog v-if="dialogOpen" @close="dialogOpen = false" />

    <ExpenseEditor
      v-if="editorOpen"
      :expense="editing"
      @close="editorOpen = false"
      @saved="editorOpen = false"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useExpenseStore } from '@stores/expense-store'
import ExpenseFundDialog from '@components/expense/ExpenseFundDialog.vue'
import ExpenseEditor from '@components/expense/ExpenseEditor.vue'

const store = useExpenseStore()
const dialogOpen = ref(false)
const editorOpen = ref(false)
const editing = ref(null)
const expandedId = ref(null)
const error = ref('')

const itemsOf = fundId => store.items.filter(item => item.fund_id === fundId)
const toggle = id => { expandedId.value = expandedId.value === id ? null : id }
const openExpense = item => {
  editing.value = item
  editorOpen.value = true
}
const statusClass = status => ({
  'is-wait': status === '待凭证',
  'is-todo': status === '待提交',
  'is-going': status === '审批中',
  'is-done': status === '已到账',
  'is-back': status === '已退回'
})

const today = computed(() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})

const funds = computed(() => [...store.closedFunds].sort((a, b) => String(b.end_date || '').localeCompare(String(a.end_date || ''))))

const money = value => {
  const num = Number(value) || 0
  if (Math.abs(num) >= 10000) {
    const wan = num / 10000
    return `¥${Number.isInteger(wan) ? wan : wan.toFixed(1)}万`
  }
  return `¥${Math.round(num).toLocaleString('zh-CN')}`
}

const restore = async fund => {
  error.value = ''
  try {
    await store.updateFund(fund.id, { is_archived: false })
    if (fund.end_date && fund.end_date < today.value) {
      error.value = `「${fund.name}」结束日期是 ${fund.end_date}，已在过去；取消结题后仍按「已到期」处理，要真正恢复请编辑结束日期。`
    }
  } catch (err) {
    error.value = err.message || '操作失败'
  }
}

const remove = async fund => {
  if (!window.confirm(`删除经费「${fund.name}」？它名下的 ${fund.count} 笔记录会变成「未指定」。`)) return
  error.value = ''
  try {
    await store.removeFund(fund.id)
  } catch (err) {
    error.value = err.message || '删除失败'
  }
}

onMounted(() => {
  store.load()
})
</script>

<style scoped>
.fund-archive-page {
  display: flex;
  flex-direction: column;
  max-width: 1180px;
  height: calc(100vh - var(--bm-navbar-height));
  padding: 12px 18px 16px;
  font-family: var(--bm-font-family);
}
.ex-shell {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--bm-border-default);
  border-radius: var(--bm-radius-lg);
  background: var(--bm-bg-card);
  box-shadow: var(--bm-shadow-sm);
}
.ex-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: 0 0 auto;
  min-height: 44px;
  padding: 6px 10px 6px 14px;
  border-bottom: 1px solid var(--bm-border-subtle);
}
.fund-title { display: flex; align-items: center; gap: 10px; min-width: 0; }
.fund-back {
  width: 26px; height: 26px;
  display: grid; place-items: center;
  border: 1px solid var(--bm-border-default); border-radius: 7px;
  background: #fff; color: var(--bm-text-secondary);
  font-size: 10px; cursor: pointer;
}
.fund-back:hover { background: #f6f3ec; color: var(--bm-text-primary); }
.fund-count { color: var(--bm-text-muted); font-size: 11px; }
.ex-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px 16px; }

.fund-hint { margin: 0 0 12px; color: #b6afa5; font-size: 10.5px; line-height: 1.6; }

.fund-list { display: flex; flex-direction: column; gap: 8px; }
.fund-block { border: 1px solid #ece7dd; border-radius: 10px; background: #fcfbf8; overflow: hidden; }
.fund-block .fund-row { border: 0; border-radius: 0; background: transparent; }
.fund-block .fund-row.expanded { border-bottom: 1px solid #f0ece4; }
.fund-toggle {
  width: 22px; height: 22px; flex: none;
  display: grid; place-items: center;
  border: 0; border-radius: 5px;
  background: none; color: #b6afa5; font-size: 8px; cursor: pointer;
}
.fund-toggle:hover { background: #f1ede6; color: #6f6a62; }
.fund-expenses { list-style: none; margin: 0; padding: 4px 8px 8px 40px; }
.fund-expense {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 64px 96px;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 6px 6px;
  border: 0; border-radius: 6px;
  background: none; color: inherit;
  font: inherit; font-size: 11px; text-align: left; cursor: pointer;
}
.fund-expense:hover { background: #f4f1ea; }
.fe-date { color: #b6afa5; font-variant-numeric: tabular-nums; }
.fe-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fe-status { color: #9a9389; font-size: 10px; white-space: nowrap; }
.fe-status.is-done { color: #5c7d5f; }
.fe-status.is-back { color: #a25743; }
.fe-status.is-going { color: #4f66a8; }
.fe-amount { text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; }
.fe-empty { padding: 6px; color: #b6afa5; font-size: 10.5px; }
.fund-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid #ece7dd;
  border-radius: 10px;
  background: #fcfbf8;
}
.fund-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.fund-line { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.fund-line b { font-size: 13px; font-weight: 500; }
.fund-range { color: #b6afa5; font-size: 10px; white-space: nowrap; }
.fund-tag {
  padding: 1px 6px; border-radius: 999px;
  background: #f2eee6; color: #8a7a64; font-size: 9.5px; white-space: nowrap;
}
.fund-stats { display: flex; flex-wrap: wrap; gap: 12px; color: #9a9389; font-size: 10.5px; font-variant-numeric: tabular-nums; }
.fund-stats .over { color: #a25743; font-weight: 600; }
.fund-note { color: #b6afa5; }

.fund-btn {
  height: 26px; padding: 0 10px;
  border: 1px solid #e8e2d8; border-radius: 7px;
  background: #fff; color: #6f6a62;
  font: inherit; font-size: 10.5px; cursor: pointer;
  white-space: nowrap;
}
.fund-btn:hover { border-color: #cfd6e6; background: #f6f7fb; color: #4f66a8; }
.fund-btn.is-danger:hover { border-color: #f0d9d2; background: #f8ebe8; color: #a25743; }

.fund-empty { margin: 0; padding: 40px 0; color: #b6afa5; font-size: 11.5px; text-align: center; }
.fund-error { margin: 10px 0 0; color: #a25743; font-size: 11px; }
</style>
