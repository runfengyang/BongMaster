<template>
  <div class="expenses-page">
    <div class="page">
      <div class="summary-row">
        <div class="summary-grid">
        <div class="sum-card" data-tone="pending">
          <div class="sum-head">待报销 <span class="pill">{{ summary.pendingCount || 0 }} 笔</span></div>
          <div class="sum-value"><span class="cur">¥</span><RollingText :text="money(summary.pending)" /></div>
          <div class="sum-hint">待凭证 + 待提交 · 在途合计 ¥{{ money(summary.inFlight) }}</div>
        </div>
        <div class="sum-card" data-tone="reviewing">
          <div class="sum-head">审批中 <span class="pill">{{ summary.reviewingCount || 0 }} 笔</span></div>
          <div class="sum-value"><span class="cur">¥</span><RollingText :text="money(summary.reviewing)" /></div>
          <div class="sum-hint">已提交财务，等待打款</div>
        </div>
        <div class="sum-card" data-tone="paid">
          <div class="sum-head">本月到账 <span class="pill">{{ summary.paidCount || 0 }} 笔</span></div>
          <div class="sum-value"><span class="cur">¥</span><RollingText :text="money(summary.paidThisMonth)" /></div>
          <div class="sum-hint">{{ monthNumber }} 月已到账金额</div>
        </div>
        <div class="sum-card" data-tone="returned">
          <div class="sum-head">被退回 <span class="pill">{{ summary.returnedCount || 0 }} 笔</span></div>
          <div class="sum-value"><span class="cur">¥</span><RollingText :text="money(summary.returned)" /></div>
          <div class="sum-hint">等待补正后重新提交</div>
        </div>
        </div>

        <div class="summary-actions">
          <div
            class="sek"
            :data-open="seekOpen ? 'true' : 'false'"
            :data-press="seekPress ? 'true' : 'false'"
            :data-busy="seekBusy ? 'true' : 'false'"
            :style="{ '--w': seekW.toFixed(2) + 'px', '--say': seekSay, '--lx': seekLean.x.toFixed(2) + 'px', '--ly': seekLean.y.toFixed(2) + 'px' }"
          >
            <div class="sek-skin">
              <svg class="sek-lens" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.6" cy="7.6" r="5.4"/><path d="M11.6 11.6 15.4 15.4"/></svg>
              <input
                ref="searchInputRef"
                v-model="searchQuery"
                class="sek-field"
                type="text"
                placeholder="搜索事项、经费、标签…"
                aria-label="搜索报销"
                :tabindex="seekOpen ? 0 : -1"
                autocomplete="off"
                @input="onSeekInput"
                @blur="onSeekBlur"
                @keydown.esc.prevent="closeSeek(true)"
              >
              <button v-if="!seekOpen" class="sek-hit" type="button" aria-label="打开搜索" @click="openSeek"></button>
            </div>
          </div>

          <div
            ref="createRef"
            class="crt-stage"
            :data-open="createOpen ? 'true' : undefined"
            :data-sink="createSink ? 'true' : undefined"
            :style="{ '--stage-w': createPillW + 'px' }"
          >
            <div class="crt-blobs" aria-hidden="true">
              <div class="crt-body" :style="{ '--w': createW + 'px', '--h': createH + 'px', '--r': createR + 'px' }"></div>
            </div>
            <button class="crt-pill" type="button" title="记一笔" aria-label="记一笔" :aria-expanded="createOpen" @click="pressCreate">
              <span class="crt-glyph" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>
              <span class="crt-say"><span ref="createLabelRef">记一笔</span></span>
            </button>
            <div class="crt-panel">
              <ul class="crt-menu">
                <li v-for="(item, idx) in createItems" :key="item.key" class="crt-item" :style="{ transitionDelay: createOpen ? (30 + idx * 22) + 'ms' : '0ms' }">
                  <button type="button" @click="createAction(item.key)">
                    <span v-html="item.icon" class="crt-icon-wrap" aria-hidden="true"></span>{{ item.label }}
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div class="workspace">
        <aside class="card rail">
          <div class="rail-head"><b>经费来源</b><span>· 按项目筛选</span></div>
          <div class="rail-overview">
            <div class="ov-grid">
              <span class="ov-k">在途</span><span class="ov-k right">本月到账</span>
              <span class="ov-v">¥{{ money0(summary.inFlight) }}</span>
              <span class="ov-v right">¥{{ money0(summary.paidThisMonth) }}</span>
            </div>
            <span class="ov-bar">
              <i class="paid" :style="{ width: railPaidPct + '%' }"></i>
              <i class="pending" :style="{ width: railPendPct + '%' }"></i>
            </span>
            <div class="ov-note">
              <span>{{ budgetTotal > 0 ? '预算 ¥' + money0(budgetTotal) : '未设预算' }}</span>
              <b>{{ budgetTotal > 0 ? Math.min(100, (usedTotal / budgetTotal) * 100).toFixed(0) + '%' : '—' }}</b>
            </div>
          </div>
          <div class="rail-divider"></div>
          <div class="fund-list-rail">
            <button type="button" class="fund-total" :class="{ on: activeFund === 'all' }" @click="selectFund('all')">
              <span class="fi-l1"><span class="fi-nm">全部经费</span><span class="fi-n">{{ store.items.length }}</span></span>
              <span class="fi-l2"><span class="fi-remain">在途 ¥{{ money0(summary.inFlight) }}</span><span class="fi-of">共 {{ store.items.length }} 笔</span></span>
            </button>
            <button
              v-for="fund in railFunds"
              :key="fundKey(fund)"
              type="button"
              class="fund-item"
              :class="{ on: isActiveFund(fund) }"
              :title="fund.end_date ? `${fund.start_date || '—'} → ${fund.end_date}` : ''"
              @click="selectFund(fundKey(fund))"
              @contextmenu.prevent="openFundMenu($event, fund)"
            >
              <span class="fi-l1">
                <span class="fi-nm">{{ fund.name }}</span>
                <span v-if="fund.budget" class="fi-pct" :class="{ over: fund.used > fund.budget }">{{ Math.round((fund.used / fund.budget) * 100) }}%</span>
                <span v-else class="fi-pct">{{ fund.count }} 笔</span>
              </span>
              <span v-if="fund.budget" class="fi-l2">
                <span class="fi-remain" :class="{ over: fund.used > fund.budget }">
                  {{ fund.used > fund.budget ? '超 ' + money0(fund.used - fund.budget) : '剩 ' + money0(Math.max(0, fund.budget - fund.used)) }}
                </span>
                <span class="fi-of">/ {{ money0(fund.budget) }}</span>
              </span>
              <span v-else class="fi-l2">
                <span class="fi-remain">¥{{ money0(fund.used) }}</span>
                <span class="fi-of">累计 · 未设总额</span>
              </span>
              <span v-if="fund.budget" class="fi-bar" :class="{ over: fund.used > fund.budget }">
                <i class="paid" :style="{ width: pctOf(fund.paid, fund.budget) }"></i>
                <i class="pending" :style="{ width: pctOf(fund.pending, fund.budget, 100 - parseFloat(pctOf(fund.paid, fund.budget))) }"></i>
              </span>
            </button>
          </div>
          <button v-if="closedCount" type="button" class="rail-closed" @click="goFunds">
            已结题 <span>{{ closedCount }}</span><span style="margin-left:auto">→</span>
          </button>
          <div class="rail-actions">
            <button type="button" @click="openFundDialog(null)">管理经费</button>
            <button type="button" @click="resetFilters">重置筛选</button>
          </div>
        </aside>

        <main class="main-col">
          <div class="chart-card" id="chart-card" :data-scrub="chartAt !== null ? '' : undefined">
            <div class="chart-head">
              <div>
                <div class="chart-title">近 52 周报销走势</div>
                <div class="chart-sub">按状态堆叠 · 近 52 周 · 悬停查看明细</div>
              </div>
              <div class="chart-fig">
                <span class="num"><template v-for="(ch, i) in [...chartHeadline]" :key="chartGen + '-' + i"><span :style="chartGen > 0 ? { display: 'inline-block', animation: `chartPop .34s cubic-bezier(.34,1.45,.64,1) ${i * 22}ms both` } : null">{{ ch }}</span></template></span>
                <span class="unit">{{ chartMode === 'amount' ? '元 · 合计' : '笔 · 合计' }}</span>
              </div>
              <div ref="chartSegRef" class="chart-seg" role="tablist">
                <span class="seg-thumb" :style="chartThumbStyle" aria-hidden="true"></span>
                <button type="button" :class="{ on: chartMode === 'amount' }" @click="setChartMode('amount')">金额</button>
                <button type="button" :class="{ on: chartMode === 'count' }" @click="setChartMode('count')">笔数</button>
              </div>
            </div>
            <div
              ref="chartPlotRef"
              class="stb-plot2"
              @pointerdown="onChartDown"
              @pointermove="onChartMove"
              @pointerup="onChartUp"
              @pointercancel="chartAt = null; chartWas = null"
              @pointerleave="onChartLeave"
            >
              <span class="stb-base2"></span>
              <div
                v-for="(col, i) in chartLayout.cols"
                :key="i"
                class="stb-col2"
                :data-on="chartAt === i ? '' : undefined"
                :style="{ left: col.left.toFixed(2) + 'px', width: col.width.toFixed(2) + 'px' }"
              >
                <span
                  v-for="(seg, k) in col.segs"
                  :key="k"
                  v-show="seg.h > 0"
                  class="stb-bar2"
                  :style="{
                    '--c': chartShades[k],
                    '--i': i,
                    bottom: (chartMounted ? seg.bottom : 0) + 'px',
                    height: (chartMounted ? seg.h : 0) + 'px'
                  }"
                ></span>
              </div>
              <span
                class="stb-ring2"
                :style="{
                  width: (chartLayout.bw + 8).toFixed(2) + 'px',
                  height: (chartLayout.PLOT_H + 8) + 'px',
                  transform: `translate(${chartRing.x.toFixed(2)}px, -4px)`
                }"
              ></span>
              <div class="stb-tip2" :style="{ transform: `translate(${chartTipX.x.toFixed(2)}px, -8px)` }">
                <template v-if="chartAt !== null">
                  <div class="th">
                    <span>{{ chartData[chartAt].label }}</span>
                    <b>{{ chartMode === 'amount' ? '¥' + fmtInt(chartLayout.totals[chartAt]) : fmtInt(chartLayout.totals[chartAt]) + ' 笔' }}</b>
                  </div>
                  <div v-for="(v, k) in chartData[chartAt].vals" :key="k" class="tr">
                    <i :style="{ '--c': chartShades[k] }"></i>
                    <span>{{ CHART_CATS[k] }}</span>
                    <b>{{ chartMode === 'amount' ? '¥' + fmtInt(v) : fmtInt(v) }}</b>
                  </div>
                </template>
              </div>
            </div>
            <div class="stb-axis2"><span>{{ chartData[0].short }}</span><span>{{ chartData[chartData.length - 1].short }}</span></div>
          </div>

          <div
            class="card ledger-card"
            id="ledger-card"
            :data-holding="pull.holding ? 'true' : undefined"
            :data-phase="pull.phase === 'work' ? 'work' : undefined"
            :style="{ '--pull-at': pull.at.toFixed(2) + 'px', '--pull-p': pull.p.toFixed(3) }"
            @pointerdown="onPullDown"
          >
            <div class="pull-goo" aria-hidden="true">
              <span v-for="i in 6" :key="i" class="drop" :style="pullDropStyle(i - 1)"></span>
            </div>
            <div class="ledger-sheet">
              <div class="panel-toolbar">
                <div ref="tabsRef" class="status-tabs">
                  <span class="seg-thumb" :style="tabThumbStyle" aria-hidden="true"></span>
                  <button
                    v-for="tab in tabs"
                    :key="tab.key"
                    type="button"
                    :class="{ on: activeStatus === tab.key }"
                    @click="selectStatus(tab.key)"
                  >
                    {{ tab.label }}<span class="cnt">{{ tab.count }}</span>
                  </button>
                </div>
                <div class="toolbar-right">
                  <button type="button" class="liq-toggle" :aria-pressed="missingOnly ? 'true' : 'false'" @click="toggleMissingOnly">
                    <span class="track"><span class="drop"></span></span>
                    <span>只看缺凭证</span>
                  </button>
                </div>
              </div>
              <div class="ledger-head">
                <span>日期</span><span>事项</span><span>经费</span><span>状态</span><span class="row-docs">凭证</span><span class="r">金额</span><span></span>
              </div>
              <div class="rows">
                <div v-if="!rows.length" style="padding:46px 20px;text-align:center;color:var(--ink-5)">
                  <b style="display:block;color:var(--ink-2);font-weight:500;font-size:13px;margin-bottom:5px">没有符合条件的报销记录</b>
                  调整筛选，或点右上角「记一笔」新增一笔。
                </div>
                <div
                  v-for="(row, index) in rows"
                  :key="row.id"
                  class="row-wrap enter"
                  :class="{ open: expandedId === row.id && detailOpen, removing: removingId === row.id, 'drop-target': dropTargetId === row.id }"
                  :style="{ '--i': index }"
                  @contextmenu.prevent="openContext($event, row)"
                  @dragover="onDragOver($event, row)"
                  @dragleave="onDragLeave($event, row)"
                  @drop.stop.prevent="onDrop($event, row)"
                >
                  <div class="ledger-row" @click="toggleExpand(row)">
                    <div class="row-date">{{ String(row.spent_on || '').slice(5) }}</div>
                    <div class="row-what">
                      <b>{{ row.item }}</b>
                      <div class="meta">
                        <template v-if="row.tags && row.tags.length">
                          <template v-for="(tag, idx) in row.tags" :key="tag.id">
                            <span v-if="idx" class="dot">·</span><span>{{ tag.name }}</span>
                          </template>
                        </template>
                        <template v-if="row.tags && row.tags.length && row.note"><span class="dot">·</span></template>
                        <span v-if="row.note">{{ row.note }}</span>
                        <span v-if="!row.tags?.length && !row.note" class="faint">—</span>
                      </div>
                    </div>
                    <div class="row-fund">{{ row.fund || '—' }}</div>
                    <div class="row-status" :class="statusClass(row.status)">
                      <i></i><span>{{ row.status }}</span>
                      <span v-if="showAge(row)" class="row-age" :class="{ hot: ageOf(row) >= 21, warm: ageOf(row) >= 7 }">{{ ageOf(row) }} 天</span>
                    </div>
                    <div class="row-docs">
                      <span v-if="row.receipts && row.receipts.length" class="has">
                        <svg viewBox="0 0 24 24"><path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8l-8.3 8.3a1.8 1.8 0 0 1-2.5-2.5l7.6-7.6"/></svg>{{ row.receipts.length }}
                      </span>
                      <span v-else class="missing">缺</span>
                    </div>
                    <div class="row-amt" :class="{ void: row.status === '已退回' }">¥{{ money(row.amount) }}</div>
                    <div class="row-actions">
                      <button type="button" class="act-btn" title="编辑" aria-label="编辑" @click.stop="openEdit(row)">
                        <svg viewBox="0 0 24 24"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="M13.5 6.5l3 3"/></svg>
                      </button>
                      <HoldDeleteButton @confirm="deleteRow(row)" />
                    </div>
                  </div>

                  <div v-if="expandedId === row.id" class="row-detail">
                    <div class="row-detail-inner">
                      <div class="detail-box">
                        <div class="detail-block">
                          <h4>状态流转 <span>{{ row.status === '已退回' ? '已退回 · 等待补正' : `${Math.max(0, stepIndex(row.status))} / ${STEPS.length - 1}` }}</span></h4>
                          <div v-if="row.status === '已退回'" class="returned-note">↩ 已退回：{{ row.note || '需要补正后重新提交' }}</div>
                          <div class="step-player">
                            <div class="step-track">
                              <span class="step-line"><i :style="{ width: stepProgress(row) + '%' }"></i></span>
                              <div
                                v-for="(step, i) in STEPS"
                                :key="step"
                                class="step-node"
                                :class="{
                                  done: row.status !== '已退回' && i < stepIndex(row.status),
                                  current: row.status !== '已退回' && i === stepIndex(row.status),
                                  back: row.status === '已退回' && i === returnedStepIndex(row)
                                }"
                              >
                                <span class="step-dot"></span><span class="step-name">{{ step }}</span>
                              </div>
                            </div>
                            <div class="step-actions">
                              <button type="button" class="step-retreat" :disabled="!canRetreat(row)" @click="retreatStatus(row)">{{ retreatLabel(row) }}</button>
                              <button type="button" class="step-advance" :disabled="!canAdvance(row)" @click="advanceStatus(row)">{{ advanceLabel(row) }}</button>
                            </div>
                          </div>
                        </div>
                        <div class="detail-block">
                          <h4>凭证 <span>{{ row.receipts?.length || 0 }} 个文件</span></h4>
                          <div class="receipt-list">
                            <template v-if="row.receipts && row.receipts.length">
                              <div v-for="r in row.receipts" :key="r.id || r.original_filename" class="receipt-item" style="cursor:pointer" @click.stop="openReceipt(r)">
                                <svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/></svg>
                                <span class="nm" :title="r.original_filename">{{ r.original_filename || r.name }}</span>
                                <span class="sz">{{ formatFileSize(r.file_size) }}</span>
                                <button
                                  v-if="r.id"
                                  type="button"
                                  class="receipt-del"
                                  title="删除凭证"
                                  aria-label="删除凭证"
                                  :disabled="deletingReceiptId === r.id"
                                  @click.stop="removeReceipt(r)"
                                >
                                  <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
                                </button>
                              </div>
                            </template>
                            <div v-else style="font-size:11px;color:var(--ink-5);padding:4px 0 8px">还没有凭证，可拖拽文件或点下方上传。</div>
                          </div>
                          <div
                            class="dropzone"
                            :class="{ drag: dropTargetId === row.id }"
                            @click.stop="uploadTo(row)"
                            @dragover="onDragOver($event, row)"
                            @dragleave="onDragLeave($event, row)"
                            @drop.stop.prevent="onDrop($event, row)"
                          >
                            <span>拖拽凭证到这里，或</span>
                            <button type="button" @click.stop="uploadTo(row)">上传凭证</button>
                          </div>
                          <div v-if="uploadingId === row.id" class="upload-bar"><i style="width:100%"></i></div>
                        </div>
                        <div class="detail-wide">
                          <span style="font-size:11px;color:var(--ink-5)">发生日 {{ row.spent_on }}<template v-if="row.submitted_on"> · 提交 {{ row.submitted_on }}</template><template v-if="row.reimbursed_on"> · 到账 {{ row.reimbursed_on }}</template></span>
                          <div class="detail-actions">
                            <button type="button" class="btn sm" @click="openEdit(row)">编辑</button>
                            <HoldDeleteButton @confirm="deleteRow(row)" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="ledger-foot">
                <span>显示 {{ rows.length }} 笔{{ rows.length !== store.items.length ? `（全部 ${store.items.length} 笔）` : '' }}</span>
                <span>合计 ¥{{ money(filteredTotal) }} · 已按日期倒序</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>

    <div v-if="fundMenu.show" class="fund-menu" :style="{ left: fundMenu.x + 'px', top: fundMenu.y + 'px' }" @click.stop @contextmenu.prevent>
      <button type="button" @click="fundMenuAction('edit')"><i class="fas fa-pen" aria-hidden="true"></i>编辑</button>
      <button type="button" @click="fundMenuAction('archive')"><i class="fas fa-box-archive" aria-hidden="true"></i>结题</button>
      <div class="fund-menu-divider"></div>
      <button type="button" class="danger" @click="fundMenuAction('delete')"><i class="fas fa-trash" aria-hidden="true"></i>删除</button>
    </div>

    <ExpenseEditor
      v-if="editorOpen"
      :expense="editing"
      @close="closeEditor"
      @saved="onEditorSaved"
      @error="pushToast"
    />

    <ExpenseFundDialog
      v-if="fundDialogOpen"
      :initial-edit-id="fundEditId"
      @close="fundDialogOpen = false; fundEditId = null"
      @notify="(text, icon) => pushToast(text, icon || 'check')"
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

    <div class="toast-stack" aria-live="polite">
      <div
        v-for="(toast, i) in toasts"
        :key="toast.id"
        class="toast-item"
        :class="{ leaving: toast.leaving }"
        :style="{ '--depth': i }"
        @click="dismissToast(toast.id)"
      >
        <span class="toast-pill">
          <span v-if="toast.icon === 'trash'" class="toast-ic" v-html="ICONS.trash"></span>
          <span v-else-if="toast.icon === 'plus'" class="toast-ic" v-html="ICONS.plus"></span>
          <span v-else-if="toast.icon === 'refresh'" class="toast-ic" v-html="ICONS.refresh"></span>
          <span v-else class="toast-ic" v-html="ICONS.check"></span>
          {{ toast.text }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, reactive, ref, watch } from 'vue'
defineOptions({ name: 'ExpensesView' })
import { useRouter } from 'vue-router'
import { useExpenseStore } from '@stores/expense-store'
import { useUndoStore } from '@stores/undo-store'
import { useSlidingThumb } from '@composables/useSlidingThumb'
import RollingText from '@components/expense/RollingText.vue'
import HoldDeleteButton from '@components/expense/HoldDeleteButton.vue'
import ExpenseEditor from '@components/expense/ExpenseEditor.vue'
import ExpenseFundDialog from '@components/expense/ExpenseFundDialog.vue'
import ExpenseContextMenu from '@components/expense/ExpenseContextMenu.vue'
import {
  isExpenseSoundOn,
  toggleExpenseSound,
  playExpenseSound,
  animateTune,
  createSpringValue
} from '@utils/expense-motion'

const router = useRouter()
const store = useExpenseStore()
const undoStore = useUndoStore()

const STEPS = ['待凭证', '待提交', '审批中', '已到账']
const CHART_CATS = ['已到账', '审批中', '待提交', '已退回']
const chartShades = ['#17181a', '#4d4c48', '#8a8983', '#cbcac5']
const ICONS = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg>'
}
const createItems = [
  { key: 'expense', label: '记一笔报销', icon: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>' },
  { key: 'fund', label: '新建经费', icon: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/></svg>' },
  { key: 'missing', label: '只看缺凭证', icon: '<svg viewBox="0 0 24 24"><path d="M12 3l9 16H3L12 3Z"/><path d="M12 9v5M12 17h.01"/></svg>' },
  { key: 'manage', label: '管理经费', icon: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></svg>' }
]

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const money = n => Number(Number(n) || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const money0 = n => Number(Number(n) || 0).toLocaleString('zh-CN', { maximumFractionDigits: 0 })
const fmtInt = n => Math.round(Number(n) || 0).toLocaleString('zh-CN')
const formatFileSize = bytes => {
  const value = Number(bytes) || 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

const now = new Date()
const monthLabel = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月`
const monthNumber = now.getMonth() + 1
const todayKey = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const daysBetween = value => {
  if (!value) return 0
  const start = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(start.getTime())) return 0
  const t = new Date()
  const todayStart = new Date(t.getFullYear(), t.getMonth(), t.getDate())
  return Math.max(0, Math.round((todayStart - start) / 86400000))
}
const ageOf = row => daysBetween(row.spent_on)
const showAge = row => !['已到账', '已退回'].includes(row.status)

/* ── 汇总 / 经费 ── */
const summary = computed(() => store.summary || {
  pending: 0, pendingCount: 0, reviewing: 0, reviewingCount: 0,
  paidThisMonth: 0, paidCount: 0, returned: 0, returnedCount: 0, inFlight: 0, missingReceipt: 0, total: 0, count: 0
})

const activeFund = computed({
  get: () => store.activeFund ?? 'all',
  set: value => { store.activeFund = value }
})
const activeStatus = computed({
  get: () => store.activeStatus ?? 'all',
  set: value => { store.activeStatus = value }
})

const budgetTotal = computed(() => store.activeFunds.reduce((sum, f) => sum + (Number(f.budget) || 0), 0))
const usedTotal = computed(() => store.activeFunds.reduce((sum, f) => sum + (Number(f.used) || 0), 0))
const railPaidPct = computed(() => budgetTotal.value ? Math.min(100, (summary.value.paidThisMonth / budgetTotal.value) * 100) : 0)
const railPendPct = computed(() => budgetTotal.value ? Math.min(100 - railPaidPct.value, (summary.value.inFlight / budgetTotal.value) * 100) : 0)
const closedCount = computed(() => store.closedFunds.length)

const fundKey = fund => fund.id === null || fund.id === undefined ? 'none' : fund.id
const isActiveFund = fund => {
  const key = fundKey(fund)
  return key === 'none' ? activeFund.value === 'none' : activeFund.value === fund.id || String(activeFund.value) === String(fund.id)
}
const pctOf = (value, budget, max = 100) => {
  if (!budget) return '0%'
  return Math.min(max, Math.max(0, (Number(value) / Number(budget)) * 100)).toFixed(1) + '%'
}
const railFunds = computed(() => {
  const list = [...store.activeFunds]
  const unfiled = store.funds.find(f => f.id === null)
  if (unfiled && unfiled.count) list.push(unfiled)
  return list
})
const selectFund = key => {
  activeFund.value = key
  playExpenseSound('tick', { volume: 0.3 })
}

/* ── 筛选 / 列表 ── */
const missingOnly = ref(false)
const searchQuery = ref('')
const expandedId = ref(null)
const detailOpen = ref(false)
const removingId = ref(null)
let closeTimer = 0
let pullSuppressUntil = 0

const tabs = computed(() => {
  const items = store.items
  const count = status => status === 'all' ? items.length : items.filter(it => it.status === status).length
  return [
    { key: 'all', label: '全部', count: count('all') },
    { key: '待凭证', label: '待凭证', count: count('待凭证') },
    { key: '待提交', label: '待提交', count: count('待提交') },
    { key: '审批中', label: '审批中', count: count('审批中') },
    { key: '已到账', label: '已到账', count: count('已到账') },
    { key: '已退回', label: '已退回', count: count('已退回') }
  ]
})
const tabsRef = ref(null)
const activeTabIndex = computed(() => Math.max(0, tabs.value.findIndex(t => t.key === activeStatus.value)))
const { thumbStyle: tabThumbStyle } = useSlidingThumb(tabsRef, activeTabIndex, 'pill')
const selectStatus = key => {
  activeStatus.value = key
  playExpenseSound('tick', { volume: 0.28 })
}

const rows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const fund = activeFund.value
  return [...store.items].filter(it => {
    if (fund === 'none') { if (it.fund_id) return false }
    else if (fund !== 'all' && String(it.fund_id) !== String(fund)) return false
    if (activeStatus.value !== 'all' && it.status !== activeStatus.value) return false
    if (missingOnly.value && ((it.receipts && it.receipts.length) || it.status === '已到账')) return false
    if (q) {
      const hay = [it.item, it.note, it.status, it.fund, ...(it.tags || []).map(tag => tag.name), String(it.amount)].join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  }).sort((a, b) => String(b.spent_on || '').localeCompare(String(a.spent_on || '')) || (b.id - a.id))
})
const filteredTotal = computed(() => rows.value.reduce((sum, row) => sum + (Number(row.amount) || 0), 0))

const activeFilterChips = computed(() => {
  const chips = []
  if (activeFund.value !== 'all') {
    const fund = railFunds.value.find(f => isActiveFund(f))
    chips.push({ key: 'fund', text: '经费：' + (fund?.name || '未指定') })
  }
  if (activeStatus.value !== 'all') chips.push({ key: 'status', text: '状态：' + activeStatus.value })
  if (missingOnly.value) chips.push({ key: 'missing', text: '只看缺凭证' })
  if (searchQuery.value.trim()) chips.push({ key: 'search', text: '搜索：' + searchQuery.value.trim() })
  return chips
})
const clearFilter = key => {
  if (key === 'fund') activeFund.value = 'all'
  else if (key === 'status') activeStatus.value = 'all'
  else if (key === 'missing') missingOnly.value = false
  else if (key === 'search') { searchQuery.value = ''; searchInputRef.value && (searchInputRef.value.value = '') }
  playExpenseSound('tick', { volume: 0.22 })
}
const resetFilters = () => {
  activeFund.value = 'all'
  activeStatus.value = 'all'
  missingOnly.value = false
  searchQuery.value = ''
  expandedId.value = null
  detailOpen.value = false
  playExpenseSound('tick', { volume: 0.24 })
}
const toggleMissingOnly = () => {
  missingOnly.value = !missingOnly.value
  playExpenseSound('latch', { volume: 0.28 })
}

const statusClass = status => ({
  '待凭证': 'st-wait',
  '待提交': 'st-todo',
  '审批中': 'st-going',
  '已到账': 'st-done',
  '已退回': 'st-back'
}[status] || '')

/* ── 展开 / 状态流转 / 核对清单 ── */
const stepIndex = status => Math.max(0, STEPS.indexOf(status))
const returnedStepIndex = row => stepIndex(row.submitted_on ? '审批中' : '待提交')
const stepProgress = row => {
  if (row.status === '已退回') return 0
  const idx = stepIndex(row.status)
  return idx <= 0 ? 0 : (idx / (STEPS.length - 1)) * 100
}
const canAdvance = row => row.status !== '已到账'
const advanceLabel = row => {
  if (row.status === '已退回') return '重新提交'
  if (row.status === '已到账') return '已完成'
  return `推进到「${STEPS[stepIndex(row.status) + 1]}」`
}
const canRetreat = row => ['待提交', '审批中', '已到账'].includes(row.status)
const retreatLabel = row => canRetreat(row) ? `退回「${STEPS[stepIndex(row.status) - 1]}」` : '已是最初状态'
const toggleExpand = row => {
  if (Date.now() < pullSuppressUntil) return
  clearTimeout(closeTimer)
  if (expandedId.value === row.id) {
    detailOpen.value = false
    playExpenseSound('hush', { volume: 0.2 })
    closeTimer = window.setTimeout(() => { expandedId.value = null }, 380)
    return
  }
  expandedId.value = row.id
  detailOpen.value = false
  playExpenseSound('tick', { volume: 0.22 })
  nextTick(() => requestAnimationFrame(() => requestAnimationFrame(() => { detailOpen.value = true })))
}
const advanceStatus = async row => {
  if (!canAdvance(row)) return
  const nextStatus = row.status === '已退回' ? '待提交' : STEPS[stepIndex(row.status) + 1]
  if (!nextStatus) return
  try {
    await store.update(row.id, { status: nextStatus })
    playExpenseSound('landed', { volume: 0.35 })
    pushToast(`「${row.item}」已更新为 ${nextStatus}`)
  } catch (err) {
    store.error = err.message || '改状态失败'
  }
}
const retreatStatus = async row => {
  if (!canRetreat(row)) return
  const prevStatus = STEPS[stepIndex(row.status) - 1]
  if (!prevStatus) return
  try {
    await store.update(row.id, { status: prevStatus })
    playExpenseSound('tick', { volume: 0.32 })
    pushToast(`「${row.item}」已退回 ${prevStatus}`)
  } catch (err) {
    store.error = err.message || '改状态失败'
  }
}
const deleteRow = async row => {
  const item = store.items.find(entry => entry.id === row.id) || row
  const snapshot = { id: item.id, name: item.item, amount: item.amount }
  if (removingId.value === row.id) return
  removingId.value = row.id
  window.setTimeout(async () => {
    try {
      await store.remove(snapshot.id)
      if (expandedId.value === snapshot.id) { expandedId.value = null; detailOpen.value = false }
      undoStore.showUndo({
        message: `已删除「${snapshot.name}」¥${(Number(snapshot.amount) || 0).toFixed(2)}`,
        undo: () => store.restore(snapshot.id)
      })
    } catch (err) {
      store.error = err.message || '删除失败'
    } finally {
      if (removingId.value === snapshot.id) removingId.value = null
    }
  }, 300)
}

/* ── 编辑 / 右键菜单 / 凭证 ── */
const editorOpen = ref(false)
const editing = ref(null)
const fundDialogOpen = ref(false)
const fundEditId = ref(null)
const dropTargetId = ref(null)
const uploadingId = ref(null)
const deletingReceiptId = ref(null)
const context = reactive({ show: false, x: 0, y: 0, item: null })
let exportTimer = 0
const toasts = reactive([])
let toastSeq = 0
const soundOn = ref(isExpenseSoundOn())

const pushToast = (text, icon = 'check') => {
  const id = ++toastSeq
  toasts.unshift({ id, text, icon, leaving: false })
  while (toasts.length > 4) toasts.pop()
  window.setTimeout(() => dismissToast(id), 6500)
}
const dismissToast = id => {
  const idx = toasts.findIndex(t => t.id === id)
  if (idx < 0) return
  toasts[idx].leaving = true
  window.setTimeout(() => {
    const current = toasts.findIndex(t => t.id === id)
    if (current >= 0) toasts.splice(current, 1)
  }, 280)
}
const onToggleSound = () => {
  soundOn.value = toggleExpenseSound()
  if (soundOn.value) playExpenseSound('tick', { volume: 0.45 })
}
const openCreate = () => { editing.value = null; editorOpen.value = true }
const goFunds = () => { router.push('/expenses/funds') }
const openReceipt = async receipt => {
  if (!receipt?.id || !window.electronAPI?.openExpenseReceipt) return
  try {
    const res = await window.electronAPI.openExpenseReceipt(receipt.id)
    if (res && res.success === false) pushToast(res.error || '无法打开凭证')
  } catch (err) { pushToast(err.message || '无法打开凭证') }
}
const removeReceipt = async receipt => {
  if (!receipt?.id || deletingReceiptId.value) return
  deletingReceiptId.value = receipt.id
  store.error = ''
  try {
    await store.removeReceipt(receipt.id)
    playExpenseSound('tick', { volume: 0.26 })
    pushToast(`已删除凭证「${receipt.original_filename || receipt.name || ''}」`, 'trash')
  } catch (err) {
    store.error = err.message || '删除凭证失败'
  } finally {
    deletingReceiptId.value = null
  }
}
const openEdit = row => {
  editing.value = store.items.find(item => item.id === row.id) || row
  playExpenseSound('tick', { volume: 0.26 })
  editorOpen.value = true
}
const closeEditor = () => { editorOpen.value = false; editing.value = null }
const onEditorSaved = edited => {
  closeEditor()
  playExpenseSound('landed', { volume: 0.3 })
  pushToast(edited ? '已更新报销记录' : '已保存一笔报销')
}
const openFundDialog = initialEditId => {
  fundEditId.value = initialEditId
  fundDialogOpen.value = true
}
const menuFunds = computed(() => [
  ...store.activeFunds.map(f => ({ id: f.id, name: f.name })),
  ...store.closedFunds.map(f => ({ id: f.id, name: `${f.name}（已结题）` }))
])
const openContext = (event, row) => {
  context.show = true
  context.x = event.clientX
  context.y = event.clientY
  context.item = store.items.find(item => item.id === row.id) || row
}
const exportOne = async row => {
  try {
    const result = await window.electronAPI.exportExpenseReceipts(row.id)
    if (result?.cancelled) return
    if (result?.success) pushToast(`已导出 ${result.files} 个凭证`, 'check')
  } catch (err) { store.error = err.message || '导出失败' }
}
const uploadTo = async row => {
  if (!row || uploadingId.value) return
  try {
    const picked = await window.electronAPI.pickExpenseReceipts()
    if (!picked || picked.cancelled) return
    const files = Array.isArray(picked) ? picked : []
    if (!files.length) return
    uploadingId.value = row.id
    for (const file of files) await store.addReceipt(row.id, file)
    playExpenseSound('landed', { volume: 0.32 })
    pushToast(`已添加 ${files.length} 个凭证`, 'plus')
  } catch (err) {
    store.error = err.message || '上传失败'
  } finally {
    uploadingId.value = null
  }
}
const handleContextAction = async (action, item, payload) => {
  if (!item) return
  if (action === 'edit') openEdit(item)
  else if (action === 'upload') await uploadTo(item)
  else if (action === 'export') await exportOne(item)
  else if (action === 'status') {
    try {
      await store.update(item.id, { status: payload.status })
      if (activeStatus.value !== 'all' && activeStatus.value !== payload.status) activeStatus.value = 'all'
    } catch (err) { store.error = err.message || '改状态失败' }
  } else if (action === 'toggle-tag') {
    const current = (item.tags || []).map(tag => tag.id)
    const next = current.includes(payload.tagId) ? current.filter(id => id !== payload.tagId) : [...current, payload.tagId]
    try { await store.update(item.id, { tag_ids: next }) } catch (err) { store.error = err.message || '改标签失败' }
  } else if (action === 'duplicate') {
    try {
      await store.create({
        item: item.item, amount: item.amount, fund_id: item.fund_id, spent_on: todayKey(),
        status: '待凭证', note: item.note || '', tag_ids: (item.tags || []).map(tag => tag.id)
      })
      pushToast('已复制一笔，日期取今天', 'plus')
    } catch (err) { store.error = err.message || '复制失败' }
  } else if (action === 'fund') {
    try { await store.update(item.id, { fund_id: payload.fundId }) } catch (err) { store.error = err.message || '改经费失败' }
  } else if (action === 'delete') {
    await deleteRow(item)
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
const onDragLeave = (event, row) => {
  const next = event?.relatedTarget
  if (next && event.currentTarget?.contains?.(next)) return
  if (dropTargetId.value === row.id) dropTargetId.value = null
}
const onDrop = async (event, row) => {
  event.preventDefault()
  dropTargetId.value = null
  if (!row || uploadingId.value) return
  const files = [...(event.dataTransfer?.files || [])]
  if (!files.length) return
  uploadingId.value = row.id
  store.error = ''
  try {
    for (const file of files) {
      if (file.size > 50 * 1024 * 1024) throw new Error(`${file.name} 超过 50MB`)
      const bufferBase64 = await readBase64(file)
      await store.addReceipt(row.id, { name: file.name, size: file.size, mime_type: file.type || 'application/octet-stream', bufferBase64 })
    }
    playExpenseSound('landed', { volume: 0.32 })
    pushToast(`已添加 ${files.length} 个凭证`, 'plus')
  } catch (err) { store.error = err.message || '上传失败' } finally { uploadingId.value = null }
}

/* ── 经费右键菜单 ── */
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
  if (action === 'edit') { openFundDialog(fund.id); return }
  if (action === 'archive') {
    try { await store.updateFund(fund.id, { is_archived: true }) } catch (err) { store.error = err.message || '结题失败' }
    return
  }
  if (action === 'delete') {
    if (!window.confirm(`删除经费「${fund.name}」？它名下的 ${fund.count} 笔记录会变成「未指定」。`)) return
    try {
      await store.removeFund(fund.id)
      if (String(activeFund.value) === String(fund.id)) activeFund.value = 'all'
    } catch (err) { store.error = err.message || '删除失败' }
  }
}
const onDocPointerDown = event => {
  if (fundMenu.show && !event.target.closest('.fund-menu')) fundMenu.show = false
  if (createOpen.value && createRef.value && !createRef.value.contains(event.target)) closeCreate()
}

/* ── Seek 搜索 ── */
const ACTION_CARD_SIZE = 36
const SEEK_OPEN_W = 228
const seekOpen = ref(false)
const seekPress = ref(false)
const seekBusy = ref(false)
const seekW = ref(ACTION_CARD_SIZE)
const seekLean = reactive({ x: 0, y: 0 })
const searchInputRef = ref(null)
let seekCancel = null
let seekBeat = 0
let seekPressTimer = 0
let seekBusyTimer = 0
const seekSay = computed(() => {
  const p = clamp((seekW.value - ACTION_CARD_SIZE) / (SEEK_OPEN_W - ACTION_CARD_SIZE), 0, 1)
  return clamp((p - 0.55) / 0.45, 0, 1).toFixed(3)
})
const openSeek = () => {
  if (seekOpen.value) return
  seekPress.value = true
  playExpenseSound('wisp', { volume: 0.42 })
  clearTimeout(seekPressTimer)
  seekPressTimer = window.setTimeout(() => {
    seekPress.value = false
    seekOpen.value = true
    if (seekCancel) seekCancel()
    seekCancel = animateTune(seekW.value, SEEK_OPEN_W, 20, v => { seekW.value = v })
    nextTick(() => searchInputRef.value?.focus())
  }, 90)
}
const closeSeek = clearValue => {
  if (!seekOpen.value) return
  if (clearValue) searchQuery.value = ''
  seekOpen.value = false
  if (seekCancel) seekCancel()
  seekCancel = animateTune(seekW.value, ACTION_CARD_SIZE, 20, v => { seekW.value = v })
  searchInputRef.value?.blur()
  playExpenseSound('hush', { volume: 0.35 })
}
const onSeekInput = () => {
  seekBusy.value = true
  clearTimeout(seekBusyTimer)
  seekBusyTimer = window.setTimeout(() => { seekBusy.value = false }, 340)
  playExpenseSound('glint', { volume: 0.1 })
}
const onSeekBlur = () => { if (!searchQuery.value.trim()) closeSeek(false) }
const onGlobalPointerMove = event => {
  if (seekOpen.value) {
    if (seekLean.x || seekLean.y) { seekLean.x = 0; seekLean.y = 0 }
    return
  }
  const root = document.querySelector('.expenses-page .sek')
  if (!root) return
  const b = root.getBoundingClientRect()
  const dx = event.clientX - (b.left + b.width / 2)
  const dy = event.clientY - (b.top + b.height / 2)
  const d = Math.hypot(dx, dy)
  const R = 110
  let nx = 0, ny = 0
  if (d <= R) {
    const pull = Math.pow(1 - d / R, 1.4) * 4.5
    nx = (dx / (d || 1)) * pull
    ny = (dy / (d || 1)) * pull
  }
  if (Math.abs(nx - seekLean.x) > 0.05 || Math.abs(ny - seekLean.y) > 0.05) {
    seekLean.x = nx; seekLean.y = ny
  }
}

/* ── Liquid Create ── */
const createRef = ref(null)
const createLabelRef = ref(null)
const createOpen = ref(false)
const createSink = ref(false)
const createPillW = ref(ACTION_CARD_SIZE)
const createW = ref(ACTION_CARD_SIZE)
const createH = ref(ACTION_CARD_SIZE)
const createR = ref(18)
let createBeat = 0
const measureCreate = () => {
  const size = createRef.value?.offsetHeight || ACTION_CARD_SIZE
  createPillW.value = size
  if (!createOpen.value) {
    createW.value = size
    createH.value = size
    createR.value = 18
  }
}
const closeCreate = () => {
  if (!createOpen.value) return
  createOpen.value = false
  createW.value = createPillW.value
  createH.value = createPillW.value
  createR.value = 18
  playExpenseSound('hush', { volume: 0.3 })
}
const pressCreate = () => {
  if (createOpen.value) { closeCreate(); return }
  createSink.value = true
  playExpenseSound('plop', { volume: 0.42 })
  clearTimeout(createBeat)
  createBeat = window.setTimeout(() => {
    createSink.value = false
    createOpen.value = true
    createW.value = 212
    createH.value = 166
    createR.value = 20
  }, 60)
}
const createAction = key => {
  closeCreate()
  playExpenseSound('tick', { volume: 0.36 })
  if (key === 'expense') openCreate()
  else if (key === 'fund' || key === 'manage') openFundDialog(null)
  else if (key === 'missing') {
    missingOnly.value = true
    pushToast('已筛选：只看缺凭证', 'check')
  }
}

/* ── Stacked bars 图表 ── */
const CHART_WEEK_MS = 7 * 86400000
const chartWeekStart = (() => {
  const now = new Date()
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const mondayOffset = (new Date(todayUtc).getUTCDay() + 6) % 7
  return todayUtc - mondayOffset * 86400000
})()
const CHART_WEEKS = Array.from({ length: 52 }, (_, i) => {
  const start = chartWeekStart - (51 - i) * CHART_WEEK_MS
  const d = new Date(start)
  const md = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`
  return { label: `${md} 当周`, short: `${d.getUTCFullYear()}/${md}`, startMs: start, endMs: start + CHART_WEEK_MS }
})
const chartMode = ref('amount')
const chartAt = ref(null)
const chartWas = ref(null)
const chartMounted = ref(false)
const chartGen = ref(0)
const chartWidth = ref(760)
const chartPlotRef = ref(null)
const chartSegRef = ref(null)
const chartRing = reactive({ x: 0 })
const chartTipX = reactive({ x: 0 })
let chartRingSpring = null
let chartTipSpring = null
let chartLastHeard = -1
let chartObserver = null
const chartThumbStyle = ref({ opacity: 0 })
const updateChartThumb = () => {
  const container = chartSegRef.value
  if (!container) return
  const active = container.querySelector('button.on')
  if (!active) { chartThumbStyle.value = { opacity: 0 }; return }
  chartThumbStyle.value = { opacity: 1, width: `${active.offsetWidth}px`, height: `${active.offsetHeight}px`, transform: `translate(${active.offsetLeft}px, ${active.offsetTop}px)` }
}

const chartData = computed(() => {
  const isCount = chartMode.value === 'count'
  const valsByWeek = CHART_WEEKS.map(() => [0, 0, 0, 0])
  const statusIdx = { '已到账': 0, '审批中': 1, '待提交': 2, '待凭证': 2, '已退回': 3 }
  const firstStart = CHART_WEEKS[0].startMs
  for (const it of store.items) {
    const raw = String(it.spent_on || '').slice(0, 10)
    if (!raw) continue
    const ms = Date.parse(`${raw}T00:00:00Z`)
    if (Number.isNaN(ms)) continue
    const idx = Math.floor((ms - firstStart) / CHART_WEEK_MS)
    if (idx < 0 || idx >= CHART_WEEKS.length) continue
    const k = statusIdx[it.status]
    if (k === undefined) continue
    valsByWeek[idx][k] += isCount ? 1 : (Number(it.amount) || 0)
  }
  return CHART_WEEKS.map((w, i) => ({ label: w.label, short: w.short, vals: valsByWeek[i] }))
})
const chartLayout = computed(() => {
  const CW = Math.max(260, chartWidth.value || 760)
  const PLOT_H = 96
  const CH = 84
  const data = chartData.value
  const n = data.length
  const gap = Math.max(4, Math.min(14, CW / 80))
  const bw = (CW - gap * (n - 1)) / n
  const totals = data.map(d => d.vals.reduce((s, v) => s + v, 0))
  const maxT = Math.max(1, ...totals)
  const maxSegs = data.reduce((m, d) => Math.max(m, d.vals.filter(v => v > 0).length), 0)
  const stackGap = 2
  const scale = Math.max(0.0001, (CH - 4 - Math.max(0, maxSegs - 1) * stackGap) / maxT)
  const cols = data.map((d, i) => {
    let y = 0
    const segs = d.vals.map(v => {
      if (!(v > 0)) return { bottom: y, h: 0 }
      const h = Math.max(2, v * scale)
      const s = { bottom: y, h }
      y += h + stackGap
      return s
    })
    return { left: i * (bw + gap), width: bw, segs }
  })
  const total = totals.reduce((s, v) => s + v, 0)
  return { CW, PLOT_H, CH, gap, bw, n, cols, totals, total, scale }
})
const chartHeadline = computed(() => {
  const total = chartLayout.value.total
  return chartMode.value === 'amount' ? '¥' + fmtInt(total) : fmtInt(total)
})
watch(chartMode, () => { nextTick(updateChartThumb) })
const setChartMode = mode => {
  if (mode === chartMode.value) return
  chartMode.value = mode
  chartGen.value += 1
  chartAt.value = null
  chartWas.value = null
  playExpenseSound('latch', { volume: 0.35 })
}
const chartPick = event => {
  const b = chartPlotRef.value?.getBoundingClientRect()
  if (!b || !b.width) return null
  const L = chartLayout.value
  const pitch = L.bw + L.gap
  if (pitch <= 0) return null
  const x = clamp(event.clientX - b.left, 0, b.width)
  const i = Math.round((x - L.bw / 2) / pitch)
  return clamp(i, 0, L.n - 1)
}
const updateChartScrub = idx => {
  if (idx === null || idx < 0 || idx >= 52) {
    chartAt.value = null
    chartWas.value = null
    return
  }
  chartAt.value = idx
  const L = chartLayout.value
  const left = idx * (L.bw + L.gap)
  const x = left - 4
  const tx = Math.min(Math.max(0, L.CW - 150), Math.max(0, left + L.bw + 8 > L.CW - 150 ? left - 150 - 8 : left + L.bw + 8))
  const instant = chartWas.value === null
  chartRingSpring?.set(x, instant)
  chartTipSpring?.set(tx, instant)
  chartWas.value = idx
  if (idx !== chartLastHeard) {
    chartLastHeard = idx
    const ratio = clamp(L.totals[idx] / (chartMode.value === 'amount' ? 2500 : 6), 0, 1)
    playExpenseSound('tick', { volume: 0.2, pitch: 0.82 + ratio * 0.5 })
  }
}
const onChartDown = event => {
  try { chartPlotRef.value?.setPointerCapture(event.pointerId) } catch { /* noop */ }
  updateChartScrub(chartPick(event))
}
const onChartMove = event => updateChartScrub(chartPick(event))
const onChartUp = event => {
  try { chartPlotRef.value?.releasePointerCapture(event.pointerId) } catch { /* noop */ }
  if (event.pointerType !== 'mouse') updateChartScrub(null)
}
const onChartLeave = () => updateChartScrub(null)

/* ── Pull 下拉刷新 ── */
const pull = reactive({ phase: 'idle', holding: false, at: 0, p: 0 })
let pullGrab = null
let pullRaw = 0
let pullCancelHome = null
let pullTimer = 0
const PULL_THRESHOLD = 58
const PULL_R = 510
const pullDropStyle = i => {
  const spread = pull.phase === 'work' ? 10 : 13 - (13 - 2.6) * pull.p
  const a = (i / 6) * Math.PI * 2 - Math.PI / 2
  return { '--dx': (Math.cos(a) * spread).toFixed(2), '--dy': (Math.sin(a) * spread).toFixed(2) }
}
const applyPull = v => {
  pull.at = Math.max(0, v)
  pull.p = pull.phase === 'work' ? 1 : clamp(pull.at / PULL_THRESHOLD, 0, 1)
  if (pull.phase === 'work') pull.p = 1
}
const pullInteractive = target => target.closest('button, a, input, select, textarea, .status-tabs, .liq-toggle, .row-detail, .dropzone')
const onPullDown = event => {
  if (pull.phase === 'work' || window.scrollY > 0) return
  if (event.button !== undefined && event.button !== 0) return
  if (pullInteractive(event.target)) return
  pullGrab = { x: event.clientX, y: event.clientY, on: false }
}
const onPullMove = event => {
  if (!pullGrab) return
  const dy = event.clientY - pullGrab.y
  const dx = event.clientX - pullGrab.x
  if (!pullGrab.on) {
    if (dy < -4) { pullGrab = null; return }
    if (Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(dy)) { pullGrab = null; return }
    if (dy < 4) return
    if (window.scrollY > 0) { pullGrab = null; return }
    pullGrab.on = true
    pull.phase = 'hold'
    pull.holding = true
    if (pullCancelHome) { pullCancelHome(); pullCancelHome = null }
  }
  pullRaw = Math.max(0, dy)
  applyPull((PULL_R * pullRaw) / (PULL_R + pullRaw))
}
const pullHome = () => {
  if (pullCancelHome) pullCancelHome()
  const from = pull.at
  pullCancelHome = animateTune(from, 0, 58, v => applyPull(v), () => {
    pull.phase = 'idle'
    pull.holding = false
    applyPull(0)
  })
}
const pullRefresh = () => {
  pull.phase = 'work'
  pull.p = 1
  pull.at = PULL_THRESHOLD
  playExpenseSound('wisp', { volume: 0.42 })
  clearTimeout(pullTimer)
  pullTimer = window.setTimeout(async () => {
    try { await store.load() } catch { /* noop */ }
    await nextTick()
    playExpenseSound('landed', { volume: 0.42 })
    pushToast('已刷新报销台账', 'refresh')
    pull.phase = 'idle'
    pull.holding = false
    pullCancelHome = animateTune(pull.at, 0, 58, v => applyPull(v), () => { applyPull(0); pull.phase = 'idle' })
    updateChartThumb()
  }, 1150)
}
const onPullUp = () => {
  if (!pullGrab) return
  const wasOn = pullGrab.on
  pullGrab = null
  pull.holding = false
  if (!wasOn) return
  pullSuppressUntil = Date.now() + 260
  if (pull.phase === 'hold' && pull.at >= PULL_THRESHOLD) {
    applyPull(PULL_THRESHOLD)
    pullRefresh()
  } else if (pull.phase === 'hold') {
    pullHome()
  }
}

/* ── 生命周期 / 全局事件 ── */
let pageActive = true
onActivated(() => {
  pageActive = true
  nextTick(() => {
    measureCreate()
    if (chartPlotRef.value) chartWidth.value = chartPlotRef.value.clientWidth || 760
    updateChartThumb()
  })
})
onDeactivated(() => { pageActive = false })
const onGlobalKeydown = event => {
  if (!pageActive) return
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    openSeek()
  }
  if (event.key === 'Escape') {
    if (createOpen.value) closeCreate()
    if (seekOpen.value) closeSeek(true)
    if (fundMenu.show) fundMenu.show = false
  }
}
let resizeTimer = 0
const onResize = () => {
  measureCreate()
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    updateChartThumb()
    if (chartPlotRef.value) chartWidth.value = chartPlotRef.value.clientWidth || 760
  }, 160)
}

onMounted(() => {
  store.load()
  document.addEventListener('mousedown', onDocPointerDown)
  document.addEventListener('pointermove', onGlobalPointerMove, { passive: true })
  document.addEventListener('keydown', onGlobalKeydown)
  window.addEventListener('pointermove', onPullMove, { passive: true })
  window.addEventListener('pointerup', onPullUp)
  window.addEventListener('pointercancel', onPullUp)
  window.addEventListener('resize', onResize)
  nextTick(() => {
    measureCreate()
    if (document.fonts?.ready) document.fonts.ready.then(measureCreate).catch(() => {})
    updateChartThumb()
    if (chartSegRef.value) {
      const ro = new ResizeObserver(updateChartThumb)
      ro.observe(chartSegRef.value)
      chartObserver = ro
    }
    if (chartPlotRef.value) {
      chartWidth.value = chartPlotRef.value.clientWidth || 760
      const ro = new ResizeObserver(() => { chartWidth.value = chartPlotRef.value?.clientWidth || 760 })
      ro.observe(chartPlotRef.value)
      chartObserverPlot = ro
    }
    chartRingSpring = createSpringValue(0, { stiffness: 380, damping: 34 }, v => { chartRing.x = v })
    chartTipSpring = createSpringValue(0, { stiffness: 380, damping: 34 }, v => { chartTipX.x = v })
    requestAnimationFrame(() => requestAnimationFrame(() => { chartMounted.value = true }))
  })
})
let chartObserverPlot = null
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocPointerDown)
  document.removeEventListener('pointermove', onGlobalPointerMove)
  document.removeEventListener('keydown', onGlobalKeydown)
  window.removeEventListener('pointermove', onPullMove)
  window.removeEventListener('pointerup', onPullUp)
  window.removeEventListener('pointercancel', onPullUp)
  window.removeEventListener('resize', onResize)
  clearTimeout(exportTimer)
  clearTimeout(seekBeat)
  clearTimeout(seekPressTimer)
  clearTimeout(seekBusyTimer)
  clearTimeout(createBeat)
  clearTimeout(pullTimer)
  clearTimeout(closeTimer)
  clearTimeout(resizeTimer)
  if (seekCancel) seekCancel()
  if (pullCancelHome) pullCancelHome()
  chartObserver?.disconnect()
  chartObserverPlot?.disconnect()
})
</script>

<style scoped>

  @font-face { font-family: 'Inter'; src: url('../assets/inter-latin.woff2') format('woff2'); font-weight: 300 700; font-style: normal; font-display: swap; }
  .expenses-page {
    --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif;
    --bg: #ffffff; --surface: #f7f7f6; --surface-2: #f1f1f0; --surface-3: #ecebe7;
    --ink: #17181a; --ink-2: #3c3b37; --ink-3: #5c5b56; --ink-4: #6f6e68; --ink-5: #85847e;
    --pane-edge: rgba(23, 24, 26, .08); --pane-edge-strong: rgba(23, 24, 26, .14); --line-soft: rgba(23, 24, 26, .055);
    --ok: #15803d; --ember: #b8431c; --signal: #2231dd;
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  .expenses-page { background: var(--bg); color: var(--ink); font-family: var(--font-ui); font-size: 13px; line-height: 1.4; -webkit-font-smoothing: antialiased; overflow-x: clip; min-height: calc(100vh - var(--bm-navbar-height, 56px)); padding: 0; }
  button, input, select, textarea { font: inherit; color: inherit; }
  button { cursor: pointer; }
  ::selection { background: #d9ecff; color: var(--ink); }
  :focus-visible { outline: 2px solid var(--signal); outline-offset: 2px; }
  .pos { color: var(--ok); } .neg { color: var(--ember); }
  .muted { color: var(--ink-4); } .faint { color: var(--ink-5); }

  .page { max-width: 1400px; margin: 0 auto; padding: 24px 32px 100px; }
  .topbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 20px; }
  .crumb { display: flex; align-items: center; gap: 7px; font-size: 13px; color: var(--ink-5); white-space: nowrap; }
  .crumb b { color: var(--ink); font-weight: 500; }
  .crumb i { font-style: normal; color: #c6c6c2; }
  .crumb-more { border: 0; background: none; padding: 2px 4px; color: var(--ink-5); font-size: 15px; line-height: 1; border-radius: 6px; }
  .top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
  .month-pill { display: inline-flex; align-items: center; gap: 1px; height: 36px; padding: 0 4px; background: var(--surface); border-radius: 999px; }
  .month-pill button { width: 26px; height: 26px; border: 0; border-radius: 50%; background: none; color: var(--ink-4); font-size: 14px; display: grid; place-items: center; }
  .month-pill button:hover { background: #fff; color: var(--ink); }
  .month-pill b { padding: 0 6px; font-size: 12.5px; font-weight: 500; color: var(--ink-2); white-space: nowrap; }
  .icon-btn { width: 36px; height: 36px; flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--surface); color: var(--ink-3); transition: transform .2s cubic-bezier(.34,1.56,.64,1), background .15s, color .15s; }
  .icon-btn:hover { background: var(--surface-2); color: var(--ink); }
  .icon-btn:active { transform: scale(.92); }
  .icon-btn.on { background: var(--ink); color: #fff; }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 14px; border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff; color: var(--ink-2); font-size: 12.5px; font-weight: 500; white-space: nowrap; transition: transform .2s cubic-bezier(.34,1.56,.64,1), background .15s, border-color .15s, color .15s; }
  .btn:hover { background: var(--surface); border-color: var(--pane-edge-strong); color: var(--ink); }
  .btn:active { transform: scale(.95); }
  .btn.primary { background: var(--ink); border-color: var(--ink); color: #fff; }
  .btn.primary:hover { background: #2e2f33; border-color: #2e2f33; }
  .btn.subtle { border-color: transparent; background: transparent; color: var(--ink-4); }
  .btn.subtle:hover { background: var(--surface); color: var(--ink); }
  .btn.sm { height: 28px; padding: 0 11px; font-size: 11.5px; }

  /* ── 汇总卡 + rolling counter ── */
  .summary-row { --sum-h: 84px; position: relative; z-index: 30; display: flex; align-items: stretch; gap: 10px; margin-bottom: 12px; }
  .summary-grid { flex: 1 1 auto; min-width: 0; display: flex; align-items: stretch; gap: 10px; }
  .sum-card { flex: 1 1 0; max-width: 225px; height: var(--sum-h); background: var(--surface); border-radius: 15px; padding: 10px 12px 9px; min-width: 0; display: flex; flex-direction: column; transition: background .2s ease, transform .28s cubic-bezier(.22,1,.36,1); }
  .sum-card:hover { background: var(--surface-2); transform: translateY(-1px); }
  .sum-head { display: flex; align-items: center; gap: 6px; font-size: 11.5px; line-height: 16px; color: var(--ink-4); }
  .sum-head .pill { margin-left: auto; padding: 1px 7px; border-radius: 999px; background: #fff; border: 1px solid var(--pane-edge); font-size: 10px; line-height: 1.35; color: var(--ink-4); font-variant-numeric: tabular-nums; }
  .sum-value { margin-top: 4px; font-size: 21px; font-weight: 500; letter-spacing: -.03em; line-height: 25px; font-variant-numeric: tabular-nums; white-space: nowrap; display: flex; align-items: baseline; }
  .sum-value .cur { font-size: 13px; color: var(--ink-4); margin-right: 2px; font-weight: 400; letter-spacing: 0; }
  .roll-wrap { display: inline-flex; overflow: hidden; height: 1.15em; line-height: 1.15em; }
  .roll-wheel { display: inline-block; height: 1.15em; overflow: hidden; line-height: 1.15em; }
  .roll-digit { display: block; line-height: 1.15em; }
  .roll-digit.roll-in { animation: digitRoll .44s cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--d,0) * 18ms); }
  @keyframes digitRoll { 0% { opacity: 0; transform: translateY(72%); filter: blur(5px); } 60% { opacity: 1; filter: blur(1.6px); } 100% { opacity: 1; transform: none; filter: blur(0); } }
  .sum-hint { margin-top: 3px; font-size: 10.5px; line-height: 14px; color: var(--ink-5); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sum-card[data-tone="paid"] .sum-value { color: var(--ok); }
  .sum-card[data-tone="returned"] .sum-value { color: var(--ember); }

  /* ── workspace ── */
  .workspace { display: grid; grid-template-columns: 248px minmax(0, 1fr); gap: 16px; align-items: start; }
  .card { background: #fff; border: 1px solid var(--pane-edge); border-radius: 22px; box-shadow: 0 1px 2px rgba(23,24,26,.02); }

  /* 左栏：经费 */
  .rail { padding: 16px 12px 12px; position: sticky; top: 18px; }
  .rail-head { display: flex; align-items: center; gap: 6px; padding: 2px 8px 10px; color: var(--ink-4); font-size: 12px; }
  .rail-head b { color: var(--ink); font-weight: 500; font-size: 13px; }
  .rail-overview { margin: 0 4px 12px; padding: 12px 12px 11px; border-radius: 14px; background: var(--surface); }
  .ov-grid { display: grid; grid-template-columns: 1fr 1fr; row-gap: 3px; }
  .ov-k { font-size: 11px; color: var(--ink-5); } .ov-k.right { text-align: right; }
  .ov-v { font-size: 17px; font-weight: 500; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .ov-v.right { text-align: right; }
  .ov-bar { display: flex; height: 6px; margin-top: 10px; border-radius: 999px; background: #e7e7e4; overflow: hidden; }
  .ov-bar i { display: block; height: 100%; border-radius: 999px; transition: width .65s cubic-bezier(.22,1,.36,1); }
  .ov-bar i.paid { background: var(--ink); }
  .ov-bar i.pending { background: #b3b2ad; }
  .ov-note { display: flex; justify-content: space-between; margin-top: 6px; font-size: 10.5px; color: var(--ink-5); }
  .rail-divider { height: 1px; margin: 2px 6px 8px; background: var(--line-soft); }
  .fund-total, .fund-item { display: block; width: 100%; text-align: left; border: 0; background: none; border-radius: 12px; padding: 9px 10px; margin-bottom: 2px; transition: background .16s ease, transform .22s cubic-bezier(.22,1,.36,1); }
  .fund-total:hover, .fund-item:hover { background: var(--surface); }
  .fund-total:active, .fund-item:active { transform: scale(.985); }
  .fund-total.on, .fund-item.on { background: var(--surface-2); }
  .fund-total.on .fi-nm, .fund-item.on .fi-nm { font-weight: 600; }
  .fi-l1 { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
  .fi-nm { flex: 1; min-width: 0; font-size: 12.5px; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fi-n, .fi-pct { color: var(--ink-5); font-size: 10.5px; font-variant-numeric: tabular-nums; flex: none; }
  .fi-l2 { display: flex; align-items: baseline; gap: 5px; margin-top: 4px; font-size: 11px; color: var(--ink-5); font-variant-numeric: tabular-nums; }
  .fi-l2 .fi-of { margin-left: auto; color: var(--ink-5); }
  .fi-l2 .over, .fi-pct.over { color: var(--ember); font-weight: 500; }
  .fi-bar { display: flex; height: 4px; margin-top: 6px; border-radius: 999px; background: #e9e9e6; overflow: hidden; }
  .fi-bar i { display: block; height: 100%; border-radius: 999px; transition: width .65s cubic-bezier(.22,1,.36,1); }
  .fi-bar i.paid { background: var(--ink); } .fi-bar i.pending { background: #bcbbb6; }
  .rail-closed { width: 100%; display: flex; align-items: center; gap: 4px; padding: 8px 10px; border: 0; background: none; color: var(--ink-4); font-size: 12px; border-radius: 10px; }
  .rail-closed:hover { background: var(--surface); color: var(--ink); }
  .rail-actions { display: flex; gap: 8px; margin-top: 10px; padding: 0 2px; }
  .rail-actions button { flex: 1; height: 32px; border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff; font-size: 11.5px; color: var(--ink-3); transition: background .15s, color .15s, transform .2s cubic-bezier(.34,1.56,.64,1); }
  .rail-actions button:hover { background: var(--surface); color: var(--ink); }
  .rail-actions button:active { transform: scale(.95); }

  /* 主列 */
  .main-col { min-width: 0; display: flex; flex-direction: column; gap: 16px; }

  /* 表头工具栏 */
  .ledger-card { position: relative; overflow: hidden; }
  .pull-goo { position: absolute; left: 50%; top: 30px; width: 60px; height: 60px; margin: -30px 0 0 -30px; z-index: 0; pointer-events: none; display: grid; place-items: center; opacity: var(--pull-p, 0); scale: calc(.82 + var(--pull-p,0) * .18); }
  .ledger-card[data-phase="work"] .pull-goo { opacity: 1; scale: 1; animation: bal-spin .9s linear infinite; }
  .pull-goo .drop { grid-area: 1 / 1; width: 4px; height: 4px; border-radius: 999px; background: rgba(23,24,26,.32); transform: translate(calc(var(--dx,0) * 1px), calc(var(--dy,0) * 1px)); }
  @keyframes bal-spin { to { rotate: 360deg; } }
  .ledger-sheet { position: relative; z-index: 1; background: #fff; transform: translateY(var(--pull-at, 0px)); }
  .ledger-card[data-holding="true"] .ledger-sheet { cursor: grabbing; }
  .panel-toolbar { display: flex; align-items: center; gap: 12px; padding: 15px 20px 11px; flex-wrap: wrap; }
  .status-tabs { position: relative; display: inline-flex; gap: 2px; padding: 3px; border-radius: 999px; background: var(--surface); overflow-x: auto; max-width: 100%; }
  .seg-thumb { position: absolute; top: 3px; bottom: 3px; left: 0; border-radius: 999px; background: #fff; box-shadow: 0 1px 2px rgba(23,24,26,.08); pointer-events: none; z-index: 0; transition: transform .32s cubic-bezier(.22,1,.36,1), width .32s cubic-bezier(.22,1,.36,1); }
  .status-tabs .seg-thumb, .chart-seg .seg-thumb { top: 0; bottom: auto; }
  .status-tabs button { position: relative; z-index: 1; height: 28px; padding: 0 10px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-4); font-size: 12px; font-weight: 500; white-space: nowrap; transition: color .15s ease; }
  .status-tabs button:hover { color: var(--ink); }
  .status-tabs button.on { color: var(--ink); }
  .status-tabs .cnt { margin-left: 4px; font-size: 10.5px; color: var(--ink-5); font-variant-numeric: tabular-nums; }
  .toolbar-right { margin-left: auto; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .filterbar { display: flex; align-items: center; gap: 10px; padding: 0 20px 11px; flex-wrap: wrap; }
  .active-tag { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; background: var(--surface-2); color: var(--ink-2); font-size: 11.5px; }
  .active-tag button { border: 0; background: none; padding: 0; color: inherit; font-size: 12px; line-height: 1; }

  /* liquid toggle */
  .liq-toggle { display: inline-flex; align-items: center; gap: 8px; border: 0; background: none; padding: 0; color: var(--ink-3); font-size: 12px; }
  .liq-toggle .track { position: relative; width: 38px; height: 22px; border-radius: 999px; background: var(--surface-2); transition: background .22s ease; overflow: hidden; }
  .liq-toggle .drop { position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 999px; background: #fff; box-shadow: 0 1px 2px rgba(23,24,26,.2); transition: transform .42s cubic-bezier(.34,1.56,.64,1), width .34s cubic-bezier(.34,1.56,.64,1), border-radius .34s; }
  .liq-toggle[aria-pressed="true"] .track { background: var(--ink); }
  .liq-toggle[aria-pressed="true"] .drop { transform: translateX(16px); width: 18px; border-radius: 999px; }
  .liq-toggle:hover .drop { width: 18px; }
  .liq-toggle[aria-pressed="true"]:hover .drop { width: 19px; }

  /* 表格 */
  .ledger-head, .ledger-row { display: grid; grid-template-columns: 74px minmax(160px, 1fr) 146px 126px 66px 104px 78px; align-items: center; column-gap: 8px; }
  .ledger-head { padding: 9px 20px 8px; border-top: 1px solid var(--line-soft); border-bottom: 1px solid var(--pane-edge); font-size: 11px; color: var(--ink-5); }
  .ledger-head .r, .row-amt, .row-docs { text-align: right; }
  .rows { padding-bottom: 4px; }
  .row-wrap { position: relative; border-bottom: 1px solid var(--line-soft); }
  .row-wrap:last-child { border-bottom: 0; }
  .ledger-row { position: relative; padding: 10px 20px; cursor: pointer; transition: background .15s ease; }
  .ledger-row:hover { background: #fafafa; }
  .row-wrap.open .ledger-row { background: #fbfbfa; }
  .row-wrap.drop-target .ledger-row { background: var(--surface); }
  .row-wrap.drop-target .ledger-row::before {
    content: '松开上传凭证'; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
    z-index: 3; padding: 4px 12px; border-radius: 999px; background: var(--ink); color: #fff;
    font-size: 11.5px; font-weight: 500; line-height: 1.45; white-space: nowrap;
    box-shadow: 0 6px 18px rgba(23,24,26,.18); pointer-events: none;
  }
  .row-wrap.drop-target .ledger-row::after {
    content: ''; position: absolute; inset: 4px 10px; z-index: 2; border-radius: 12px;
    border: 1.5px dashed var(--ink); pointer-events: none;
  }
  .row-wrap.enter { animation: rowIn .42s cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--i,0) * 24ms); }
  @keyframes chartPop { from { opacity: 0; transform: translateY(.18em); filter: blur(2px); } to { opacity: 1; transform: none; filter: blur(0); } }
  @keyframes rowIn { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: none; } }
  .row-wrap.removing { animation: rowOut .32s cubic-bezier(.4,0,.6,1) both; }
  @keyframes rowOut { to { opacity: 0; transform: translateX(16px); max-height: 0; padding-top: 0; padding-bottom: 0; } }
  .row-date { font-size: 11.5px; color: var(--ink-5); font-variant-numeric: tabular-nums; }
  .row-what { min-width: 0; }
  .row-what b { display: block; font-size: 12.5px; font-weight: 500; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row-what .meta { display: flex; align-items: center; gap: 5px; margin-top: 3px; color: var(--ink-5); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row-what .dot { opacity: .5; }
  .row-fund { font-size: 12px; color: var(--ink-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row-status { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--ink-3); white-space: nowrap; }
  .row-status i { width: 6px; height: 6px; border-radius: 50%; flex: none; }
  .st-wait i { border: 1px solid var(--ink-5); background: transparent; }
  .st-todo i { background: var(--ink-4); }
  .st-going i { background: var(--ink); box-shadow: 0 0 0 2.5px rgba(23,24,26,.1); }
  .st-done i { background: var(--ok); }
  .st-back i { background: var(--ember); }
  .row-age { font-size: 10.5px; color: var(--ink-5); }
  .row-age.warm { color: #a57524; } .row-age.hot { color: var(--ember); font-weight: 500; }
  .row-docs { font-size: 11.5px; color: var(--ink-4); font-variant-numeric: tabular-nums; }
  .row-docs .missing { display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px; background: var(--surface); color: var(--ink-5); font-size: 10.5px; }
  .row-docs .has { display: inline-flex; align-items: center; gap: 4px; }
  .row-docs svg { width: 13px; height: 13px; stroke: currentColor; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .row-amt { font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; letter-spacing: -.01em; color: var(--ink); }
  .row-amt.void { color: var(--ink-5); text-decoration: line-through; text-decoration-color: rgba(23,24,26,.25); }
  .row-actions { display: flex; justify-content: flex-end; align-items: center; gap: 2px; opacity: 0; transition: opacity .15s ease; }
  .ledger-row:hover .row-actions, .row-wrap.open .row-actions, .row-actions:focus-within { opacity: 1; }
  .act-btn { position: relative; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px; background: none; color: var(--ink-5); display: inline-grid; place-items: center; transition: background .15s, color .15s, transform .2s cubic-bezier(.34,1.56,.64,1); }
  .act-btn:hover { background: var(--surface-2); color: var(--ink); }
  .act-btn:active { transform: scale(.88); }
  .act-btn svg { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

  /* hold to delete */
  .hold-btn { position: relative; overflow: hidden; }
  .hold-btn .hold-ring { position: absolute; inset: 0; transform: rotate(-90deg); pointer-events: none; }
  .hold-btn .hold-ring circle { fill: none; stroke: var(--ember); stroke-width: 2.2; stroke-dasharray: 35.2; stroke-dashoffset: 35.2; transition: stroke-dashoffset .08s linear; }
  .hold-btn.holding { color: var(--ember); background: #fdf1ee; }
  .hold-btn.holding .hold-ring circle { stroke-dashoffset: calc(35.2 * (1 - var(--hold, 0))); }
  .hold-btn.done { color: #fff; background: var(--ember); }

  /* 展开详情 */
  .ledger-foot { display: flex; align-items: center; justify-content: space-between; padding: 13px 20px; color: var(--ink-5); font-size: 11.5px; border-top: 1px solid var(--line-soft); }
  .row-detail { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows .46s cubic-bezier(.22,1,.36,1), opacity .3s ease; }
  .row-wrap.open .row-detail { grid-template-rows: 1fr; opacity: 1; }
  .row-detail-inner { overflow: hidden; }
  .detail-box { margin: 0 14px 14px; padding: 14px 16px; border-radius: 16px; background: var(--surface); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); gap: 16px; }
  .detail-block h4 { margin: 0 0 10px; font-size: 11.5px; font-weight: 500; color: var(--ink-4); display: flex; align-items: center; gap: 6px; }
  .detail-block h4 span { color: var(--ink-5); font-weight: 400; font-size: 11px; }
  .detail-wide { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; border-top: 1px solid var(--line-soft); padding-top: 12px; }
  .detail-actions { margin-left: auto; display: flex; gap: 8px; }

  /* step player */
  .step-player { padding: 4px 0 2px; }
  .step-track { position: relative; display: flex; justify-content: space-between; align-items: flex-start; }
  .step-line { position: absolute; left: 9px; right: 9px; top: 6px; height: 2px; background: #e3e3e0; border-radius: 2px; overflow: hidden; }
  .step-line i { display: block; height: 100%; width: 0%; background: var(--ink); border-radius: 2px; transition: width .7s cubic-bezier(.22,1,.36,1); }
  .step-node { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
  .step-node:last-child { align-items: flex-end; }
  .step-node:nth-child(2), .step-node:nth-child(3) { align-items: center; }
  .step-dot { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #d4d4d0; background: #fff; display: grid; place-items: center; transition: background .3s ease, border-color .3s ease, transform .4s cubic-bezier(.34,1.56,.64,1); }
  .step-dot::after { content: ""; width: 4px; height: 4px; border-radius: 50%; background: transparent; transition: background .3s; }
  .step-node.done .step-dot { background: var(--ink); border-color: var(--ink); }
  .step-node.done .step-dot::after { background: #fff; }
  .step-node.current .step-dot { border-color: var(--ink); transform: scale(1.16); box-shadow: 0 0 0 4px rgba(23,24,26,.08); }
  .step-node.current .step-dot::after { background: var(--ink); }
  .step-node.back .step-dot { border-color: var(--ember); background: var(--ember); }
  .step-name { font-size: 10.5px; color: var(--ink-5); white-space: nowrap; }
  .step-node.done .step-name, .step-node.current .step-name { color: var(--ink); font-weight: 500; }
  .step-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
  .step-advance, .step-retreat { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 12px; border: 1px solid var(--pane-edge-strong); border-radius: 999px; background: #fff; font-size: 11.5px; color: var(--ink-2); transition: background .15s, border-color .15s, color .15s, transform .2s cubic-bezier(.34,1.56,.64,1); }
  .step-advance:hover, .step-retreat:hover { background: #fff; border-color: var(--ink); color: var(--ink); }
  .step-advance:active, .step-retreat:active { transform: scale(.95); }
  .step-advance:disabled, .step-retreat:disabled { opacity: .38; cursor: default; }
  .step-retreat:not(:disabled) { color: var(--ink-4); }
  .returned-note { display: flex; align-items: center; gap: 8px; padding: 8px 10px; margin-bottom: 8px; border-radius: 10px; background: #fdf1ee; color: var(--ember); font-size: 11.5px; }

  /* checklist */
  .checklist { display: flex; flex-direction: column; gap: 4px; }
  .check-item { display: flex; align-items: center; gap: 9px; width: 100%; padding: 5px 6px; border: 0; background: none; border-radius: 8px; text-align: left; font-size: 12px; color: var(--ink-3); transition: background .15s; }
  .check-item:hover { background: #fff; }
  .check-box { width: 17px; height: 17px; border-radius: 5px; border: 1.5px solid var(--pane-edge-strong); display: grid; place-items: center; flex: none; transition: background .25s ease, border-color .25s ease, transform .34s cubic-bezier(.34,1.56,.64,1); }
  .check-box svg { width: 11px; height: 11px; stroke: #fff; fill: none; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 16; stroke-dashoffset: 16; transition: stroke-dashoffset .3s ease .06s; }
  .check-item[aria-pressed="true"] .check-box { background: var(--ink); border-color: var(--ink); }
  .check-item[aria-pressed="true"] .check-box svg { stroke-dashoffset: 0; }
  .check-item:active .check-box { transform: scale(.88); }
  .check-label { position: relative; transition: color .25s ease; }
  .check-label::after { content: ""; position: absolute; left: 0; top: 50%; height: 1px; width: 100%; background: var(--ink-4); transform: scaleX(0); transform-origin: left center; transition: transform .3s cubic-bezier(.22,1,.36,1); }
  .check-item[aria-pressed="true"] .check-label { color: var(--ink-5); }
  .check-item[aria-pressed="true"] .check-label::after { transform: scaleX(1); }

  /* receipts */
  .receipt-list { display: flex; flex-direction: column; gap: 5px; margin-bottom: 8px; }
  .receipt-item { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 9px; background: #fff; font-size: 11.5px; animation: receiptIn .38s cubic-bezier(.22,1,.36,1) both; }
  @keyframes receiptIn { from { opacity: 0; transform: translateY(5px) scale(.98); } to { opacity: 1; transform: none; } }
  .receipt-item svg { width: 14px; height: 14px; stroke: var(--ink-4); fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .receipt-item .nm { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--ink-2); }
  .receipt-item .sz { color: var(--ink-5); font-size: 10.5px; flex: none; }
  .receipt-item .receipt-del { width: 22px; height: 22px; padding: 0; margin-right: -4px; border: 0; border-radius: 6px; background: none; color: var(--ink-5); display: inline-grid; place-items: center; flex: none; cursor: pointer; transition: background .15s ease, color .15s ease, opacity .15s ease, transform .2s cubic-bezier(.34,1.56,.64,1); }
  .receipt-item .receipt-del:hover { background: #fdf1ee; color: var(--ember); }
  .receipt-item .receipt-del:active { transform: scale(.86); }
  .receipt-item .receipt-del:disabled { opacity: .35; cursor: default; }
  .receipt-item .receipt-del svg { width: 12px; height: 12px; stroke: currentColor; stroke-width: 2.1; }
  .dropzone { display: flex; align-items: center; justify-content: center; gap: 7px; min-height: 40px; padding: 8px; border: 1.5px dashed var(--pane-edge-strong); border-radius: 12px; color: var(--ink-5); font-size: 11px; text-align: center; transition: border-color .2s, background .2s, transform .2s cubic-bezier(.34,1.56,.64,1); }
  .dropzone.drag { border-color: var(--ink); background: #fff; color: var(--ink-2); transform: scale(1.015); }
  .dropzone button { border: 0; background: none; padding: 0; color: var(--ink-2); font-size: 11.5px; text-decoration: underline; text-underline-offset: 2px; }
  .upload-bar { height: 3px; margin-top: 6px; border-radius: 999px; background: #e5e5e2; overflow: hidden; }
  .upload-bar i { display: block; height: 100%; width: 0%; background: var(--ink); border-radius: 999px; transition: width .2s linear; }

  /* mini stacked chart */
  .chart-card { padding: 16px 20px 14px; border: 1px solid var(--pane-edge); border-radius: 22px; background: #fff; position: relative; user-select: none; box-shadow: 0 1px 2px rgba(23,24,26,.02); }
  .chart-head { display: flex; align-items: flex-start; gap: 12px; }
  .chart-title { font-size: 14px; font-weight: 500; letter-spacing: -.01em; }
  .chart-sub { margin-top: 2px; font-size: 11.5px; color: var(--ink-5); }
  .chart-fig { margin-left: auto; display: flex; align-items: baseline; gap: 6px; }
  .chart-fig .num { font-size: 20px; font-weight: 500; letter-spacing: -.025em; font-variant-numeric: tabular-nums; }
  .chart-fig .unit { font-size: 11px; color: var(--ink-5); }
  .chart-seg { display: inline-flex; padding: 2px; border-radius: 999px; background: var(--surface); position: relative; }
  .chart-seg .seg-thumb { top: 2px; bottom: 2px; }
  .chart-seg button { position: relative; z-index: 1; height: 26px; padding: 0 11px; border: 0; background: none; border-radius: 999px; font-size: 11.5px; color: var(--ink-4); font-weight: 500; }
  .chart-seg button.on { color: var(--ink); }
  .stb-plot2 { position: relative; height: 96px; margin-top: 8px; cursor: crosshair; touch-action: none; }
  .stb-col2 { position: absolute; top: 0; bottom: 0; }
  .stb-bar2 { position: absolute; left: 0; right: 0; border-radius: 2.5px; background: var(--c); transition: height .62s cubic-bezier(.22,1,.36,1) calc(var(--i) * 6ms), bottom .62s cubic-bezier(.22,1,.36,1) calc(var(--i) * 6ms), background-color .16s ease; }
  .stb-base2 { position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: rgba(23,24,26,.12); pointer-events: none; }
  .stb-ring2 { position: absolute; top: 0; left: 0; border: 1.5px solid var(--ink-4); border-radius: 5.5px; opacity: 0; pointer-events: none; transition: opacity .16s ease; }
  .chart-card[data-scrub] .stb-ring2 { opacity: 1; }
  .chart-card[data-scrub] .stb-col2:not([data-on]) .stb-bar2 { background-color: color-mix(in srgb, var(--c) 36%, #fff); }
  .stb-tip2 { position: absolute; top: 0; left: 0; width: 144px; padding: 8px 10px; border-radius: 10px; background: #fff; border: 1px solid rgba(23,24,26,.1); box-shadow: 0 8px 22px rgba(23,24,26,.08); font-size: 11.5px; line-height: 16px; pointer-events: none; opacity: 0; transition: opacity .16s ease; z-index: 3; }
  .chart-card[data-scrub] .stb-tip2 { opacity: 1; }
  .stb-tip2 .th { display: flex; justify-content: space-between; color: var(--ink-5); margin-bottom: 3px; }
  .stb-tip2 .th b { color: var(--ink); font-weight: 500; font-variant-numeric: tabular-nums; }
  .stb-tip2 .tr { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
  .stb-tip2 .tr i { width: 7px; height: 7px; border-radius: 2px; background: var(--c); flex: none; }
  .stb-tip2 .tr span { flex: 1; color: var(--ink-3); }
  .stb-tip2 .tr b { font-weight: 400; color: var(--ink); font-variant-numeric: tabular-nums; }
  .stb-axis2 { display: flex; justify-content: space-between; margin-top: 5px; font-size: 10.5px; color: var(--ink-5); font-variant-numeric: tabular-nums; }

  /* ── Seek ── */
  .sek { position: relative; display: block; flex: none; width: var(--w, 40px); height: 40px; font-family: var(--font-ui); }
  .sek-skin { position: relative; width: 100%; height: 40px; border-radius: 999px; background: var(--surface); overflow: hidden; isolation: isolate; transform: translate(var(--lx,0), var(--ly,0)) scale(var(--sk,1)); transition: transform 220ms cubic-bezier(.22,1,.36,1), background 220ms ease; }
  .sek[data-open="true"] .sek-skin { background: #fff; cursor: text; box-shadow: inset 0 0 0 1px var(--pane-edge-strong), 0 0 0 3px rgba(23,24,26,.05); }
  .sek:not([data-open="true"]) .sek-skin:hover { --sk: 1.045; background: var(--surface-2); }
  .sek:not([data-open="true"])[data-press="true"] .sek-skin { --sk: .93; transition: transform 160ms cubic-bezier(.22,1,.36,1); }
  .sek-lens { position: absolute; left: 11.5px; top: 50%; width: 17px; height: 17px; margin-top: -8.5px; fill: none; stroke: var(--ink-3); stroke-width: 1.5; stroke-linecap: round; pointer-events: none; transition: stroke 220ms, stroke-width 220ms; }
  .sek-skin:hover .sek-lens { stroke: var(--ink); } .sek[data-open="true"] .sek-lens { stroke: var(--ink-4); } .sek[data-busy="true"] .sek-lens { stroke: var(--ink-2); stroke-width: 1.8; }
  .sek-field { position: absolute; left: 36px; right: 14px; top: 0; height: 100%; padding: 0; border: 0; background: none; font: inherit; font-size: 13px; color: var(--ink); outline: none; opacity: var(--say,0); transform: translateX(calc((1 - var(--say,0)) * -6px)); pointer-events: var(--say-hit, none); }
  .sek[data-open="true"] .sek-field { --say-hit: auto; }
  .sek-field::placeholder { color: var(--ink-5); }
  .sek-hit { position: absolute; inset: 0; border: 0; border-radius: inherit; background: none; cursor: pointer; z-index: 2; }

  /* ── Liquid create ── */
  .crt-stage { position: relative; flex: none; height: 36px; width: var(--stage-w, 102px); font-family: var(--font-ui); }
  .crt-blobs { position: absolute; inset: 0; pointer-events: none; }
  .crt-body { position: absolute; right: 0; top: 0; width: var(--w,102px); height: var(--h,36px); border-radius: var(--r,18px); background: var(--ink); z-index: 1; box-shadow: 0 2px 6px rgba(23,24,26,.14); transition: scale 420ms cubic-bezier(.22,1,.36,1), background 200ms ease, box-shadow 240ms ease; }
  .crt-stage[data-open="true"] .crt-body { background: #fff; box-shadow: 0 0 0 1px var(--pane-edge), 0 18px 42px rgba(23,24,26,.16); }
  .crt-stage[data-sink="true"] .crt-body, .crt-stage[data-sink="true"] .crt-pill { scale: .94; }
  .crt-stage[data-sink="true"] .crt-body { transition: scale 160ms cubic-bezier(.22,1,.36,1); }
  .crt-pill { position: absolute; right: 0; top: 0; width: 100%; height: 36px; display: flex; align-items: center; justify-content: center; gap: 6px; border: 0; background: none; color: #fff; font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; z-index: 2; border-radius: 999px; transition: opacity 160ms ease, scale 420ms cubic-bezier(.22,1,.36,1); }
  .crt-stage[data-open="true"] .crt-pill { opacity: 0; pointer-events: none; }
  .crt-glyph { display: grid; place-items: center; } .crt-glyph svg { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; }
  .crt-say { display: block; overflow: hidden; white-space: nowrap; text-align: left; } .crt-say > span { display: inline-block; }
  .crt-panel { position: absolute; right: 0; top: 0; width: 212px; height: 166px; padding: 12px; pointer-events: none; z-index: 3; opacity: 0; color: var(--ink); transition: opacity 140ms ease; }
  .crt-stage[data-open="true"] .crt-panel { pointer-events: auto; opacity: 1; }
  .crt-menu { margin: 0; padding: 0; list-style: none; display: grid; align-content: start; gap: 2px; }
  .crt-item { opacity: 0; transform: translateY(6px); transition: opacity 160ms ease, transform 220ms cubic-bezier(.22,1,.36,1); }
  .crt-stage[data-open="true"] .crt-item { opacity: 1; transform: none; }
  .crt-item button { position: relative; isolation: isolate; width: 100%; display: flex; align-items: center; gap: 12px; height: 34px; padding: 0 14px; border: 0; border-radius: 999px; background: none; color: var(--ink-3); font: inherit; font-size: 13px; text-align: left; cursor: pointer; transition: color 200ms ease; }
  .crt-item button:hover { color: var(--ink); }
  .crt-item button::before { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: var(--surface); opacity: 0; transition: opacity 200ms ease; pointer-events: none; }
  .crt-item button:hover::before { opacity: 1; }
  .crt-item :deep(svg) { width: 16px; height: 16px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .crt-icon-wrap { display: inline-flex; flex: none; }

  /* ── Label Input ── */
  .lbi { position: relative; font-family: var(--font-ui); display: block; width: 100%; padding-top: 12px; }
  .lbi-box { position: relative; width: 100%; height: 52px; cursor: text; }
  .lbi-ring { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; display: block; }
  .lbi-ring path { fill: none; stroke: #b8b7b2; stroke-width: 1; stroke-linecap: butt; transition: stroke 220ms ease, stroke-width 220ms ease; }
  .lbi[data-focus="true"] .lbi-ring path { stroke: var(--ink); stroke-width: 1.5; }
  .lbi-gap { stroke-dasharray: var(--gap-len, 16) 999; stroke-dashoffset: 0; transition: stroke 220ms ease, stroke-width 220ms ease, stroke-dashoffset 420ms cubic-bezier(.22,1,.36,1); }
  .lbi[data-up="true"] .lbi-gap { stroke-dashoffset: calc(var(--gap-len, 16) * -1); }
  .lbi-label { position: absolute; left: var(--lbi-x,16px); top: 50%; font-family: var(--font-ui); font-size: 14px; line-height: 1; letter-spacing: -.01em; white-space: pre; color: var(--ink-5); transform-origin: left center; transform: translateY(-50%); transition: transform 420ms cubic-bezier(.22,1,.36,1), color 220ms ease; pointer-events: none; }
  .lbi[data-up="true"] .lbi-label { transform: translateY(-50%) translateY(-26px) scale(.78); color: var(--ink-4); }
  .lbi[data-focus="true"] .lbi-label { color: var(--ink); }
  .lbi-label span { display: inline-block; }
  .lbi[data-focus="true"] .lbi-label span { animation: lbi-hop 460ms cubic-bezier(.3,.7,.3,1) both; animation-delay: calc(var(--i) * 24ms); }
  @keyframes lbi-hop { 0% { transform: translateY(0); } 38% { transform: translateY(-3px); } 100% { transform: translateY(0); } }
  .lbi-field { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0 0 0 var(--lbi-x,16px); border: 0; border-radius: inherit; background: transparent; box-shadow: none; font-family: var(--font-ui); font-size: 14px; letter-spacing: -.01em; color: var(--ink); outline: none; }
  .lbi-field:focus, .field input.lbi-field, .field input.lbi-field:focus { border: 0 !important; background: transparent !important; box-shadow: none !important; }
  .lbi-box:hover .lbi-ring path { stroke: var(--ink-4); }
  .lbi[data-focus="true"] .lbi-box:hover .lbi-ring path { stroke: var(--ink); stroke-width: 1.5; }

  /* toast stack */
  .toast-stack { position: fixed; right: 24px; bottom: 24px; width: 330px; height: 200px; z-index: 300; pointer-events: none; }
  .toast-item { position: absolute; right: 0; bottom: 0; max-width: 100%; pointer-events: auto; cursor: pointer; transform: translateY(calc(var(--depth, 0) * -9px)) scale(calc(1 - var(--depth, 0) * .035)); opacity: calc(1 - var(--depth, 0) * .16); transition: transform .46s cubic-bezier(.34,1.56,.64,1), opacity .3s ease; }
  .toast-stack:hover .toast-item { transform: translateY(calc(var(--depth, 0) * -48px)) scale(1); opacity: 1; }
  .toast-pill { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; padding: 10px 15px; border-radius: 999px; background: var(--ink); color: #fff; font-size: 12.5px; font-weight: 500; box-shadow: 0 10px 28px rgba(23,24,26,.22); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; animation: toastPop .42s cubic-bezier(.34,1.56,.64,1) both; }
  @keyframes toastPop { from { opacity: 0; transform: translateY(16px) scale(.86); } to { opacity: 1; transform: none; } }
  .toast-pill :deep(svg) { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .toast-ic { display: inline-flex; align-items: center; flex: none; }

  @media (max-width: 1120px) {
    .workspace { grid-template-columns: 1fr; }
    .rail { position: static; }
    .ledger-head, .ledger-row { grid-template-columns: 68px minmax(140px,1fr) 120px 110px 50px 96px 64px; }
    .detail-box { grid-template-columns: 1fr; }
  }
  @media (max-width: 760px) {
    .page { padding: 16px 14px 80px; }
    .summary-row { flex-wrap: wrap; padding-top: 44px; }
    .summary-grid { display: grid; grid-template-columns: 1fr 1fr; flex: 1 1 100%; }
    .sum-card { max-width: none; }
    .ledger-head { display: none; }
    .ledger-row { grid-template-columns: 1fr auto; row-gap: 4px; }
    .row-date, .row-fund, .row-docs, .row-status { display: none; }
    .row-actions { grid-column: 2; grid-row: 1; }
    .row-amt { grid-column: 1; text-align: left; font-size: 12px; }
    .row-what { grid-column: 1 / -1; }
  }

  /* Vue 适配补充 */
  .crt-body { transition: width .30s cubic-bezier(.22,1,.36,1), height .30s cubic-bezier(.22,1,.36,1), border-radius .30s cubic-bezier(.22,1,.36,1), background .2s ease, box-shadow .24s ease, scale .42s cubic-bezier(.22,1,.36,1); }
  .crt-stage[data-sink="true"] .crt-body { transition: scale .16s cubic-bezier(.22,1,.36,1); }
  .kept-scope { display: none; }
  .toast-item.leaving { opacity: 0 !important; transform: translateY(10px) scale(.94) !important; transition: opacity .22s ease, transform .28s cubic-bezier(.4,0,.6,1) !important; }
  .expense-overlay-leave { display: none; }
  .fund-actions-inline { display: inline-flex; align-items: center; gap: 4px; }
  .fund-edit-mini { width: 26px; height: 26px; border: 0; border-radius: 7px; background: none; color: var(--ink-4); cursor: pointer; display: inline-grid; place-items: center; transition: background .15s, color .15s; }
  .fund-edit-mini:hover { background: var(--surface-2); color: var(--ink); }
  .fund-edit-mini svg { width: 13px; height: 13px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .detail-hold-slot { display: inline-flex; }

  /* ── 汇总行右上角小图标：搜索 / 记一笔 ── */
  .summary-actions { position: absolute; top: 0; right: 0; z-index: 40; display: flex; align-items: center; gap: 8px; height: 36px; }
  .summary-actions .sek { position: relative; flex: none; width: var(--w, 36px); height: 36px; z-index: 2; }
  .summary-actions .sek-skin { width: 100%; height: 36px; border-radius: 999px; background: var(--surface); transition: transform 220ms cubic-bezier(.22,1,.36,1), background 220ms ease, box-shadow 220ms ease; }
  .summary-actions .sek:not([data-open="true"]) .sek-skin:hover { --sk: 1.045; background: var(--surface-2); }
  .summary-actions .sek[data-open="true"] .sek-skin { background: #fff; box-shadow: inset 0 0 0 1px var(--pane-edge-strong), 0 0 0 3px rgba(23,24,26,.05); }
  .summary-actions .sek-lens { left: 50%; top: 50%; width: 17px; height: 17px; margin: -8.5px 0 0 -8.5px; transition: left .22s cubic-bezier(.22,1,.36,1), margin .22s cubic-bezier(.22,1,.36,1), stroke 220ms, stroke-width 220ms; }
  .summary-actions .sek[data-open="true"] .sek-lens { left: 15px; margin-left: 0; stroke: var(--ink-4); }
  .summary-actions .sek-field { left: 35px; right: 13px; font-size: 12.5px; }
  .summary-actions .crt-stage { position: relative; flex: none; width: 36px; height: 36px; z-index: 1; }
  .summary-actions .crt-stage[data-open="true"] { z-index: 5; }
  .summary-actions .crt-pill { height: 36px; border-radius: 999px; }
  .summary-actions .crt-say { display: none; }
  .summary-actions .crt-glyph svg { width: 15px; height: 15px; }
  .summary-actions .crt-stage:not([data-open="true"]):hover .crt-body { background: #2e2f33; }
  .summary-actions .crt-stage[data-open="true"] .crt-body { background: #fff; box-shadow: 0 0 0 1px var(--pane-edge), 0 18px 42px rgba(23,24,26,.16); }

</style>
