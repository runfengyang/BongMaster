<template>
  <div class="fade-in bm-page dashboard-page">
    <!-- Page Header -->
    <div class="bm-page-header">
      <h1>项目仪表板</h1>
    </div>

    <div class="bm-section">
      <WorkClockCard @open-records="openWorkRecords" @open-settings="openWorkSettings" />
    </div>

    <div class="bm-stat-grid">
      <div v-for="metric in metricCards" :key="metric.label" class="bm-stat-card" :class="metric.tone" @mouseenter="playStatMotion">
        <div class="bm-stat-content">
          <div>
            <div class="bm-stat-value">{{ metric.value }}</div>
            <div class="bm-stat-label">{{ metric.label }}</div>
            <small class="bm-stat-hint">{{ metric.hint }}</small>
          </div>
          <div class="bm-stat-icon" :data-stat="metric.glyph"><StatGlyph :name="metric.glyph" /></div>
        </div>
      </div>
    </div>

    <!-- Charts Section -->
    <div class="bm-section">
      <div class="bm-grid bm-grid-2">
        <!-- Active Projects Ranking -->
        <div class="bm-card active-projects-card">          <div class="bm-card-header">
            <h3>最近活跃项目</h3>
            <span class="active-range">近 7 天</span>
          </div>
          <div class="bm-card-body">
            <div v-if="activeProjectsRank.length === 0" class="bm-empty">
              <i class="fas fa-chart-bar bm-empty-icon"></i>
              <p>近7天暂无项目活动</p>
            </div>
            <div v-else class="bm-rank-list">
              <div
                v-for="(proj, index) in activeProjectsRank"
                :key="proj.id"
                class="bm-rank-item"
              >
                <span class="bm-rank-number">{{ index + 1 }}</span>
                <router-link :to="`/projects/${proj.id}`" class="bm-rank-name">
                  {{ proj.name }}
                </router-link>
                <span v-if="proj.recentCompletions > 0" class="bm-rank-badge">
                  +{{ proj.recentCompletions }}
                </span>
                <div class="bm-progress-bar">
                  <div
                    class="bm-progress-fill"
                    :style="{ width: `${proj.progress}%` }"
                  ></div>
                </div>
                <div class="bm-rank-meta">
                  <template v-if="proj.taskTotal > 0">{{ proj.taskCompleted }}/{{ proj.taskTotal }}</template>
                  <template v-else>每日 {{ proj.dailyCompleted }}/{{ proj.dailyTotal }}</template>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Column: Heatmap -->
        <div>
          <div class="bm-card">
            <div class="bm-card-body">
              <Heatmap :data="analyticsStore.heatmapData" :days="180" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="bm-section">
      <div class="bm-card expense-summary-card">
        <div class="bm-card-header">
          <h3>报销事项</h3>
          <router-link to="/expenses" class="expense-link">查看台账 →</router-link>
        </div>
        <div class="bm-card-body expense-summary-body">
          <div class="expense-metric">
            <span class="expense-label">待处理</span>
            <strong class="expense-value">{{ money(expenseSummary.inFlight) }}</strong>
            <small class="expense-hint">{{ expenseSummary.pendingCount + expenseSummary.reviewingCount }} 笔 · 待凭证 / 审批中</small>
          </div>
          <div class="expense-metric">
            <span class="expense-label">本月已到账</span>
            <strong class="expense-value">{{ money(expenseSummary.paidThisMonth) }}</strong>
            <small class="expense-hint">{{ expenseSummary.paidCount }} 笔</small>
          </div>
          <div class="expense-metric">
            <span class="expense-label">缺凭证</span>
            <strong class="expense-value">{{ expenseSummary.missingReceipt }}</strong>
            <small class="expense-hint">笔待补</small>
          </div>
          <div class="expense-metric">
            <span class="expense-label">台账总额</span>
            <strong class="expense-value">{{ money(expenseSummary.total) }}</strong>
            <small class="expense-hint">{{ expenseSummary.count }} 笔</small>
          </div>
        </div>
      </div>
    </div>

    <WorkAttendanceDrawer :show="workDrawerVisible" :open-settings="workDrawerSettings" @close="closeWorkDrawer" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useProjectStore } from '@stores/project-store'
import { useTaskStore } from '@stores/task-store'
import { useAnalyticsStore } from '@stores/analytics-store'
import { useExpenseStore } from '@stores/expense-store'
import Heatmap from '@components/charts/Heatmap.vue'
import WorkClockCard from '@components/work/WorkClockCard.vue'
import WorkAttendanceDrawer from '@components/work/WorkAttendanceDrawer.vue'
import StatGlyph from '@components/StatGlyph.vue'
import { getDashboardAnalytics } from '@utils/dashboard-analytics.js'
import { format, parseISO, subDays } from 'date-fns'

const projectStore = useProjectStore()
const taskStore = useTaskStore()
const analyticsStore = useAnalyticsStore()
const expenseStore = useExpenseStore()
const expenseSummary = computed(() => expenseStore.summary)
const money = value => `¥${Math.round(Number(value) || 0).toLocaleString('zh-CN')}`
const workDrawerVisible = ref(false)
const workDrawerSettings = ref(false)
const openWorkRecords = () => { workDrawerSettings.value = false; workDrawerVisible.value = true }
const openWorkSettings = () => { workDrawerSettings.value = true; workDrawerVisible.value = true }
const closeWorkDrawer = () => { workDrawerVisible.value = false; workDrawerSettings.value = false }

const dashboardAnalytics = computed(() => getDashboardAnalytics(
  taskStore.tasks,
  projectStore.projects,
  analyticsStore.completionTrend,
  format(new Date(), 'yyyy-MM-dd')
))
const metricCards = computed(() => {
  const metrics = dashboardAnalytics.value.metrics
  return [
    { label: '活跃项目', value: metrics.activeProjects, hint: '未开始 / 进行中', glyph: 'projects', tone: '' },
    { label: '活跃任务', value: metrics.activeTasks, hint: '活跃项目内未完成', glyph: 'tasks', tone: 'success' },
    { label: '逾期任务', value: metrics.overdueTasks, hint: '截止日早于今天', glyph: 'overdue', tone: 'danger' },
    { label: '今日截止', value: metrics.dueToday, hint: '截止日等于今天', glyph: 'duetoday', tone: 'warning' },
    { label: '本周完成', value: metrics.weekCompleted, hint: '周一至今', glyph: 'week', tone: 'success' },
    { label: '30天完成', value: metrics.totalCompleted, hint: '项目任务完成记录', glyph: 'month', tone: 'info' }
  ]
})

const playStatMotion = event => {
  const icon = event.currentTarget.querySelector('.bm-stat-icon')
  if (!icon) return
  const last = Number(icon.dataset.motion || 0)
  let motion = 1 + Math.floor(Math.random() * 3)
  if (motion === last) motion = (motion % 3) + 1
  icon.removeAttribute('data-motion')
  void icon.offsetWidth
  icon.dataset.motion = String(motion)
}

// Active projects ranking
const ACTIVE_PROJECT_STATUSES = ['未开始', '进行中']

const activeProjectsRank = computed(() => {
  const sevenDaysAgo = subDays(new Date(), 7)
  const stats = {}

  const ensure = (pid, name) => {
    if (!stats[pid]) {
      stats[pid] = {
        id: pid,
        name,
        taskTotal: 0,
        taskCompleted: 0,
        dailyTotal: 0,
        dailyCompleted: 0,
        recentCompletions: 0,
        lastActivity: null
      }
    }
    return stats[pid]
  }

  const touch = (entry, isoString) => {
    if (!isoString) return
    try {
      const at = parseISO(isoString)
      if (!entry.lastActivity || at > entry.lastActivity) entry.lastActivity = at
    } catch {}
  }

  // 项目任务
  for (const task of taskStore.tasks) {
    const pid = task.project_id
    const project = projectStore.projects.find(p => p.id === pid)
    if (!project || !ACTIVE_PROJECT_STATUSES.includes(project.status)) continue
    const entry = ensure(pid, project.name)
    entry.taskTotal++
    if (task.status === '已完成') {
      entry.taskCompleted++
      try {
        const updated = parseISO(task.updated_at)
        if (updated >= sevenDaysAgo) entry.recentCompletions++
      } catch {}
    }
    touch(entry, task.updated_at)
  }

  // 关联每日任务：完成/总数并入进度，近7日完成合并，更新时间参与活跃排序
  for (const project of projectStore.projects) {
    if (!ACTIVE_PROJECT_STATUSES.includes(project.status)) continue
    const dailyTotal = Number(project.daily_task_count) || 0
    if (dailyTotal === 0 && !stats[project.id]) continue
    const entry = ensure(project.id, project.name)
    entry.dailyTotal += dailyTotal
    entry.dailyCompleted += Number(project.daily_completed_count) || 0
    entry.recentCompletions += Number(project.daily_recent_completed_count) || 0
    touch(entry, project.daily_last_updated_at)
    touch(entry, project.updated_at)
  }

  return Object.values(stats)
    .filter(p => p.taskTotal + p.dailyTotal > 0)
    .map(p => ({
      ...p,
      progress: p.taskTotal > 0
        ? Math.round((p.taskCompleted / p.taskTotal) * 100)
        : Math.round((p.dailyCompleted / p.dailyTotal) * 100)
    }))
    .sort((a, b) => {
      if (b.recentCompletions !== a.recentCompletions) return b.recentCompletions - a.recentCompletions
      const at = a.lastActivity ? a.lastActivity.getTime() : 0
      const bt = b.lastActivity ? b.lastActivity.getTime() : 0
      return bt - at
    })
    .slice(0, 5)
})

onMounted(async () => {
  await Promise.all([
    projectStore.fetchProjects(),
    taskStore.fetchAllTasks(),
    analyticsStore.fetchAllStats(),
    expenseStore.load()
  ])
})
</script>

<style scoped>
@import '../styles/bongmaster.css';

/* Stat Cards */
.bm-stat-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: var(--bm-space-lg);
  margin-bottom: var(--bm-space-2xl);
}

@media (max-width: 1100px) {
  .bm-stat-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (max-width: 560px) {
  .bm-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.bm-stat-card {
  position: relative;
  overflow: hidden;
  background: var(--bm-bg-card);
  border: 1px solid var(--bm-border-default);
  border-radius: var(--bm-radius-md);
  padding: var(--bm-space-lg);
  transition: all var(--bm-transition-fast);
}

.bm-stat-card:hover {
  background: var(--bm-bg-hover);
  box-shadow: 3px 3px 0 rgba(55, 53, 47, 0.08);
  animation: dashboardCardHop 360ms steps(4, end);
  transform: translate(-1px, -2px);
}

.bm-stat-card::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(rgba(46, 170, 220, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(46, 170, 220, 0.032) 1px, transparent 1px);
  background-size: 8px 8px;
  opacity: 0.42;
}

.bm-stat-card.success::before {
  background:
    linear-gradient(rgba(15, 123, 108, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(15, 123, 108, 0.035) 1px, transparent 1px);
  background-size: 8px 8px;
}

.bm-stat-card.info::before {
  background:
    linear-gradient(rgba(245, 197, 24, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(46, 170, 220, 0.032) 1px, transparent 1px);
  background-size: 8px 8px;
}

.bm-stat-content {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.bm-stat-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--bm-text-primary);
  line-height: 1.2;
  margin-bottom: var(--bm-space-xs);
}

.bm-stat-label {
  font-size: 0.875rem;
  color: var(--bm-text-secondary);
  font-weight: 500;
}

.bm-stat-hint {
  display: block;
  margin-top: 3px;
  color: var(--bm-text-muted);
  font-size: 0.6875rem;
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bm-stat-icon {
  position: relative;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bm-bg-hover);
  border-radius: var(--bm-radius-md);
  color: var(--bm-text-primary);
  --stat-accent: var(--bm-accent-blue);
  --stat-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
}

.bm-stat-card.success .bm-stat-icon {
  --stat-accent: var(--bm-accent-teal);
}

.bm-stat-card.info .bm-stat-icon {
  --stat-accent: var(--bm-accent-blue);
}

.bm-stat-card.danger .bm-stat-icon {
  --stat-accent: var(--bm-accent-red);
}

/* 六枚图标各三版 hover 动效，卡片 mouseenter 时随机抽一版 */
@media (prefers-reduced-motion: no-preference) {
  .bm-stat-icon[data-stat="projects"][data-motion="1"] :deep(.ic-tab) { animation: statTab 440ms var(--stat-spring); }
.bm-stat-icon[data-stat="projects"][data-motion="2"] :deep(.bm-stat-glyph) { animation: statTilt 460ms var(--stat-spring); }
.bm-stat-icon[data-stat="projects"][data-motion="3"] :deep(.bm-stat-glyph) { animation: statHop 440ms var(--stat-spring); }

.bm-stat-icon[data-stat="tasks"][data-motion="1"] :deep(.ic-check) { animation: statDraw 460ms ease-out; }
.bm-stat-icon[data-stat="tasks"][data-motion="2"] :deep(.bm-stat-glyph) { animation: statHop 420ms var(--stat-spring); }
.bm-stat-icon[data-stat="tasks"][data-motion="3"] :deep(.bm-stat-glyph) { animation: statTilt 460ms var(--stat-spring); }
.bm-stat-icon[data-stat="tasks"][data-motion="3"] :deep(.ic-clip) { animation: statClipLift 460ms var(--stat-spring); }

.bm-stat-icon[data-stat="overdue"][data-motion="1"] :deep(.ic-hands) { animation: statSweep 540ms var(--stat-spring); }
.bm-stat-icon[data-stat="overdue"][data-motion="2"] :deep(.bm-stat-glyph) { animation: statShake 480ms ease-out; }
.bm-stat-icon[data-stat="overdue"][data-motion="3"] :deep(.ic-dot) { animation: statAlert 500ms var(--stat-spring); }

.bm-stat-icon[data-stat="duetoday"][data-motion="1"] :deep(.ic-cell) { animation: statStamp 460ms var(--stat-spring); }
.bm-stat-icon[data-stat="duetoday"][data-motion="2"] :deep(.bm-stat-glyph) { animation: statTilt 460ms var(--stat-spring); }
.bm-stat-icon[data-stat="duetoday"][data-motion="3"] :deep(.ic-rings) { animation: statRings 440ms var(--stat-spring); }
.bm-stat-icon[data-stat="duetoday"][data-motion="3"] :deep(.ic-cell) { animation: statStamp 460ms 70ms var(--stat-spring); }

.bm-stat-icon[data-stat="week"][data-motion="1"] :deep(.ic-line) { animation: statDraw 520ms ease-out; }
.bm-stat-icon[data-stat="week"][data-motion="1"] :deep(.ic-dot) { animation: statDotPop 420ms 200ms var(--stat-spring); }
.bm-stat-icon[data-stat="week"][data-motion="2"] :deep(.ic-chart) { animation: statLift 480ms var(--stat-spring); }
.bm-stat-icon[data-stat="week"][data-motion="2"] :deep(.ic-dot) { animation: statDotUp 480ms var(--stat-spring); }
.bm-stat-icon[data-stat="week"][data-motion="3"] :deep(.ic-dot) { animation: statDotPop 420ms var(--stat-spring); }
.bm-stat-icon[data-stat="week"][data-motion="3"] :deep(.ic-ring) { animation: statRing 560ms ease-out; }

  .bm-stat-icon[data-stat="month"][data-motion="1"] :deep(.ic-check) { animation: statDraw 460ms ease-out; }
  .bm-stat-icon[data-stat="month"][data-motion="2"] :deep(.bm-stat-glyph) { animation: statBadgeStamp 520ms var(--stat-spring); }
  .bm-stat-icon[data-stat="month"][data-motion="3"] :deep(.bm-stat-glyph) { animation: statJelly 520ms var(--stat-spring); }
}

@keyframes statTab {
  0%, 100% { transform: translateY(0) scale(1); }
  42% { transform: translateY(-1.8px) scale(1.14, 1.06); }
  72% { transform: translateY(0.3px) scale(0.98, 1); }
}
@keyframes statDraw { from { stroke-dashoffset: 1; } }
@keyframes statSweep {
  0%, 100% { transform: rotate(0deg); }
  55% { transform: rotate(38deg); }
}
@keyframes statAlert {
  0%, 100% { transform: scale(1); }
  34% { transform: scale(1.7); }
  58% { transform: scale(0.88); }
  78% { transform: scale(1.18); }
}
@keyframes statStamp {
  0%, 100% { transform: scale(1); }
  38% { transform: scale(1.42); }
  64% { transform: scale(0.94); }
  82% { transform: scale(1.06); }
}
@keyframes statRings {
  0%, 100% { transform: translateY(0); }
  40% { transform: translateY(-1.6px); }
  68% { transform: translateY(0.4px); }
}
@keyframes statLift {
  0%, 100% { transform: translateY(0); }
  45% { transform: translateY(-1.4px); }
}
@keyframes statDotUp {
  0%, 100% { transform: translateY(0); }
  45% { transform: translateY(-2px); }
}
@keyframes statDotPop {
  0%, 100% { transform: scale(1); }
  40% { transform: scale(1.5); }
  66% { transform: scale(0.92); }
  84% { transform: scale(1.1); }
}
@keyframes statRing {
  0% { opacity: 0.75; transform: scale(1); }
  100% { opacity: 0; transform: scale(2.4); }
}
@keyframes statClipLift {
  0%, 100% { transform: translateY(0); }
  40% { transform: translateY(-1.2px); }
}
@keyframes statTilt {
  0%, 100% { transform: rotate(0deg); }
  38% { transform: rotate(-7deg); }
  70% { transform: rotate(2.4deg); }
}
@keyframes statHop {
  0%, 100% { transform: translateY(0) scale(1); }
  35% { transform: translateY(-2.2px) scale(1.04, 0.96); }
  66% { transform: translateY(0.6px) scale(0.98, 1.02); }
}
@keyframes statShake {
  0%, 100% { transform: translateX(0); }
  16% { transform: translateX(-1.4px) rotate(-2deg); }
  34% { transform: translateX(1.4px) rotate(2deg); }
  50% { transform: translateX(-1.1px) rotate(-1.5deg); }
  66% { transform: translateX(0.9px) rotate(1deg); }
  82% { transform: translateX(-0.4px); }
}
@keyframes statJelly {
  0%, 100% { transform: scale(1, 1); }
  30% { transform: scale(1.16, 0.86); }
  55% { transform: scale(0.92, 1.08); }
  78% { transform: scale(1.04, 0.98); }
}
@keyframes statBadgeStamp {
  0%, 100% { transform: rotate(0deg) scale(1); }
  40% { transform: rotate(-9deg) scale(1.12); }
  70% { transform: rotate(2deg) scale(0.97); }
}

@media (prefers-reduced-motion: reduce) {
  .bm-stat-card:hover { animation: none; transform: none; }
}

/* Rank List */
.active-projects-card {
  border-color: #e5e5ea;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.03);
}

.active-projects-card .bm-card-header {
  border-bottom: 0;
  padding: 12px 16px 0;
}

.active-projects-card .bm-card-body {
  padding: 4px 16px 8px;
}

.active-projects-card .bm-empty {
  padding: 16px 12px;
}

.active-projects-card .bm-empty::before {
  display: none;
}

.active-projects-card .bm-empty-icon {
  font-size: 20px;
  margin-bottom: 6px;
}

.active-projects-card .bm-empty p {
  font-size: 12px;
}

.active-projects-card .bm-card-header h3 {
  font-size: 15px;
  font-weight: 600;
}

.active-range {
  color: #9a9389;
  font-size: 10.5px;
}

.bm-rank-list {
  display: flex;
  flex-direction: column;
}

.bm-rank-item {
  position: relative;
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto 72px auto;
  align-items: center;
  gap: 8px;
  padding: 5px 2px;
  border-bottom: 1px solid #f2eee7;
}

.bm-rank-item:last-child {
  border-bottom: none;
}

.bm-rank-item::after {
  content: none;
}

.bm-rank-number {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  display: grid;
  place-items: center;
  background: #f4f1ea;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 600;
  color: #6f6a62;
}

.bm-rank-item:first-child .bm-rank-number {
  background: #eef1f6;
  color: #5e7094;
}

.bm-rank-name {
  font-size: 12.5px;
  font-weight: 600;
  color: #2d2822;
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bm-rank-name:hover {
  color: #5e7094;
}

.bm-rank-badge {
  font-size: 9.5px;
  font-weight: 600;
  background: rgba(94, 112, 148, 0.10);
  color: #5e7094;
  padding: 0 4px;
  border-radius: 5px;
}

.bm-progress-bar {
  width: 72px;
  height: 3px;
  background: #f1ede6;
  border-radius: 999px;
  overflow: hidden;
}

.bm-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #93a3bd, #6d82a8);
  border-radius: 999px;
  transition: width 0.3s ease;
  animation: none;
}

.bm-rank-meta {
  font-size: 10.5px;
  color: #9a9389;
  flex-shrink: 0;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

/* Expense summary */
.expense-summary-card .bm-card-header {
  padding-bottom: 10px;
}

.expense-link {
  color: #4f66a8;
  font-size: 11.5px;
  text-decoration: none;
}

.expense-link:hover { text-decoration: underline; }

.expense-summary-body {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding-top: 10px;
}

.expense-metric {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 2px 18px;
  border-left: 1px solid #f1ede6;
}

.expense-metric:first-child { border-left: 0; padding-left: 0; }
.expense-label { color: #9a9389; font-size: 11px; }

.expense-value {
  color: #2d2822;
  font-size: 20px;
  font-weight: 650;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.expense-hint {
  color: #b3aca2;
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 900px) {
  .expense-summary-body { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 12px; }
  .expense-metric:nth-child(3) { border-left: 0; padding-left: 0; }
}

/* Efficiency Cards */
.bm-efficiency-card {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: var(--bm-space-md);
  padding: var(--bm-space-md);
  background: var(--bm-bg-card);
  border: 1px solid var(--bm-border-default);
  border-radius: var(--bm-radius-md);
  transition: all var(--bm-transition-fast);
}

.bm-efficiency-card:hover {
  background: var(--bm-bg-hover);
  transform: translateY(-1px);
}

.bm-efficiency-card::after {
  content: '';
  position: absolute;
  inset: auto 12px 8px 12px;
  height: 2px;
  pointer-events: none;
  background:
    repeating-linear-gradient(
      90deg,
      color-mix(in srgb, var(--bm-accent-blue) 36%, transparent) 0 7px,
      transparent 7px 11px
    );
  opacity: 0.28;
}

.bm-efficiency-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bm-bg-hover);
  border-radius: var(--bm-radius-sm);
  font-size: 1rem;
  color: var(--bm-accent-blue);
  flex-shrink: 0;
}

.bm-efficiency-icon.accent {
  background: var(--bm-bg-hover);
  color: var(--bm-accent-orange);
}

.bm-efficiency-content {
  flex: 1;
  min-width: 0;
}

.bm-efficiency-content h6 {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--bm-text-muted);
  margin: 0 0 var(--bm-space-xs) 0;
  text-transform: none;
  letter-spacing: 0;
}

.bm-efficiency-value {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--bm-text-primary);
}

.dashboard-analytics-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(300px, 1fr);
  gap: var(--bm-space-lg);
}

.trend-card { grid-row: span 2; }
.priority-distribution { display: grid; gap: 16px; min-height: 96px; align-content: center; }
.priority-row { display: grid; grid-template-columns: 64px 1fr 24px; align-items: center; gap: 10px; font-size: 12px; }
.priority-label { color: var(--bm-text-secondary); }
.priority-track { height: 8px; overflow: hidden; border-radius: 4px; background: var(--bm-bg-hover); }
.priority-fill { height: 100%; border-radius: inherit; transition: width 200ms ease; }
.priority-fill.priority-高 { background: var(--bm-accent-red); }
.priority-fill.priority-中 { background: var(--bm-accent-orange); }
.priority-fill.priority-低 { background: var(--bm-accent-teal); }
.priority-row strong { text-align: right; font-variant-numeric: tabular-nums; }
.priority-empty { color: var(--bm-text-muted); text-align: center; padding: 24px 0; }
.chart-data-details { margin-top: 12px; color: var(--bm-text-secondary); font-size: 12px; }
.chart-data-details table { width: 100%; margin-top: 8px; border-collapse: collapse; }
.chart-data-details th, .chart-data-details td { padding: 5px; border-bottom: 1px solid var(--bm-border-subtle); text-align: left; }

/* Section spacing */
.bm-section {
  margin-bottom: var(--bm-space-2xl);
}

@keyframes dashboardCardHop {
  0% { transform: translate(0, 0); }
  35% { transform: translate(-1px, -4px); }
  70% { transform: translate(-1px, -2px); }
  100% { transform: translate(-1px, -2px); }
}

@keyframes dashboardLineSweep {
  0% { transform: translateX(-8px); }
  100% { transform: translateX(12px); }
}

@keyframes dashboardProgressMarch {
  0% { background-position: 0 0; }
  100% { background-position: 24px 0; }
}

@media (max-width: 1000px) {
  .dashboard-analytics-grid { grid-template-columns: 1fr; }
  .trend-card { grid-row: auto; }
}

@media (prefers-reduced-motion: reduce) {
  .priority-fill { transition: none; }
}
</style>
