<template>
  <div class="fade-in bm-page expenses-page">
    <div class="ex-shell">
      <div class="ex-toolbar">
        <div class="ex-page-title">
          <h1 class="bm-tab-title">报销台账</h1>
        </div>
        <div class="ex-page-actions">
          <button type="button" class="bm-btn bm-btn-primary ex-new-btn" @click="openCreate">记一笔</button>
        </div>
      </div>

      <div class="ex-body">
        <div class="ex-workspace">
          <aside class="expenses-rail">
            <div class="rail-head">
              <span>经费来源</span>
            </div>

            <div class="rail-overview">
              <div class="ov-grid">
                <span class="ov-k">在途</span>
                <span class="ov-k right">本月到账</span>
                <span class="ov-v">{{ money0(store.summary.inFlight) }}</span>
                <span class="ov-v green right">{{ money0(store.summary.paidThisMonth) }}</span>
              </div>
              <template v-if="budgetTotal > 0">
                <span class="ov-bar">
                  <i class="paid" :style="{ width: ratioOf(store.summary.paidThisMonth, budgetTotal) }"></i>
                  <i class="pending" :style="{ width: ratioOf(store.summary.inFlight, budgetTotal) }"></i>
                </span>
                <div class="ov-note">
                  <span>预算 {{ shortMoney(budgetTotal) }}</span>
                  <b>已用 {{ overallPercent }}</b>
                </div>
              </template>
            </div>

            <div class="rail-divider"></div>

            <button
              type="button"
              class="fund-total"
              :class="{ on: activeFund === 'all' }"
              @click="activeFund = 'all'"
            >
              <span class="fi-l1">
                <span class="fi-nm">全部经费</span>
                <span class="fi-n">{{ store.items.length }}</span>
              </span>
              <span class="fi-l2">
                <template v-if="budgetTotal > 0">已用 {{ money0(usedTotal) }} · 剩 {{ money0(budgetTotal - usedTotal) }}</template>
                <template v-else>在途 {{ money0(store.summary.inFlight) }} · 共 {{ store.items.length }} 笔</template>
              </span>
            </button>

            <button
              v-for="fund in fundRows"
              :key="fund.id ?? 'none'"
              type="button"
              class="fund-item"
              :class="{ on: activeFund === (fund.id ?? 'none') }"
              :title="fund.end_date ? `${fund.start_date || '—'} → ${fund.end_date}` : ''"
              @click="activeFund = fund.id ?? 'none'"
              @contextmenu.prevent="openFundMenu($event, fund)"
            >
              <span class="fi-l1">
                <span class="fi-nm">{{ fund.name }}</span>
                <span v-if="fund.budget" class="fi-pct" :class="{ over: fund.used > fund.budget }">{{ percentOf(fund) }}</span>
                <span v-else class="fi-pct">{{ fund.count }} 笔</span>
              </span>
              <span v-if="fund.budget" class="fi-l2">
                <span class="fi-remain" :class="{ over: fund.used > fund.budget }">
                  {{ fund.used > fund.budget ? `超 ${money0(fund.used - fund.budget)}` : `剩 ${money0(fund.budget - fund.used)}` }}
                </span>
                <span class="fi-of">/ {{ shortMoney(fund.budget) }}</span>
              </span>
              <span v-else class="fi-l2">
                <span class="fi-remain">{{ money0(fund.used) }}</span>
                <span class="fi-of">累计 · 未设总额</span>
              </span>
              <span v-if="fund.budget" class="fi-bar" :class="{ over: fund.used > fund.budget }">
                <i class="paid" :style="{ width: ratioOf(fund.paid, fund.budget) }"></i>
                <i class="pending" :style="{ width: ratioOf(fund.pending, fund.budget) }"></i>
              </span>
            </button>

            <button v-if="closedCount" type="button" class="rail-closed" @click="$router.push('/expenses/funds')">
              已结题 {{ closedCount }}
              <i class="fas fa-chevron-right" aria-hidden="true"></i>
            </button>

            <div class="rail-actions">
              <button type="button" @click="fundEditId = null; fundDialogOpen = true">管理经费</button>
              <button type="button" @click="$router.push('/expenses/tags')">
                <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
                  <rect x="1" y="6.5" width="2.4" height="4.5" rx=".6" fill="#4f66a8" opacity=".55" />
                  <rect x="4.8" y="3.5" width="2.4" height="7.5" rx=".6" fill="#4f66a8" opacity=".8" />
                  <rect x="8.6" y="1.5" width="2.4" height="9.5" rx=".6" fill="#4f66a8" />
                </svg>
                统计
              </button>
            </div>
          </aside>

          <div class="expenses-main">
            <div class="expenses-sumline">
              <div class="sum-item"><span>待报销</span><b class="navy">{{ money(store.summary.pending) }}</b></div>
              <i class="sum-sep"></i>
              <div class="sum-item"><span>审批中</span><b class="navy">{{ money(store.summary.reviewing) }}</b></div>
              <i class="sum-sep"></i>
              <div class="sum-item"><span>本月到账</span><b class="green">{{ money(store.summary.paidThisMonth) }}</b></div>
              <i class="sum-sep"></i>
              <div class="sum-item"><span>被退回</span><b class="red">{{ money(store.summary.returned) }}</b></div>
            </div>

            <div class="expenses-filters">
              <div ref="tabsRef" class="expenses-tabs">
                <span class="expenses-tab-thumb" :style="tabThumbStyle" aria-hidden="true"></span>
                <button
                  v-for="tab in tabs"
                  :key="tab.key"
                  type="button"
                  :class="{ on: activeStatus === tab.key }"
                  @click="activeStatus = tab.key"
                >
                  {{ tab.label }}<span class="tab-count">{{ tab.count }}</span>
                </button>
              </div>
            </div>

            <div class="expenses-table">
              <div class="expense-tr expense-head-row">
                <div>日期</div>
                <div>事项</div>
                <div>经费</div>
                <div>状态</div>
                <div>凭证</div>
                <div class="align-right">金额</div>
              </div>

              <p v-if="store.loading && !store.items.length" class="expenses-empty">正在读取…</p>
              <p v-else-if="!rows.length" class="expenses-empty">
                {{ store.items.length ? '这个筛选下没有记录' : '还没有记录，点右上角「记一笔」开始' }}
              </p>

              <button
                v-for="row in rows"
                :key="row.id"
                type="button"
                class="expense-tr expense-row"
                :class="{ 'is-drop': dropTargetId === row.id, 'is-uploading': uploadingId === row.id }"
                @click="openEdit(row)"
                @contextmenu.prevent="openContext($event, row)"
                @dragover="onDragOver($event, row)"
                @dragleave="onDragLeave(row)"
                @drop="onDrop($event, row)"
              >
                <div class="expense-date">{{ shortDate(row.spent_on) }}</div>
                <div class="expense-what">
                  <b>{{ row.item }}</b>
                  <span v-if="row.tags?.length">
                    <template v-for="(tag, index) in row.tags" :key="tag.id">
                      <i v-if="index" class="expense-dot">·</i>{{ tag.name }}
                    </template>
                  </span>
                </div>
                <div class="expense-fund">{{ row.fund || '—' }}</div>
                <div class="expense-status-cell">
                  <span class="expense-status" :class="statusClass(row.status)"><i></i>{{ row.status }}</span>
                  <span v-if="row.age" class="expense-age" :class="{ hot: row.age >= 21, warm: row.age >= 7 }">{{ row.age }} 天</span>
                </div>
                <div class="expense-docs">
                  <template v-if="uploadingId === row.id">
                    <i class="fas fa-spinner fa-spin expense-doc-busy" aria-hidden="true"></i>
                  </template>
                  <template v-else-if="row.receipts?.length">
                    <span class="expense-doc-thumb" aria-hidden="true"></span>
                    <span v-if="row.receipts.length > 1" class="expense-doc-count">{{ row.receipts.length }}</span>
                  </template>
                  <span v-else class="expense-doc-missing">缺</span>
                </div>
                <div class="expense-amount" :class="{ void: row.status === '已退回' }">{{ money(row.amount) }}</div>
              </button>

              <div v-if="rows.length" class="expense-total-row">
                <span>当前筛选 <b>{{ money(filteredTotal) }}</b></span>
                <span class="spacer"></span>
                <span>在途 <b class="navy">{{ money(store.summary.inFlight) }}</b></span>
                <span>已到账 <b class="green">{{ money(store.summary.paidThisMonth) }}</b></span>
              </div>
            </div>

            <p v-if="exportNote" class="expenses-tip">
              <span class="expenses-note">{{ exportNote }}</span>
            </p>
            <p v-if="store.error" class="expenses-error">{{ store.error }}</p>
          </div>
        </div>
      </div>
    </div>

    <div v-if="fundMenu.show" class="fund-menu" :style="{ left: `${fundMenu.x}px`, top: `${fundMenu.y}px` }" @click.stop @contextmenu.prevent>
      <button type="button" @click="fundMenuAction('edit')"><i class="fas fa-pen" aria-hidden="true"></i>编辑</button>
      <button type="button" @click="fundMenuAction('archive')"><i class="fas fa-box-archive" aria-hidden="true"></i>结题</button>
      <div class="fund-menu-divider"></div>
      <button type="button" class="danger" @click="fundMenuAction('delete')"><i class="fas fa-trash" aria-hidden="true"></i>删除</button>
    </div>

    <ExpenseEditor
      v-if="editorOpen"
      :expense="editing"
      @close="closeEditor"
      @saved="onSaved"
    />

    <ExpenseFundDialog
      v-if="fundDialogOpen"
      :initial-edit-id="fundEditId"
      @close="fundDialogOpen = false; fundEditId = null"
    />

    <ExpenseContextMenu
      :show="context.show"
      :x="context.x"
      :y="context.y"
      :item="context.item"
      :tags="store.tagCatalog"
      :funds="menuFunds"
      @close="context.show = false"
      @action="handleContextAction"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useSlidingThumb } from '@composables/useSlidingThumb'
import { useExpenseStore } from '@stores/expense-store'
import { useUndoStore } from '@stores/undo-store'
import ExpenseEditor from '@components/expense/ExpenseEditor.vue'
import ExpenseFundDialog from '@components/expense/ExpenseFundDialog.vue'
import ExpenseContextMenu from '@components/expense/ExpenseContextMenu.vue'

const store = useExpenseStore()
const undoStore = useUndoStore()
const editorOpen = ref(false)
const editing = ref(null)
const fundDialogOpen = ref(false)
const fundEditId = ref(null)
const activeFund = computed({
  get: () => store.activeFund,
  set: value => { store.activeFund = value }
})
const activeStatus = computed({
  get: () => store.activeStatus,
  set: value => { store.activeStatus = value }
})
const dropTargetId = ref(null)
const uploadingId = ref(null)
const exportNote = ref('')
const context = reactive({ show: false, x: 0, y: 0, item: null })
let exportTimer = null

const PENDING_STATUSES = ['待凭证', '待提交']

const money = value => {
  const num = Number(value) || 0
  return `¥${num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const shortMoney = value => {
  const num = Math.abs(Number(value) || 0)
  const sign = (Number(value) || 0) < 0 ? '-' : ''
  if (num >= 10000) {
    const wan = num / 10000
    return `${sign}¥${Number.isInteger(wan) ? wan : wan.toFixed(1)}万`
  }
  return `${sign}¥${Math.round(num).toLocaleString('zh-CN')}`
}

const shortDate = value => {
  const raw = String(value || '')
  return raw.length >= 10 ? `${raw.slice(5, 7)}/${raw.slice(8, 10)}` : raw
}

const daysBetween = value => {
  if (!value) return 0
  const start = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(start.getTime())) return 0
  const today = new Date()
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.max(0, Math.round((todayStart - start) / 86400000))
}

const ratioOf = (value, total) => {
  if (!total) return '0%'
  return `${Math.min(100, Math.round((value / total) * 100))}%`
}

const allRatio = computed(() => ({
  pending: ratioOf(store.summary.inFlight, store.summary.total),
  paid: ratioOf(store.summary.paidThisMonth, store.summary.total)
}))

const fundRows = computed(() => store.activeFunds)

const budgetTotal = computed(() => store.activeFunds
  .reduce((sum, fund) => sum + (Number(fund.budget) || 0), 0))

const usedTotal = computed(() => store.activeFunds.reduce((sum, fund) => sum + (Number(fund.used) || 0), 0))

const closedCount = computed(() => store.closedFunds.length)

const fundMenu = reactive({ show: false, x: 0, y: 0, fund: null })

const openFundMenu = (event, fund) => {
  if (fund.id === null) return
  fundMenu.show = true
  fundMenu.x = Math.min(event.clientX, window.innerWidth - 190)
  fundMenu.y = Math.min(event.clientY, window.innerHeight - 130)
  fundMenu.fund = fund
}

const fundMenuAction = async action => {
  const fund = fundMenu.fund
  fundMenu.show = false
  if (!fund) return
  if (action === 'edit') {
    fundEditId.value = fund.id
    fundDialogOpen.value = true
    return
  }
  if (action === 'archive') {
    try {
      await store.updateFund(fund.id, { is_archived: true })
    } catch (err) {
      store.error = err.message || '结题失败'
    }
    return
  }
  if (action === 'delete') {
    if (!window.confirm(`删除经费「${fund.name}」？它名下的 ${fund.count} 笔记录会变成「未指定」。`)) return
    try {
      await store.removeFund(fund.id)
      if (activeFund.value === fund.id) activeFund.value = 'all'
    } catch (err) {
      store.error = err.message || '删除失败'
    }
  }
}

const onDocPointerDown = event => {
  if (fundMenu.show && !event.target.closest('.fund-menu')) fundMenu.show = false
}

onMounted(() => {
  document.addEventListener('mousedown', onDocPointerDown)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', onDocPointerDown)
})

const menuFunds = computed(() => [
  ...store.activeFunds.map(fund => ({ id: fund.id, name: fund.name })),
  ...store.closedFunds.map(fund => ({ id: fund.id, name: `${fund.name}（已结题）` }))
])

const overallPercent = computed(() => {
  if (!budgetTotal.value) return '0%'
  const pct = (usedTotal.value / budgetTotal.value) * 100
  return pct >= 100 ? `${Math.round(pct)}%` : `${pct.toFixed(1)}%`
})

const percentOf = fund => {
  if (!fund.budget) return ''
  const pct = (fund.used / fund.budget) * 100
  return pct >= 100 ? `${Math.round(pct)}%` : `${pct.toFixed(1)}%`
}

const money0 = value => {
  const num = Number(value) || 0
  const sign = num < 0 ? '-' : ''
  return `${sign}¥${Math.round(Math.abs(num)).toLocaleString('zh-CN')}`
}

const withAge = computed(() => store.items.map(item => {
  let age = 0
  if (PENDING_STATUSES.includes(item.status)) age = daysBetween(item.spent_on)
  else if (item.status === '审批中') age = daysBetween(item.submitted_on || item.spent_on)
  else if (item.status === '已退回') age = daysBetween(item.submitted_on || item.spent_on)
  return { ...item, age }
}))

const fundScoped = computed(() => withAge.value.filter(row => {
  if (activeFund.value === 'none' && row.fund_id) return false
  if (typeof activeFund.value === 'number' && row.fund_id !== activeFund.value) return false
  return true
}))

const tabs = computed(() => [
  { key: 'all', label: '全部', count: fundScoped.value.filter(item => item.status !== '已到账').length },
  { key: '待凭证', label: '待凭证', count: fundScoped.value.filter(item => item.status === '待凭证').length },
  { key: '待提交', label: '待提交', count: fundScoped.value.filter(item => item.status === '待提交').length },
  { key: '审批中', label: '审批中', count: fundScoped.value.filter(item => item.status === '审批中').length },
  { key: '已到账', label: '已到账', count: fundScoped.value.filter(item => item.status === '已到账').length },
  { key: '已退回', label: '已退回', count: fundScoped.value.filter(item => item.status === '已退回').length }
])
const tabsRef = ref(null)
const activeTabIndex = computed(() => Math.max(0, tabs.value.findIndex(tab => tab.key === activeStatus.value)))
const { thumbStyle: tabThumbStyle } = useSlidingThumb(tabsRef, activeTabIndex, 'underline')

const rows = computed(() => fundScoped.value.filter(row => {
  if (activeStatus.value === 'all') {
    if (row.status === '已到账') return false
  } else if (row.status !== activeStatus.value) {
    return false
  }
  return true
}))



const filteredTotal = computed(() => rows.value.reduce((sum, row) => sum + (Number(row.amount) || 0), 0))

const statusClass = status => ({
  'is-wait': status === '待凭证',
  'is-todo': status === '待提交',
  'is-going': status === '审批中',
  'is-done': status === '已到账',
  'is-back': status === '已退回'
})

const notify = message => {
  exportNote.value = message
  if (exportTimer) window.clearTimeout(exportTimer)
  exportTimer = window.setTimeout(() => { exportNote.value = '' }, 6000)
}

const exportOne = async row => {
  try {
    const result = await window.electronAPI.exportExpenseReceipts(row.id)
    if (result?.cancelled) return
    if (result?.success) notify(`已导出 ${result.files} 个凭证 → ${result.path}`)
  } catch (err) {
    store.error = err.message || '导出失败'
  }
}

const uploadTo = async row => {
  try {
    const picked = await window.electronAPI.pickExpenseReceipts()
    if (!picked || picked.cancelled) return
    for (const file of picked) await store.addReceipt(row.id, file)
  } catch (err) {
    store.error = err.message || '上传失败'
  }
}

const openContext = (event, row) => {
  context.show = true
  context.x = event.clientX
  context.y = event.clientY
  context.item = store.items.find(item => item.id === row.id) || row
}

const todayKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const handleContextAction = async (action, item, payload) => {
  if (!item) return
  if (action === 'edit') openEdit(item)
  else if (action === 'upload') await uploadTo(item)
  else if (action === 'export') await exportOne(item)
  else if (action === 'status') {
    try {
      await store.update(item.id, { status: payload.status })
      if (activeStatus.value !== 'all' && activeStatus.value !== payload.status) {
        activeStatus.value = 'all'
      }
    } catch (err) {
      store.error = err.message || '改状态失败'
    }
  } else if (action === 'toggle-tag') {
    const current = (item.tags || []).map(tag => tag.id)
    const next = current.includes(payload.tagId)
      ? current.filter(id => id !== payload.tagId)
      : [...current, payload.tagId]
    try {
      await store.update(item.id, { tag_ids: next })
    } catch (err) {
      store.error = err.message || '改标签失败'
    }
  } else if (action === 'duplicate') {
    try {
      await store.create({
        item: item.item,
        amount: item.amount,
        fund_id: item.fund_id,
        spent_on: todayKey(),
        status: '待凭证',
        note: item.note || '',
        tag_ids: (item.tags || []).map(tag => tag.id)
      })
      notify('已复制一笔，日期取今天')
    } catch (err) {
      store.error = err.message || '复制失败'
    }
  } else if (action === 'fund') {
    try {
      await store.update(item.id, { fund_id: payload.fundId })
    } catch (err) {
      store.error = err.message || '改经费失败'
    }
  } else if (action === 'delete') {
    const snapshot = { id: item.id, name: item.item, amount: item.amount }
    try {
      await store.remove(snapshot.id)
      undoStore.showUndo({
        message: `已删除「${snapshot.name}」¥${(Number(snapshot.amount) || 0).toFixed(2)}`,
        undo: () => store.restore(snapshot.id)
      })
    } catch (err) {
      store.error = err.message || '删除失败'
    }
  }
}

const readBase64 = file => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
  reader.onerror = () => reject(new Error(`读取 ${file.name} 失败`))
  reader.readAsDataURL(file)
})

const onDragOver = (event, row) => {
  if (!event.dataTransfer?.types?.includes('Files')) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  if (dropTargetId.value !== row.id) dropTargetId.value = row.id
}

const onDragLeave = row => {
  if (dropTargetId.value === row.id) dropTargetId.value = null
}

const onDrop = async (event, row) => {
  event.preventDefault()
  dropTargetId.value = null
  const files = [...(event.dataTransfer?.files || [])]
  if (!files.length) return
  uploadingId.value = row.id
  store.error = ''
  try {
    for (const file of files) {
      if (file.size > 50 * 1024 * 1024) throw new Error(`${file.name} 超过 50MB`)
      const bufferBase64 = await readBase64(file)
      await store.addReceipt(row.id, {
        name: file.name,
        size: file.size,
        mime_type: file.type || 'application/octet-stream',
        bufferBase64
      })
    }
  } catch (err) {
    store.error = err.message || '上传失败'
  } finally {
    uploadingId.value = null
  }
}

const openCreate = () => {
  editing.value = null
  editorOpen.value = true
}

const openEdit = row => {
  editing.value = store.items.find(item => item.id === row.id) || row
  editorOpen.value = true
}

const closeEditor = () => {
  editorOpen.value = false
  editing.value = null
}

const onSaved = () => closeEditor()

onMounted(() => {
  store.load()
})
</script>

<style scoped>
.expenses-page {
  display: flex;
  flex-direction: column;
  max-width: 1360px;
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
  background: var(--bm-bg-card);
}
.ex-page-title { display: flex; align-items: baseline; gap: 10px; min-width: 0; overflow: hidden; }
.ex-page-title h1 { font-weight: 700; }
.ex-page-sub {
  min-width: 0;
  overflow: hidden;
  color: var(--bm-text-muted);
  font-size: 11.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ex-page-actions { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
.ex-new-btn { height: 28px; padding: 0 11px; font-size: 12.5px; }

.ex-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 14px 16px 16px;
}
.ex-workspace { display: grid; grid-template-columns: 196px minmax(0, 1fr); gap: 18px; align-items: start; }

.expenses-rail {
  padding: 8px;
  background: #fcfbf8;
  border: 1px solid #eeeadf;
  border-radius: 10px;
}
.rail-head { display: flex; align-items: center; gap: 6px; padding: 4px 7px 8px; color: #6f6a62; font-size: 12px; }


.rail-overview { padding: 4px 6px 9px; }
.ov-grid {
  display: grid;
  grid-template-columns: 1fr auto;
  column-gap: 10px;
  row-gap: 1px;
  align-items: baseline;
}
.ov-grid .right { text-align: right; }
.ov-k { color: #9a9389; font-size: 9.5px; white-space: nowrap; }
.ov-v {
  font-family: var(--bm-font-display);
  font-size: 19px;
  line-height: 1.15;
  letter-spacing: -0.01em;
  color: #4f66a8;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ov-v.green { color: #5c7d5f; font-weight: 400; }
.ov-bar { display: flex; height: 4px; margin-top: 9px; border-radius: 2px; background: #efeae0; overflow: hidden; }
.ov-bar i { display: block; height: 100%; }
.ov-bar i.paid { background: #4f66a8; }
.ov-bar i.pending { background: #ccd4e6; }
.ov-note { display: flex; margin-top: 5px; color: #b6afa5; font-size: 9.5px; font-variant-numeric: tabular-nums; }
.ov-note b { margin-left: auto; color: #6f6a62; font-weight: 500; }

.rail-divider { height: 1px; margin: 2px 4px 4px; background: #f0ece4; }

.fund-total,
.fund-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 7px 7px 6px;
  margin-bottom: 1px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  font: inherit;
  cursor: pointer;
}
.fund-total:hover,
.fund-item:hover { background: #f4f1ea; }
.fund-total.on,
.fund-item.on { background: #eef1f8; }
.fund-total { padding: 6px 7px 5px; }
.fund-total.on .fi-nm { font-weight: 600; }

.fi-l1 { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
.fi-nm { font-size: 11.5px; color: #37352f; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fund-item.on .fi-nm { font-weight: 600; }
.fi-n { margin-left: auto; color: #b6afa5; font-size: 9.5px; }
.fi-pct { margin-left: auto; color: #6f6a62; font-size: 10px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.fi-pct.over { color: #a25743; font-weight: 600; }

.fi-l2 { display: flex; align-items: baseline; gap: 4px; margin-top: 3px; }
.fund-total .fi-l2 { margin-top: 2px; color: #b6afa5; font-size: 9.5px; font-variant-numeric: tabular-nums; }
.fi-remain {
  font-family: var(--bm-font-display);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  color: #37352f;
  white-space: nowrap;
}
.fi-remain.over { color: #a25743; }
.fi-of { color: #b6afa5; font-size: 9.5px; font-variant-numeric: tabular-nums; white-space: nowrap; }

.fi-bar { display: flex; height: 3px; margin-top: 6px; border-radius: 2px; background: #efeae0; overflow: hidden; }
.fi-bar i { display: block; height: 100%; }
.fi-bar i.paid { background: #4f66a8; }
.fi-bar i.pending { background: #ccd4e6; }
.fi-bar.over { background: #f2e2dd; }
.fi-bar.over i { background: #a25743; }

.rail-closed {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  margin-top: 4px;
  padding: 6px 7px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #b6afa5;
  font: inherit;
  font-size: 10px;
  cursor: pointer;
}
.rail-closed:hover { background: #f4f1ea; color: #6f6a62; }
.rail-closed i { margin-left: auto; font-size: 8px; }

.fund-menu {
  position: fixed;
  z-index: 1400;
  width: 178px;
  padding: 5px;
  border: 1px solid #e8e2d8;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 12px 32px rgb(25 22 17 / .16);
  font-family: var(--bm-font-family);
}
.fund-menu button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 26px;
  padding: 4px 8px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: #37352f;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.fund-menu button i { width: 14px; text-align: center; font-size: 10px; opacity: .7; }
.fund-menu button:hover { background: #4f66a8; color: #fff; }
.fund-menu button.danger { color: #a25743; }
.fund-menu button.danger:hover { background: #a25743; color: #fff; }
.fund-menu-divider { height: 1px; margin: 4px 2px; background: #f2eee7; }

.rail-actions { display: flex; gap: 6px; margin-top: 6px; padding: 8px 2px 1px; border-top: 1px solid #f0ece4; }
.rail-actions button {
  flex: 1;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid #e8e2d8;
  border-radius: 7px;
  background: #fff;
  color: #6f6a62;
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
}
.rail-actions button:hover { border-color: #cfd6e6; background: #f6f7fb; color: #4f66a8; }

.expenses-main { min-width: 0; }
.expenses-sumline { display: flex; align-items: baseline; gap: 20px; margin-bottom: 14px; flex-wrap: wrap; }
.sum-item { display: flex; align-items: baseline; gap: 7px; }
.sum-item span { color: #9a9389; font-size: 11px; }
.sum-item b {
  font-family: var(--bm-font-display);
  font-size: 19px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.sum-item b.navy { color: #4f66a8; }
.sum-item b.green { color: #5c7d5f; }
.sum-item b.red { color: #a25743; }
.sum-sep { width: 1px; height: 13px; background: #e8e2d8; }

.expenses-filters { display: flex; align-items: center; gap: 14px; margin-bottom: 9px; padding: 0 2px; }
.expenses-tabs { position: relative; display: flex; gap: 14px; }
.expenses-tab-thumb { position: absolute; left: 0; bottom: 0; height: 1.5px; border-radius: 1px; background: #4f66a8; transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), width 200ms cubic-bezier(0.22, 1, 0.36, 1); pointer-events: none; }
.expenses-tabs button {
  position: relative;
  z-index: 1;
  padding: 0 0 4px;
  border: 0;
  border-bottom: 1.5px solid transparent;
  background: none;
  color: #9a9389;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.expenses-tabs button:hover { color: #37352f; }
.expenses-tabs button.on { color: #37352f; font-weight: 600; border-bottom-color: transparent; }
.tab-count { margin-left: 3px; color: #b6afa5; font-size: 10px; }

.expenses-table {
  overflow: hidden;
  background: #fff;
  border: 1px solid #ece7dd;
  border-radius: 10px;
}
.expense-tr {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) 88px 120px 62px 104px;
  align-items: center;
  gap: 14px;
  padding: 0 18px;
  height: 50px;
  border-bottom: 1px solid #f2eee7;
}
.expense-head-row {
  height: 32px;
  background: #fbfaf7;
  border-bottom: 1px solid #ece7dd;
  color: #9a9389;
  font-size: 10px;
  letter-spacing: .07em;
}
.align-right { text-align: right; }
.expense-row {
  width: 100%;
  border-left: 0;
  border-right: 0;
  border-top: 0;
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
  position: relative;
}
.expense-row:hover { background: #fcfaf6; }
.expense-row:last-of-type { border-bottom: 0; }
.expense-row.is-drop { background: #f3f6fb; box-shadow: inset 0 0 0 1px #9fb0d6; }
.expense-row.is-uploading { background: #f8f9fc; }
.expense-date { color: #9a9389; font-size: 11.5px; font-variant-numeric: tabular-nums; }
.expense-what { min-width: 0; }
.expense-what b {
  display: block;
  font-size: 12.5px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.expense-what span { display: block; color: #b6afa5; font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.expense-dot { margin: 0 4px; font-style: normal; color: #d3cbbe; }
.expense-fund { color: #6f6a62; font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.expense-status-cell { display: flex; align-items: baseline; gap: 4px; min-width: 0; }
.expense-status { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: #6f6a62; white-space: nowrap; }
.expense-status i { width: 6px; height: 6px; border-radius: 50%; flex: none; }
.expense-status.is-wait i { border: 1px solid #b6afa5; background: transparent; }
.expense-status.is-todo i { background: #7d88a6; }
.expense-status.is-going i { background: #4f66a8; box-shadow: 0 0 0 2.5px rgb(79 102 168 / .12); }
.expense-status.is-done { color: #5c7d5f; }
.expense-status.is-done i { background: #5c7d5f; }
.expense-status.is-back { color: #a25743; }
.expense-status.is-back i { background: #a25743; }
.expense-age { color: #b6afa5; font-size: 10px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.expense-age.warm { color: #a8804f; }
.expense-age.hot { color: #a25743; font-weight: 600; }
.expense-docs { display: flex; align-items: center; gap: 5px; }
.expense-doc-thumb {
  width: 20px;
  height: 25px;
  border: 1px solid #e2dbcd;
  border-radius: 3px;
  background: linear-gradient(180deg, #fbf7ef 0 40%, #fff 40% 100%);
  box-shadow: inset 0 0 0 2px #fff, inset 0 0 0 3px #f4eee3;
}
.expense-doc-count { color: #b6afa5; font-size: 10px; }
.expense-doc-missing { color: #c9c1b4; font-size: 10px; }
.expense-doc-busy { color: #4f66a8; font-size: 11px; }
.expense-amount { text-align: right; font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }
.expense-amount.void { color: #b6afa5; text-decoration: line-through; }

.expense-total-row {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 12px 18px;
  border-top: 1px solid #ece7dd;
  background: #fbfaf7;
  color: #9a9389;
  font-size: 11px;
}
.expense-total-row b { color: #37352f; font-size: 13px; font-variant-numeric: tabular-nums; font-weight: 600; }
.expense-total-row b.navy { color: #4f66a8; }
.expense-total-row b.green { color: #5c7d5f; }
.expense-total-row .spacer { flex: 1; }

.expenses-empty { margin: 0; padding: 28px 18px; color: #b6afa5; font-size: 11.5px; text-align: center; }
.expenses-tip { margin: 10px 2px 0; color: #b6afa5; font-size: 10.5px; }
.expenses-note { margin-left: 10px; color: #5c7d5f; }
.expenses-muted { margin-left: 6px; color: #c9c1b4; }
.expenses-error { margin: 6px 2px 0; color: #a25743; font-size: 11px; }

@media (max-width: 1000px) {
  .ex-workspace { grid-template-columns: 1fr; }
}
</style>
