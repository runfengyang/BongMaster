<template>
  <div class="fx-root">
    <!-- ═══════════ 固定资产详情整页 ═══════════ -->
    <template v-if="detailAsset">
      <div class="fx-detail-page">
        <div class="fx-detail-top">
          <button class="fx-back-btn" type="button" @click="backFromDetail">
            <svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>
            返回
          </button>
          <div class="fx-detail-title">
            <div class="fx-title-row">
              <h1>{{ detailAsset.name }}</h1>
              <span class="fx-status-pill" :class="{ closed: detailAsset.status !== 'active' }">{{ detailAsset.status === 'active' ? '使用中' : '已处置' }}</span>
              <span class="fx-cat-tag" :class="catTag(detailAsset.category)">{{ detailAsset.category }}</span>
              <span class="fx-type-tag">{{ detailAsset.usage }}</span>
            </div>
            <p>
              购置 {{ detailAsset.purchaseDate || '—' }} · {{ detailAsset.accountName }}
              <template v-if="detailAsset.status !== 'active' && detailAsset.disposedAt"> · 处置 {{ detailAsset.disposedAt.slice(0, 10) }}</template>
              · 手动重估（{{ detailAsset.valuationMethod === 'straight_line' ? '直线折旧' : '行情/市值重估' }}）
            </p>
          </div>
          <div class="fx-detail-actions">
            <template v-if="detailAsset.status === 'active'">
              <button class="fx-btn sm" @click="openValuationModal(detailAsset)">重估</button>
              <button class="fx-btn sm" @click="openAssetModal(detailAsset)">编辑</button>
              <button class="fx-btn sm" @click="openDisposalModal(detailAsset)">处置</button>
            </template>
            <button class="fx-btn sm danger" @click="removeAsset(detailAsset)">删除</button>
          </div>
        </div>

        <div class="fx-kpi-grid fx-prod-kpis">
          <div class="fx-kpi fx-anim-card" style="--i:0">
            <div class="fx-kpi-head"><span>{{ detailAsset.status === 'active' ? '当前估值' : '处置作价' }}</span><span class="fx-kpi-badge">{{ detailAsset.status === 'active' ? '账面价值' : '已清零' }}</span></div>
            <div class="fx-kpi-value">{{ fmt(detailAsset.status === 'active' ? detailAsset.currentValue : detailAsset.disposalProceeds) }}</div>
            <div class="fx-kpi-hint">
              {{ detailAsset.status === 'active' ? `财务账户余额 ${fmt(detailAsset.accountBalance)}` : `原账面价值 ${fmt(detailAsset.disposalProceeds - detailAsset.disposalGainLoss)}` }}
            </div>
          </div>
          <div class="fx-kpi fx-anim-card" style="--i:1">
            <div class="fx-kpi-head"><span>{{ detailAsset.status === 'active' ? '累计估值变动' : '处置损益' }}</span><span class="fx-kpi-badge">{{ detailAsset.status === 'active' ? fmtPct(detailAsset.valuationChangeRate) : '单独记录' }}</span></div>
            <div class="fx-kpi-value" :class="cls(detailAsset.status === 'active' ? detailAsset.valuationChange : detailAsset.disposalGainLoss)">
              {{ fmtSignedMoney(detailAsset.status === 'active' ? detailAsset.valuationChange : detailAsset.disposalGainLoss) }}
            </div>
            <div class="fx-kpi-hint">{{ detailAsset.status === 'active' ? '相对购置成本 · 不计入日常收支' : '处置作价 − 处置时账面价值' }}</div>
          </div>
          <div class="fx-kpi fx-anim-card" style="--i:2">
            <div class="fx-kpi-head"><span>购置成本</span></div>
            <div class="fx-kpi-value">{{ fmt(detailAsset.purchaseCost) }}</div>
            <div class="fx-kpi-hint">{{ detailAsset.purchaseDate || '—' }} 购置 · {{ detailAsset.usage }}</div>
          </div>
          <div class="fx-kpi fx-anim-card" style="--i:3">
            <div class="fx-kpi-head"><span>关联贷款未偿</span><span class="fx-kpi-badge">{{ detailAssetLoans.length }} 笔</span></div>
            <div class="fx-kpi-value">{{ detailAssetLoans.length ? fmt(relatedLoanOutstanding) : '—' }}</div>
            <div class="fx-kpi-hint">{{ detailAssetLoans.length ? '贷款本金作为负债单独管理' : '未关联贷款' }}</div>
          </div>
        </div>

        <div class="fx-grid detail-main">
          <div class="fx-panel fx-detail-chart-panel">
            <div class="fx-panel-head">
              <div>
                <h3>估值走势</h3>
                <p v-if="detailChart">{{ detailChart.startDate }} ~ {{ detailChart.endDate }} · 手动重估记录</p>
                <p v-else>尚未录入重估记录</p>
              </div>
              <div class="right" v-if="detailChart">
                <span class="fx-chart-note">最高 {{ fmt(detailChart.max) }} · 最低 {{ fmt(detailChart.min) }}</span>
              </div>
            </div>
            <template v-if="detailChart">
              <div class="fx-chart-wrap" @pointermove="onDetailChartMove" @pointerleave="detailHoverIdx = null">
                <svg :key="detailChart.key" viewBox="0 0 720 220" class="fx-line-svg" role="img" aria-label="固定资产估值走势">
                  <defs>
                    <linearGradient id="fxDetailAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#17181a" stop-opacity="0.12"/>
                      <stop offset="100%" stop-color="#17181a" stop-opacity="0"/>
                    </linearGradient>
                  </defs>
                  <template v-for="g in detailChart.grid" :key="g.y">
                    <line x1="48" :y1="g.y" x2="704" :y2="g.y" stroke="rgba(23,24,26,.06)" stroke-width="1"/>
                    <text x="40" :y="g.y + 3.5" text-anchor="end" font-size="9.5" fill="#85847e">{{ g.label }}</text>
                  </template>
                  <path class="fx-anim-area" :d="detailChart.areaPath" fill="url(#fxDetailAreaGrad)"/>
                  <path class="fx-anim-line" pathLength="1" :d="detailChart.linePath" fill="none" stroke="#17181a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
                  <circle v-for="(pt, idx) in detailChart.points" :key="'dp-' + idx" :cx="pt.x" :cy="pt.y" r="3.2" fill="#17181a" stroke="#fff" stroke-width="1.6"/>
                  <text v-for="lb in detailChart.xLabels" :key="lb.key" :x="lb.x" y="214" text-anchor="middle" font-size="9.5" fill="#85847e">{{ lb.label }}</text>
                </svg>
                <template v-if="detailHoverInfo">
                  <i class="fx-guide" :style="{ left: detailHoverInfo.leftPct + '%' }"></i>
                  <i class="fx-tip-dot" :style="{ left: detailHoverInfo.leftPct + '%', top: detailHoverInfo.topPct + '%' }"></i>
                  <div class="fx-chart-tip" :style="detailTipStyle">
                    <div class="t">{{ detailHoverInfo.date }}</div>
                    <div class="r"><span>估值</span><b>{{ fmt(detailHoverInfo.value) }}</b></div>
                    <div class="r"><span>变动</span><b :class="cls(detailHoverInfo.change)">{{ fmtSignedMoney(detailHoverInfo.change) }}</b></div>
                    <div v-if="detailHoverInfo.note" class="n">{{ detailHoverInfo.note }}</div>
                  </div>
                </template>
              </div>
            </template>
            <div v-else class="fx-empty compact-empty">
              <b>暂无估值曲线</b>
              <span>点击「重估」录入当前市值后，这里会生成价值曲线。</span>
            </div>
          </div>

          <div class="fx-detail-side">
            <div class="fx-panel fx-detail-mini">
              <div class="fx-panel-head" style="margin-bottom:8px;">
                <div>
                  <h3>资产信息</h3>
                  <p>估值变动只调账面价值，不生成收支</p>
                </div>
              </div>
              <div class="fx-detail-rows">
                <div><span>资产类别</span><b>{{ detailAsset.category }} · {{ detailAsset.usage }}</b></div>
                <div><span>购置日期</span><b>{{ detailAsset.purchaseDate || '—' }}</b></div>
                <div><span>购置成本</span><b>{{ fmt(detailAsset.purchaseCost) }}</b></div>
                <div><span>估值方式</span><b style="font-weight:500;">{{ detailAsset.valuationMethod === 'straight_line' ? '直线折旧' : '手动重估' }}</b></div>
                <div><span>财务账户</span><b style="font-weight:500;">{{ detailAsset.accountName }}</b></div>
                <div><span>购置扣款账户</span><b style="font-weight:500;">{{ detailAsset.purchaseAccountName || '未关联' }}</b></div>
                <div><span>备注</span><b style="font-weight:500;text-align:right;">{{ detailAsset.note || '—' }}</b></div>
              </div>
            </div>

            <div v-if="detailAsset.status !== 'active'" class="fx-panel fx-detail-mini">
              <div class="fx-panel-head" style="margin-bottom:8px;">
                <div>
                  <h3>处置信息</h3>
                  <p>处置损益单独记录，不进日常收支</p>
                </div>
              </div>
              <div class="fx-detail-rows">
                <div><span>处置日期</span><b>{{ String(detailAsset.disposedAt || '').slice(0, 10) || '—' }}</b></div>
                <div><span>处置作价</span><b>{{ fmt(detailAsset.disposalProceeds) }}</b></div>
                <div><span>处置损益</span><b :class="cls(detailAsset.disposalGainLoss)">{{ fmtSignedMoney(detailAsset.disposalGainLoss) }}</b></div>
                <div><span>收款账户</span><b style="font-weight:500;">{{ detailAsset.disposalAccountName || '未关联' }}</b></div>
                <div><span>处置备注</span><b style="font-weight:500;text-align:right;">{{ detailAsset.disposalNote || '—' }}</b></div>
              </div>
            </div>

            <div v-if="detailAssetLoans.length" class="fx-panel fx-detail-mini">
              <div class="fx-panel-head" style="margin-bottom:8px;">
                <div>
                  <h3>关联贷款</h3>
                  <p>本金为负债账户，利息计入支出</p>
                </div>
              </div>
              <div class="fx-detail-rows">
                <div v-for="l in detailAssetLoans" :key="l.id">
                  <span>{{ l.name }}<small v-if="l.outstanding <= 0.005"> · 已结清</small></span>
                  <b>{{ fmt(l.outstanding) }}</b>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="fx-panel flush">
          <div class="fx-panel-head padded">
            <div>
              <h3>重估 / 处置记录 <span class="fx-count-badge">{{ detailAsset.valuations.length }}</span></h3>
              <p>按时间倒序 · 记录每次账面价值变化</p>
            </div>
          </div>
          <div v-if="detailValuationsDesc.length" class="fx-table-wrap" style="margin-top:4px;">
            <table class="fx-table">
              <thead><tr><th>日期</th><th>类型</th><th class="r">原估值</th><th class="r">新估值</th><th class="r">账面变动</th><th>说明</th></tr></thead>
              <tbody>
                <tr v-for="v in detailValuationsDesc" :key="v.id">
                  <td class="num muted">{{ String(v.valuedAt).slice(0, 10) }}</td>
                  <td><span class="fx-type-tag" :class="sourceTag(v.source)">{{ sourceLabel(v.source) }}</span></td>
                  <td class="r num muted">{{ v.previousValue ? fmt(v.previousValue) : '—' }}</td>
                  <td class="r num"><b>{{ fmt(v.value) }}</b></td>
                  <td class="r num" :class="cls(v.changeAmount)"><b>{{ v.changeAmount ? fmtSignedMoney(v.changeAmount) : '—' }}</b></td>
                  <td class="muted">{{ v.note || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="fx-empty small-empty">暂无记录</div>
        </div>
      </div>
    </template>

    <template v-if="!detailAsset">
      <div class="fx-toolbar">
        <div class="fx-seg" role="tablist" aria-label="固定资产页面">
          <button :class="{ on: activeTab === 'overview' }" @click="activeTab = 'overview'">概览</button>
          <button :class="{ on: activeTab === 'assets' }" @click="activeTab = 'assets'">资产 <span class="count">{{ assets.length }}</span></button>
          <button :class="{ on: activeTab === 'loans' }" @click="activeTab = 'loans'">贷款 <span class="count">{{ loans.length }}</span></button>
          <button :class="{ on: activeTab === 'valuations' }" @click="activeTab = 'valuations'">重估 <span class="count">{{ valuationRows.length }}</span></button>
        </div>
        <div class="fx-toolbar-right">
          <span class="fx-sync-stamp" :class="{ off: !summary.activeCount }">
            <i></i>{{ summary.activeCount ? `${summary.activeCount} 项使用中 · ${summary.disposedCount} 项已处置` : '尚未登记固定资产' }}
          </span>
          <button class="fx-btn" :disabled="busy" @click="openLoanModal()">
            <svg viewBox="0 0 24 24"><path d="M4 7h16v10H4z"/><path d="M8 12h8"/></svg>
            新增贷款
          </button>
          <button class="fx-btn primary" :disabled="busy" @click="openAssetModal()">
            <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
            新增固定资产
          </button>
        </div>
      </div>

      <div v-if="loadError" class="fx-callout error"><span>{{ loadError }}</span></div>

      <!-- ═══════════ 概览 ═══════════ -->
      <section v-show="activeTab === 'overview'" class="fx-tab">
        <div class="fx-kpi-grid">
          <div class="fx-kpi">
            <div class="fx-kpi-head"><span>固定资产总值</span><span class="fx-kpi-badge">{{ summary.activeCount }} 项使用中</span></div>
            <div class="fx-kpi-value">{{ fmt(summary.totalValue) }}</div>
            <div class="fx-kpi-hint">{{ summary.categories.length ? summary.categories.map(c => `${c.name} ${fmt(c.value)}`).join(' · ') : '尚无固定资产' }}</div>
          </div>
          <div class="fx-kpi">
            <div class="fx-kpi-head"><span>累计估值变动</span><span class="fx-kpi-badge">相对购置成本</span></div>
            <div class="fx-kpi-value" :class="cls(summary.totalValueChange)">{{ fmtSignedMoney(summary.totalValueChange) }}</div>
            <div class="fx-kpi-hint">
              购置成本 {{ fmt(summary.totalCost) }}
              <span class="num" :class="cls(summary.totalValueChange)">{{ fmtPct(summary.totalValueChangeRate) }}</span>
            </div>
          </div>
          <div class="fx-kpi">
            <div class="fx-kpi-head"><span>未偿贷款</span><span class="fx-kpi-badge">{{ summary.loanCount }} 笔</span></div>
            <div class="fx-kpi-value" :class="summary.totalLoansOutstanding > 0 ? 'neg' : ''">{{ fmt(summary.totalLoansOutstanding) }}</div>
            <div class="fx-kpi-hint">本金作为负债账户 · 月供利息计入支出</div>
          </div>
          <div class="fx-kpi">
            <div class="fx-kpi-head"><span>固定资产净值</span><span class="fx-kpi-badge">总值 − 贷款</span></div>
            <div class="fx-kpi-value">{{ fmt(summary.netValue) }}</div>
            <div class="fx-kpi-hint">已处置 {{ summary.disposedCount }} 项 · 处置损益 <span class="num" :class="cls(summary.totalDisposalGainLoss)">{{ fmtSignedMoney(summary.totalDisposalGainLoss) }}</span></div>
          </div>
        </div>

        <div class="fx-grid primary">
          <div class="fx-panel fx-overview-chart">
            <div class="fx-panel-head">
              <div>
                <h3>固定资产估值走势</h3>
                <p v-if="overviewChart">{{ overviewChart.startDate }} ~ {{ overviewChart.endDate }} · 按使用中资产当前估值汇总</p>
                <p v-else>录入重估后生成曲线</p>
              </div>
              <div class="right" v-if="overviewChart">
                <span class="fx-chart-note">合计 {{ fmt(summary.totalValue) }}</span>
              </div>
            </div>
            <template v-if="overviewChart">
              <div class="fx-chart-wrap" @pointermove="onOverviewChartMove" @pointerleave="overviewHoverIdx = null">
                <svg :key="overviewChart.key" viewBox="0 0 720 220" class="fx-line-svg" role="img" aria-label="固定资产估值走势">
                  <defs>
                    <linearGradient id="fxOverviewAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#17181a" stop-opacity="0.12"/>
                      <stop offset="100%" stop-color="#17181a" stop-opacity="0"/>
                    </linearGradient>
                  </defs>
                  <template v-for="g in overviewChart.grid" :key="g.y">
                    <line x1="48" :y1="g.y" x2="704" :y2="g.y" stroke="rgba(23,24,26,.06)" stroke-width="1"/>
                    <text x="40" :y="g.y + 3.5" text-anchor="end" font-size="9.5" fill="#85847e">{{ g.label }}</text>
                  </template>
                  <path class="fx-anim-area" :d="overviewChart.areaPath" fill="url(#fxOverviewAreaGrad)"/>
                  <path class="fx-anim-line" pathLength="1" :d="overviewChart.linePath" fill="none" stroke="#17181a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
                  <circle v-for="(pt, idx) in overviewChart.points" :key="'op-' + idx" :cx="pt.x" :cy="pt.y" r="3" fill="#17181a" stroke="#fff" stroke-width="1.6"/>
                  <text v-for="lb in overviewChart.xLabels" :key="lb.key" :x="lb.x" y="214" text-anchor="middle" font-size="9.5" fill="#85847e">{{ lb.label }}</text>
                </svg>
                <template v-if="overviewHoverInfo">
                  <i class="fx-guide" :style="{ left: overviewHoverInfo.leftPct + '%' }"></i>
                  <i class="fx-tip-dot" :style="{ left: overviewHoverInfo.leftPct + '%', top: overviewHoverInfo.topPct + '%' }"></i>
                  <div class="fx-chart-tip" :style="overviewTipStyle">
                    <div class="t">{{ overviewHoverInfo.date }}</div>
                    <div class="r"><span>固定资产估值</span><b>{{ fmt(overviewHoverInfo.value) }}</b></div>
                  </div>
                </template>
              </div>
            </template>
            <div v-else class="fx-empty compact-empty">
              <b>暂无估值走势</b>
              <span>登记固定资产并记录重估后，会在这里展示整体价值曲线。</span>
            </div>
          </div>

          <div class="fx-panel">
            <div class="fx-panel-head">
              <div>
                <h3>分类构成</h3>
                <p>按当前估值 · 使用中资产</p>
              </div>
            </div>
            <div v-if="summary.categories.length" class="fx-cat-list">
              <div v-for="c in summary.categories" :key="c.name" class="fx-cat-row">
                <span class="dot" :style="{ background: catColor(c.name) }"></span>
                <span class="nm">{{ c.name }}</span>
                <b class="num">{{ fmt(c.value) }}</b>
                <span class="pc num">{{ c.pc.toFixed(1) }}%</span>
                <div class="bar"><i :style="{ width: Math.max(2, c.pc) + '%', background: catColor(c.name) }"></i></div>
              </div>
            </div>
            <div v-else class="fx-empty small-empty">暂无分类数据</div>
            <div class="fx-alloc-mini">
              <div><span>使用中资产</span><b>{{ summary.activeCount }} 项</b></div>
              <div><span>估值方式</span><b>手动重估</b></div>
            </div>
          </div>
        </div>

        <div class="fx-panel flush">
          <div class="fx-panel-head padded">
            <div>
              <h3>固定资产</h3>
              <p>使用中的房产、汽车及设备 · 点击查看详情</p>
            </div>
            <div class="right"><button class="fx-text-btn" @click="activeTab = 'assets'">全部资产 →</button></div>
          </div>
          <div v-if="activeAssets.length" class="fx-table-wrap">
            <table class="fx-table">
              <thead><tr><th>资产</th><th>类别</th><th>购置日期</th><th class="r">当前估值</th><th class="r">购置成本</th><th class="r">估值变动</th><th class="r">操作</th></tr></thead>
              <tbody>
                <tr v-for="a in activeAssets.slice(0, 5)" :key="a.id" class="clickable" @click="openDetail(a)">
                  <td>
                    <div class="fx-hold-name">
                      <span class="fx-hold-glyph">{{ a.name.slice(0, 1) }}</span>
                      <div><b>{{ a.name }}</b><small>{{ a.usage }} · 财务账户 {{ a.accountName }}</small></div>
                    </div>
                  </td>
                  <td><span class="fx-cat-tag" :class="catTag(a.category)">{{ a.category }}</span></td>
                  <td class="num muted">{{ a.purchaseDate || '—' }}</td>
                  <td class="r num"><b>{{ fmt(a.currentValue) }}</b></td>
                  <td class="r num muted">{{ fmt(a.purchaseCost) }}</td>
                  <td class="r num" :class="cls(a.valuationChange)">{{ fmtSignedMoney(a.valuationChange) }}</td>
                  <td class="r" @click.stop>
                    <div class="fx-row-actions">
                      <button class="fx-mini-btn" @click="openValuationModal(a)">重估</button>
                      <button class="fx-mini-btn" @click="openDetail(a)">详情</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="fx-empty">
            <b>还没有固定资产</b>
            <span>先把汽车、房产等登记进来，后续可手动重估、处置或关联贷款。</span>
            <button class="fx-btn sm primary" @click="openAssetModal()">＋ 新增固定资产</button>
          </div>
        </div>

        <div v-if="activeLoans.length" class="fx-panel flush" style="margin-top:9px;">
          <div class="fx-panel-head padded">
            <div>
              <h3>贷款概览</h3>
              <p>未偿本金作为负债 · 月供拆分为本金转账 + 利息支出</p>
            </div>
            <div class="right"><button class="fx-text-btn" @click="activeTab = 'loans'">全部贷款 →</button></div>
          </div>
          <div class="fx-table-wrap">
            <table class="fx-table">
              <thead><tr><th>贷款</th><th>关联资产</th><th class="r">未偿本金</th><th class="r">原始本金</th><th class="r">年利率</th><th class="r">操作</th></tr></thead>
              <tbody>
                <tr v-for="l in activeLoans.slice(0, 4)" :key="l.id">
                  <td><b>{{ l.name }}</b><small class="cell-sub">{{ l.accountName }}</small></td>
                  <td class="muted">{{ l.assetName || '—' }}</td>
                  <td class="r num"><b>{{ fmt(l.outstanding) }}</b></td>
                  <td class="r num muted">{{ fmt(l.principal) }}</td>
                  <td class="r num muted">{{ l.annualRate ? l.annualRate + '%' : '—' }}</td>
                  <td class="r"><button class="fx-mini-btn" @click="openPaymentModal(l)">还款</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ═══════════ 资产列表 ═══════════ -->
      <section v-show="activeTab === 'assets'" class="fx-tab">
        <div class="fx-panel flush">
          <div class="fx-toolbar-row">
            <div class="fx-search-box">
              <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.2-4.2"/></svg>
              <input v-model="assetSearch" type="text" placeholder="搜索资产名称 / 类别 / 备注">
            </div>
            <div class="fx-chips">
              <button v-for="f in assetFilters" :key="f.key" class="fx-chip" :class="{ on: assetFilter === f.key }" @click="assetFilter = f.key">{{ f.label }}</button>
            </div>
            <button class="fx-btn primary sm" style="margin-left:auto;" @click="openAssetModal()">＋ 新增固定资产</button>
          </div>
          <div v-if="filteredAssets.length" class="fx-table-wrap" style="margin-top:6px;">
            <table class="fx-table">
              <thead>
                <tr>
                  <th>资产</th><th>类别</th><th>购置日期</th>
                  <th class="r">当前估值</th><th class="r">购置成本</th><th class="r">估值变动</th>
                  <th class="r">状态</th><th class="r">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in filteredAssets" :key="a.id" class="clickable" @click="openDetail(a)">
                  <td>
                    <div class="fx-hold-name">
                      <span class="fx-hold-glyph">{{ a.name.slice(0, 1) }}</span>
                      <div><b>{{ a.name }}</b><small>{{ a.usage }} · {{ a.accountName }}</small></div>
                    </div>
                  </td>
                  <td><span class="fx-cat-tag" :class="catTag(a.category)">{{ a.category }}</span></td>
                  <td class="num muted">{{ a.purchaseDate || '—' }}</td>
                  <td class="r num">
                    <b v-if="a.status === 'active'">{{ fmt(a.currentValue) }}</b>
                    <span v-else class="muted">{{ fmt(a.disposalProceeds) }}</span>
                  </td>
                  <td class="r num muted">{{ fmt(a.purchaseCost) }}</td>
                  <td class="r num" :class="cls(a.status === 'active' ? a.valuationChange : a.disposalGainLoss)">
                    {{ fmtSignedMoney(a.status === 'active' ? a.valuationChange : a.disposalGainLoss) }}
                  </td>
                  <td class="r"><span class="fx-status-pill" :class="{ closed: a.status !== 'active' }">{{ a.status === 'active' ? '使用中' : '已处置' }}</span></td>
                  <td class="r" @click.stop>
                    <div class="fx-row-actions">
                      <template v-if="a.status === 'active'">
                        <button class="fx-mini-btn" @click="openValuationModal(a)">重估</button>
                        <button class="fx-mini-btn" @click="openAssetModal(a)">编辑</button>
                        <button class="fx-mini-btn" @click="openDisposalModal(a)">处置</button>
                      </template>
                      <button class="fx-mini-btn" @click="openDetail(a)">详情</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="fx-empty">
            <b>{{ assets.length ? '没有匹配的资产' : '还没有固定资产' }}</b>
            <span>{{ assets.length ? '换个搜索词或筛选条件试试。' : '登记汽车、房产或设备后，可手动重估并保留记录。' }}</span>
            <button v-if="!assets.length" class="fx-btn sm primary" @click="openAssetModal()">＋ 新增固定资产</button>
          </div>
        </div>
      </section>

      <!-- ═══════════ 贷款 ═══════════ -->
      <section v-show="activeTab === 'loans'" class="fx-tab">
        <div class="fx-panel flush">
          <div class="fx-panel-head padded">
            <div>
              <h3>贷款与负债</h3>
              <p>房贷 / 车贷本金作为负债账户；每次月供拆成「本金转账」和「利息支出」</p>
            </div>
            <div class="right"><button class="fx-btn primary sm" @click="openLoanModal()">＋ 新增贷款</button></div>
          </div>
          <template v-if="loans.length">
            <div class="fx-table-wrap" style="margin-top:4px;">
              <table class="fx-table">
                <thead>
                  <tr>
                    <th>贷款</th><th>关联资产</th><th class="r">未偿本金</th><th class="r">原始本金</th>
                    <th class="r">年利率 / 期限</th><th class="r">状态</th><th class="r">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <template v-for="l in loans" :key="l.id">
                    <tr class="clickable" @click="toggleLoanExpand(l.id)">
                      <td>
                        <b>{{ l.name }}</b>
                        <small class="cell-sub">负债账户 {{ l.accountName }} · 起始 {{ l.startDate || '—' }}</small>
                      </td>
                      <td class="muted">{{ l.assetName || '—' }}</td>
                      <td class="r num"><b>{{ fmt(l.outstanding) }}</b></td>
                      <td class="r num muted">{{ fmt(l.principal) }}</td>
                      <td class="r num muted">{{ l.annualRate ? l.annualRate + '%' : '—' }} / {{ l.termMonths ? l.termMonths + ' 个月' : '—' }}</td>
                      <td class="r"><span class="fx-status-pill" :class="{ closed: l.outstanding <= 0.005 }">{{ l.outstanding <= 0.005 ? '已结清' : '还款中' }}</span></td>
                      <td class="r" @click.stop>
                        <div class="fx-row-actions">
                          <button v-if="l.outstanding > 0.005" class="fx-mini-btn accent" @click="openPaymentModal(l)">还款</button>
                          <button class="fx-mini-btn" @click="openLoanModal(l)">编辑</button>
                          <button v-if="!l.payments.length" class="fx-mini-btn danger" @click="removeLoan(l)">删除</button>
                          <button class="fx-mini-btn" @click="toggleLoanExpand(l.id)">{{ expandedLoanId === l.id ? '收起' : '明细' }}</button>
                        </div>
                      </td>
                    </tr>
                    <tr v-if="expandedLoanId === l.id" class="fx-expand-row">
                      <td colspan="7">
                        <div class="fx-pay-section">
                          <div class="fx-pay-summary">
                            <span>已还本金 <b>{{ fmt(l.paidPrincipal) }}</b></span>
                            <span>已付利息 <b>{{ fmt(l.paidInterest) }}</b></span>
                            <span>剩余期数 <b>{{ l.termMonths ? Math.max(0, l.termMonths - l.payments.length) + ' 期' : '—' }}</b></span>
                            <span v-if="l.note" class="note">{{ l.note }}</span>
                          </div>
                          <div v-if="l.payments.length" class="fx-table-wrap">
                            <table class="fx-table inner">
                              <thead><tr><th>日期</th><th class="r">还款总额</th><th class="r">本金</th><th class="r">利息</th><th>扣款账户</th><th>利息分类</th><th>备注</th><th></th></tr></thead>
                              <tbody>
                                <tr v-for="p in l.payments" :key="p.id">
                                  <td class="num muted">{{ p.date }}</td>
                                  <td class="r num"><b>{{ fmt(p.amount) }}</b></td>
                                  <td class="r num">{{ fmt(p.principal) }}</td>
                                  <td class="r num">{{ fmt(p.interest) }}</td>
                                  <td class="muted">{{ p.accountName || '—' }}</td>
                                  <td class="muted">{{ p.interestCategory || '—' }}</td>
                                  <td class="muted">{{ p.note || '—' }}</td>
                                  <td class="r"><button class="fx-mini-btn danger" @click="removeLoanPayment(p, l)">删除</button></td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                          <div v-else class="fx-pay-empty">还没有还款记录</div>
                        </div>
                      </td>
                    </tr>
                  </template>
                </tbody>
              </table>
            </div>
          </template>
          <div v-else class="fx-empty">
            <b>还没有贷款</b>
            <span>新增房贷 / 车贷后会自动生成负债账户；还未买房也可以先把贷款框架用起来。</span>
            <button class="fx-btn sm primary" @click="openLoanModal()">＋ 新增贷款</button>
          </div>
        </div>
      </section>

      <!-- ═══════════ 重估记录 ═══════════ -->
      <section v-show="activeTab === 'valuations'" class="fx-tab">
        <div class="fx-panel flush">
          <div class="fx-panel-head padded">
            <div>
              <h3>估值变动记录</h3>
              <p>全部固定资产的重估、取得与处置记录 · 按日期倒序</p>
            </div>
          </div>
          <div v-if="valuationRows.length" class="fx-table-wrap" style="margin-top:4px;">
            <table class="fx-table">
              <thead><tr><th>日期</th><th>资产</th><th>类型</th><th class="r">原估值</th><th class="r">新估值</th><th class="r">账面变动</th><th>说明</th></tr></thead>
              <tbody>
                <tr v-for="v in valuationRows" :key="v.id" class="clickable" @click="openDetailById(v.assetId)">
                  <td class="num muted">{{ String(v.valuedAt).slice(0, 10) }}</td>
                  <td><b>{{ v.assetName }}</b></td>
                  <td><span class="fx-type-tag" :class="sourceTag(v.source)">{{ sourceLabel(v.source) }}</span></td>
                  <td class="r num muted">{{ v.previousValue ? fmt(v.previousValue) : '—' }}</td>
                  <td class="r num"><b>{{ fmt(v.value) }}</b></td>
                  <td class="r num" :class="cls(v.changeAmount)"><b>{{ v.changeAmount ? fmtSignedMoney(v.changeAmount) : '—' }}</b></td>
                  <td class="muted">{{ v.note || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="fx-empty">
            <b>暂无重估记录</b>
            <span>新增资产或手动重估后，记录会汇总在这里。</span>
          </div>
        </div>
      </section>
    </template>

    <!-- ═══════════ 新增 / 编辑固定资产 ═══════════ -->
    <Teleport to="body">
      <div v-if="assetModalOpen" class="fx-modal-backdrop" @click.self="assetModalOpen = false">
        <div class="fx-modal" role="dialog" aria-modal="true" aria-labelledby="fx-asset-title">
          <div class="fx-modal-head">
            <div>
              <h3 id="fx-asset-title">{{ assetForm.id ? '编辑固定资产' : '新增固定资产' }}</h3>
              <p>{{ assetForm.id ? '修改基础信息；当前估值请使用「重估」并保留记录' : '登记后自动创建固定资产财务账户并计入总资产' }}</p>
            </div>
            <button class="fx-modal-close" aria-label="关闭" @click="assetModalOpen = false">×</button>
          </div>
          <div class="fx-modal-body">
            <div class="fx-form-grid">
              <div class="field full">
                <label>资产名称</label>
                <input v-model="assetForm.name" type="text" placeholder="例如：汽车、自住房">
              </div>
              <div class="field">
                <label>资产类别</label>
                <select v-model="assetForm.category">
                  <option v-for="c in assetCategories" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
              <div class="field">
                <label>用途</label>
                <select v-model="assetForm.usage">
                  <option value="自用">自用</option>
                  <option value="投资">投资</option>
                </select>
              </div>
              <div class="field">
                <label>购置日期</label>
                <input v-model="assetForm.purchaseDate" type="date">
              </div>
              <div class="field">
                <label>购置成本</label>
                <input v-model="assetForm.purchaseCost" type="number" step="0.01" min="0" placeholder="0.00">
              </div>
              <div v-if="!assetForm.id" class="field">
                <label>当前估值（可选）</label>
                <input v-model="assetForm.currentValue" type="number" step="0.01" min="0" placeholder="默认等于购置成本">
              </div>
              <div v-if="!assetForm.id" class="field">
                <label>估值方式</label>
                <select v-model="assetForm.valuationMethod">
                  <option value="manual">手动重估（按行情 / 市值）</option>
                  <option value="straight_line">直线折旧</option>
                </select>
              </div>
              <div v-if="!assetForm.id" class="field full">
                <label>购置扣款账户（可选）</label>
                <select v-model="assetForm.purchaseAccountId">
                  <option value="">不关联 · 只登记资产（推荐，适用于流水里已有大额支出）</option>
                  <option v-for="a in normalAssetAccounts" :key="a.id" :value="String(a.id)">{{ a.name }}（余额 {{ fmt(a.balance) }}）</option>
                </select>
                <small class="fx-field-hint">关联后会生成一笔账户互转到固定资产账户，不计入消费；不关联就不会扣减银行卡 / 支付宝。</small>
              </div>
              <div class="field full">
                <label>备注</label>
                <input v-model="assetForm.note" type="text" placeholder="例如：按最近行情重估 / 车况 / 估值来源">
              </div>
            </div>
          </div>
          <div class="fx-modal-foot">
            <div class="note">{{ assetForm.id ? '估值变动请在详情页通过「重估」记录。' : '固定资产购置、重估、折旧均不计入日常收入 / 支出 / 结余。' }}</div>
            <div class="actions">
              <button class="fx-btn" @click="assetModalOpen = false">取消</button>
              <button class="fx-btn primary" :disabled="busy" @click="saveAsset">{{ assetForm.id ? '保存修改' : '创建资产' }}</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════ 手动重估 ═══════════ -->
    <Teleport to="body">
      <div v-if="valuationModalOpen" class="fx-modal-backdrop" @click.self="valuationModalOpen = false">
        <div class="fx-modal" style="width:min(520px,100%);" role="dialog" aria-modal="true" aria-labelledby="fx-val-title">
          <div class="fx-modal-head">
            <div>
              <h3 id="fx-val-title">记录重估</h3>
              <p>{{ valuationAsset?.name }} · 当前估值 {{ fmt(valuationAsset?.currentValue) }}</p>
            </div>
            <button class="fx-modal-close" aria-label="关闭" @click="valuationModalOpen = false">×</button>
          </div>
          <div class="fx-modal-body">
            <div class="fx-form-grid">
              <div class="field">
                <label>新的当前估值</label>
                <input v-model="valuationForm.value" type="number" step="0.01" min="0" placeholder="0.00">
              </div>
              <div class="field">
                <label>重估日期</label>
                <input v-model="valuationForm.date" type="date">
              </div>
              <div class="field full">
                <label>重估说明</label>
                <input v-model="valuationForm.note" type="text" placeholder="例如：二手车网站 2026-12 行情 / 同小区成交价">
              </div>
            </div>
            <div class="fx-val-preview">
              <span>本次账面变动</span>
              <b :class="cls(valuationPreviewChange)">{{ fmtSignedMoney(valuationPreviewChange) }}</b>
              <small>只调固定资产账户余额与估值，不计入消费 / 收入</small>
            </div>
          </div>
          <div class="fx-modal-foot">
            <div class="note">保存后会把这次重估写入历史，并同步财务账户余额。</div>
            <div class="actions">
              <button class="fx-btn" @click="valuationModalOpen = false">取消</button>
              <button class="fx-btn primary" :disabled="busy" @click="saveValuation">保存重估</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════ 处置固定资产 ═══════════ -->
    <Teleport to="body">
      <div v-if="disposalModalOpen" class="fx-modal-backdrop" @click.self="disposalModalOpen = false">
        <div class="fx-modal" style="width:min(560px,100%);" role="dialog" aria-modal="true" aria-labelledby="fx-dispose-title">
          <div class="fx-modal-head">
            <div>
              <h3 id="fx-dispose-title">处置固定资产</h3>
              <p>{{ disposalAsset?.name }} · 当前账面价值 {{ fmt(disposalAsset?.currentValue) }}</p>
            </div>
            <button class="fx-modal-close" aria-label="关闭" @click="disposalModalOpen = false">×</button>
          </div>
          <div class="fx-modal-body">
            <div class="fx-form-grid">
              <div class="field">
                <label>处置日期</label>
                <input v-model="disposalForm.date" type="date">
              </div>
              <div class="field">
                <label>处置作价 / 卖出收款</label>
                <input v-model="disposalForm.proceeds" type="number" step="0.01" min="0" placeholder="0.00">
              </div>
              <div class="field full">
                <label>收款账户（可选）</label>
                <select v-model="disposalForm.accountId">
                  <option value="">不关联账户</option>
                  <option v-for="a in normalAssetAccounts" :key="a.id" :value="String(a.id)">{{ a.name }}（余额 {{ fmt(a.balance) }}）</option>
                </select>
                <small class="fx-field-hint">选择后处置作价会计入该账户余额；不会记为收入。</small>
              </div>
              <div class="field full">
                <label>处置备注</label>
                <input v-model="disposalForm.note" type="text" placeholder="例如：卖给二手车商 / 置换">
              </div>
            </div>
            <div class="fx-val-preview">
              <span>预计处置损益</span>
              <b :class="cls(disposalPreviewGain)">{{ fmtSignedMoney(disposalPreviewGain) }}</b>
              <small>处置作价 − 账面价值；单独记录，不计入日常收支</small>
            </div>
          </div>
          <div class="fx-modal-foot">
            <div class="note">处置后资产账面价值清零，并转入已处置列表保留历史。</div>
            <div class="actions">
              <button class="fx-btn" @click="disposalModalOpen = false">取消</button>
              <button class="fx-btn danger" :disabled="busy" @click="saveDisposal">确认处置</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════ 新增 / 编辑贷款 ═══════════ -->
    <Teleport to="body">
      <div v-if="loanModalOpen" class="fx-modal-backdrop" @click.self="loanModalOpen = false">
        <div class="fx-modal" style="width:min(600px,100%);" role="dialog" aria-modal="true" aria-labelledby="fx-loan-title">
          <div class="fx-modal-head">
            <div>
              <h3 id="fx-loan-title">{{ loanForm.id ? '编辑贷款' : '新增贷款' }}</h3>
              <p>{{ loanForm.id ? '修改贷款基础信息；本金余额通过还款记录调整' : '自动生成负债账户，本金记为负的未偿负债' }}</p>
            </div>
            <button class="fx-modal-close" aria-label="关闭" @click="loanModalOpen = false">×</button>
          </div>
          <div class="fx-modal-body">
            <div class="fx-form-grid">
              <div class="field">
                <label>贷款名称</label>
                <input v-model="loanForm.name" type="text" placeholder="例如：房贷、车贷">
              </div>
              <div class="field">
                <label>关联资产（可选）</label>
                <select v-model="loanForm.assetId">
                  <option value="">不关联固定资产</option>
                  <option v-for="a in assets" :key="a.id" :value="String(a.id)">{{ a.name }}{{ a.status === 'active' ? '' : '（已处置）' }}</option>
                </select>
              </div>
              <template v-if="!loanForm.id">
                <div class="field">
                  <label>贷款本金</label>
                  <input v-model="loanForm.principal" type="number" step="0.01" min="0" placeholder="0.00">
                </div>
                <div class="field">
                  <label>起始日期</label>
                  <input v-model="loanForm.startDate" type="date">
                </div>
                <div class="field">
                  <label>期限（月）</label>
                  <input v-model="loanForm.termMonths" type="number" step="1" min="0" placeholder="例如 360">
                </div>
                <div class="field">
                  <label>年利率（%）</label>
                  <input v-model="loanForm.annualRate" type="number" step="0.01" min="0" placeholder="例如 3.1">
                </div>
                <div class="field full">
                  <label>放款入账账户（可选）</label>
                  <select v-model="loanForm.disbursementAccountId">
                    <option value="">不放款到账本账户（直接支付给卖方 / 只记负债）</option>
                    <option v-for="a in normalAssetAccounts" :key="a.id" :value="String(a.id)">{{ a.name }}（余额 {{ fmt(a.balance) }}）</option>
                  </select>
                  <small class="fx-field-hint">选择后会把本金同时计入该账户余额（贷款发放互转，不算收入）；不选则只生成负债账户。</small>
                </div>
              </template>
              <template v-else>
                <div class="field">
                  <label>起始日期</label>
                  <input v-model="loanForm.startDate" type="date">
                </div>
                <div class="field">
                  <label>期限（月）</label>
                  <input v-model="loanForm.termMonths" type="number" step="1" min="0">
                </div>
                <div class="field">
                  <label>年利率（%）</label>
                  <input v-model="loanForm.annualRate" type="number" step="0.01" min="0">
                </div>
              </template>
              <div class="field full">
                <label>备注</label>
                <input v-model="loanForm.note" type="text" placeholder="例如：等额本息 / 放款行 / 还款日">
              </div>
            </div>
          </div>
          <div class="fx-modal-foot">
            <div class="note">贷款本金作为负债账户；月供会拆成「本金转账」和「利息支出」。</div>
            <div class="actions">
              <button class="fx-btn" @click="loanModalOpen = false">取消</button>
              <button class="fx-btn primary" :disabled="busy" @click="saveLoan">{{ loanForm.id ? '保存修改' : '创建贷款' }}</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════ 记录还款 ═══════════ -->
    <Teleport to="body">
      <div v-if="paymentModalOpen" class="fx-modal-backdrop" @click.self="paymentModalOpen = false">
        <div class="fx-modal" style="width:min(600px,100%);" role="dialog" aria-modal="true" aria-labelledby="fx-pay-title">
          <div class="fx-modal-head">
            <div>
              <h3 id="fx-pay-title">记录还款</h3>
              <p>{{ paymentLoan?.name }} · 未偿本金 {{ fmt(paymentLoan?.outstanding) }} · 年利率 {{ paymentLoan?.annualRate || 0 }}%</p>
            </div>
            <button class="fx-modal-close" aria-label="关闭" @click="paymentModalOpen = false">×</button>
          </div>
          <div class="fx-modal-body">
            <div class="fx-form-grid">
              <div class="field">
                <label>还款总额（本金 + 利息）</label>
                <input v-model="paymentForm.amount" type="number" step="0.01" min="0" placeholder="0.00" @input="syncSplitFromAmount">
              </div>
              <div class="field">
                <label>还款日期</label>
                <input v-model="paymentForm.date" type="date">
              </div>
              <div class="field">
                <label>本金部分</label>
                <input v-model="paymentForm.principal" type="number" step="0.01" min="0" placeholder="0.00" @input="syncInterestFromPrincipal">
              </div>
              <div class="field">
                <label>利息部分</label>
                <input v-model="paymentForm.interest" type="number" step="0.01" min="0" placeholder="0.00" @input="syncPrincipalFromInterest">
              </div>
              <div class="field">
                <label>还款扣款账户</label>
                <select v-model="paymentForm.accountId">
                  <option value="">请选择扣款账户</option>
                  <option v-for="a in payAccounts" :key="a.id" :value="String(a.id)">{{ a.name }}（余额 {{ fmt(a.balance) }}）</option>
                </select>
              </div>
              <div class="field">
                <label>利息支出分类</label>
                <select v-model="paymentForm.interestCategory">
                  <option v-for="c in expenseCategoryOptions" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
              <div class="field full">
                <label>备注（可选）</label>
                <input v-model="paymentForm.note" type="text" placeholder="例如：2026 年 1 月月供">
              </div>
            </div>
            <div class="fx-val-preview split">
              <div><span>本金转账</span><b>{{ fmt(paymentPreview.principal) }}</b><small>减少贷款负债，不计入消费</small></div>
              <div><span>利息支出</span><b class="neg">{{ fmt(paymentPreview.interest) }}</b><small>计入支出 · 分类「{{ paymentForm.interestCategory }}」</small></div>
            </div>
            <div class="fx-form-hint">还款后剩余未偿本金约为 {{ fmt(paymentPreview.remaining) }}。总还款额自动拆分为本金 + 利息，也可手动修改。</div>
          </div>
          <div class="fx-modal-foot">
            <div class="note">保存后会同时生成一笔本金转账流水与一笔利息支出流水。</div>
            <div class="actions">
              <button class="fx-btn" @click="paymentModalOpen = false">取消</button>
              <button class="fx-btn primary" :disabled="busy" @click="saveLoanPayment">保存还款</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="toastMsg" class="fx-toast">{{ toastMsg }}</div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

const fxd = ref({
  assets: [],
  loans: [],
  accounts: [],
  expenseCategories: [],
  summary: {
    totalValue: 0, totalCost: 0, totalValueChange: 0, totalValueChangeRate: null,
    totalLoansOutstanding: 0, netValue: 0, activeCount: 0, disposedCount: 0,
    loanCount: 0, totalDisposalGainLoss: 0, categories: []
  },
  generatedAt: ''
})
const loading = ref(true)
const loadError = ref('')
const busy = ref(false)
const activeTab = ref('overview')
const detailAssetId = ref(null)
const detailHoverIdx = ref(null)
const overviewHoverIdx = ref(null)
const assetFilter = ref('all')
const assetSearch = ref('')
const expandedLoanId = ref(null)
const toastMsg = ref('')
let toastTimer = 0

const assetFilters = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '使用中' },
  { key: 'disposed', label: '已处置' }
]
const assetCategories = ['房产', '汽车', '设备', '其他']
const CAT_COLORS = { '房产': '#3b8a7a', '汽车': '#5b6ee1', '设备': '#c59a4a', '其他': '#8b8f96' }

const money = n => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmt = n => {
  const v = Number(n) || 0
  return (v < 0 ? '−¥' : '¥') + money(Math.abs(v))
}
const fmtSignedMoney = n => {
  const v = Number(n) || 0
  return (v >= 0 ? '+' : '−') + '¥' + money(Math.abs(v))
}
const fmtPct = n => {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—'
  const v = Number(n)
  return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%'
}
const cls = n => {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return ''
  return Number(n) >= 0 ? 'pos' : 'neg'
}
const round2 = v => Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100
const shortMoney = n => {
  const v = Math.abs(Number(n) || 0)
  if (v >= 100000000) return '¥' + (v / 100000000).toFixed(2) + '亿'
  if (v >= 10000) return '¥' + (v / 10000).toFixed(1) + '万'
  return '¥' + Math.round(v).toLocaleString('zh-CN')
}
const todayStr = () => {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const cleanError = e => String(e?.message || e || '操作失败').replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '')
const catColor = c => CAT_COLORS[c] || '#8b8f96'
const catTag = c => c === '房产' ? 'green' : c === '汽车' ? 'blue' : c === '设备' ? 'gold' : 'gray'
const sourceLabel = s => ({ acquisition: '取得', manual: '重估', auto: '自动', mcp: 'AI / MCP', import: '导入', disposal: '处置' }[s] || s || '重估')
const sourceTag = s => s === 'disposal' ? 'red' : s === 'acquisition' ? 'green' : s === 'manual' ? 'blue' : s === 'mcp' ? 'gold' : 'gray'
const REDUCE_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const data = computed(() => fxd.value)
const assets = computed(() => data.value.assets || [])
const loans = computed(() => data.value.loans || [])
const accounts = computed(() => data.value.accounts || [])
const expenseCategories = computed(() => data.value.expenseCategories || [])
const summary = computed(() => data.value.summary || {})
const activeAssets = computed(() => assets.value.filter(a => a.status === 'active'))
const activeLoans = computed(() => loans.value.filter(l => l.outstanding > 0.005))
const normalAssetAccounts = computed(() => accounts.value.filter(a => ['bank', 'payment', 'cash', 'other'].includes(a.type)))
const payAccounts = computed(() => accounts.value.filter(a => ['bank', 'payment', 'cash', 'other', 'invest'].includes(a.type)))
const expenseCategoryOptions = computed(() => {
  const base = expenseCategories.value.length ? expenseCategories.value : ['其他']
  return base.includes('其他') ? base : ['其他', ...base]
})

const filteredAssets = computed(() => {
  const q = assetSearch.value.trim().toLowerCase()
  return assets.value.filter(a => {
    if (assetFilter.value === 'active' && a.status !== 'active') return false
    if (assetFilter.value === 'disposed' && a.status === 'active') return false
    if (!q) return true
    return [a.name, a.category, a.usage, a.note, a.accountName].some(v => String(v || '').toLowerCase().includes(q))
  })
})

const detailAsset = computed(() => detailAssetId.value ? assets.value.find(a => a.id === detailAssetId.value) || null : null)
const detailAssetLoans = computed(() => detailAsset.value ? loans.value.filter(l => l.assetId === detailAsset.value.id) : [])
const relatedLoanOutstanding = computed(() => round2(detailAssetLoans.value.reduce((s, l) => s + l.outstanding, 0)))
const detailValuationsDesc = computed(() => {
  if (!detailAsset.value) return []
  return detailAsset.value.valuations.slice().reverse()
})

const valuationRows = computed(() => {
  const rows = []
  for (const a of assets.value) {
    for (const v of a.valuations || []) rows.push({ ...v, assetName: a.name, category: a.category, assetStatus: a.status })
  }
  return rows.sort((x, y) => String(y.valuedAt).localeCompare(String(x.valuedAt)) || (y.id - x.id))
})

/* ═══════════ 图表 ═══════════ */
const CHART_W = 720, CHART_H = 220, CHART_PAD_L = 48, CHART_PAD_R = 16, CHART_PAD_T = 16, CHART_PAD_B = 26
const dateTs = d => {
  const s = String(d || '').slice(0, 10)
  const t = Date.parse(s + 'T00:00:00')
  return Number.isFinite(t) ? t : Date.now()
}
const buildLineChart = (raw, keySeed = '') => {
  const pts = (raw || []).filter(p => Number.isFinite(Number(p.value)))
  if (!pts.length) return null
  const sorted = pts.slice().sort((a, b) => dateTs(a.date) - dateTs(b.date))
  const iw = CHART_W - CHART_PAD_L - CHART_PAD_R
  const ih = CHART_H - CHART_PAD_T - CHART_PAD_B
  let startTs = dateTs(sorted[0].date)
  let endTs = dateTs(sorted[sorted.length - 1].date)
  if (endTs <= startTs) { startTs -= 86400000; endTs += 86400000 }
  const values = sorted.map(p => Number(p.value) || 0)
  let minV = Math.min(...values), maxV = Math.max(...values)
  if (maxV === minV) { maxV = minV === 0 ? 1 : maxV * 1.08; minV = minV === 0 ? 0 : minV * 0.92 }
  const padV = (maxV - minV) * 0.12
  minV = Math.max(0, minV - padV)
  maxV = maxV + padV
  const xOf = ts => CHART_PAD_L + Math.min(1, Math.max(0, (ts - startTs) / (endTs - startTs))) * iw
  const yOf = v => CHART_PAD_T + ih - ((v - minV) / (maxV - minV || 1)) * ih
  const points = sorted.map(p => ({
    date: String(p.date).slice(0, 10),
    value: Number(p.value) || 0,
    change: Number(p.change) || 0,
    note: p.note || '',
    x: xOf(dateTs(p.date)),
    y: yOf(Number(p.value) || 0)
  }))
  // 单点时横向展开成水平线，避免挤在左侧
  if (points.length === 1) {
    points[0].x = CHART_PAD_L + iw / 2
    points.push({ ...points[0], x: CHART_PAD_L + iw })
    points.unshift({ ...points[0], x: CHART_PAD_L })
  }
  const linePath = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const baseY = CHART_PAD_T + ih
  const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L${points[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
  const grid = [0, 0.5, 1].map(t => {
    const val = maxV - (maxV - minV) * t
    return { y: CHART_PAD_T + ih * t, label: shortMoney(val), value: val }
  })
  const daysSpan = (endTs - startTs) / 86400000
  const fmtX = ts => {
    const d = new Date(ts)
    const yy = String(d.getFullYear()).slice(2)
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return daysSpan > 400 ? `${yy}/${mm}` : `${mm}-${dd}`
  }
  const xLabels = [
    { key: 'l0', x: CHART_PAD_L + 18, label: fmtX(dateTs(sorted[0].date)) },
    { key: 'l1', x: CHART_W - CHART_PAD_R - 18, label: fmtX(dateTs(sorted[sorted.length - 1].date)) }
  ]
  const last = points[points.length - 1]
  return {
    key: `${keySeed}|${values.join(',')}|${sorted.map(p => p.date).join(',')}`,
    points,
    linePath,
    areaPath,
    grid,
    xLabels,
    min: Math.min(...values),
    max: Math.max(...values),
    startDate: String(sorted[0].date).slice(0, 10),
    endDate: String(sorted[sorted.length - 1].date).slice(0, 10),
    lastPoint: { x: last.x, y: last.y },
    H: CHART_H
  }
}

const detailChart = computed(() => {
  if (!detailAsset.value) return null
  const vals = detailAsset.value.valuations || []
  if (!vals.length) return null
  return buildLineChart(vals.map(v => ({
    date: String(v.valuedAt).slice(0, 10), value: v.value, change: v.changeAmount, note: v.note
  })), 'detail-' + detailAsset.value.id)
})

const overviewChart = computed(() => {
  const list = activeAssets.value.filter(a => a.valuations && a.valuations.length)
  if (!list.length) return null
  const dates = [...new Set(list.flatMap(a => a.valuations.map(v => String(v.valuedAt).slice(0, 10))))].sort()
  const points = []
  for (const date of dates) {
    let total = 0
    for (const a of list) {
      const ts = dateTs(date)
      let latest = null
      for (const v of a.valuations) {
        if (dateTs(v.valuedAt) <= ts) latest = v
      }
      if (latest) total += Number(latest.value) || 0
    }
    points.push({ date, value: round2(total) })
  }
  return buildLineChart(points, 'overview')
})

const chartHoverFromEvent = (e, chart, hoverRef) => {
  const svg = e.currentTarget.querySelector('svg')
  if (!svg || !chart) return
  const rect = svg.getBoundingClientRect()
  if (!rect.width) return
  const px = ((e.clientX - rect.left) / rect.width) * CHART_W
  let best = 0, bestD = Infinity
  chart.points.forEach((p, idx) => {
    const d = Math.abs(p.x - px)
    if (d < bestD) { bestD = d; best = idx }
  })
  hoverRef.value = best
}
const onDetailChartMove = e => chartHoverFromEvent(e, detailChart.value, detailHoverIdx)
const onOverviewChartMove = e => chartHoverFromEvent(e, overviewChart.value, overviewHoverIdx)

const hoverInfoOf = (chart, idx) => {
  if (!chart || idx === null || idx === undefined) return null
  const pt = chart.points[idx]
  if (!pt) return null
  return { ...pt, leftPct: (pt.x / CHART_W) * 100, topPct: (pt.y / CHART_H) * 100 }
}
const detailHoverInfo = computed(() => hoverInfoOf(detailChart.value, detailHoverIdx.value))
const overviewHoverInfo = computed(() => hoverInfoOf(overviewChart.value, overviewHoverIdx.value))
const detailTipStyle = computed(() => detailHoverInfo.value ? { left: `${detailHoverInfo.value.leftPct}%`, top: `${detailHoverInfo.value.topPct}%` } : {})
const overviewTipStyle = computed(() => overviewHoverInfo.value ? { left: `${overviewHoverInfo.value.leftPct}%`, top: `${overviewHoverInfo.value.topPct}%` } : {})

/* ═══════════ 数据加载与操作 ═══════════ */
const showToast = msg => {
  toastMsg.value = msg
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { toastMsg.value = '' }, 2400)
}
const notifyParent = () => window.dispatchEvent(new CustomEvent('bm-finance-fixed-updated'))
const applyResult = data => {
  if (!data) return
  fxd.value = data
  notifyParent()
}
async function refresh(silent = false) {
  const api = window.electronAPI
  if (!api?.getFixedAssetsData) { loading.value = false; return }
  if (!silent) loading.value = true
  try {
    const result = await api.getFixedAssetsData()
    if (result) fxd.value = result
    loadError.value = ''
  } catch (err) {
    loadError.value = cleanError(err)
  } finally {
    loading.value = false
  }
}
async function applyMutation(fn, successMsg = '') {
  busy.value = true
  try {
    const result = await fn()
    applyResult(result)
    if (successMsg) showToast(successMsg)
    return result
  } catch (err) {
    showToast(cleanError(err))
    return null
  } finally {
    busy.value = false
  }
}

/* ═══════════ 资产弹窗 ═══════════ */
const assetModalOpen = ref(false)
const assetForm = reactive({
  id: null, name: '', category: '汽车', usage: '自用', purchaseDate: todayStr(),
  purchaseCost: '', currentValue: '', purchaseAccountId: '', valuationMethod: 'manual', note: ''
})
const openAssetModal = (asset = null) => {
  if (asset) {
    Object.assign(assetForm, {
      id: asset.id, name: asset.name, category: asset.category, usage: asset.usage,
      purchaseDate: asset.purchaseDate || todayStr(), purchaseCost: asset.purchaseCost,
      currentValue: '', purchaseAccountId: '', valuationMethod: asset.valuationMethod || 'manual', note: asset.note || ''
    })
  } else {
    Object.assign(assetForm, {
      id: null, name: '', category: '汽车', usage: '自用', purchaseDate: todayStr(),
      purchaseCost: '', currentValue: '', purchaseAccountId: '', valuationMethod: 'manual', note: ''
    })
  }
  assetModalOpen.value = true
}
async function saveAsset() {
  const f = assetForm
  if (!String(f.name || '').trim()) { showToast('请填写资产名称'); return }
  const purchaseCost = f.purchaseCost === '' ? 0 : Number(f.purchaseCost)
  if (!Number.isFinite(purchaseCost) || purchaseCost < 0) { showToast('请输入正确的购置成本'); return }
  let currentValue
  if (f.currentValue !== '' && f.currentValue !== null) {
    currentValue = Number(f.currentValue)
    if (!Number.isFinite(currentValue) || currentValue < 0) { showToast('请输入正确的当前估值'); return }
  }
  if (f.id) {
    const res = await applyMutation(() => window.electronAPI.updateFixedAsset(f.id, {
      name: f.name, category: f.category, usage: f.usage, purchaseDate: f.purchaseDate,
      purchaseCost, valuationMethod: f.valuationMethod, note: f.note
    }), '已更新固定资产')
    if (res) assetModalOpen.value = false
  } else {
    const res = await applyMutation(() => window.electronAPI.createFixedAsset({
      name: f.name, category: f.category, usage: f.usage, purchaseDate: f.purchaseDate,
      purchaseCost, currentValue, purchaseAccountId: f.purchaseAccountId ? Number(f.purchaseAccountId) : undefined,
      valuationMethod: f.valuationMethod, note: f.note
    }), '已新增固定资产 · 账户余额已联动')
    if (res) assetModalOpen.value = false
  }
}
async function removeAsset(asset) {
  if (!window.confirm(`删除固定资产「${asset.name}」？\n将同时删除其估值记录与固定资产账户，且无法恢复。`)) return
  const res = await applyMutation(() => window.electronAPI.deleteFixedAsset(asset.id), '已删除固定资产')
  if (res && detailAssetId.value === asset.id) detailAssetId.value = null
}

/* ═══════════ 重估弹窗 ═══════════ */
const valuationModalOpen = ref(false)
const valuationAsset = ref(null)
const valuationForm = reactive({ value: '', date: todayStr(), note: '' })
const openValuationModal = asset => {
  valuationAsset.value = asset
  valuationForm.value = asset.currentValue
  valuationForm.date = todayStr()
  valuationForm.note = ''
  valuationModalOpen.value = true
}
const valuationPreviewChange = computed(() => {
  const next = Number(valuationForm.value)
  if (valuationForm.value === '' || !Number.isFinite(next)) return 0
  return round2(next - (Number(valuationAsset.value?.currentValue) || 0))
})
async function saveValuation() {
  const asset = valuationAsset.value
  if (!asset) return
  const value = Number(valuationForm.value)
  if (valuationForm.value === '' || !Number.isFinite(value) || value < 0) { showToast('请输入正确的新估值'); return }
  const res = await applyMutation(() => window.electronAPI.recordFixedAssetValuation(asset.id, {
    value, valuedAt: valuationForm.date || todayStr(), note: valuationForm.note, source: 'manual'
  }), '已记录重估 · 资产账户余额已同步')
  if (res) valuationModalOpen.value = false
}

/* ═══════════ 处置弹窗 ═══════════ */
const disposalModalOpen = ref(false)
const disposalAsset = ref(null)
const disposalForm = reactive({ date: todayStr(), proceeds: '', accountId: '', note: '' })
const openDisposalModal = asset => {
  disposalAsset.value = asset
  disposalForm.date = todayStr()
  disposalForm.proceeds = ''
  disposalForm.accountId = ''
  disposalForm.note = ''
  disposalModalOpen.value = true
}
const disposalPreviewGain = computed(() => {
  const p = Number(disposalForm.proceeds)
  if (disposalForm.proceeds === '' || !Number.isFinite(p)) return 0
  return round2(p - (Number(disposalAsset.value?.currentValue) || 0))
})
async function saveDisposal() {
  const asset = disposalAsset.value
  if (!asset) return
  const proceeds = disposalForm.proceeds === '' ? 0 : Number(disposalForm.proceeds)
  if (!Number.isFinite(proceeds) || proceeds < 0) { showToast('请输入正确的处置作价'); return }
  if (!window.confirm(`确认处置「${asset.name}」？\n处置作价 ${fmt(proceeds)}，预计处置损益 ${fmtSignedMoney(disposalPreviewGain.value)}。`)) return
  const res = await applyMutation(() => window.electronAPI.disposeFixedAsset(asset.id, {
    disposedAt: disposalForm.date || todayStr(), proceeds,
    disposalAccountId: disposalForm.accountId ? Number(disposalForm.accountId) : undefined,
    note: disposalForm.note
  }), '已处置固定资产 · 处置损益已单独记录')
  if (res) disposalModalOpen.value = false
}

/* ═══════════ 贷款弹窗 ═══════════ */
const loanModalOpen = ref(false)
const loanForm = reactive({
  id: null, name: '', assetId: '', principal: '', startDate: todayStr(),
  termMonths: '', annualRate: '', disbursementAccountId: '', accountName: '', note: ''
})
const openLoanModal = (loan = null) => {
  if (loan) {
    Object.assign(loanForm, {
      id: loan.id, name: loan.name, assetId: loan.assetId ? String(loan.assetId) : '',
      principal: '', startDate: loan.startDate || todayStr(), termMonths: loan.termMonths || '',
      annualRate: loan.annualRate || '', disbursementAccountId: '', accountName: loan.accountName || '', note: loan.note || ''
    })
  } else {
    const def = normalAssetAccounts.value.find(a => a.type === 'bank') || normalAssetAccounts.value[0]
    Object.assign(loanForm, {
      id: null, name: '', assetId: '', principal: '', startDate: todayStr(),
      termMonths: '', annualRate: '', disbursementAccountId: '', accountName: '', note: ''
    })
    void def
  }
  loanModalOpen.value = true
}
async function saveLoan() {
  const f = loanForm
  if (!String(f.name || '').trim()) { showToast('请填写贷款名称'); return }
  if (f.id) {
    const res = await applyMutation(() => window.electronAPI.updateFixedAssetLoan(f.id, {
      name: f.name, assetId: f.assetId ? Number(f.assetId) : null, startDate: f.startDate,
      termMonths: Number(f.termMonths) || 0, annualRate: Number(f.annualRate) || 0, note: f.note
    }), '已更新贷款')
    if (res) loanModalOpen.value = false
    return
  }
  const principal = Number(f.principal)
  if (!Number.isFinite(principal) || principal <= 0) { showToast('请输入正确的贷款本金'); return }
  const res = await applyMutation(() => window.electronAPI.createFixedAssetLoan({
    name: f.name, principal, assetId: f.assetId ? Number(f.assetId) : undefined,
    startDate: f.startDate, termMonths: Number(f.termMonths) || 0, annualRate: Number(f.annualRate) || 0,
    disbursementAccountId: f.disbursementAccountId ? Number(f.disbursementAccountId) : undefined,
    accountName: f.accountName ? f.accountName : undefined, note: f.note
  }), '已新增贷款 · 负债账户已生成')
  if (res) loanModalOpen.value = false
}
async function removeLoan(loan) {
  if (!window.confirm(`删除贷款「${loan.name}」？\n将撤销其负债账户；如有放款流水会一并回滚。`)) return
  const res = await applyMutation(() => window.electronAPI.deleteFixedAssetLoan(loan.id), '已删除贷款')
  if (res && expandedLoanId.value === loan.id) expandedLoanId.value = null
}

/* ═══════════ 还款弹窗 ═══════════ */
const paymentModalOpen = ref(false)
const paymentLoan = ref(null)
const paymentForm = reactive({ amount: '', principal: '', interest: '', date: todayStr(), accountId: '', interestCategory: '其他', note: '' })
const openPaymentModal = loan => {
  paymentLoan.value = loan
  const defAcc = payAccounts.value.find(a => a.type === 'bank') || payAccounts.value[0]
  Object.assign(paymentForm, {
    amount: '', principal: '', interest: '', date: todayStr(),
    accountId: defAcc ? String(defAcc.id) : '', interestCategory: '其他', note: ''
  })
  paymentModalOpen.value = true
}
const syncSplitFromAmount = () => {
  const loan = paymentLoan.value
  const amount = Number(paymentForm.amount)
  if (!loan || paymentForm.amount === '' || !Number.isFinite(amount)) return
  let interest = loan.annualRate > 0 ? round2(loan.outstanding * (loan.annualRate / 100) / 12) : 0
  if (interest > amount) interest = amount
  interest = Math.max(0, interest)
  paymentForm.interest = String(interest)
  paymentForm.principal = String(round2(amount - interest))
}
const syncInterestFromPrincipal = () => {
  const amount = Number(paymentForm.amount)
  const principal = Number(paymentForm.principal)
  if (paymentForm.amount === '' || !Number.isFinite(amount) || !Number.isFinite(principal)) return
  const interest = round2(amount - principal)
  paymentForm.interest = String(Math.max(0, interest))
}
const syncPrincipalFromInterest = () => {
  const amount = Number(paymentForm.amount)
  const interest = Number(paymentForm.interest)
  if (paymentForm.amount === '' || !Number.isFinite(amount) || !Number.isFinite(interest)) return
  const principal = round2(amount - interest)
  paymentForm.principal = String(Math.max(0, principal))
}
const paymentPreview = computed(() => {
  const amount = Number(paymentForm.amount) || 0
  let principal = Number(paymentForm.principal) || 0
  let interest = Number(paymentForm.interest) || 0
  if (!paymentForm.principal && !paymentForm.interest && amount > 0) interest = 0
  principal = Math.max(0, principal)
  interest = Math.max(0, interest)
  const outstanding = Number(paymentLoan.value?.outstanding) || 0
  return {
    principal: round2(principal),
    interest: round2(interest),
    remaining: round2(Math.max(0, outstanding - principal))
  }
})
async function saveLoanPayment() {
  const loan = paymentLoan.value
  if (!loan) return
  const amount = Number(paymentForm.amount)
  if (!Number.isFinite(amount) || amount <= 0) { showToast('请输入正确的还款总额'); return }
  if (!paymentForm.accountId) { showToast('请选择还款扣款账户'); return }
  const principal = Number(paymentForm.principal || 0)
  const interest = Number(paymentForm.interest || 0)
  if (!Number.isFinite(principal) || principal < 0 || !Number.isFinite(interest) || interest < 0) { showToast('本金和利息不能为负数'); return }
  if (Math.abs(principal + interest - amount) > 0.02) { showToast('本金 + 利息需等于还款总额'); return }
  if (principal > loan.outstanding + 0.01) { showToast(`本金部分不能超过未偿本金 ${fmt(loan.outstanding)}`); return }
  const res = await applyMutation(() => window.electronAPI.recordFixedAssetLoanPayment(loan.id, {
    amount, principal, interest, date: paymentForm.date || todayStr(),
    accountId: Number(paymentForm.accountId), interestCategory: paymentForm.interestCategory || '其他', note: paymentForm.note
  }), '已记录还款 · 本金与利息已拆分入账')
  if (res) paymentModalOpen.value = false
}
async function removeLoanPayment(payment, loan) {
  if (!window.confirm(`删除 ${payment.date} 的还款记录 ${fmt(payment.amount)}？\n将同步回滚本金转账与利息支出流水。`)) return
  await applyMutation(() => window.electronAPI.deleteFixedAssetLoanPayment(payment.id), '已删除还款记录并回滚流水')
}

/* ═══════════ 详情 / 交互 ═══════════ */
const openDetail = asset => {
  detailAssetId.value = asset.id
  detailHoverIdx.value = null
}
const openDetailById = id => {
  const asset = assets.value.find(a => a.id === id)
  if (asset) openDetail(asset)
}
const backFromDetail = () => {
  detailAssetId.value = null
  detailHoverIdx.value = null
}
const toggleLoanExpand = id => {
  expandedLoanId.value = expandedLoanId.value === id ? null : id
  detailHoverIdx.value = null
}

/* ═══════════ 生命周期 ═══════════ */
let offFinanceChanged = null
let refreshTimer = 0
const onViewChanged = e => {
  if (e?.detail?.view === 'fixed') refresh(true)
}
const scheduleRefresh = () => {
  clearTimeout(refreshTimer)
  refreshTimer = window.setTimeout(() => refresh(true), 80)
}
onMounted(() => {
  refresh()
  const api = window.electronAPI
  if (api?.onFinanceChanged) offFinanceChanged = api.onFinanceChanged(scheduleRefresh)
  window.addEventListener('bm-finance-view', onViewChanged)
  window.addEventListener('bm-finance-fixed-updated', scheduleRefresh)
})
onBeforeUnmount(() => {
  clearTimeout(toastTimer)
  clearTimeout(refreshTimer)
  if (typeof offFinanceChanged === 'function') offFinanceChanged()
  window.removeEventListener('bm-finance-view', onViewChanged)
  window.removeEventListener('bm-finance-fixed-updated', scheduleRefresh)
})

watch(() => detailAssetId.value, () => { detailHoverIdx.value = null })
</script>

<style scoped>
.fx-root, .fx-modal, .fx-toast {
  --surface: #f7f7f6;
  --surface-2: #f1f1f0;
  --ink: #17181a;
  --ink-2: #3c3b37;
  --ink-3: #5c5b56;
  --ink-4: #6f6e68;
  --ink-5: #85847e;
  --edge: rgba(23, 24, 26, 0.08);
  --edge-strong: rgba(23, 24, 26, 0.14);
  --line-soft: rgba(23, 24, 26, 0.055);
  --pos: #15803d;
  --neg: #b8431c;
}
.fx-root { color: var(--ink); font-size: 13px; line-height: 1.4; }
.fx-root *, .fx-modal *, .fx-toast * { box-sizing: border-box; }
.fx-root .num, .fx-modal .num { font-variant-numeric: tabular-nums; }
.fx-root .pos, .fx-modal .pos { color: var(--pos); }
.fx-root .neg, .fx-modal .neg { color: var(--neg); }
.fx-root .muted, .fx-modal .muted { color: var(--ink-4); }
.fx-modal button { cursor: pointer; font: inherit; color: inherit; }
.fx-modal button:disabled { cursor: not-allowed; opacity: .5; }
.fx-modal input, .fx-modal select { font: inherit; color: inherit; }
.fx-modal input[type="date"] { min-height: 32px; }
.fx-root button { cursor: pointer; font: inherit; color: inherit; }
.fx-root button:disabled { cursor: not-allowed; opacity: .5; }
.fx-root input, .fx-root select { font: inherit; color: inherit; }

.fx-toolbar { display: flex; align-items: center; gap: 8px; margin-bottom: 9px; flex-wrap: wrap; }
.fx-seg { display: inline-flex; gap: 2px; padding: 2px; border-radius: 999px; background: var(--surface); }
.fx-seg button {
  height: 24px; padding: 0 9px; border: 0; border-radius: 999px; background: none;
  color: var(--ink-4); font-size: 11px; font-weight: 500; display: inline-flex; align-items: center; gap: 4px;
  white-space: nowrap; transition: background .15s ease, color .15s ease, box-shadow .15s ease;
}
.fx-seg button:hover { color: var(--ink); }
.fx-seg button.on { background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(23,24,26,.08); }
.fx-seg .count { font-size: 9.5px; color: var(--ink-5); font-variant-numeric: tabular-nums; }
.fx-seg button.on .count { color: var(--ink-4); }
.fx-toolbar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.fx-sync-stamp {
  display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px;
  border-radius: 999px; background: var(--surface); font-size: 10.5px; color: var(--ink-4); white-space: nowrap;
}
.fx-sync-stamp i { width: 6px; height: 6px; border-radius: 50%; background: var(--pos); display: block; }
.fx-sync-stamp.off i { background: #bbb9b2; }

.fx-btn {
  height: 30px; padding: 0 12px; border: 1px solid var(--edge); border-radius: 999px;
  background: #fff; color: var(--ink-2); font-size: 11.5px; font-weight: 500;
  display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
  transition: background .15s ease, border-color .15s ease, transform .1s ease;
}
.fx-btn:hover { background: var(--surface); border-color: var(--edge-strong); }
.fx-btn:active { transform: scale(.98); }
.fx-btn svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.fx-btn.primary { background: var(--ink); border-color: var(--ink); color: #fff; }
.fx-btn.primary:hover { background: #2c2d30; border-color: #2c2d30; }
.fx-btn.sm { height: 25px; padding: 0 9px; font-size: 10.5px; }
.fx-btn.danger { color: var(--neg); }
.fx-mini-btn {
  height: 22px; padding: 0 7px; border: 1px solid var(--edge); border-radius: 999px;
  background: #fff; color: var(--ink-4); font-size: 9.5px; white-space: nowrap;
  transition: background .15s ease, color .15s ease, border-color .15s ease;
}
.fx-mini-btn:hover { background: var(--surface); color: var(--ink); border-color: var(--edge-strong); }
.fx-mini-btn.accent { background: var(--ink); border-color: var(--ink); color: #fff; }
.fx-mini-btn.accent:hover { background: #2c2d30; color: #fff; }
.fx-mini-btn.danger:hover { color: var(--neg); border-color: rgba(184,67,28,.3); background: #fdf6f5; }

.fx-text-btn { border: 0; background: none; padding: 0; color: var(--ink-4); font-size: 11px; font-weight: 500; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.fx-text-btn:hover { color: var(--ink); }

.fx-tab { animation: fxPanelIn .22s ease both; }
@keyframes fxPanelIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

.fx-callout { display: flex; align-items: flex-start; gap: 10px; padding: 11px 14px; margin-bottom: 9px; border-radius: 14px; background: var(--surface); color: var(--ink-3); font-size: 12px; }
.fx-callout.error { background: #fbefe8; color: var(--neg); }

.fx-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; margin-bottom: 9px; }
.fx-kpi { background: var(--surface); border-radius: 13px; padding: 10px 12px 9px; min-width: 0; }
.fx-kpi-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; color: var(--ink-4); font-size: 11px; }
.fx-kpi-badge { padding: 1px 6px; border-radius: 999px; background: #e5e5e3; color: var(--ink-3); font-size: 9.5px; font-weight: 500; white-space: nowrap; }
.fx-kpi-value { margin-top: 5px; font-size: 21px; font-weight: 500; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fx-kpi-hint { margin-top: 4px; font-size: 10px; color: var(--ink-5); line-height: 1.4; }

.fx-grid { display: grid; gap: 9px; }
.fx-grid.primary { grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); margin-bottom: 9px; align-items: stretch; }
.fx-grid.detail-main { grid-template-columns: minmax(0, 2fr) minmax(270px, 1fr); margin-bottom: 9px; align-items: stretch; }
.fx-panel {
  background: #fff; border: 1px solid var(--edge); border-radius: 15px; padding: 12px 14px;
  min-width: 0; box-shadow: 0 1px 2px rgba(23, 24, 26, .02);
}
.fx-panel.flush { padding: 0; overflow: hidden; }
.fx-panel-head { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 8px; }
.fx-panel-head.padded { padding: 11px 14px 0; margin-bottom: 4px; }
.fx-panel-head h3 { margin: 0; font-size: 13px; font-weight: 500; letter-spacing: -.01em; }
.fx-panel-head p { margin: 1px 0 0; font-size: 10.5px; color: var(--ink-5); }
.fx-panel-head .right { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.fx-count-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 16px; padding: 0 5px; margin-left: 3px; border-radius: 999px; background: var(--surface); color: var(--ink-4); font-size: 9.5px; font-weight: 500; vertical-align: 1px; }

.fx-empty { padding: 24px 14px; text-align: center; color: var(--ink-5); font-size: 11px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.fx-empty b { color: var(--ink-2); font-weight: 500; font-size: 11.5px; }
.fx-empty .fx-btn { margin-top: 6px; }
.fx-empty.small-empty { padding: 18px 12px; }
.fx-empty.compact-empty { padding: 30px 14px; }

/* 分类构成 */
.fx-cat-list { display: grid; gap: 8px; padding: 4px 0 2px; }
.fx-cat-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; column-gap: 6px; row-gap: 4px; }
.fx-cat-row .dot { width: 6px; height: 6px; border-radius: 50%; display: block; }
.fx-cat-row .nm { font-size: 11px; color: var(--ink-2); }
.fx-cat-row b { font-size: 11px; font-weight: 500; }
.fx-cat-row .pc { font-size: 9.5px; color: var(--ink-4); min-width: 38px; text-align: right; }
.fx-cat-row .bar { grid-column: 2 / 5; height: 3px; border-radius: 2px; background: var(--surface); overflow: hidden; }
.fx-cat-row .bar i { display: block; height: 100%; border-radius: 2px; transition: width .35s ease; }
.fx-alloc-mini { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line-soft); display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.fx-alloc-mini span { display: block; font-size: 9.5px; color: var(--ink-5); }
.fx-alloc-mini b { display: block; margin-top: 1px; font-size: 11px; font-weight: 500; }

/* 图表 */
.fx-chart-wrap { position: relative; padding-top: 2px; }
.fx-line-svg { display: block; width: 100%; height: auto; overflow: visible; }
.fx-chart-note { font-size: 9.5px; color: var(--ink-5); white-space: nowrap; }
.fx-anim-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: fxDraw 1.1s cubic-bezier(.22,.8,.22,1) forwards; }
.fx-anim-area { opacity: 0; animation: fxFadeIn .7s .35s ease forwards; }
@keyframes fxDraw { to { stroke-dashoffset: 0; } }
@keyframes fxFadeIn { to { opacity: 1; } }
.fx-guide { position: absolute; top: 6%; bottom: 12%; width: 1px; background: rgba(23,24,26,.26); pointer-events: none; }
.fx-tip-dot { position: absolute; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 50%; background: #fff; border: 2px solid #17181a; pointer-events: none; }
.fx-chart-tip {
  position: absolute; z-index: 3; transform: translate(-50%, -115%); min-width: 132px; max-width: 230px;
  padding: 7px 9px; border-radius: 10px; background: #17181a; color: #fff; font-size: 10px;
  box-shadow: 0 8px 22px rgba(23,24,26,.22); pointer-events: none;
}
.fx-chart-tip .t { color: #c9c8c2; font-size: 9px; margin-bottom: 3px; }
.fx-chart-tip .r { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.fx-chart-tip .r span { color: #a7a6a0; }
.fx-chart-tip .r b { font-weight: 500; font-variant-numeric: tabular-nums; }
.fx-chart-tip .r b.pos { color: #86efac; }
.fx-chart-tip .r b.neg { color: #fdba74; }
.fx-chart-tip .n { margin-top: 4px; padding-top: 4px; border-top: 1px solid rgba(255,255,255,.14); color: #d6d5cf; font-size: 9px; line-height: 1.4; word-break: break-all; }

/* 表格 */
.fx-toolbar-row { display: flex; align-items: center; gap: 6px 8px; flex-wrap: wrap; padding: 10px 12px 0; }
.fx-search-box { display: flex; align-items: center; gap: 5px; height: 28px; padding: 0 9px; border-radius: 999px; background: var(--surface); min-width: 190px; }
.fx-search-box svg { width: 12px; height: 12px; fill: none; stroke: var(--ink-5); stroke-width: 1.7; stroke-linecap: round; }
.fx-search-box input { border: 0; outline: 0; background: transparent; font-size: 11px; width: 100%; }
.fx-search-box input::placeholder { color: var(--ink-5); }
.fx-chips { display: inline-flex; gap: 4px; flex-wrap: wrap; }
.fx-chip { height: 25px; padding: 0 9px; border-radius: 999px; border: 1px solid var(--edge); background: #fff; color: var(--ink-4); font-size: 10.5px; white-space: nowrap; }
.fx-chip:hover { color: var(--ink); border-color: var(--edge-strong); }
.fx-chip.on { background: var(--ink); border-color: var(--ink); color: #fff; }
.fx-table-wrap { overflow-x: auto; }
.fx-table { width: 100%; border-collapse: collapse; }
.fx-table thead th { text-align: left; padding: 7px 9px; font-size: 9.5px; font-weight: 500; color: var(--ink-5); white-space: nowrap; border-bottom: 1px solid var(--line-soft); }
.fx-table th:first-child, .fx-table td:first-child { padding-left: 13px; }
.fx-table th:last-child, .fx-table td:last-child { padding-right: 13px; }
.fx-table th.r, .fx-table td.r { text-align: right; }
.fx-table td { padding: 5.5px 9px; border-top: 1px solid var(--line-soft); vertical-align: middle; font-size: 11px; white-space: nowrap; }
.fx-table tbody tr:first-child td { border-top: 0; }
.fx-table tr.clickable { cursor: pointer; }
.fx-table tr.clickable:hover td { background: #fafafa; }
.fx-hold-name { display: flex; align-items: center; gap: 8px; }
.fx-hold-glyph { width: 24px; height: 24px; border-radius: 8px; flex: none; display: grid; place-items: center; background: var(--surface); color: var(--ink-3); font-size: 10px; font-weight: 600; }
.fx-hold-name b { display: block; font-weight: 500; color: var(--ink); font-size: 11.5px; }
.fx-hold-name small { display: block; margin-top: 1px; font-size: 10px; color: var(--ink-5); }
.cell-sub { display: block; margin-top: 0; font-size: 9.5px; color: var(--ink-5); font-weight: 400; }
.fx-row-actions { display: inline-flex; gap: 4px; align-items: center; justify-content: flex-end; flex-wrap: wrap; }
.fx-cat-tag, .fx-type-tag, .fx-status-pill {
  display: inline-flex; align-items: center; padding: 1.5px 6px; border-radius: 5px;
  font-size: 9.5px; font-weight: 500; white-space: nowrap;
}
.fx-cat-tag, .fx-type-tag { background: var(--surface); color: var(--ink-3); }
.fx-cat-tag.blue, .fx-type-tag.blue { background: #eef1ff; color: #3f4fc4; }
.fx-cat-tag.green, .fx-type-tag.green { background: #e9f5ee; color: #1a6b3d; }
.fx-cat-tag.gold, .fx-type-tag.gold { background: #f8f1e2; color: #8a6a25; }
.fx-cat-tag.red, .fx-type-tag.red { background: #fbeee8; color: #a14522; }
.fx-cat-tag.gray, .fx-type-tag.gray { background: var(--surface); color: var(--ink-4); }
.fx-status-pill { background: #e9f5ee; color: #1a6b3d; border-radius: 999px; padding: 1.5px 7px; }
.fx-status-pill.closed { background: #f1f1f0; color: var(--ink-4); }

/* 贷款展开 */
.fx-expand-row td { background: #fbfbfa; padding: 0 !important; white-space: normal; }
.fx-pay-section { padding: 9px 13px 10px 42px; }
.fx-pay-summary { display: flex; align-items: center; gap: 6px 14px; flex-wrap: wrap; font-size: 10px; color: var(--ink-5); margin-bottom: 6px; }
.fx-pay-summary b { color: var(--ink); font-weight: 500; margin-left: 2px; }
.fx-pay-summary .note { margin-left: auto; color: var(--ink-5); }
.fx-table.inner { background: #fff; border: 1px solid var(--line-soft); border-radius: 10px; border-collapse: separate; border-spacing: 0; overflow: hidden; }
.fx-table.inner thead th { background: #fafafa; padding: 5px 8px; }
.fx-table.inner td { padding: 5px 8px; }
.fx-table.inner th:first-child, .fx-table.inner td:first-child { padding-left: 9px; }
.fx-table.inner th:last-child, .fx-table.inner td:last-child { padding-right: 9px; }
.fx-pay-empty { padding: 12px; text-align: center; color: var(--ink-5); font-size: 10.5px; background: #fff; border: 1px dashed var(--edge); border-radius: 10px; }

/* 详情页 */
.fx-detail-top { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 9px; }
.fx-back-btn {
  height: 25px; padding: 0 9px 0 6px; border: 1px solid var(--edge); border-radius: 999px;
  background: #fff; color: var(--ink-3); font-size: 10.5px; font-weight: 500;
  display: inline-flex; align-items: center; gap: 2px; flex: none;
  transition: background .15s ease, border-color .15s ease;
}
.fx-back-btn:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.fx-back-btn svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.fx-detail-title { min-width: 0; flex: 1; }
.fx-title-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fx-detail-title h1 { margin: 0; font-size: 15px; font-weight: 500; letter-spacing: -.01em; line-height: 1.25; }
.fx-detail-title p { margin: 2px 0 0; font-size: 10px; color: var(--ink-5); }
.fx-detail-actions { margin-left: auto; display: flex; gap: 5px; flex: none; flex-wrap: wrap; justify-content: flex-end; }
.fx-prod-kpis { margin-bottom: 9px; }
.fx-anim-card { animation: fxCardIn .38s cubic-bezier(.22,.8,.22,1) both; animation-delay: calc(var(--i, 0) * 45ms); }
@keyframes fxCardIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.fx-detail-side { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
.fx-detail-mini { padding: 11px 13px; flex: 1; }
.fx-detail-rows > div { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 0; border-top: 1px solid var(--line-soft); font-size: 10px; }
.fx-detail-rows > div:first-child { border-top: 0; }
.fx-detail-rows span { color: var(--ink-5); flex: none; }
.fx-detail-rows span small { color: var(--ink-5); }
.fx-detail-rows b { font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fx-detail-rows b.pos { color: var(--pos); }
.fx-detail-rows b.neg { color: var(--neg); }

/* 弹窗 */
.fx-modal-backdrop { position: fixed; inset: 0; z-index: 100; background: rgba(23,24,26,.32); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; padding: 24px; }
.fx-modal {
  width: min(640px, 100%); max-height: calc(100vh - 48px); background: #fff; border-radius: 22px;
  box-shadow: 0 24px 80px rgba(23,24,26,.24); display: flex; flex-direction: column;
  animation: fxModalIn .18s ease both; color: #17181a;
  font-family: var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', sans-serif);
  font-size: 13px;
}
@keyframes fxModalIn { from { opacity: 0; transform: translateY(8px) scale(.985); } to { opacity: 1; transform: none; } }
.fx-modal-head { padding: 18px 22px 12px; display: flex; align-items: flex-start; gap: 12px; }
.fx-modal-head h3 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -.015em; }
.fx-modal-head p { margin: 4px 0 0; font-size: 11.5px; color: #85847e; }
.fx-modal-close { margin-left: auto; width: 28px; height: 28px; border: 0; border-radius: 50%; background: #f7f7f6; color: #6f6e68; display: grid; place-items: center; font-size: 15px; line-height: 1; }
.fx-modal-close:hover { background: #f1f1f0; color: #17181a; }
.fx-modal-body { padding: 4px 22px 14px; overflow-y: auto; }
.fx-modal-foot { padding: 12px 22px 16px; border-top: 1px solid rgba(23,24,26,.06); display: flex; align-items: center; gap: 12px; }
.fx-modal-foot .note { font-size: 10.5px; color: #85847e; line-height: 1.45; flex: 1; min-width: 0; }
.fx-modal-foot .actions { display: flex; gap: 6px; flex: none; }
.fx-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
.fx-form-grid .field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.fx-form-grid .field.full { grid-column: 1 / -1; }
.fx-form-grid label { font-size: 10.5px; color: #6f6e68; }
.fx-form-grid input, .fx-form-grid select {
  height: 34px; padding: 0 10px; border: 1px solid rgba(23,24,26,.1); border-radius: 10px;
  background: #fff; font-size: 12px; outline: 0; transition: border-color .15s ease, box-shadow .15s ease; min-width: 0;
}
.fx-form-grid input:focus, .fx-form-grid select:focus { border-color: #17181a; box-shadow: 0 0 0 3px rgba(23,24,26,.05); }
.fx-form-grid input::placeholder { color: #a6a59f; }
.fx-field-hint { font-size: 9.5px; color: #85847e; line-height: 1.45; }
.fx-form-hint { margin-top: 10px; font-size: 10.5px; color: #6f6e68; line-height: 1.5; }
.fx-val-preview {
  margin-top: 12px; padding: 10px 12px; border-radius: 12px; background: #f7f7f6;
  display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 2px 10px;
}
.fx-val-preview span { font-size: 10.5px; color: #6f6e68; }
.fx-val-preview b { font-size: 15px; font-weight: 500; font-variant-numeric: tabular-nums; }
.fx-val-preview small { grid-column: 1 / -1; font-size: 9.5px; color: #85847e; }
.fx-val-preview.split { grid-template-columns: 1fr 1fr; gap: 8px 14px; }
.fx-val-preview.split > div { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.fx-val-preview.split b { font-size: 14px; }
.fx-val-preview.split b.neg { color: var(--neg); }
.fx-val-preview.split small { grid-column: auto; }

.fx-toast {
  position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 200;
  padding: 9px 15px; border-radius: 999px; background: #17181a; color: #fff;
  font-size: 11.5px; font-weight: 500; box-shadow: 0 10px 30px rgba(23,24,26,.24);
  animation: fxToastIn .22s ease both; white-space: nowrap; max-width: 90vw; overflow: hidden; text-overflow: ellipsis;
}
@keyframes fxToastIn { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); } }

@media (max-width: 1080px) {
  .fx-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fx-grid.primary, .fx-grid.detail-main { grid-template-columns: minmax(0, 1fr); }
}
</style>
