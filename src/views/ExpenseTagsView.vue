<template>
  <div class="fade-in bm-page expense-tags-page">
    <div class="ex-shell">
      <div class="ex-toolbar">
        <div class="tags-title">
          <button type="button" class="tags-back" aria-label="返回报销台账" @click="$router.push('/expenses')">
            <i class="fas fa-arrow-left" aria-hidden="true"></i>
          </button>
          <h1 class="bm-tab-title">标签统计</h1>
        </div>
        <div class="tags-scope">
          <button type="button" :class="{ on: scope === 'all' }" @click="scope = 'all'">全部</button>
          <button type="button" :class="{ on: scope === 'month' }" @click="scope = 'month'">本月</button>
        </div>
      </div>

      <div class="ex-body">
        <p class="tags-summary">
      共 <b>{{ totals.count }}</b> 笔 · 合计 <b>{{ money(totals.total) }}</b>
      <span class="tags-sep"></span>
      <span class="tags-legend"><i class="pending"></i>在途 <b class="navy">{{ money(totals.pending) }}</b></span>
      <span class="tags-sep"></span>
      <span class="tags-legend"><i class="paid"></i>已到账 <b class="green">{{ money(totals.paid) }}</b></span>
      <template v-if="totals.returned">
        <span class="tags-sep"></span>
        <span class="tags-legend"><i class="returned"></i>退回 <b class="red">{{ money(totals.returned) }}</b></span>
      </template>
      <span v-if="hasMultiTag" class="tags-note">同一笔打了多个标签时，金额按全额计入各标签，所以各行相加会大于合计</span>
    </p>

    <div class="tags-charts">
      <section class="tags-chart-card">
        <header>
          <h3>本年支出</h3>
          <span>按月 · 共 {{ money(yearTotal) }}</span>
        </header>
        <svg v-if="yearTotal > 0" class="tags-chart" viewBox="0 0 520 158" role="img" aria-label="本年月度支出">
          <line v-for="tick in monthTicks" :key="`m-${tick.value}`" x1="38" x2="512" :y1="tick.y" :y2="tick.y" class="chart-grid" />
          <text v-for="tick in monthTicks" :key="`ml-${tick.value}`" x="32" :y="tick.y + 3" text-anchor="end" class="chart-label">{{ tick.label }}</text>
          <g v-for="(bucket, index) in monthly" :key="bucket.month">
            <rect
              :x="barX(index)"
              :y="barY(bucket)"
              :width="barWidth"
              :height="barHeight(bucket)"
              :rx="Math.min(2, barWidth / 2)"
              class="chart-bar"
            />
            <rect
              :x="barX(index)"
              :y="barY(bucket) + barHeight({ paid: bucket.paid, pending: 0 })"
              :width="barWidth"
              :height="barHeight({ paid: 0, pending: bucket.pending })"
              :rx="Math.min(2, barWidth / 2)"
              class="chart-bar is-pending"
            />
            <text :x="barX(index) + barWidth / 2" y="152" text-anchor="middle" class="chart-label">{{ bucket.month }}月</text>
          </g>
        </svg>
        <p v-else class="tags-chart-empty">本年还没有支出记录</p>
        <div class="tags-chart-legend">
          <span><i class="paid"></i>已到账</span>
          <span><i class="pending"></i>在途</span>
        </div>
      </section>

      <section class="tags-chart-card">
        <header>
          <h3>经费累计走势</h3>
          <span>本年 · 按已用金额累计</span>
        </header>
        <svg v-if="trendLines.length" class="tags-chart" viewBox="0 0 520 158" role="img" aria-label="经费累计走势">
          <line v-for="tick in trendTicks" :key="`t-${tick.value}`" x1="38" x2="512" :y1="tick.y" :y2="tick.y" class="chart-grid" />
          <text v-for="tick in trendTicks" :key="`tl-${tick.value}`" x="32" :y="tick.y + 3" text-anchor="end" class="chart-label">{{ tick.label }}</text>
          <path v-for="line in trendLines" :key="line.name" :d="line.path" class="chart-line" :style="{ stroke: line.color }" />
          <circle v-for="line in trendLines" :key="`dot-${line.name}`" :cx="line.last.x" :cy="line.last.y" r="2.6" :fill="line.color" />
          <text v-for="m in [1, 4, 7, 10]" :key="`x-${m}`" :x="monthX(m - 1)" y="152" text-anchor="middle" class="chart-label">{{ m }}月</text>
        </svg>
        <p v-else class="tags-chart-empty">还没有可画的经费走势</p>
        <div class="tags-chart-legend">
          <span v-for="line in trendLines" :key="`lg-${line.name}`"><i :style="{ background: line.color }"></i>{{ line.name }}</span>
        </div>
      </section>
    </div>

    <div class="tags-card">
      <div class="tags-row tags-head-row">
        <div>标签</div>
        <div>笔数</div>
        <div>金额</div>
        <div>构成</div>
        <div></div>
      </div>

      <div v-for="row in rows" :key="row.name" class="tags-row">
        <div class="tags-name">
          <template v-if="editingId === row.id && row.id !== null">
            <input
              ref="renameRef"
              v-model="draftName"
              class="tags-input"
              aria-label="标签名"
              @keydown.enter.prevent="saveRename(row)"
              @keydown.esc.prevent="cancelRename"
            >
          </template>
          <template v-else>
            <span class="tags-dot" :class="{ none: row.id === null }"></span>
            <b>{{ row.name }}</b>
          </template>
        </div>
        <div class="tags-count">{{ row.count }} 笔</div>
        <div class="tags-amount">{{ money(row.total) }}</div>
        <div class="tags-bar-wrap">
          <span class="tags-bar">
            <i class="pending" :style="{ width: ratio(row.pending) }"></i>
            <i class="paid" :style="{ width: ratio(row.paid) }"></i>
            <i class="returned" :style="{ width: ratio(row.returned) }"></i>
          </span>
          <span class="tags-bar-note">{{ barNote(row) }}</span>
        </div>
        <div class="tags-actions">
          <template v-if="row.id !== null">
            <template v-if="editingId === row.id">
              <button type="button" class="tags-mini is-primary" @click="saveRename(row)">保存</button>
            </template>
            <template v-else>
              <button type="button" class="tags-mini" title="重命名" aria-label="重命名" @click="startRename(row)"><i class="fas fa-pen" aria-hidden="true"></i></button>
              <button type="button" class="tags-mini is-danger" title="删除标签" aria-label="删除标签" @click="removeTag(row)"><i class="fas fa-trash" aria-hidden="true"></i></button>
            </template>
          </template>
        </div>
      </div>

      <p v-if="!rows.length" class="tags-empty">还没有打过标签，编辑一笔报销时就能加。</p>

      <form class="tags-add" @submit.prevent="addTag">
        <input v-model="newTag" class="tags-input tags-input-wide" placeholder="新标签，如「差旅」" aria-label="新标签名">
        <button type="submit" class="tags-add-btn" :disabled="!newTag.trim()">添加标签</button>
      </form>
    </div>

        <p v-if="error" class="tags-error">{{ error }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useExpenseStore } from '@stores/expense-store'

const store = useExpenseStore()
const scope = ref('all')
const newTag = ref('')
const editingId = ref(null)
const draftName = ref('')
const renameRef = ref(null)
const error = ref('')

const PENDING = ['待凭证', '待提交', '审批中']

const money = value => `¥${(Number(value) || 0).toLocaleString('zh-CN', { maximumFractionDigits: 0 })}`

const monthStart = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}

const scopedItems = computed(() => {
  if (scope.value === 'all') return store.items
  const start = monthStart()
  return store.items.filter(item => item.spent_on >= start)
})

const rows = computed(() => {
  const map = new Map(store.tagCatalog.map(tag => [tag.id, {
    id: tag.id,
    name: tag.name,
    count: 0,
    total: 0,
    pending: 0,
    paid: 0,
    returned: 0
  }]))
  const untagged = { id: null, name: '未打标签', count: 0, total: 0, pending: 0, paid: 0, returned: 0 }
  for (const item of scopedItems.value) {
    const amount = Number(item.amount) || 0
    const targets = item.tags?.length
      ? item.tags.map(tag => map.get(tag.id)).filter(Boolean)
      : [untagged]
    for (const target of targets) {
      target.count += 1
      target.total += amount
      if (PENDING.includes(item.status)) target.pending += amount
      if (item.status === '已到账') target.paid += amount
      if (item.status === '已退回') target.returned += amount
    }
  }
  const list = [...map.values()]
  if (untagged.count) list.push(untagged)
  return list.sort((a, b) => b.total - a.total)
})

const hasMultiTag = computed(() => scopedItems.value.some(item => (item.tags?.length || 0) > 1))

const totals = computed(() => {
  const sum = { count: 0, total: 0, pending: 0, paid: 0, returned: 0 }
  for (const item of scopedItems.value) {
    const amount = Number(item.amount) || 0
    sum.count += 1
    sum.total += amount
    if (PENDING.includes(item.status)) sum.pending += amount
    if (item.status === '已到账') sum.paid += amount
    if (item.status === '已退回') sum.returned += amount
  }
  return sum
})

const ratio = value => {
  const total = totals.value.total || 1
  return `${Math.min(100, Math.round((value / total) * 100))}%`
}

const currentYear = new Date().getFullYear()
const yearPrefix = `${currentYear}-`
const palette = ['#4f66a8', '#5c7d5f', '#a8804f', '#8a7a64']

const monthly = computed(() => {
  const buckets = Array.from({ length: 12 }, (_, index) => ({ month: index + 1, paid: 0, pending: 0 }))
  for (const item of store.items) {
    if (!String(item.spent_on || '').startsWith(yearPrefix)) continue
    const index = Number(String(item.spent_on).slice(5, 7)) - 1
    if (index < 0 || index > 11) continue
    const amount = Number(item.amount) || 0
    if (item.status === '已到账') buckets[index].paid += amount
    else if (PENDING.includes(item.status)) buckets[index].pending += amount
  }
  return buckets
})

const yearTotal = computed(() => monthly.value.reduce((sum, bucket) => sum + bucket.paid + bucket.pending, 0))
const niceMax = value => {
  if (!value || value <= 0) return 1
  const exp = Math.pow(10, Math.floor(Math.log10(value)))
  const norm = value / exp
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10
  return step * exp
}

const rawMonthMax = computed(() => Math.max(0, ...monthly.value.map(bucket => bucket.paid + bucket.pending)))
const monthMax = computed(() => niceMax(rawMonthMax.value))

const PLOT = { left: 38, right: 512, top: 14, bottom: 130 }
const plotHeight = PLOT.bottom - PLOT.top

const short = value => {
  const num = Number(value) || 0
  if (num >= 10000) {
    const wan = num / 10000
    return `${Number.isInteger(wan) ? wan : wan.toFixed(1)}万`
  }
  return `${Math.round(num)}`
}

const monthTicks = computed(() => {
  const max = monthMax.value
  return [max, max / 2, 0].map(value => ({
    value,
    label: short(value),
    y: PLOT.bottom - (value / max) * plotHeight
  }))
})

const barWidth = computed(() => ((PLOT.right - PLOT.left) / 12) * 0.56)
const barX = index => PLOT.left + ((PLOT.right - PLOT.left) / 12) * (index + 0.5) - barWidth.value / 2
const barHeight = bucket => {
  const value = (bucket.paid || 0) + (bucket.pending || 0)
  if (!value) return 0
  return Math.max(1, (value / monthMax.value) * plotHeight)
}
const barY = bucket => {
  const value = (bucket.paid || 0) + (bucket.pending || 0)
  if (!value) return PLOT.bottom
  return PLOT.bottom - (value / monthMax.value) * plotHeight
}

const monthX = index => PLOT.left + ((PLOT.right - PLOT.left) / 12) * (index + 0.5)

const fundSeries = computed(() => store.funds
  .filter(fund => fund.id !== null)
  .map(fund => ({ id: fund.id, name: fund.name }))
  .slice(0, 4))

const trendData = computed(() => fundSeries.value.map(fund => {
  let cum = 0
  const points = Array.from({ length: 12 }, (_, index) => {
    const prefix = `${yearPrefix}${String(index + 1).padStart(2, '0')}`
    for (const item of store.items) {
      if (item.fund_id !== fund.id) continue
      if (!String(item.spent_on || '').startsWith(prefix)) continue
      if (item.status === '已退回') continue
      cum += Number(item.amount) || 0
    }
    return cum
  })
  return { ...fund, points }
}))

const trendRawMax = computed(() => Math.max(0, ...trendData.value.flatMap(fund => fund.points)))
const trendMax = computed(() => niceMax(trendRawMax.value))

const trendTicks = computed(() => {
  const max = trendMax.value
  return [max, max / 2, 0].map(value => ({
    value,
    label: short(value),
    y: PLOT.bottom - (value / max) * plotHeight
  }))
})

const trendLines = computed(() => trendData.value
  .filter(fund => fund.points.at(-1) > 0)
  .map((fund, index) => {
    const points = fund.points.map((value, i) => ({
      x: monthX(i),
      y: PLOT.bottom - (value / trendMax.value) * plotHeight
    }))
    return {
      name: fund.name,
      color: palette[index % palette.length],
      path: points.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
      last: points[points.length - 1]
    }
  }))

const barNote = row => {
  const parts = []
  if (row.pending) parts.push(`在途 ${money(row.pending)}`)
  if (row.paid) parts.push(`到账 ${money(row.paid)}`)
  if (row.returned) parts.push(`退回 ${money(row.returned)}`)
  return parts.join(' · ') || '—'
}

const addTag = async () => {
  const name = newTag.value.trim()
  if (!name) return
  error.value = ''
  try {
    await store.createTag({ name })
    newTag.value = ''
  } catch (err) {
    error.value = err.message || '添加失败'
  }
}

const startRename = async row => {
  editingId.value = row.id
  draftName.value = row.name
  await nextTick()
  const input = Array.isArray(renameRef.value) ? renameRef.value[0] : renameRef.value
  input?.focus()
  input?.select()
}

const cancelRename = () => {
  editingId.value = null
}

const saveRename = async row => {
  const name = draftName.value.trim()
  if (!name) return cancelRename()
  error.value = ''
  try {
    await store.updateTag(row.id, { name })
    editingId.value = null
  } catch (err) {
    error.value = err.message || '重命名失败'
  }
}

const removeTag = async row => {
  if (!window.confirm(`删除标签「${row.name}」？记录本身不会删，只是不再带这个标签。`)) return
  error.value = ''
  try {
    await store.removeTag(row.id)
  } catch (err) {
    error.value = err.message || '删除失败'
  }
}

onMounted(() => {
  store.load()
})
</script>

<style scoped>
.expense-tags-page {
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
.ex-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 16px 16px; }
.tags-title { display: flex; align-items: center; gap: 10px; }
.tags-back {
  width: 28px; height: 28px;
  display: grid; place-items: center;
  border: 1px solid var(--bm-border-default); border-radius: 7px;
  background: #fff; color: var(--bm-text-secondary);
  font-size: 11px; cursor: pointer;
}
.tags-back:hover { background: #f6f3ec; color: var(--bm-text-primary); }
.tags-scope { display: flex; gap: 2px; padding: 2px; border-radius: 7px; background: #f4f1ea; }
.tags-scope button {
  padding: 3px 10px; border: 0; border-radius: 5px;
  background: transparent; color: #9a9389;
  font: inherit; font-size: 11px; cursor: pointer;
}
.tags-scope button.on { background: #fff; color: #37352f; font-weight: 600; box-shadow: 0 1px 2px rgb(0 0 0 / .08); }

.tags-summary { display: flex; align-items: baseline; gap: 8px; margin: 2px 0 12px; color: #9a9389; font-size: 11.5px; }
.tags-summary b { color: #37352f; font-size: 13px; font-variant-numeric: tabular-nums; font-weight: 600; }
.tags-summary b.navy { color: #4f66a8; }
.tags-summary b.green { color: #5c7d5f; }
.tags-summary b.red { color: #a25743; }
.tags-sep { width: 1px; height: 11px; background: #e8e2d8; }
.tags-note { margin-left: 4px; color: #c9c1b4; font-size: 10px; }
.tags-legend { display: inline-flex; align-items: baseline; gap: 5px; }
.tags-legend i { width: 6px; height: 6px; border-radius: 2px; display: inline-block; }
.tags-legend i.pending { background: #4f66a8; }
.tags-legend i.paid { background: #a9bcd0; }
.tags-legend i.returned { background: #d9a493; }

.tags-charts { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
.tags-chart-card {
  padding: 12px 14px 10px;
  background: #fff;
  border: 1px solid #e8e2d8;
  border-radius: 12px;
  box-shadow: 0 1px 2px rgb(0 0 0 / .03);
}
.tags-chart-card header { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; }
.tags-chart-card h3 { margin: 0; font-size: 12px; font-weight: 600; }
.tags-chart-card header span { color: #b6afa5; font-size: 10px; }
.tags-chart { width: 100%; height: auto; display: block; }
.chart-grid { stroke: #f4f0e8; stroke-width: 1; }
.chart-label { fill: #b6afa5; font-size: 8.5px; }
.chart-bar { fill: #4f66a8; }
.chart-bar.is-pending { fill: #c3cee4; }
.chart-line { fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.tags-chart-empty { margin: 0; padding: 26px 0; color: #b6afa5; font-size: 11px; text-align: center; }
.tags-chart-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 6px; color: #9a9389; font-size: 9.5px; }
.tags-chart-legend span { display: inline-flex; align-items: center; gap: 4px; }
.tags-chart-legend i { width: 6px; height: 6px; border-radius: 2px; background: #4f66a8; }
.tags-chart-legend i.pending { background: #c3cee4; }

.tags-card { background: #fff; border: 1px solid #e8e2d8; border-radius: 12px; box-shadow: 0 1px 2px rgb(0 0 0 / .03); overflow: hidden; }
.tags-row {
  display: grid;
  grid-template-columns: 160px 70px 110px minmax(0, 1fr) 62px;
  align-items: center;
  gap: 14px;
  padding: 0 18px;
  height: 48px;
  border-bottom: 1px solid #f2eee7;
}
.tags-row:last-of-type { border-bottom: 0; }
.tags-head-row { height: 34px; background: #fbfaf7; border-bottom: 1px solid #e8e2d8; color: #9a9389; font-size: 10px; letter-spacing: .07em; }
.tags-name { display: flex; align-items: center; gap: 8px; min-width: 0; }
.tags-name b { font-size: 12.5px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tags-dot { width: 6px; height: 6px; border-radius: 50%; background: #4f66a8; flex: none; }
.tags-dot.none { background: transparent; border: 1px solid #cfc7ba; }
.tags-count { color: #9a9389; font-size: 11.5px; font-variant-numeric: tabular-nums; }
.tags-amount { font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }
.tags-bar-wrap { display: flex; align-items: center; gap: 10px; min-width: 0; }
.tags-bar { display: flex; flex: 1; min-width: 60px; max-width: 180px; height: 5px; border-radius: 3px; background: #f0ece4; overflow: hidden; }
.tags-bar i { display: block; height: 100%; }
.tags-bar i.pending { background: #4f66a8; }
.tags-bar i.paid { background: #a9bcd0; }
.tags-bar i.returned { background: #d9a493; }
.tags-bar-note { color: #b6afa5; font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tags-actions { display: flex; justify-content: flex-end; gap: 4px; }
.tags-mini {
  width: 24px; height: 24px;
  display: grid; place-items: center;
  border: 1px solid #e8e2d8; border-radius: 6px;
  background: #fff; color: #b6afa5;
  font: inherit; font-size: 9.5px; cursor: pointer;
}
.tags-mini:hover { background: #f6f3ec; color: #37352f; }
.tags-mini.is-primary { width: auto; padding: 0 9px; color: #4f66a8; border-color: #cfd6e6; }
.tags-mini.is-danger:hover { background: #f8ebe8; border-color: #f0d9d2; color: #a25743; }

.tags-input {
  width: 100%; padding: 5px 8px;
  border: 1px solid #4f66a8; border-radius: 6px;
  font: inherit; font-size: 12px;
}
.tags-input:focus { outline: 2px solid rgba(79, 102, 168, .2); }
.tags-input-wide { flex: 1; max-width: 260px; border-color: #e8e2d8; }
.tags-input-wide:focus { border-color: #4f66a8; }

.tags-add { display: flex; gap: 8px; align-items: center; padding: 12px 18px; border-top: 1px solid #f1ede6; background: #fbfaf7; }
.tags-add-btn {
  padding: 6px 12px;
  border: 1px solid #4f66a8; border-radius: 7px;
  background: #4f66a8; color: #fff;
  font: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer;
}
.tags-add-btn:disabled { opacity: .5; cursor: default; }
.tags-empty { margin: 0; padding: 24px 18px; color: #b6afa5; font-size: 11.5px; text-align: center; }
.tags-error { margin: 10px 0 0; color: #a25743; font-size: 11px; }
</style>
