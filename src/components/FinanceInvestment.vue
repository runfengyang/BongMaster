<template>
  <div class="inv-root">
    <!-- ═══════════ 产品详情整页 ═══════════ -->
    <template v-if="detailProduct">
      <div class="inv-detail-page">
        <div class="inv-detail-top">
          <button class="inv-back-btn" type="button" @click="backFromProduct">
            <svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>
            返回
          </button>
          <div class="inv-detail-title">
            <div class="inv-prod-title-row">
              <h1>{{ detailProduct.name }}</h1>
              <span class="inv-prod-status" :class="{ closed: !detailProduct.active }">{{ detailProduct.active ? '持有中' : '已清仓' }}</span>
              <span v-if="detailProduct.assetClass" class="inv-type-tag" :class="classTag(detailProduct.assetClass)">{{ detailProduct.assetClass }}</span>
            </div>
            <p>
              {{ detailProduct.code || '—' }} · {{ detailProduct.accountName || '—' }}
              · 共 {{ detailProduct.tradeCount }} 笔交易
              <template v-if="detailProduct.firstDate"> · {{ detailProduct.firstDate }} ~ {{ detailProduct.lastDate }}</template>
            </p>
          </div>
          <div v-if="detailProduct.active && detailProduct.holding" class="inv-detail-actions">
            <button class="inv-btn sm" @click="editProductHolding">编辑持仓</button>
            <button class="inv-btn sm" @click="sellProductHolding">记卖出</button>
            <button class="inv-btn sm danger" @click="removeProductHolding">删除持仓</button>
          </div>
        </div>

        <div class="inv-kpi-grid inv-prod-kpis">
          <div class="inv-kpi inv-anim-card" style="--i:0">
            <div class="inv-kpi-head"><span>当前市值</span><span class="inv-kpi-badge">{{ detailProduct.active ? '持有中' : '已清仓' }}</span></div>
            <div class="inv-kpi-value">{{ detailProduct.active ? fmt(detailProduct.value) : '¥0.00' }}</div>
            <div class="inv-kpi-hint">{{ detailProduct.active ? `${numberFmt(detailProduct.shares, 2)} 份 · 净值 ${detailProduct.nav.toFixed(4)}` : `最后交易 ${detailProduct.lastDate}` }}</div>
          </div>
          <div class="inv-kpi inv-anim-card" style="--i:1">
            <div class="inv-kpi-head"><span>累计收益</span><span class="inv-kpi-badge">收益率 {{ fmtPct(detailProduct.returnRate) }}</span></div>
            <div class="inv-kpi-value" :class="cls(detailProduct.totalPnl)">{{ fmtSignedMoney(detailProduct.totalPnl) }}</div>
            <div class="inv-kpi-hint">已实现 <span class="num" :class="cls(detailProduct.realizedPnl)">{{ fmtSignedMoney(detailProduct.realizedPnl) }}</span> · 浮动 <span class="num" :class="cls(detailProduct.floatingPnl)">{{ fmtSignedMoney(detailProduct.floatingPnl) }}</span></div>
          </div>
          <div class="inv-kpi inv-anim-card" style="--i:2">
            <div class="inv-kpi-head"><span>累计投入</span></div>
            <div class="inv-kpi-value">{{ fmt(detailProduct.buyAmount) }}</div>
            <div class="inv-kpi-hint">累计卖出 {{ fmt(detailProduct.sellAmount) }} · 分红/再投 {{ fmt(detailProduct.dividendAmount) }}</div>
          </div>
          <div class="inv-kpi inv-anim-card" style="--i:3">
            <div class="inv-kpi-head"><span>持仓成本</span></div>
            <div class="inv-kpi-value">{{ detailProduct.active ? fmt(detailProduct.cost) : '—' }}</div>
            <div class="inv-kpi-hint">交易费用 {{ fmt(detailProduct.fees) }} · {{ detailProduct.tradeCount }} 笔交易</div>
          </div>
        </div>

        <div class="inv-grid detail-main">
          <div class="inv-panel inv-detail-chart-panel">
            <div class="inv-panel-head">
              <div>
                <h3>净值走势</h3>
                <p v-if="productChart">{{ productChart.startDate }} ~ {{ productChart.endDate }} · 蓝点买入 / 橙色三角卖出</p>
                <p v-else>{{ detailNavSource === 'mcp' ? '来自 Tushare MCP 的历史净值' : '来自本地缓存的净值历史' }}</p>
              </div>
              <div class="right">
                <div class="inv-chart-seg">
                  <button v-for="r in ranges" :key="r.key" :class="{ on: detailRange === r.key }" @click="detailRange = r.key; detailHover = null">{{ r.label }}</button>
                </div>
              </div>
            </div>
            <div v-if="detailNavLoading" class="inv-empty compact-empty">正在从 Tushare MCP 拉取历史净值…</div>
            <template v-else-if="productChart">
              <div class="inv-detail-chart-meta">
                <span>最新净值 <b>{{ productChart.lastNav.toFixed(4) }}</b></span>
                <span>区间涨跌 <b :class="cls(productChart.changePct)">{{ fmtPct(productChart.changePct) }}</b></span>
                <span v-if="productChart.flat" class="faint">货币基金净值恒为 1.0000，收益以份额再投体现</span>
                <span class="faint">数据来源：{{ detailNavSource === 'mcp' ? 'Tushare MCP' : '本地缓存' }}</span>
                <span v-if="detailNavError" class="faint inv-mcp-inline-error" :title="detailNavError">{{ detailNavError }}</span>
              </div>
              <div class="inv-detail-chart-wrap" @mouseleave="detailHover = null">
                <svg :key="'pc-' + detailProduct.key + '-' + detailRange" viewBox="0 0 720 250" class="inv-detail-svg" role="img" aria-label="历史净值走势">
                  <defs>
                    <linearGradient id="invDetailAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#17181a" stop-opacity="0.12"/>
                      <stop offset="100%" stop-color="#17181a" stop-opacity="0"/>
                    </linearGradient>
                  </defs>
                  <template v-for="g in productChart.grid" :key="g.y">
                    <line x1="46" :y1="g.y" x2="706" :y2="g.y" stroke="rgba(23,24,26,.06)" stroke-width="1"/>
                    <text x="38" :y="g.y + 3.5" text-anchor="end" font-size="9.5" fill="#85847e">{{ g.label }}</text>
                  </template>
                  <path class="inv-anim-area" :d="productChart.areaPath" fill="url(#invDetailAreaGrad)"/>
                  <path class="inv-anim-line" pathLength="1" :d="productChart.linePath" fill="none" stroke="#17181a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
                  <g v-for="m in productChart.markers" :key="m.key" class="inv-anim-marker" :style="{ animationDelay: m.delay + 's' }">
                    <template v-if="m.kind === 'buy'">
                      <circle :cx="m.x" :cy="m.y" r="3.2" fill="#3d5afe" stroke="#fff" stroke-width="1.2"/>
                    </template>
                    <template v-else>
                      <path :d="`M${m.x.toFixed(1)} ${(m.y - 4.2).toFixed(1)} L${(m.x + 4.2).toFixed(1)} ${(m.y + 3.3).toFixed(1)} L${(m.x - 4.2).toFixed(1)} ${(m.y + 3.3).toFixed(1)} Z`" fill="#c2733f" stroke="#fff" stroke-width="1.2"/>
                    </template>
                  </g>
                  <circle :cx="productChart.lastPoint.x" :cy="productChart.lastPoint.y" r="3.6" fill="#17181a" stroke="#fff" stroke-width="1.8"/>
                  <text v-for="lb in productChart.xLabels" :key="lb.key" :x="lb.x" y="244" text-anchor="middle" font-size="9.5" fill="#85847e">{{ lb.label }}</text>
                  <rect v-for="pt in productChart.points" :key="'phit-' + pt.date" :x="pt.hitX" y="10" :width="pt.hitW" height="218" fill="transparent" style="cursor:crosshair"
                    @mouseenter="detailHover = pt" @mouseleave="detailHover = null"/>
                  <circle v-if="detailHover" :cx="detailHover.x" :cy="detailHover.y" r="4" fill="#17181a" stroke="#fff" stroke-width="2" pointer-events="none"/>
                </svg>
                <div v-if="detailHover" class="inv-chart-tip" :style="detailTipStyle">
                  <div class="t">{{ detailHover.date }}</div>
                  <div class="r"><span>单位净值</span><b>{{ detailHover.nav.toFixed(4) }}</b></div>
                  <div class="r"><span>较区间起点</span><b :class="cls(detailHover.pct)">{{ fmtPct(detailHover.pct) }}</b></div>
                </div>
              </div>
            </template>
            <div v-else class="inv-prod-nochart detail-nochart">
              <template v-if="!detailProduct.code">
                <span>该产品没有基金代码，无法从 MCP 拉取净值序列。</span>
              </template>
              <template v-else-if="detailProduct.assetClass === '货币基金' && !detailNavError">
                <span>货币基金单位净值恒为 1.0000，收益以份额再投 / 分红体现。</span>
              </template>
              <template v-else-if="detailNavError">
                <span>{{ detailNavError }}</span>
                <button v-if="!detailNavConfigured" class="inv-btn sm" type="button" @click="openMcpSettings()">配置 Tushare MCP</button>
              </template>
              <span v-else>MCP 暂未返回该基金的历史净值。</span>
            </div>
          </div>

          <div class="inv-detail-side">
            <div class="inv-panel inv-detail-mini">
              <div class="inv-panel-head" style="margin-bottom:8px;">
                <div>
                  <h3>累计投入 / 回收</h3>
                  <p>区间资金流 · 阶梯走势</p>
                </div>
              </div>
              <template v-if="productFlowChart">
                <div class="inv-detail-flow-wrap">
                  <svg :key="'pf-' + detailProduct.key + '-' + detailRange" viewBox="0 0 340 140" role="img" aria-label="累计投入与回收走势">
                    <line v-for="g in productFlowChart.gridLines" :key="g.y" x1="10" :y1="g.y" x2="330" :y2="g.y" stroke="rgba(23,24,26,.06)" stroke-width="1"/>
                    <path class="inv-anim-line slow" pathLength="1" :d="productFlowChart.buyPath" fill="none" stroke="#3d5afe" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/>
                    <path class="inv-anim-line slow" pathLength="1" :d="productFlowChart.sellPath" fill="none" stroke="#c2733f" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" style="animation-delay:.28s"/>
                    <text v-for="lb in productFlowChart.xLabels" :key="lb.key" :x="lb.x" y="134" text-anchor="middle" font-size="9.5" fill="#85847e">{{ lb.label }}</text>
                  </svg>
                </div>
                <div class="inv-detail-flow-legend">
                  <span><i class="flow buy"></i>累计投入 <b>{{ fmt(productFlowChart.totals.buy) }}</b></span>
                  <span><i class="flow sell"></i>累计回收 <b>{{ fmt(productFlowChart.totals.sell) }}</b></span>
                </div>
              </template>
              <div v-else class="inv-empty compact-empty">区间内暂无买卖记录</div>
            </div>

            <div class="inv-panel inv-detail-mini">
              <div class="inv-panel-head" style="margin-bottom:8px;">
                <div>
                  <h3>收益概览</h3>
                  <p>持有期收益与交易成本</p>
                </div>
              </div>
              <div class="inv-detail-rows">
                <div><span>已实现盈亏</span><b :class="cls(detailProduct.realizedPnl)">{{ fmtSignedMoney(detailProduct.realizedPnl) }}</b></div>
                <div><span>浮动盈亏</span><b :class="cls(detailProduct.floatingPnl)">{{ detailProduct.active ? fmtSignedMoney(detailProduct.floatingPnl) : '—' }}</b></div>
                <div><span>分红 / 再投</span><b>{{ fmt(detailProduct.dividendAmount) }}</b></div>
                <div><span>交易费用</span><b>{{ fmt(detailProduct.fees) }}</b></div>
                <div v-if="detailProduct.active"><span>持仓备注</span><b style="font-weight:500;">{{ detailProduct.holding?.note || '—' }}</b></div>
                <div v-if="detailProduct.active"><span>净值更新</span><b style="font-weight:500;">{{ detailProduct.holding?.navUpdatedAt || '—' }}</b></div>
              </div>
              <div v-if="detailProduct.active && detailProduct.cost > 0" class="inv-return-meter">
                <div class="meter-labels"><span>当前市值 / 成本</span><b>{{ (detailProduct.value / detailProduct.cost * 100).toFixed(1) }}%</b></div>
                <div class="meter-track">
                  <span class="meter-fill" :class="cls(detailProduct.pnl)" :style="{ width: Math.min(100, detailProduct.value / detailProduct.cost * 100) + '%' }"></span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="inv-panel flush inv-detail-trades">
          <div class="inv-panel-head padded">
            <div>
              <h3>历史交易记录 <span class="inv-count-badge">{{ detailProduct.trades.length }}</span></h3>
              <p>{{ detailTradesExpanded || detailProduct.trades.length <= 15 ? '全部交易明细' : `显示最近 15 笔 / 共 ${detailProduct.trades.length} 笔` }} · 按日期倒序</p>
            </div>
            <div class="right" v-if="detailProduct.trades.length > 15">
              <button class="inv-text-btn" @click="detailTradesExpanded = !detailTradesExpanded">{{ detailTradesExpanded ? '收起' : '展开全部' }}</button>
            </div>
          </div>
          <div class="inv-table-wrap" style="margin-top:4px;">
            <table class="inv-products-table">
              <thead>
                <tr>
                  <th>日期</th><th>类型</th><th class="r">份额</th><th class="r">净值</th>
                  <th class="r">金额</th><th class="r">费用</th><th class="r">已实现</th><th>备注</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="t in visibleDetailTrades" :key="t.id">
                  <td class="num muted">{{ t.date }}</td>
                  <td><span class="inv-type-tag" :class="tradeTagClass(t.type)">{{ typeLabel(t.type) }}</span></td>
                  <td class="r num muted">{{ t.shares ? numberFmt(t.shares, 2) : '—' }}</td>
                  <td class="r num muted">{{ t.nav ? t.nav.toFixed(4) : '—' }}</td>
                  <td class="r num" :class="tradeAmountSign(t).cls"><b>{{ tradeAmountSign(t).sign }}{{ fmt(t.amount) }}</b></td>
                  <td class="r num muted">{{ t.fee ? fmt(t.fee) : '—' }}</td>
                  <td class="r num" :class="realizedClass(t)">{{ realizedText(t) }}</td>
                  <td class="muted">{{ t.note || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="detailProduct.trades.length > 15" class="inv-detail-trades-more">
            <button class="inv-btn sm" @click="detailTradesExpanded = !detailTradesExpanded">{{ detailTradesExpanded ? '收起，仅看前 15 笔' : `展开全部 ${detailProduct.trades.length} 笔` }}</button>
          </div>
        </div>
      </div>
    </template>

    <template v-if="!detailProduct">
    <div class="inv-toolbar">
      <div class="inv-seg" role="tablist" aria-label="投资页面">
        <button :class="{ on: activeTab === 'overview' }" @click="activeTab = 'overview'">概览</button>
        <button :class="{ on: activeTab === 'holdings' }" @click="activeTab = 'holdings'">持仓 <span class="count">{{ summary.holdingsCount }}</span></button>
        <button :class="{ on: activeTab === 'trades' }" @click="activeTab = 'trades'">交易 <span class="count">{{ trades.length }}</span></button>
        <button :class="{ on: activeTab === 'snapshots' }" @click="activeTab = 'snapshots'">快照 <span class="count">{{ valuations.length }}</span></button>
      </div>
      <div class="inv-toolbar-right">
        <span class="inv-sync-stamp" :class="{ off: !summary.latestSnapshotAt }">
          <i></i>{{ summary.latestSnapshotAt ? `净值更新于 ${summary.latestSnapshotAt}` : '尚未同步净值' }}
        </span>
        <button class="inv-btn" :disabled="busy" @click="openSyncModal">
          <svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/></svg>
          同步净值
        </button>
        <button class="inv-btn primary" :disabled="busy" @click="openTradeModal('buy')">
          <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
          记一笔投资
        </button>
      </div>
    </div>

    <div v-if="loadError" class="inv-callout error">
      <span>{{ loadError }}</span>
    </div>

    <!-- ═══════════ 概览 ═══════════ -->
    <section v-show="activeTab === 'overview'" class="inv-tab">
      <div class="inv-kpi-grid">
        <div class="inv-kpi">
          <div class="inv-kpi-head"><span>总市值</span><span class="inv-kpi-badge">{{ summary.accountCount }} 个投资账户</span></div>
          <div class="inv-kpi-value">{{ fmt(summary.totalValue) }}</div>
          <div class="inv-kpi-hint">
            <template v-if="snapshotDelta">
              <span :class="cls(snapshotDelta.delta)">{{ fmtSignedMoney(snapshotDelta.delta) }}</span>
              {{ snapshotDelta.pct == null ? '' : `（${fmtPct(snapshotDelta.pct)}）` }} 较上次快照
            </template>
            <template v-else>暂无对比快照</template>
          </div>
        </div>
        <div class="inv-kpi">
          <div class="inv-kpi-head"><span>累计收益</span><span class="inv-kpi-badge">含已实现</span></div>
          <div class="inv-kpi-value" :class="cls(summary.totalPnl)">{{ fmtSignedMoney(summary.totalPnl) }}</div>
          <div class="inv-kpi-hint">
            浮动 <span class="num" :class="cls(summary.floatPnl)">{{ fmtSignedMoney(summary.floatPnl) }}</span>
            · 已实现 <span class="num" :class="cls(summary.realizedPnl)">{{ fmtSignedMoney(summary.realizedPnl) }}</span>
          </div>
        </div>
        <div class="inv-kpi">
          <div class="inv-kpi-head"><span>持仓成本</span></div>
          <div class="inv-kpi-value">{{ fmt(summary.totalCost) }}</div>
          <div class="inv-kpi-hint">
            累计收益率
            <span class="num" :class="cls(summary.returnRate)">{{ fmtPct(summary.returnRate) }}</span>
            · {{ summary.holdingsCount }} 只持仓
          </div>
        </div>
        <div class="inv-kpi">
          <div class="inv-kpi-head"><span>年化收益 XIRR</span></div>
          <div class="inv-kpi-value">{{ summary.xirr == null ? '—' : `${summary.xirr.toFixed(2)}%` }}</div>
          <div class="inv-kpi-hint">按资金实际进出时间计算</div>
        </div>
      </div>

      <div class="inv-grid primary">
        <div class="inv-panel inv-growth-card">
          <div class="inv-panel-head">
            <div>
              <h3>账户增长</h3>
              <p>总市值 vs 持仓成本 · 绿色高于成本 / 橙色低于成本</p>
            </div>
            <div class="right">
              <div class="inv-chart-seg">
                <button v-for="r in ranges" :key="r.key" :class="{ on: chartRange === r.key }" @click="chartRange = r.key; growthScrub = null">{{ r.label }}</button>
              </div>
            </div>
          </div>
          <template v-if="growthDisplay && growthPaths">
            <div class="inv-growth-headline">
              <div class="inv-growth-num">
                <span class="cur">¥</span>{{ money(growthScrubInfo ? growthScrubInfo.value : (latestValuation?.totalValue ?? summary.totalValue)) }}
              </div>
              <div class="inv-growth-meta">
                <span class="when">{{ growthScrubInfo ? growthScrubInfo.date : (latestValuation ? `最新快照 ${latestValuation.snapshotAt}` : '—') }}</span>
                <span>持仓成本 <b>{{ fmt(growthScrubInfo ? growthScrubInfo.cost : (latestValuation?.totalCost ?? summary.totalCost)) }}</b></span>
                <span>浮动盈亏 <b :class="cls(growthScrubInfo ? growthScrubInfo.floatPnl : latestValuation?.floatPnl)">{{ fmtSignedMoney(growthScrubInfo ? growthScrubInfo.floatPnl : (latestValuation?.floatPnl ?? 0)) }}</b></span>
              </div>
            </div>
            <div class="inv-growth-plot-wrap" @pointermove="onGrowthMove" @pointerleave="onGrowthLeave">
              <svg class="inv-growth-svg" :data-scrub="growthScrubInfo ? 'true' : undefined" viewBox="0 0 720 280" role="img" aria-label="账户增长走势">
                <template v-for="g in growthDisplay.goal.grid" :key="g.y">
                  <line x1="48" :y1="g.y" x2="704" :y2="g.y" stroke="rgba(23,24,26,.055)" stroke-width="1"/>
                  <text x="40" :y="g.y + 3.5" text-anchor="end" font-size="9.5" fill="#85847e">{{ g.label }}</text>
                </template>
                <path v-if="growthPaths.areaPosPath" class="inv-area-anim" :d="growthPaths.areaPosPath" fill="rgba(21,128,61,.14)"/>
                <path v-if="growthPaths.areaNegPath" class="inv-area-anim" :d="growthPaths.areaNegPath" fill="rgba(184,67,28,.13)"/>
                <path class="inv-cost-line" pathLength="1" :d="growthPaths.costPath" fill="none" stroke="#b1b0aa" stroke-width="1.5" stroke-dasharray="4 4" stroke-linecap="round"/>
                <path class="inv-value-line" pathLength="1" :d="growthPaths.valuePath" fill="none" stroke="#17181a" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
                <g v-for="m in growthDisplay.goal.markers" :key="m.key" class="inv-anim-marker" :style="{ animationDelay: m.delay + 's' }">
                  <title>{{ m.title }}</title>
                  <template v-if="m.kind === 'buy'">
                    <circle :cx="m.x" :cy="m.y" r="3.1" fill="#3d5afe" stroke="#fff" stroke-width="1.2"/>
                  </template>
                  <template v-else>
                    <path :d="`M${m.x.toFixed(1)} ${(m.y - 4.2).toFixed(1)} L${(m.x + 4.2).toFixed(1)} ${(m.y + 3.3).toFixed(1)} L${(m.x - 4.2).toFixed(1)} ${(m.y + 3.3).toFixed(1)} Z`" fill="#c2733f" stroke="#fff" stroke-width="1.2"/>
                  </template>
                </g>
                <circle :cx="growthDisplay.valuePts[growthDisplay.valuePts.length - 1].x" :cy="growthDisplay.valuePts[growthDisplay.valuePts.length - 1].y" r="3.5" fill="#17181a" stroke="#fff" stroke-width="1.8"/>
                <template v-if="growthScrubInfo">
                  <line :x1="growthScrubInfo.x" y1="16" :x2="growthScrubInfo.x" y2="252" stroke="#17181a" stroke-width="1" stroke-dasharray="3 3" opacity=".32"/>
                  <circle class="inv-scrub-dot cost" :cx="growthScrubInfo.x" :cy="growthScrubInfo.yCost" r="3.4" fill="#fff" stroke="#8f8e88" stroke-width="2"/>
                  <circle class="inv-scrub-dot value" :cx="growthScrubInfo.x" :cy="growthScrubInfo.yValue" r="4" fill="#fff" stroke="#17181a" stroke-width="2.2"/>
                </template>
                <text v-for="lb in growthDisplay.goal.xLabels" :key="lb.key" :x="lb.x" y="274" text-anchor="middle" font-size="9.5" fill="#85847e">{{ lb.label }}</text>
              </svg>
            </div>
            <div class="inv-chart-foot">
              <span class="leg"><i class="solid dark"></i>总市值</span>
              <span class="leg"><i class="dash"></i>持仓成本</span>
              <span class="leg"><i class="dot buy"></i>买入</span>
              <span class="leg"><i class="dot sell"></i>卖出</span>
              <span class="spacer"></span>
              <span>{{ chartRangeStats }}</span>
            </div>
          </template>
          <div v-else class="inv-empty chart-empty">
            <b>还没有净值快照</b>
            <span>新增持仓并更新一次净值后，这里会生成账户增长走势。</span>
          </div>
        </div>

        <div class="inv-detail-side inv-overview-side">
          <div class="inv-panel">
            <div class="inv-panel-head">
              <div>
                <h3>资产配置</h3>
                <p>按资产类型 · 市值占比 · 点击查看对应持仓</p>
              </div>
            </div>
            <template v-if="allocEntries.length">
              <div class="inv-alloc-layout">
                <div class="inv-donut">
                  <svg class="inv-donut-svg" viewBox="0 0 140 140" role="img" aria-label="资产配置环形图">
                    <circle cx="70" cy="70" r="52" fill="none" stroke="#f0f0ee" stroke-width="16"/>
                    <path v-for="(seg, idx) in allocSegments" :key="seg.name" :d="seg.path" fill="none" :stroke="seg.color" stroke-width="16"
                      :opacity="allocHover === null || allocHover === idx ? 1 : 0.24"
                      style="transition: opacity .18s ease; cursor: pointer;"
                      @mouseenter="focusAlloc(idx)" @mouseleave="clearAlloc" @click="openAllocHoldings(seg.name)"/>
                  </svg>
                  <div class="inv-donut-center">
                    <template v-if="allocHover !== null && allocEntries[allocHover]">
                      <b>{{ shortMoney(allocEntries[allocHover].value) }}</b>
                      <span>{{ allocEntries[allocHover].name }} · {{ allocEntries[allocHover].pc.toFixed(1) }}%</span>
                    </template>
                    <template v-else>
                      <b>{{ shortMoney(summary.totalValue) }}</b>
                      <span>总市值</span>
                    </template>
                  </div>
                </div>
                <div class="inv-alloc-legend">
                  <div v-for="(e, i) in allocEntries" :key="e.name" class="inv-alloc-row" :class="{ hot: allocHover === i }"
                    @mouseenter="focusAlloc(i)" @mouseleave="clearAlloc" @click="openAllocHoldings(e.name)">
                    <i :style="{ background: e.color }"></i>
                    <span class="nm">{{ e.name }}</span>
                    <span class="pc">{{ fmt(e.value) }} · {{ e.pc.toFixed(1) }}%</span>
                    <div class="bar"><b :style="{ width: e.pc + '%', background: e.color }"></b></div>
                  </div>
                </div>
              </div>
              <div class="inv-alloc-mini">
                <div><span>最大持仓</span><b>{{ topHolding ? `${topHolding.name} · ${topHolding.weight.toFixed(1)}%` : '—' }}</b></div>
                <div><span>投资账户可用现金</span><b>{{ fmt(totalInvestCash) }}</b></div>
              </div>
            </template>
            <div v-else class="inv-empty small-empty">
              <b>暂无持仓配置</b>
              <span>添加持仓后自动按资产类型汇总。</span>
            </div>
          </div>

          <div class="inv-panel">
            <div class="inv-panel-head">
              <div>
                <h3>最近交易</h3>
                <p>投资台账 · 最近 4 条</p>
              </div>
              <div class="right"><button class="inv-text-btn" @click="activeTab = 'trades'">全部交易 →</button></div>
            </div>
            <div v-if="trades.length" class="inv-trade-list">
              <div v-for="t in trades.slice(0, 4)" :key="t.id" class="inv-trade-item">
                <div class="inv-trade-date">{{ t.date.slice(5, 7) }}-{{ t.date.slice(8, 10) }}<br>{{ t.date.slice(0, 4) }}</div>
                <div class="inv-trade-main">
                  <b>{{ t.holdingName || t.instrumentName || typeLabel(t.type) }}</b>
                  <small><span class="inv-type-tag" :class="tradeTagClass(t.type)" style="padding:1px 4px;margin-right:4px;">{{ typeLabel(t.type) }}</span>{{ t.accountName }}</small>
                </div>
                <div class="inv-trade-amt">
                  <b :class="tradeAmountSign(t).cls">{{ tradeAmountSign(t).sign }}{{ fmt(t.amount) }}</b>
                  <small>{{ tradeSubText(t) }}</small>
                </div>
              </div>
            </div>
            <div v-else class="inv-empty small-empty">
              <b>暂无投资交易</b>
              <span>买入、卖出、分红等会显示在这里。</span>
            </div>
          </div>
        </div>
      </div>

      <div class="inv-panel flush inv-holdings-overview">
        <div class="inv-panel-head padded">
          <div>
            <h3>持仓概览</h3>
            <p>按市值排序 · 点击持仓查看详情</p>
          </div>
          <div class="right"><button class="inv-text-btn" @click="activeTab = 'holdings'">全部持仓 →</button></div>
        </div>
        <div v-if="sortedHoldings.length" class="inv-table-wrap">
          <table>
            <thead><tr><th>持仓</th><th>账户</th><th class="r">市值</th><th class="r">浮动盈亏</th><th class="r">收益率</th></tr></thead>
            <tbody>
              <tr v-for="h in sortedHoldings.slice(0, 4)" :key="h.id" class="clickable" @click="openProductForHolding(h)">
                <td>
                  <div class="inv-hold-name">
                    <span class="inv-hold-glyph">{{ h.name.slice(0, 1) }}</span>
                    <div><b>{{ h.name }}</b><small>{{ h.code || '—' }} · {{ h.assetClass }}</small></div>
                  </div>
                </td>
                <td class="muted">{{ h.accountName }}</td>
                <td class="r num"><b>{{ fmt(h.value) }}</b></td>
                <td class="r num" :class="cls(h.pnl)">{{ fmtSignedMoney(h.pnl) }}</td>
                <td class="r num" :class="cls(h.pnlRate)">{{ fmtPct(h.pnlRate) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="inv-empty small-empty">
          <b>还没有持仓</b>
          <span>先新增一只基金 / 股票，或记一笔买入。</span>
          <button class="inv-btn sm primary" @click="openHoldingModal()">＋ 新增持仓</button>
        </div>
      </div>

    </section>

    <!-- ═══════════ 持仓 ═══════════ -->
    <section v-show="activeTab === 'holdings'" class="inv-tab">
      <div class="inv-panel flush">
        <div class="inv-toolbar-row">
          <div class="inv-search-box">
            <svg viewBox="0 0 18 18"><circle cx="7.6" cy="7.6" r="5.4"/><path d="M11.6 11.6 15.4 15.4"/></svg>
            <input v-model="holdingSearch" type="text" placeholder="搜索持仓名称或代码…">
          </div>
          <div class="inv-chips">
            <button v-for="c in holdingClasses" :key="c" class="inv-chip" :class="{ on: holdingFilter === c }" @click="holdingFilter = c">{{ c === 'all' ? '全部' : c }}</button>
          </div>
          <div class="inv-toolbar-right">
            <button class="inv-btn sm" :disabled="busy || !holdings.length" @click="openSyncModal">同步净值</button>
            <button class="inv-btn sm primary" :disabled="busy" @click="openHoldingModal()">＋ 新增持仓</button>
          </div>
        </div>
        <div v-if="filteredActiveProducts.length" class="inv-table-wrap" style="margin-top:6px;">
          <table class="inv-products-table">
            <thead>
              <tr>
                <th>持仓</th><th>类型</th><th>账户</th><th class="r">份额</th><th class="r">净值 / 价格</th>
                <th class="r">成本</th><th class="r">市值</th><th class="r">浮动盈亏</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in filteredActiveProducts" :key="p.key" class="clickable" @click="openProductPage(p)">
                <td>
                  <div class="inv-hold-name">
                    <span class="inv-hold-glyph">{{ p.name.slice(0, 1) }}</span>
                    <div>
                      <b>{{ p.name }}</b>
                      <small>{{ p.code || '—' }} · 占比 {{ weightOf(p) }}%</small>
                    </div>
                  </div>
                </td>
                <td><span class="inv-type-tag" :class="classTag(p.assetClass)">{{ p.assetClass }}</span></td>
                <td class="muted">{{ p.accountName }}</td>
                <td class="r num">{{ numberFmt(p.shares, 2) }}</td>
                <td class="r nav-cell num">
                  <b>{{ p.nav.toFixed(4) }}</b>
                  <span class="cell-sub">{{ shortTime(p.holding?.navUpdatedAt) }}</span>
                </td>
                <td class="r num">{{ fmt(p.cost) }}</td>
                <td class="r num"><b>{{ fmt(p.value) }}</b></td>
                <td class="r num" :class="cls(p.pnl)">
                  <b>{{ fmtSignedMoney(p.pnl) }}</b>
                  <span class="cell-sub">{{ fmtPct(p.pnlRate) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="inv-empty compact-empty">
          <b>{{ activeProducts.length ? '没有匹配的持仓' : '还没有持仓' }}</b>
          <span>{{ activeProducts.length ? '换个关键词或资产类型试试。' : '新增一只基金 / 股票，或直接记一笔买入。' }}</span>
          <button v-if="!activeProducts.length" class="inv-btn sm primary" @click="openHoldingModal()">＋ 新增持仓</button>
        </div>
        <div class="inv-ledger-hint">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16M12 4v16"/></svg>
          点击任意产品可查看完整历史交易、收益与净值走势；已清仓产品保存在下方列表。
        </div>
      </div>

      <div v-if="closedProducts.length" class="inv-panel flush" style="margin-top:14px;">
        <div class="inv-panel-head padded">
          <div>
            <h3>已清仓产品 <span class="inv-count-badge">{{ closedProducts.length }}</span></h3>
            <p>点击查看历史交易记录、已实现收益与净值涨跌</p>
          </div>
          <div class="right"><span class="faint" style="font-size:11px;">当前筛选 {{ filteredClosedProducts.length }} 只</span></div>
        </div>
        <div v-if="filteredClosedProducts.length" class="inv-table-wrap" style="margin-top:4px;">
          <table class="inv-products-table">
            <thead>
              <tr>
                <th>产品</th><th>类型</th><th>账户</th><th>交易区间</th>
                <th class="r">累计投入</th><th class="r">累计回收</th><th class="r">已实现盈亏</th><th class="r">收益率</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in filteredClosedProducts" :key="p.key" class="clickable" @click="openProductPage(p)">
                <td>
                  <div class="inv-hold-name">
                    <span class="inv-hold-glyph">{{ p.name.slice(0, 1) }}</span>
                    <div>
                      <b>{{ p.name }}</b>
                      <small>{{ p.code || '—' }} · 已清仓</small>
                    </div>
                  </div>
                </td>
                <td><span class="inv-type-tag" :class="classTag(p.assetClass)">{{ p.assetClass || '—' }}</span></td>
                <td class="muted">{{ p.accountName }}</td>
                <td class="num muted">{{ p.firstDate }} ~ {{ p.lastDate }}</td>
                <td class="r num">{{ fmt(p.buyAmount) }}</td>
                <td class="r num">{{ fmt(p.sellAmount) }}</td>
                <td class="r num" :class="cls(p.realizedPnl)"><b>{{ fmtSignedMoney(p.realizedPnl) }}</b></td>
                <td class="r num" :class="cls(p.returnRate)">{{ fmtPct(p.returnRate) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="inv-empty compact-empty"><b>没有匹配的已清仓产品</b></div>
      </div>
    </section>

    <!-- ═══════════ 交易 ═══════════ -->
    <section v-show="activeTab === 'trades'" class="inv-tab">
      <div class="inv-panel flush">
        <div class="inv-toolbar-row">
          <div class="inv-chips">
            <button v-for="f in tradeFilters" :key="f.key" class="inv-chip" :class="{ on: tradeFilter === f.key }" @click="tradeFilter = f.key">{{ f.label }}</button>
          </div>
          <div class="inv-toolbar-right">
            <span class="faint" style="font-size:11px;">共 <b class="num" style="color:var(--ink-3);font-weight:500;">{{ filteredTrades.length }}</b> 笔</span>
          </div>
        </div>
        <div v-if="filteredTrades.length" class="inv-table-wrap" style="margin-top:8px;">
          <table>
            <thead>
              <tr>
                <th>日期</th><th>类型</th><th>持仓 / 说明</th><th>账户</th><th class="r">份额</th><th class="r">净值 / 价格</th>
                <th class="r">金额</th><th class="r">费用</th><th class="r">已实现盈亏</th><th>备注</th><th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in filteredTrades" :key="t.id">
                <td class="num muted">{{ t.date }}</td>
                <td><span class="inv-type-tag" :class="tradeTagClass(t.type)">{{ typeLabel(t.type) }}</span></td>
                <td><b style="font-weight:500;">{{ t.holdingName || t.instrumentName || typeLabel(t.type) }}</b></td>
                <td class="muted">{{ t.accountName }}</td>
                <td class="r num muted">{{ t.shares ? numberFmt(t.shares, 2) : '—' }}</td>
                <td class="r num muted">{{ t.nav ? t.nav.toFixed(4) : '—' }}</td>
                <td class="r num" :class="tradeAmountSign(t).cls"><b>{{ tradeAmountSign(t).sign }}{{ fmt(t.amount) }}</b></td>
                <td class="r num muted">{{ t.fee ? fmt(t.fee) : '—' }}</td>
                <td class="r num" :class="realizedClass(t)">{{ realizedText(t) }}</td>
                <td class="muted">{{ t.note || '—' }}</td>
                <td class="r">
                  <button class="inv-icon-btn" :disabled="busy" title="删除交易" aria-label="删除交易" @click="removeTrade(t)">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="inv-empty">
          <b>{{ trades.length ? '暂无该类投资交易' : '暂无投资交易' }}</b>
          <span>{{ trades.length ? '切换交易类型筛选看看。' : '点右上角「记一笔投资」记录买入、卖出或分红。' }}</span>
        </div>
        <div class="inv-ledger-hint">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="14" rx="3"/><path d="M4 10h16"/></svg>
          投资交易只写入投资台账；转入 / 转出通过内部转账联动财务账户余额，但不会出现在财务「全部流水」中。
        </div>
      </div>
    </section>

    <!-- ═══════════ 快照 ═══════════ -->
    <section v-show="activeTab === 'snapshots'" class="inv-tab">
      <div class="inv-snap-grid">
        <div class="inv-panel flush">
          <div class="inv-panel-head padded">
            <div>
              <h3>净值快照</h3>
              <p>每次同步或手动更新净值后记录一条</p>
            </div>
            <div class="right"><button class="inv-text-btn" :disabled="!holdings.length" @click="openSyncModal">立即同步 →</button></div>
          </div>
          <div v-if="valuations.length" class="inv-table-wrap">
            <table>
              <thead>
                <tr><th>时间</th><th class="r">总市值</th><th class="r">持仓成本</th><th class="r">浮动盈亏</th><th class="r">累计收益</th><th>来源</th></tr>
              </thead>
              <tbody>
                <tr v-for="v in valuations" :key="v.id">
                  <td class="num"><b style="font-weight:500;">{{ v.snapshotAt }}</b></td>
                  <td class="r num"><b>{{ fmt(v.totalValue) }}</b></td>
                  <td class="r num muted">{{ fmt(v.totalCost) }}</td>
                  <td class="r num" :class="cls(v.floatPnl)">{{ fmtSignedMoney(v.floatPnl) }}</td>
                  <td class="r num" :class="cls(v.totalPnl)">{{ fmtSignedMoney(v.totalPnl) }}</td>
                  <td>
                    <span class="inv-snap-source" :class="{ manual: v.source !== 'mcp' }">
                      <i></i>{{ v.source === 'mcp' ? 'Tushare MCP' : v.source === 'auto' ? '历史回算' : '手动' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="inv-empty">
            <b>还没有净值快照</b>
            <span>新增持仓或更新净值后会自动生成快照。</span>
          </div>
        </div>

        <div>
          <div class="inv-panel" style="margin-bottom:14px;">
            <div class="inv-panel-head" style="margin-bottom:10px;">
              <div>
                <h3>更新流程</h3>
                <p>手动 + Tushare MCP 双通道</p>
              </div>
            </div>
            <div class="inv-flow-card">
              <div class="fc-top">
                <div class="fc-icon"><svg viewBox="0 0 24 24"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M7 15l4-4 3 2 5-6"/><path d="M15 7h4v4"/></svg></div>
                <div class="fc-title">
                  <b>Tushare MCP</b>
                  <small>{{ mcpStatus.configured ? (mcpStatus.masked || '已配置服务地址') : '需手动配置 MCP 服务地址' }}</small>
                </div>
                <span class="fc-status" :class="{ off: !mcpStatus.configured }">{{ mcpStatus.configured ? '已配置' : '未配置' }}</span>
              </div>
              <p>填写并保存 Tushare MCP 地址（可含 token）后，可从 MCP 拉取最新净值与历史净值；也可以手动修改净值并确认。Token 只保存在本机。</p>
              <div class="fc-actions">
                <button class="inv-btn sm" type="button" @click="openMcpSettings()">配置 MCP</button>
                <button class="inv-btn sm" type="button" :disabled="!holdings.length" @click="openSyncModal()">更新净值</button>
              </div>
            </div>
            <div class="inv-steps">
              <div class="step"><span class="n">1</span><div><b>更新净值</b><span>手动填写单只持仓，或通过 Tushare MCP 拉取最新净值。</span></div></div>
              <div class="step"><span class="n">2</span><div><b>确认市值变化</b><span>写入持仓市值快照，差额计入浮动盈亏，不产生收支流水。</span></div></div>
              <div class="step"><span class="n">3</span><div><b>联动账户余额</b><span>投资账户余额自动调整为持仓市值 + 可用现金，财务总资产同步更新。</span></div></div>
            </div>
          </div>

          <div class="inv-panel">
            <div class="inv-panel-head" style="margin-bottom:8px;">
              <div>
                <h3>账户余额对账</h3>
                <p>投资账户余额 = 持仓市值 + 可用现金</p>
              </div>
              <div class="right">
                <span v-if="reconRows.length" class="ok-pill" :class="{ warn: reconMismatchCount > 0 }">{{ reconMismatchCount > 0 ? `${reconMismatchCount} 个待对齐` : '全部一致' }}</span>
              </div>
            </div>
            <template v-if="reconRows.length">
              <div v-for="r in reconRows" :key="r.id" class="inv-recon-row">
                <span class="inv-acct-glyph">{{ r.name.slice(0, 1) }}</span>
                <div class="nm">
                  <b>{{ r.name }}</b>
                  <small>{{ r.count }} 只持仓 · 市值 {{ fmt(r.holdingValue) }}{{ r.cash ? ` + 现金 ${fmt(r.cash)}` : '' }}</small>
                </div>
                <div class="amt">{{ fmt(r.actual) }}</div>
                <span v-if="Math.abs(r.diff) < 0.01" class="ok-pill">一致</span>
                <span v-else class="ok-pill warn" :title="`财务账户余额 ${fmt(r.actual)}，按持仓计算应为 ${fmt(r.expected)}`">差 {{ fmtSignedMoney(r.diff) }}</span>
              </div>
              <div v-if="reconMismatchCount > 0" class="inv-recon-note">
                有账户余额与持仓不一致：如果还没录完持仓，请先补齐；否则在下次更新净值或记一笔交易后会自动对齐。
              </div>
            </template>
            <div v-else class="inv-empty small-empty">
              <b>暂无投资账户</b>
              <span>可先在「账户」页新建投资账户，再回到这里新增持仓。</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    </template>

    <!-- ═══════════ 同步净值弹窗 ═══════════ -->
    <Teleport to="body">
      <div v-if="syncModalOpen" class="inv-modal-backdrop" @click.self="syncModalOpen = false">
        <div class="inv-modal" role="dialog" aria-modal="true" aria-labelledby="inv-sync-title">
          <div class="inv-modal-head">
            <div>
              <h3 id="inv-sync-title">同步净值</h3>
              <p>直接修改最新净值 / 价格，确认后写入持仓市值与投资账户余额</p>
            </div>
            <button class="inv-modal-close" aria-label="关闭" @click="syncModalOpen = false">×</button>
          </div>
          <div class="inv-modal-body">
            <div class="inv-sync-mcp">
              <div class="inv-sync-mcp-info">
                <b>Tushare MCP</b>
                <span v-if="mcpStatus.configured" class="mask">{{ mcpStatus.masked }}</span>
                <span v-else>尚未配置服务地址，可先手动填写净值</span>
              </div>
              <div class="inv-sync-mcp-actions">
                <button class="inv-btn sm" type="button" :disabled="mcpBusy || !syncRows.length" @click="pullLatestNavs">{{ mcpBusy ? '正在拉取…' : '拉取最新净值' }}</button>
                <button class="inv-btn sm" type="button" @click="openMcpSettings(true)">配置</button>
              </div>
            </div>
            <p v-if="syncMcpMessage" class="inv-sync-mcp-msg" :class="{ error: syncMcpError }">{{ syncMcpMessage }}</p>
            <div v-if="syncRows.length" class="inv-table-wrap">
              <table class="inv-sync-table">
                <thead>
                  <tr><th>持仓</th><th>账户</th><th class="r">当前净值</th><th class="r">最新净值</th><th class="r">涨跌</th><th class="r">更新后市值</th></tr>
                </thead>
                <tbody>
                  <tr v-for="r in syncRows" :key="r.id">
                    <td><b style="font-weight:500;">{{ r.name }}</b><small v-if="r.code" class="cell-sub">{{ r.code }}</small></td>
                    <td class="muted">{{ r.account }}</td>
                    <td class="r num muted">{{ r.oldNav.toFixed(4) }}</td>
                    <td class="r"><input v-model="r.newNav" class="inv-nav-input" type="number" step="0.0001" min="0"></td>
                    <td class="r num" :class="syncRowChange(r).cls">{{ syncRowChange(r).text }}</td>
                    <td class="r num">{{ fmt(syncRowNewValue(r)) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="inv-empty small-empty" style="padding:24px 0;">
              <b>还没有持仓</b>
              <span>请先新增持仓，再同步净值。</span>
            </div>
            <div class="inv-sync-summary">
              <span>写入 <b>{{ syncChangedCount }}</b> 只持仓</span>
              <span>市值合计 <b>{{ fmt(syncNewTotal) }}</b></span>
              <span>投资账户余额变动 <b :class="cls(syncTotalDelta)">{{ fmtSignedMoney(syncTotalDelta) }}</b></span>
              <span class="inv-sync-source-pick">
                来源
                <select v-model="syncSource">
                  <option value="manual">手动</option>
                  <option value="mcp">Tushare MCP</option>
                </select>
              </span>
            </div>
          </div>
          <div class="inv-modal-foot">
            <div class="note">确认后只写入持仓市值与投资账户余额，<br>不生成财务收支流水，不计入本月支出 / 收入 / 结余。</div>
            <div class="actions">
              <button class="inv-btn" @click="syncModalOpen = false">取消</button>
              <button class="inv-btn primary" :disabled="busy || !syncRows.length" @click="confirmSync">确认同步</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════ Tushare MCP 设置弹窗 ═══════════ -->
    <Teleport to="body">
      <div v-if="mcpModalOpen" class="inv-modal-backdrop" @click.self="closeMcpModal">
        <div class="inv-modal inv-mcp-modal" role="dialog" aria-modal="true" aria-labelledby="inv-mcp-title">
          <div class="inv-modal-head">
            <div>
              <h3 id="inv-mcp-title">Tushare MCP 设置</h3>
              <p>用于拉取基金历史净值与最新净值；服务地址由你手动配置</p>
            </div>
            <button class="inv-modal-close" type="button" aria-label="关闭" @click="closeMcpModal">×</button>
          </div>
          <div class="inv-modal-body">
            <div class="inv-mcp-status" :class="{ off: !mcpStatus.configured }">
              <i></i>
              <div>
                <b>{{ mcpStatus.configured ? '已配置' : '尚未配置' }}</b>
                <span>{{ mcpStatus.configured ? mcpStatus.masked : '保存 Tushare MCP 地址后即可拉取净值数据' }}</span>
              </div>
            </div>
            <div class="inv-form-grid" style="grid-template-columns:1fr; gap:10px;">
              <div class="field full">
                <label for="inv-mcp-url">MCP 服务地址</label>
                <input id="inv-mcp-url" v-model="mcpForm.url" type="password" autocomplete="off" spellcheck="false" placeholder="https://api.tushare.pro/mcp/?token=..." @keydown.enter.prevent="saveMcp">
              </div>
            </div>
            <p class="inv-mcp-hint">可直接粘贴 URL，也可粘贴类似 <code v-pre>{"mcpServers":{"tushareMcp":{"url":"..."}}}</code> 的配置 JSON。Token 只保存在本机受限文件（0600），界面、错误提示和日志只显示掩码。</p>
            <p v-if="mcpForm.error" class="inv-mcp-message error" role="alert">{{ mcpForm.error }}</p>
            <p v-else-if="mcpForm.message" class="inv-mcp-message">{{ mcpForm.message }}</p>
          </div>
          <div class="inv-modal-foot">
            <div class="note">保存并测试会校验连接并执行一次只读查询；<br>删除连接会移除本机保存的地址，不影响已缓存的历史净值。</div>
            <div class="actions">
              <button v-if="mcpStatus.configured" class="inv-btn danger" type="button" :disabled="mcpBusy" @click="clearMcp">删除连接</button>
              <button class="inv-btn" type="button" :disabled="mcpBusy" @click="closeMcpModal">取消</button>
              <button class="inv-btn primary" type="button" :disabled="mcpBusy" @click="saveMcp">{{ mcpBusy ? '处理中…' : (mcpStatus.configured && !mcpForm.url.trim() ? '测试连接' : '保存并测试') }}</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════ 新增 / 编辑持仓弹窗 ═══════════ -->
    <Teleport to="body">
      <div v-if="holdingModalOpen" class="inv-modal-backdrop" @click.self="holdingModalOpen = false">
        <div class="inv-modal" style="width:min(620px,100%);" role="dialog" aria-modal="true" aria-labelledby="inv-holding-title">
          <div class="inv-modal-head">
            <div>
              <h3 id="inv-holding-title">{{ holdingForm.id ? '编辑持仓' : '新增持仓' }}</h3>
              <p>手动维护每只基金 / 股票的份额与净值</p>
            </div>
            <button class="inv-modal-close" aria-label="关闭" @click="holdingModalOpen = false">×</button>
          </div>
          <div class="inv-modal-body">
            <div v-if="!investAccounts.length" class="inv-callout" style="margin-bottom:12px;">
              <div>还没有投资账户。请先在财务「账户」页新建一个类型为「投资」的账户。</div>
            </div>
            <div class="inv-form-grid">
              <div class="field full">
                <label>持仓名称</label>
                <input v-model="holdingForm.name" type="text" placeholder="例如：易方达沪深300ETF联接A">
              </div>
              <div class="field">
                <label>代码（可选）</label>
                <input v-model="holdingForm.code" type="text" placeholder="例如：000051">
              </div>
              <div class="field">
                <label>资产类型</label>
                <select v-model="holdingForm.assetClass">
                  <option v-for="c in assetClasses" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
              <div class="field full">
                <label>所属投资账户</label>
                <select v-model="holdingForm.accountId">
                  <option value="">请选择投资账户</option>
                  <option v-for="a in investAccounts" :key="a.id" :value="String(a.id)">{{ a.name }}</option>
                </select>
              </div>
              <div class="field">
                <label>份额 / 股数</label>
                <input v-model="holdingForm.shares" type="number" step="0.0001" min="0" placeholder="0">
              </div>
              <div class="field">
                <label>最新净值 / 价格</label>
                <input v-model="holdingForm.nav" type="number" step="0.0001" min="0" placeholder="0.0000">
              </div>
              <div class="field">
                <label>持仓成本（留空 = 份额 × 净值）</label>
                <input v-model="holdingForm.cost" type="number" step="0.01" min="0" placeholder="自动计算">
              </div>
              <div class="field">
                <label>净值更新时间（可选）</label>
                <input v-model="holdingForm.navUpdatedAt" type="text" placeholder="例如 2026-12-17 15:00">
              </div>
              <div class="field full">
                <label>备注（可选）</label>
                <input v-model="holdingForm.note" type="text" placeholder="例如：定投 / 长期持有">
              </div>
            </div>
          </div>
          <div class="inv-modal-foot">
            <div class="note">{{ holdingForm.id ? '保存后会重新同步该投资账户余额并记录快照。' : '新增后会同步对应投资账户余额并记录一条快照。' }}</div>
            <div class="actions">
              <button class="inv-btn" @click="holdingModalOpen = false">取消</button>
              <button class="inv-btn primary" :disabled="busy || !investAccounts.length" @click="saveHolding">{{ holdingForm.id ? '保存' : '新增持仓' }}</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════ 记一笔投资弹窗 ═══════════ -->
    <Teleport to="body">
      <div v-if="tradeModalOpen" class="inv-modal-backdrop" @click.self="tradeModalOpen = false">
        <div class="inv-modal" style="width:min(640px,100%);" role="dialog" aria-modal="true" aria-labelledby="inv-trade-title">
          <div class="inv-modal-head">
            <div>
              <h3 id="inv-trade-title">记一笔投资</h3>
              <p>记录买入、卖出、分红或资金转入转出</p>
            </div>
            <button class="inv-modal-close" aria-label="关闭" @click="tradeModalOpen = false">×</button>
          </div>
          <div class="inv-modal-body">
            <div class="inv-seg inv-trade-type-seg">
              <button v-for="f in tradeFilters.slice(1)" :key="f.key" :class="{ on: tradeForm.type === f.key }" @click="setTradeType(f.key)">{{ f.label }}</button>
            </div>
            <div class="inv-form-grid">
              <template v-if="tradeNeedsHolding">
                <div class="field full">
                  <label>持仓</label>
                  <select v-model="tradeForm.holdingId" @change="onTradeHoldingChange">
                    <option v-if="tradeForm.type === 'buy'" value="__new__">＋ 新增持仓（买入建仓）</option>
                    <option v-for="h in holdings" :key="h.id" :value="String(h.id)">{{ h.name }}{{ h.code ? ` · ${h.code}` : '' }}</option>
                  </select>
                </div>
                <template v-if="tradeForm.type === 'buy' && tradeForm.holdingId === '__new__'">
                  <div class="field">
                    <label>新持仓名称</label>
                    <input v-model="tradeForm.newName" type="text" placeholder="例如：易方达沪深300ETF联接A">
                  </div>
                  <div class="field">
                    <label>代码（可选）</label>
                    <input v-model="tradeForm.newCode" type="text" placeholder="例如：000051">
                  </div>
                  <div class="field">
                    <label>资产类型</label>
                    <select v-model="tradeForm.newAssetClass">
                      <option v-for="c in assetClasses" :key="c" :value="c">{{ c }}</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>所属投资账户</label>
                    <select v-model="tradeForm.newAccountId">
                      <option value="">请选择投资账户</option>
                      <option v-for="a in investAccounts" :key="a.id" :value="String(a.id)">{{ a.name }}</option>
                    </select>
                  </div>
                </template>
              </template>
              <template v-else>
                <div class="field full">
                  <label>投资账户（{{ tradeForm.type === 'transfer_in' ? '转入到' : '转出从' }}）</label>
                  <select v-model="tradeForm.accountId">
                    <option value="">请选择投资账户</option>
                    <option v-for="a in investAccounts" :key="a.id" :value="String(a.id)">{{ a.name }}</option>
                  </select>
                </div>
              </template>
              <div class="field">
                <label>日期</label>
                <input v-model="tradeForm.date" type="date">
              </div>
              <template v-if="tradeNeedsShares">
                <div class="field">
                  <label>{{ tradeForm.type === 'sell' ? '卖出份额 / 股数' : '份额 / 股数' }}</label>
                  <input v-model="tradeForm.shares" type="number" step="0.0001" min="0" placeholder="例如 1500.00">
                </div>
                <div class="field">
                  <label>净值 / 价格</label>
                  <input v-model="tradeForm.nav" type="number" step="0.0001" min="0" placeholder="例如 1.4865">
                </div>
                <div class="field">
                  <label>成交金额（自动计算）</label>
                  <input type="text" :value="tradePreviewAmount" readonly>
                </div>
              </template>
              <template v-else>
                <div class="field">
                  <label>{{ tradeForm.type === 'dividend' ? '分红 / 收益金额' : tradeForm.type === 'fee' ? '手续费金额' : '划转金额' }}</label>
                  <input v-model="tradeForm.amount" type="number" step="0.01" min="0" placeholder="0.00">
                </div>
              </template>
              <div class="field" v-if="tradeForm.type !== 'dividend' && tradeForm.type !== 'fee' && tradeForm.type !== 'transfer_in' && tradeForm.type !== 'transfer_out'">
                <label>手续费</label>
                <input v-model="tradeForm.fee" type="number" step="0.01" min="0" placeholder="0.00">
              </div>
              <div class="field">
                <label>{{ tradeForm.type === 'transfer_in' ? '资金来源账户' : tradeForm.type === 'transfer_out' ? '资金转入账户' : '资金账户' }}</label>
                <select v-model="tradeForm.cashAccountId">
                  <option value="">请选择资金账户</option>
                  <option v-for="a in cashAccountsForTrade" :key="a.id" :value="String(a.id)">{{ a.name }}</option>
                </select>
              </div>
              <div class="field full">
                <label>备注（可选）</label>
                <input v-model="tradeForm.note" type="text" placeholder="例如：定投补仓 / 调仓">
              </div>
            </div>
            <div class="inv-callout" style="margin:14px 0 2px;">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8v.2"/></svg>
              <div v-html="tradeHint"></div>
            </div>
          </div>
          <div class="inv-modal-foot">
            <div class="note">保存后自动更新持仓份额、成本与投资账户余额。</div>
            <div class="actions">
              <button class="inv-btn" @click="tradeModalOpen = false">取消</button>
              <button class="inv-btn primary" :disabled="busy" @click="saveTrade">保存</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="toastMsg" class="inv-toast">{{ toastMsg }}</div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

const inv = ref({
  accounts: [],
  holdings: [],
  trades: [],
  valuations: [],
  summary: {
    totalValue: 0, totalCost: 0, floatPnl: 0, realizedPnl: 0, totalPnl: 0,
    returnRate: null, xirr: null, holdingsCount: 0, accountCount: 0,
    latestNavAt: '', latestSnapshotAt: ''
  },
  generatedAt: ''
})
const loading = ref(true)
const loadError = ref('')
const busy = ref(false)
const activeTab = ref('overview')
const holdingFilter = ref('all')
const holdingSearch = ref('')
const tradeFilter = ref('all')
const chartRange = ref('1y')
const growthScrub = ref(null)
const growthDisplay = ref(null)
let growthAnimRaf = 0
const detailKey = ref(null)
const detailNavRows = ref([])
const detailNavLoading = ref(false)
const detailNavSource = ref('cache')
const detailNavConfigured = ref(true)
const detailNavError = ref('')
const detailRange = ref('1y')
const detailHover = ref(null)
const detailTradesExpanded = ref(false)
const mcpStatus = ref({ configured: false, masked: '', host: '', savedUtc: '' })
const mcpModalOpen = ref(false)
const mcpBusy = ref(false)
const mcpForm = reactive({ url: '', error: '', message: '' })
const syncMcpMessage = ref('')
const syncMcpError = ref(false)
const toastMsg = ref('')
let toastTimer = 0

const assetClasses = ['股票类', '混合型', '黄金商品', '货币基金', '债券类', '其他']
const holdingClasses = ['all', ...assetClasses]
const ranges = [
  { key: '3m', label: '近3月' },
  { key: '6m', label: '近6月' },
  { key: '1y', label: '近1年' },
  { key: 'all', label: '全部' }
]
const tradeFilters = [
  { key: 'all', label: '全部' },
  { key: 'buy', label: '买入' },
  { key: 'sell', label: '卖出' },
  { key: 'dividend', label: '分红' },
  { key: 'fee', label: '手续费' },
  { key: 'transfer_in', label: '转入' },
  { key: 'transfer_out', label: '转出' }
]
const typeLabels = { buy: '买入', sell: '卖出', dividend: '分红', fee: '手续费', transfer_in: '转入', transfer_out: '转出' }
const CLASS_COLORS = {
  '股票类': '#17181a', '混合型': '#5b6ee1', '黄金商品': '#c59a4a',
  '货币基金': '#cfcec8', '债券类': '#8a9a7b', '其他': '#b9b8b2'
}
const CLASS_TAGS = { '股票类': 'blue', '混合型': 'gray', '黄金商品': 'gold', '货币基金': 'green', '债券类': 'green', '其他': 'gray' }
const TRADE_TAGS = { buy: 'blue', sell: 'red', dividend: 'green', fee: 'gray', transfer_in: 'gray', transfer_out: 'gray' }

const cleanIpcError = err => String(err?.message || err || '操作失败').replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/i, '')
const money = n => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmt = n => '¥' + money(n)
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
const numberFmt = (n, digits = 2) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, 4) })
const shortMoney = n => {
  const v = Math.abs(Number(n) || 0)
  if (v >= 10000) return '¥' + (v / 10000).toFixed(1) + 'w'
  return '¥' + Math.round(v).toLocaleString('zh-CN')
}
const shortTime = s => {
  const str = String(s || '')
  if (str.length >= 16) return str.slice(5, 16).replace('-', '-')
  return str || '—'
}
const todayStr = () => {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const round2 = v => Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100
const REDUCE_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const accounts = computed(() => inv.value.accounts || [])
const holdings = computed(() => inv.value.holdings || [])
const trades = computed(() => inv.value.trades || [])
const valuations = computed(() => inv.value.valuations || [])
const summary = computed(() => inv.value.summary || { totalValue: 0, totalCost: 0, floatPnl: 0, realizedPnl: 0, totalPnl: 0, returnRate: null, xirr: null, holdingsCount: 0, accountCount: 0, latestNavAt: '', latestSnapshotAt: '' })
const investAccounts = computed(() => accounts.value.filter(a => a.type === 'invest'))
const nonInvestAccounts = computed(() => accounts.value.filter(a => a.type !== 'invest'))
const totalInvestCash = computed(() => round2(investAccounts.value.reduce((s, a) => s + (Number(a.investCash) || 0), 0)))

const sortedHoldings = computed(() => [...holdings.value].sort((a, b) => (b.value || 0) - (a.value || 0)))
const topHolding = computed(() => {
  if (!sortedHoldings.value.length || !summary.value.totalValue) return null
  const h = sortedHoldings.value[0]
  return { ...h, weight: h.value / summary.value.totalValue * 100 }
})

const snapshotDelta = computed(() => {
  if (valuations.value.length < 2) return null
  const latest = valuations.value[0]
  const prev = valuations.value[1]
  const delta = round2(latest.totalValue - prev.totalValue)
  return { delta, pct: prev.totalValue ? delta / prev.totalValue * 100 : null, at: latest.snapshotAt }
})

const allocEntries = computed(() => {
  const map = new Map()
  for (const h of holdings.value) {
    const key = h.assetClass || '其他'
    map.set(key, (map.get(key) || 0) + (Number(h.value) || 0))
  }
  const total = summary.value.totalValue || 0
  if (!total) return []
  return [...map.entries()]
    .map(([name, value]) => ({ name, value: round2(value), pc: value / total * 100, color: CLASS_COLORS[name] || '#b9b8b2' }))
    .sort((a, b) => b.value - a.value)
})
/* 资产配置环形图（仿照主页支出环：悬停展开 + 环形平滑重排 + 中心读数） */
const ALLOC_GAP = 0.085
const allocHover = ref(null)
const allocSegments = ref([])
let allocRaf = 0
let allocCurrent = []
const allocBaseSweeps = entries => {
  const n = entries.length
  if (!n) return []
  const S = Math.PI * 2 - n * ALLOC_GAP
  const total = entries.reduce((s, e) => s + e.value, 0) || 1
  return entries.map(e => S * (e.value / total))
}
const allocTargetSweeps = (base, hoverIdx) => {
  if (hoverIdx === null || hoverIdx === undefined || hoverIdx < 0 || hoverIdx >= base.length) return base.slice()
  const S = Math.PI * 2 - base.length * ALLOC_GAP
  const baseHot = base[hoverIdx]
  const hot = Math.min(S * 0.9, baseHot * 1.42)
  const rest = Math.max(0.001, S - hot)
  const otherSum = base.reduce((sum, v, i) => i === hoverIdx ? sum : sum + v, 0) || 1
  return base.map((v, i) => i === hoverIdx ? hot : Math.max(0.012, v / otherSum * rest))
}
const applyAllocSweeps = sweeps => {
  const entries = allocEntries.value
  const n = entries.length
  if (!n) { allocSegments.value = []; return }
  const cx = 70, cy = 70, r = 52
  let cursor = -Math.PI / 2
  const segs = []
  for (let i = 0; i < n; i += 1) {
    const sweep = Math.max(0.001, sweeps[i] || 0)
    const a0 = cursor + ALLOC_GAP / 2
    const a1 = a0 + sweep
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0)
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1)
    const large = sweep > Math.PI ? 1 : 0
    segs.push({
      name: entries[i].name,
      color: entries[i].color,
      path: `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
    })
    cursor += sweep + ALLOC_GAP
  }
  allocSegments.value = segs
}
const animateAllocTo = (target, duration = 320) => {
  cancelAnimationFrame(allocRaf)
  const from = allocCurrent.length === target.length ? allocCurrent.slice() : target.map(() => 0)
  if (REDUCE_MOTION || duration <= 0) {
    allocCurrent = target.slice()
    applyAllocSweeps(allocCurrent)
    return
  }
  const t0 = performance.now()
  const smooth = u => u * u * (3 - 2 * u)
  const tick = now => {
    const t = Math.min(1, (now - t0) / duration)
    const e = smooth(t)
    allocCurrent = target.map((v, i) => from[i] + (v - from[i]) * e)
    applyAllocSweeps(allocCurrent)
    if (t < 1) allocRaf = requestAnimationFrame(tick)
    else { allocCurrent = target.slice(); applyAllocSweeps(allocCurrent); allocRaf = 0 }
  }
  allocRaf = requestAnimationFrame(tick)
}
const focusAlloc = idx => {
  if (allocHover.value === idx) return
  allocHover.value = idx
  animateAllocTo(allocTargetSweeps(allocBaseSweeps(allocEntries.value), idx), 320)
}
const clearAlloc = () => {
  if (allocHover.value === null) return
  allocHover.value = null
  animateAllocTo(allocBaseSweeps(allocEntries.value), 320)
}
const openAllocHoldings = name => {
  detailKey.value = null
  holdingFilter.value = name
  activeTab.value = 'holdings'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
watch(() => allocEntries.value.map(e => `${e.name}:${e.value}`).join('|'), () => {
  allocHover.value = null
  const base = allocBaseSweeps(allocEntries.value)
  allocCurrent = base.map(() => 0)
  animateAllocTo(base, 680)
}, { immediate: true })

/* 图表 */
const dateTs = s => {
  const str = String(s || '').slice(0, 10)
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str)
  if (!m) return NaN
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}
const isOpeningTrade = t => String(t.note || '').includes('期初持仓')

const filteredValuations = computed(() => {
  const asc = [...valuations.value].sort((a, b) => String(a.snapshotAt).localeCompare(String(b.snapshotAt)) || a.id - b.id)
  if (!asc.length) return []
  if (chartRange.value === 'all') return asc
  const months = { '3m': 3, '6m': 6, '1y': 12 }[chartRange.value] || 12
  const lastTime = dateTs(asc[asc.length - 1].snapshotAt)
  const cutoff = Number.isFinite(lastTime) ? lastTime : Date.now()
  const start = new Date(cutoff)
  start.setUTCMonth(start.getUTCMonth() - months)
  const filtered = asc.filter(v => {
    const t = dateTs(v.snapshotAt)
    return Number.isFinite(t) && t >= start.getTime()
  })
  return filtered.length ? filtered : [asc[asc.length - 1]]
})

const GROWTH_W = 720, GROWTH_H = 280, GROWTH_PAD_L = 48, GROWTH_PAD_R = 16
const GROWTH_N = 64

const indexAtTs = (times, ts) => {
  if (!times.length) return 0
  if (times.length === 1 || ts <= times[0]) return 0
  if (ts >= times[times.length - 1]) return times.length - 1
  let lo = 0, hi = times.length - 1
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (times[mid] <= ts) lo = mid
    else hi = mid
  }
  const span = times[hi] - times[lo] || 1
  return lo + (ts - times[lo]) / span
}

const sampleCatmull = (pts, count) => {
  if (!pts.length) return []
  if (pts.length === 1) return Array.from({ length: count }, () => ({ x: pts[0].x, y: pts[0].y }))
  const out = []
  const last = pts.length - 1
  for (let s = 0; s < count; s += 1) {
    const u = (s / (count - 1)) * last
    const i = Math.min(last - 1, Math.floor(u))
    const t = Math.min(1, Math.max(0, u - i))
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(last, i + 2)]
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6
    const mt = 1 - t
    const x = mt ** 3 * p1.x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t ** 3 * p2.x
    const y = mt ** 3 * p1.y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t ** 3 * p2.y
    out.push({ x, y })
  }
  return out
}

const growthGoal = computed(() => {
  const items = filteredValuations.value
  if (!items.length) return null
  const W = GROWTH_W, H = GROWTH_H, padL = GROWTH_PAD_L, padR = GROWTH_PAD_R, padT = 16, padB = 28
  const iw = W - padL - padR, ih = H - padT - padB
  const values = items.map(v => Number(v.totalValue) || 0)
  const costs = items.map(v => Number(v.totalCost) || 0)
  const all = [...values, ...costs]
  let min = Math.min(...all), max = Math.max(...all)
  const span = max - min || Math.max(1, Math.abs(max) * 0.1)
  min = Math.max(0, Math.floor((min - span * 0.16) / 1000) * 1000)
  max = Math.ceil((max + span * 0.12) / 1000) * 1000
  if (max <= min) max = min + 1000
  const yMain = v => padT + (max - v) / (max - min) * ih
  const xOf = i => items.length === 1 ? padL + iw / 2 : padL + i / (items.length - 1) * iw
  const valActual = items.map((it, i) => ({ x: xOf(i), y: yMain(values[i]) }))
  const costActual = items.map((it, i) => ({ x: xOf(i), y: yMain(costs[i]) }))
  const valuePts = sampleCatmull(valActual, GROWTH_N)
  const costPts = sampleCatmull(costActual, GROWTH_N)
  const times = items.map(v => dateTs(v.snapshotAt))
  const startTs = times[0], endTs = times[times.length - 1]
  const startDate = String(items[0].snapshotAt).slice(0, 10)
  const endDate = String(items[items.length - 1].snapshotAt).slice(0, 10)

  // 买卖标记（区间内真实交易：排除期初持仓合成记录）
  const rangeTrades = trades.value.filter(t => {
    if (!['buy', 'sell'].includes(t.type)) return false
    if (isOpeningTrade(t)) return false
    const d = String(t.date || '').slice(0, 10)
    return d >= startDate && d <= endDate
  })
  const dayMap = new Map()
  for (const t of rangeTrades) {
    const d = String(t.date).slice(0, 10)
    if (!dayMap.has(d)) dayMap.set(d, { buy: { amount: 0, count: 0, byName: new Map() }, sell: { amount: 0, count: 0, byName: new Map() } })
    const g = dayMap.get(d)[t.type]
    const amt = Number(t.amount) || 0
    g.amount = round2(g.amount + amt)
    g.count += 1
    const name = t.holdingName || t.instrumentName || t.holdingCode || t.type
    g.byName.set(name, round2((g.byName.get(name) || 0) + amt))
  }
  const allBuys = [], allSells = []
  for (const [d, g] of dayMap.entries()) {
    const ts = dateTs(d)
    const idx = indexAtTs(times, ts)
    const valueAt = items.length > 1
      ? values[Math.floor(idx)] + (values[Math.min(items.length - 1, Math.floor(idx) + 1)] - values[Math.floor(idx)]) * (idx - Math.floor(idx))
      : values[0]
    const x = padL + (items.length > 1 ? idx / (items.length - 1) : 0.5) * iw
    const y = yMain(valueAt)
    if (g.buy.count) allBuys.push({ kind: 'buy', date: d, ts, amount: g.buy.amount, count: g.buy.count, x, y })
    if (g.sell.count) allSells.push({ kind: 'sell', date: d, ts, amount: g.sell.amount, count: g.sell.count, x, y })
  }
  allBuys.sort((a, b) => a.ts - b.ts)
  allSells.sort((a, b) => a.ts - b.ts)
  let buyMarkers = allBuys
  if (buyMarkers.length > 30) {
    const big = buyMarkers.filter(m => m.amount >= 500)
    buyMarkers = big.length ? big : [...buyMarkers].sort((a, b) => b.amount - a.amount).slice(0, 30).sort((a, b) => a.ts - b.ts)
  }
  const markers = [...buyMarkers, ...allSells].sort((a, b) => a.ts - b.ts).map((m, i) => ({
    ...m,
    key: `${m.kind}-${m.date}`,
    title: `${m.date} ${m.kind === 'buy' ? '买入' : '卖出'} ${m.count} 笔 · ¥${money(m.amount)}`,
    delay: Math.min(0.95, 0.2 + i * 0.012)
  }))

  const grid = []
  for (let i = 0; i <= 3; i += 1) {
    const val = min + (max - min) * i / 3
    grid.push({ y: yMain(val), label: val >= 10000 ? `${(val / 10000).toFixed(1)}w` : String(Math.round(val)) })
  }
  const daysSpan = Math.max(0, (endTs - startTs) / 86400000)
  const labelFor = d => daysSpan > 400 ? `${String(d).slice(2, 4)}/${String(d).slice(5, 7)}` : String(d).slice(5, 10)
  const maxLabels = 5
  const step = Math.max(1, Math.ceil(items.length / maxLabels))
  const xLabels = []
  items.forEach((item, i) => {
    if (i % step !== 0 && i !== items.length - 1) return
    const x = xOf(i)
    if (xLabels.length && i === items.length - 1 && x - xLabels[xLabels.length - 1].x < 44) xLabels.pop()
    xLabels.push({ key: 'glb-' + item.id, x, label: labelFor(String(item.snapshotAt).slice(0, 10)) })
  })
  const key = [
    chartRange.value,
    items.map(v => v.snapshotAt).join(','),
    values.map(v => Math.round(v * 100)).join(','),
    costs.map(v => Math.round(v * 100)).join(',')
  ].join('|')
  return {
    key, items, values, costs, times, timesRaw: items.map(v => dateTs(v.snapshotAt)),
    min, max, yMain, padL, padR, iw, valuePts, costPts, grid, xLabels, markers, N: GROWTH_N
  }
})

const buildGrowthDisplay = goal => ({
  key: goal.key,
  valuePts: goal.valuePts.map(p => ({ x: p.x, y: p.y })),
  costPts: goal.costPts.map(p => ({ x: p.x, y: p.y })),
  goal
})

watch(growthGoal, goal => {
  cancelAnimationFrame(growthAnimRaf)
  if (!goal) { growthDisplay.value = null; return }
  const target = buildGrowthDisplay(goal)
  const from = growthDisplay.value
  if (!from || !from.valuePts || from.key === goal.key || REDUCE_MOTION) {
    growthDisplay.value = target
    return
  }
  const t0 = performance.now()
  const tick = now => {
    const t = Math.min(1, (now - t0) / 420)
    const m = 1 - Math.pow(1 - t, 4)
    const valuePts = target.valuePts.map((p, i) => ({
      x: from.valuePts[i].x + (p.x - from.valuePts[i].x) * m,
      y: from.valuePts[i].y + (p.y - from.valuePts[i].y) * m
    }))
    const costPts = target.costPts.map((p, i) => ({
      x: from.costPts[i].x + (p.x - from.costPts[i].x) * m,
      y: from.costPts[i].y + (p.y - from.costPts[i].y) * m
    }))
    growthDisplay.value = { key: goal.key, valuePts, costPts, goal }
    if (t < 1) growthAnimRaf = requestAnimationFrame(tick)
    else growthAnimRaf = 0
  }
  growthAnimRaf = requestAnimationFrame(tick)
}, { immediate: true })

const growthPaths = computed(() => {
  const d = growthDisplay.value
  if (!d || !d.valuePts || !d.valuePts.length) return null
  const line = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ')
  const quad = pts => 'M' + pts.map(p => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L') + 'Z'
  let pos = '', neg = ''
  for (let i = 0; i < d.valuePts.length - 1; i += 1) {
    const v0 = d.valuePts[i], c0 = d.costPts[i]
    const v1 = d.valuePts[i + 1], c1 = d.costPts[i + 1]
    const d0 = c0.y - v0.y
    const d1 = c1.y - v1.y
    if (d0 >= 0 && d1 >= 0) pos += quad([v0, v1, c1, c0])
    else if (d0 <= 0 && d1 <= 0) neg += quad([v0, v1, c1, c0])
    else {
      const denom = d0 - d1
      const f = Math.abs(denom) < 1e-6 ? 0.5 : d0 / denom
      const mid = { x: v0.x + (v1.x - v0.x) * f, y: v0.y + (v1.y - v0.y) * f }
      if (d0 > 0) { pos += quad([v0, mid, c0]); neg += quad([mid, v1, c1]) }
      else { neg += quad([v0, mid, c0]); pos += quad([mid, v1, c1]) }
    }
  }
  return {
    valuePath: line(d.valuePts),
    costPath: line(d.costPts),
    areaPosPath: pos,
    areaNegPath: neg
  }
})

const growthScrubInfo = computed(() => {
  const d = growthDisplay.value
  const goal = d && d.goal
  if (!d || !goal || growthScrub.value === null) return null
  const frac = Math.min(1, Math.max(0, growthScrub.value))
  const g = goal
  const n = g.items.length
  const u = n === 1 ? 0 : frac * (n - 1)
  const i0 = Math.floor(u), i1 = Math.min(n - 1, i0 + 1), t = u - i0
  const value = g.values[i0] + (g.values[i1] - g.values[i0]) * t
  const cost = g.costs[i0] + (g.costs[i1] - g.costs[i0]) * t
  const ts = g.timesRaw[i0] + (g.timesRaw[i1] - g.timesRaw[i0]) * t
  const date = new Date(ts).toISOString().slice(0, 10)
  const si = frac * (g.N - 1)
  const j0 = Math.floor(si), j1 = Math.min(g.N - 1, j0 + 1), st = si - j0
  const x = d.valuePts[j0].x + (d.valuePts[j1].x - d.valuePts[j0].x) * st
  const yValue = d.valuePts[j0].y + (d.valuePts[j1].y - d.valuePts[j0].y) * st
  const yCost = d.costPts[j0].y + (d.costPts[j1].y - d.costPts[j0].y) * st
  return {
    date, frac,
    value: round2(value), cost: round2(cost), floatPnl: round2(value - cost),
    x, yValue, yCost,
    leftPct: ((x / GROWTH_W) * 100)
  }
})

const onGrowthMove = e => {
  if (!growthDisplay.value) return
  const svg = e.currentTarget.querySelector('svg')
  if (!svg) return
  const rect = svg.getBoundingClientRect()
  if (!rect.width) return
  const px = ((e.clientX - rect.left) / rect.width) * GROWTH_W
  const frac = (px - GROWTH_PAD_L) / (GROWTH_W - GROWTH_PAD_L - GROWTH_PAD_R)
  growthScrub.value = Math.min(1, Math.max(0, frac))
}
const onGrowthLeave = () => { growthScrub.value = null }
const latestValuation = computed(() => valuations.value[0] || null)

const chartRangeStats = computed(() => {
  const items = filteredValuations.value
  if (!items.length) return ''
  const first = items[0]
  const last = items[items.length - 1]
  const delta = round2(last.totalValue - first.totalValue)
  const pct = first.totalValue ? delta / first.totalValue * 100 : null
  return `区间账户变化 ${fmtSignedMoney(delta)}${pct == null ? '' : ` · ${fmtPct(pct)}`}`
})

/* 持仓 / 产品（含已清仓） */
const productKeyOf = (code, name) => code ? `code:${code}` : `name:${name || '未命名'}`
const classTag = c => CLASS_TAGS[c] || 'gray'

const allProducts = computed(() => {
  const map = new Map()
  const ensure = (key, init = {}) => {
    if (!map.has(key)) {
      map.set(key, {
        key, code: '', name: '', assetClass: '', accountName: '',
        holding: null, trades: [], tradeCount: 0,
        buyAmount: 0, sellAmount: 0, dividendAmount: 0,
        realizedPnl: 0, fees: 0, firstDate: '', lastDate: '',
        ...init
      })
    }
    return map.get(key)
  }
  for (const h of holdings.value) {
    const key = productKeyOf(h.code, h.name)
    const p = ensure(key, { code: h.code || '', name: h.name, assetClass: h.assetClass || '', accountName: h.accountName || '' })
    p.holding = h
    p.assetClass = h.assetClass || p.assetClass
    p.accountName = h.accountName || p.accountName
  }
  for (const t of trades.value) {
    const code = t.holdingCode || t.instrumentCode || ''
    const name = t.holdingName || t.instrumentName || code || '未命名'
    const key = productKeyOf(code, name)
    const p = ensure(key, { code, name })
    p.code = p.code || code
    p.name = p.name || name
    p.accountName = p.accountName || t.accountName || ''
    if (!p.assetClass && t.assetClass) p.assetClass = t.assetClass
    p.trades.push(t)
    p.tradeCount += 1
    p.realizedPnl = round2(p.realizedPnl + (Number(t.realizedPnl) || 0))
    p.fees = round2(p.fees + (Number(t.fee) || 0))
    if (t.type === 'buy') p.buyAmount = round2(p.buyAmount + (Number(t.amount) || 0))
    if (t.type === 'sell') p.sellAmount = round2(p.sellAmount + (Number(t.amount) || 0))
    if (t.type === 'dividend') p.dividendAmount = round2(p.dividendAmount + (Number(t.amount) || 0))
    if (!p.firstDate || t.date < p.firstDate) p.firstDate = t.date
    if (!p.lastDate || t.date > p.lastDate) p.lastDate = t.date
  }
  return [...map.values()].map(p => {
    const h = p.holding
    const active = !!h && Number(h.shares) > 1e-6
    const floatingPnl = active ? Number(h.pnl) || 0 : 0
    const totalPnl = round2(p.realizedPnl + floatingPnl)
    const tradesSorted = [...p.trades].sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id)
    return {
      ...p,
      active,
      trades: tradesSorted,
      floatingPnl,
      totalPnl,
      returnRate: p.buyAmount > 0 ? totalPnl / p.buyAmount * 100 : null,
      value: active ? Number(h.value) || 0 : 0,
      cost: active ? Number(h.cost) || 0 : 0,
      shares: active ? Number(h.shares) || 0 : 0,
      nav: active ? Number(h.nav) || 0 : 0,
      pnl: floatingPnl,
      pnlRate: active ? h.pnlRate : null
    }
  })
})
const activeProducts = computed(() => allProducts.value.filter(p => p.active).sort((a, b) => b.value - a.value))
const closedProducts = computed(() => allProducts.value.filter(p => !p.active).sort((a, b) => String(b.lastDate).localeCompare(String(a.lastDate))))
const productMatchesFilter = p => {
  if (holdingFilter.value !== 'all' && p.assetClass !== holdingFilter.value) return false
  const kw = holdingSearch.value.trim().toLowerCase()
  if (!kw) return true
  return String(p.name || '').toLowerCase().includes(kw) || String(p.code || '').toLowerCase().includes(kw)
}
const filteredActiveProducts = computed(() => activeProducts.value.filter(productMatchesFilter))
const filteredClosedProducts = computed(() => closedProducts.value.filter(productMatchesFilter))
const weightOf = h => summary.value.totalValue ? ((Number(h.value) || 0) / summary.value.totalValue * 100).toFixed(1) : '0.0'

const isoDateUTC = d => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
const detailProduct = computed(() => {
  if (!detailKey.value) return null
  return allProducts.value.find(p => p.key === detailKey.value) || null
})
const visibleDetailTrades = computed(() => {
  const list = detailProduct.value?.trades || []
  return detailTradesExpanded.value ? list : list.slice(0, 15)
})

const productChart = computed(() => {
  const p = detailProduct.value
  if (!p || !p.code) return null
  const rows = [...(detailNavRows.value || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)))
  if (rows.length < 2) return null
  const firstTrade = p.firstDate || rows[0].date
  const lastBound = p.active ? '9999-12-31' : (p.lastDate || rows[rows.length - 1].date)
  let trimmed = rows.filter(r => r.date >= firstTrade && r.date <= lastBound)
  if (trimmed.length < 2) return null
  if (detailRange.value !== 'all') {
    const months = { '3m': 3, '6m': 6, '1y': 12 }[detailRange.value] || 12
    const lastTs = dateTs(trimmed[trimmed.length - 1].date)
    const from = new Date(lastTs)
    from.setUTCMonth(from.getUTCMonth() - months)
    const fromMs = from.getTime()
    const filtered = trimmed.filter(r => dateTs(r.date) >= fromMs)
    if (filtered.length >= 2) trimmed = filtered
  }
  const vals = trimmed.map(r => Number(r.nav) || 0)
  const min0 = Math.min(...vals), max0 = Math.max(...vals)
  const flat = max0 - min0 < 1e-6
  let chartRows = trimmed
  if (flat) {
    // 货币基金净值恒为 1.0000：用起止两点画一条平线，交易点仍按日期落在线上
    const startD = trimmed[0].date
    const endD = p.active ? (p.lastDate || trimmed[trimmed.length - 1].date) : trimmed[trimmed.length - 1].date
    chartRows = startD === endD ? [{ date: startD, nav: max0 }] : [{ date: startD, nav: max0 }, { date: endD, nav: max0 }]
  }
  const W = 720, H = 250, padL = 46, padR = 14, padT = 14, padB = 24
  const iw = W - padL - padR, ih = H - padT - padB
  const startTs = dateTs(chartRows[0].date), endTs = dateTs(chartRows[chartRows.length - 1].date)
  const xTs = ts => endTs > startTs ? padL + (ts - startTs) / (endTs - startTs) * iw : padL + iw / 2
  const span = flat ? Math.max(0.02, Math.abs(max0) * 0.02) : max0 - min0
  const min = flat ? Math.max(0, min0 - span * 0.5) : Math.max(0, min0 - span * 0.12)
  const max = flat ? max0 + span * 0.5 : max0 + span * 0.12
  const yNav = v => padT + (max - v) / (max - min) * ih
  const firstNav = Number(chartRows[0].nav) || 0
  const points = chartRows.map(r => {
    const nav = Number(r.nav) || 0
    const ts = dateTs(r.date)
    return {
      date: r.date, ts, nav,
      x: xTs(ts), y: yNav(nav),
      pct: firstNav > 0 ? (nav / firstNav - 1) * 100 : null
    }
  })
  points.forEach((pt, i) => {
    const left = i === 0 ? padL : (points[i - 1].x + pt.x) / 2
    const right = i === points.length - 1 ? W - padR : (pt.x + points[i + 1].x) / 2
    pt.hitX = Math.max(padL, left)
    pt.hitW = Math.max(4, right - pt.hitX)
  })
  const line = pts => pts.map((pt, i) => `${i ? 'L' : 'M'}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')
  const linePath = line(points)
  const areaPath = `${linePath} L${xTs(endTs).toFixed(1)} ${padT + ih} L${xTs(startTs).toFixed(1)} ${padT + ih} Z`
  const grid = []
  for (let i = 0; i <= 3; i += 1) {
    const val = min + (max - min) * i / 3
    grid.push({ y: yNav(val), label: val.toFixed(3) })
  }
  const daysSpan = Math.max(0, (endTs - startTs) / 86400000)
  const fmtDate = d => daysSpan > 400 ? `${String(d).slice(2, 4)}/${String(d).slice(5, 7)}` : String(d).slice(5, 10)
  const maxLabels = 5
  const step = Math.max(1, Math.ceil(points.length / maxLabels))
  const xLabels = []
  points.forEach((pt, i) => {
    if (i % step !== 0 && i !== points.length - 1) return
    if (xLabels.length && i === points.length - 1 && pt.x - xLabels[xLabels.length - 1].x < 44) xLabels.pop()
    xLabels.push({ key: 'plb-' + pt.date, x: pt.x, label: fmtDate(pt.date) })
  })
  const navAtDate = date => {
    const ts = dateTs(date)
    let lo = 0, hi = points.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (points[mid].ts <= ts) lo = mid + 1
      else hi = mid
    }
    return points[Math.max(0, Math.min(points.length - 1, lo - 1))]
  }
  const markerTrades = [...p.trades]
    .filter(t => ['buy', 'sell'].includes(t.type) && !isOpeningTrade(t))
    .filter(t => {
      const d = String(t.date || '').slice(0, 10)
      return d >= chartRows[0].date && d <= chartRows[chartRows.length - 1].date
    })
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id - b.id)
  const markers = markerTrades.map((t, idx) => {
    const d = String(t.date || '').slice(0, 10)
    const pt = navAtDate(d)
    return {
      key: `pm-${t.id}`, kind: t.type, date: d,
      x: xTs(dateTs(d)), y: pt.y,
      delay: Math.min(1.25, 0.3 + idx * 0.01)
    }
  })
  const lastPoint = points[points.length - 1]
  const lastNav = lastPoint.nav
  return {
    linePath, areaPath, grid, xLabels, markers, points, lastPoint, flat,
    startDate: chartRows[0].date, endDate: chartRows[chartRows.length - 1].date,
    lastNav, changePct: firstNav > 0 ? (lastNav / firstNav - 1) * 100 : null
  }
})

const detailTipStyle = computed(() => {
  const pt = detailHover.value
  if (!pt) return {}
  return {
    left: `${(pt.x / 720) * 100}%`,
    top: `${(pt.y / 250) * 100}%`
  }
})

const productFlowChart = computed(() => {
  const p = detailProduct.value
  if (!p) return null
  let startDate = p.firstDate || ''
  const endDate = p.lastDate || ''
  if (!startDate || !endDate) return null
  if (detailRange.value !== 'all') {
    const months = { '3m': 3, '6m': 6, '1y': 12 }[detailRange.value] || 12
    const d = new Date(dateTs(endDate))
    d.setUTCMonth(d.getUTCMonth() - months)
    const candidate = isoDateUTC(d)
    if (candidate > startDate) startDate = candidate
  }
  const list = [...p.trades]
    .filter(t => ['buy', 'sell'].includes(t.type) && t.date >= startDate && t.date <= endDate)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id - b.id)
  if (!list.length) return null
  const dayMap = new Map()
  for (const t of list) {
    const d = String(t.date).slice(0, 10)
    if (!dayMap.has(d)) dayMap.set(d, { buy: 0, sell: 0 })
    const g = dayMap.get(d)
    g[t.type] = round2(g[t.type] + (Number(t.amount) || 0))
  }
  const dates = [...dayMap.keys()].sort()
  const startTs = dateTs(startDate)
  let endTs = dateTs(endDate)
  if (!(endTs > startTs)) endTs = startTs + 86400000
  const W = 340, H = 140, padL = 10, padR = 10, padT = 10, padB = 22
  const iw = W - padL - padR, ih = H - padT - padB
  const xTs = ts => padL + Math.min(1, Math.max(0, (ts - startTs) / (endTs - startTs))) * iw
  let cumBuy = 0, cumSell = 0
  const flowPts = dates.map(d => {
    const g = dayMap.get(d)
    cumBuy = round2(cumBuy + g.buy)
    cumSell = round2(cumSell + g.sell)
    return { date: d, ts: dateTs(d), x: xTs(dateTs(d)), buy: cumBuy, sell: cumSell }
  })
  if (flowPts.length && flowPts[flowPts.length - 1].ts < endTs) {
    flowPts.push({ date: endDate, ts: endTs, x: xTs(endTs), buy: cumBuy, sell: cumSell })
  }
  const maxFlow = Math.max(cumBuy, cumSell, 1)
  const yFlow = v => padT + ih - (v / maxFlow) * ih
  const stepPath = key => {
    if (!flowPts.length) return ''
    let d = `M${padL.toFixed(1)} ${yFlow(0).toFixed(1)} H${flowPts[0].x.toFixed(1)} V${yFlow(flowPts[0][key]).toFixed(1)}`
    for (let i = 1; i < flowPts.length; i += 1) {
      const pt = flowPts[i], prev = flowPts[i - 1]
      if (pt[key] !== prev[key]) d += ` H${pt.x.toFixed(1)} V${yFlow(pt[key]).toFixed(1)}`
      else d += ` H${pt.x.toFixed(1)}`
    }
    return d
  }
  const xLabels = [
    { key: 'fl-0', x: 24, label: String(startDate).slice(5, 10) },
    { key: 'fl-1', x: W - 24, label: String(endDate).slice(5, 10) }
  ]
  return {
    buyPath: stepPath('buy'), sellPath: stepPath('sell'),
    totals: { buy: cumBuy, sell: cumSell },
    gridLines: [0, 0.5, 1].map(r => ({ y: padT + ih - r * ih })),
    xLabels
  }
})

const openProductPage = product => {
  if (!product) return
  const p = allProducts.value.find(x => x.key === product.key) || product
  detailKey.value = p.key
  detailRange.value = '1y'
  detailHover.value = null
  detailTradesExpanded.value = false
  detailNavRows.value = []
  detailNavLoading.value = false
  detailNavSource.value = 'cache'
  detailNavConfigured.value = true
  detailNavError.value = ''
  if (p.code && window.electronAPI?.getInvestmentNavHistory) {
    detailNavLoading.value = true
    window.electronAPI.getInvestmentNavHistory(p.code, { refresh: true }).then(result => {
      if (detailKey.value !== p.key) return
      const rows = Array.isArray(result) ? result : (result?.rows || [])
      detailNavRows.value = Array.isArray(rows) ? rows : []
      if (!Array.isArray(result)) {
        detailNavSource.value = result?.source || 'cache'
        detailNavConfigured.value = result?.configured !== false
        detailNavError.value = result?.error || ''
      }
    }).catch(err => {
      if (detailKey.value === p.key) detailNavError.value = cleanIpcError(err)
    }).finally(() => {
      if (detailKey.value === p.key) detailNavLoading.value = false
    })
  }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
const backFromProduct = () => {
  detailKey.value = null
  detailHover.value = null
  detailTradesExpanded.value = false
  detailNavError.value = ''
  detailNavSource.value = 'cache'
  detailNavConfigured.value = true
}
const openProductForHolding = h => {
  const p = allProducts.value.find(x => x.key === productKeyOf(h.code, h.name))
  if (p) openProductPage(p)
}
const editProductHolding = () => {
  const h = detailProduct.value?.holding
  if (h) openHoldingModal(h)
}
const sellProductHolding = () => {
  const h = detailProduct.value?.holding
  if (h) openTradeModal('sell', h.id)
}
const removeProductHolding = async () => {
  const h = detailProduct.value?.holding
  if (h) await removeHolding(h)
}

/* 交易 */
const filteredTrades = computed(() => trades.value.filter(t => tradeFilter.value === 'all' || t.type === tradeFilter.value))
const typeLabel = t => typeLabels[t] || t
const tradeTagClass = t => TRADE_TAGS[t] || 'gray'
const tradeAmountSign = t => {
  const positive = t.type === 'sell' || t.type === 'dividend' || t.type === 'transfer_in'
  const negative = t.type === 'buy' || t.type === 'fee' || t.type === 'transfer_out'
  return { sign: positive ? '+' : negative ? '−' : '', cls: positive ? 'pos' : '' }
}
const tradeSubText = t => {
  if (t.type === 'sell' || t.type === 'fee' || t.type === 'dividend') {
    return t.realizedPnl ? `已实现 ${fmtSignedMoney(t.realizedPnl)}` : (t.note || '')
  }
  return t.note || ''
}
const realizedText = t => {
  if (!['sell', 'dividend', 'fee'].includes(t.type)) return '—'
  return fmtSignedMoney(t.realizedPnl)
}
const realizedClass = t => ['sell', 'dividend', 'fee'].includes(t.type) ? cls(t.realizedPnl) : 'muted'

/* 快照 / 对账 */
const reconRows = computed(() => {
  return investAccounts.value
    .filter(a => holdings.value.some(h => h.accountId === a.id) || Math.abs(Number(a.investCash) || 0) > 0.005 || Math.abs(Number(a.balance) || 0) > 0.005)
    .map(a => {
      const list = holdings.value.filter(h => h.accountId === a.id)
      const holdingValue = round2(list.reduce((s, h) => s + (Number(h.value) || 0), 0))
      const cash = round2(Number(a.investCash) || 0)
      const expected = round2(holdingValue + cash)
      const actual = round2(Number(a.balance) || 0)
      return {
        id: a.id, name: a.name, count: list.length, holdingValue, cash, expected, actual,
        diff: round2(actual - expected)
      }
    })
})
const reconMismatchCount = computed(() => reconRows.value.filter(r => Math.abs(r.diff) >= 0.01).length)

/* ═══════════ 数据刷新 ═══════════ */
function showToast(msg) {
  toastMsg.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastMsg.value = '' }, 2600)
}
function emptyFallback() {
  return {
    accounts: [], holdings: [], trades: [], valuations: [],
    summary: { totalValue: 0, totalCost: 0, floatPnl: 0, realizedPnl: 0, totalPnl: 0, returnRate: null, xirr: null, holdingsCount: 0, accountCount: 0, latestNavAt: '', latestSnapshotAt: '' },
    generatedAt: ''
  }
}
async function refresh() {
  try {
    loadError.value = ''
    if (!window.electronAPI?.getInvestmentData) {
      inv.value = emptyFallback()
      loading.value = false
      return
    }
    const data = await window.electronAPI.getInvestmentData()
    inv.value = data || emptyFallback()
  } catch (err) {
    loadError.value = err.message || '加载投资数据失败'
  } finally {
    loading.value = false
  }
}
function notifyFinanceUpdated() {
  window.dispatchEvent(new CustomEvent('bm-finance-investment-updated'))
}
async function applyMutation(promiseFactory) {
  if (busy.value) return null
  busy.value = true
  try {
    const data = await promiseFactory()
    if (data) inv.value = data
    notifyFinanceUpdated()
    return data
  } catch (err) {
    showToast(err.message || '操作失败')
    return null
  } finally {
    busy.value = false
  }
}

/* ═══════════ Tushare MCP 设置 ═══════════ */
async function refreshMcpStatus() {
  if (!window.electronAPI?.getInvestmentMcpStatus) return
  try {
    const status = await window.electronAPI.getInvestmentMcpStatus()
    if (status) mcpStatus.value = status
  } catch { /* keep current status */ }
}
function openMcpSettings(closeSync = false) {
  if (closeSync) syncModalOpen.value = false
  mcpForm.url = ''
  mcpForm.error = ''
  mcpForm.message = ''
  mcpModalOpen.value = true
  refreshMcpStatus()
}
function closeMcpModal() {
  if (mcpBusy.value) return
  mcpModalOpen.value = false
}
async function saveMcp() {
  if (mcpBusy.value) return
  mcpForm.error = ''
  mcpForm.message = ''
  const draft = mcpForm.url.trim()
  if (!draft && !mcpStatus.value.configured) {
    mcpForm.error = '请输入 MCP 服务地址。'
    return
  }
  mcpBusy.value = true
  let savedNote = ''
  try {
    if (draft) {
      const saved = await window.electronAPI.saveInvestmentMcpEndpoint(draft)
      mcpStatus.value = saved || await window.electronAPI.getInvestmentMcpStatus()
      mcpForm.url = ''
      savedNote = `已保存：${mcpStatus.value.masked || mcpStatus.value.host || 'MCP 连接'}`
    }
    mcpForm.message = savedNote ? `${savedNote} · 正在测试连接…` : '正在测试连接…'
    const result = await window.electronAPI.testInvestmentMcpConnection()
    const summary = result?.summary || '连接成功。'
    mcpForm.message = savedNote ? `${savedNote} · ${summary}` : summary
    syncMcpMessage.value = ''
    syncMcpError.value = false
    showToast('Tushare MCP 已配置并连接成功')
  } catch (err) {
    const message = cleanIpcError(err)
    mcpForm.message = ''
    mcpForm.error = savedNote ? `${savedNote}；连接测试失败：${message}` : message
  } finally {
    mcpBusy.value = false
  }
}
async function clearMcp() {
  if (mcpBusy.value) return
  if (!window.confirm('删除本机保存的 Tushare MCP 服务地址？')) return
  mcpBusy.value = true
  mcpForm.error = ''
  try {
    const next = await window.electronAPI.clearInvestmentMcpEndpoint()
    mcpStatus.value = next || { configured: false }
    mcpForm.url = ''
    mcpForm.message = '已删除本机保存的 MCP 服务地址。'
  } catch (err) {
    mcpForm.error = cleanIpcError(err)
  } finally {
    mcpBusy.value = false
  }
}

/* ═══════════ 同步净值弹窗 ═══════════ */
const syncModalOpen = ref(false)
const syncRows = ref([])
const syncSource = ref('manual')
function openSyncModal() {
  if (!holdings.value.length) { showToast('请先新增持仓'); return }
  syncMcpMessage.value = ''
  syncMcpError.value = false
  syncRows.value = holdings.value.map(h => ({
    id: h.id, name: h.name, code: h.code || '', account: h.accountName,
    oldNav: Number(h.nav) || 0, newNav: String(h.nav ?? ''), shares: Number(h.shares) || 0
  }))
  syncSource.value = 'manual'
  syncModalOpen.value = true
  refreshMcpStatus()
}
async function pullLatestNavs() {
  if (mcpBusy.value || !syncRows.value.length) return
  syncMcpMessage.value = ''
  syncMcpError.value = false
  if (!mcpStatus.value.configured) {
    syncMcpMessage.value = '尚未配置 Tushare MCP 服务地址，请先点击「配置」。'
    syncMcpError.value = true
    return
  }
  mcpBusy.value = true
  syncMcpMessage.value = '正在从 Tushare MCP 拉取最新净值…'
  try {
    const items = syncRows.value.map(row => ({ holdingId: row.id, code: row.code, name: row.name }))
    const result = await window.electronAPI.fetchInvestmentLatestNavs(items)
    if (result && result.configured === false) {
      mcpStatus.value = { ...mcpStatus.value, configured: false }
      syncMcpError.value = true
      syncMcpMessage.value = result.error || '尚未配置 Tushare MCP 服务地址，请先点击「配置」。'
      return
    }
    const results = Array.isArray(result?.results) ? result.results : []
    const byId = new Map(results.map(item => [item.holdingId, item]))
    let okCount = 0
    let latestDate = ''
    const failures = []
    for (const row of syncRows.value) {
      if (!row.code) { failures.push(`${row.name}：缺少代码`); continue }
      const item = byId.get(row.id)
      if (!item) { failures.push(`${row.name}：未返回结果`); continue }
      const nav = Number(item.nav)
      if (!item.ok || !Number.isFinite(nav)) {
        failures.push(`${row.name}：${item.error || '未返回最新净值'}`)
        continue
      }
      okCount += 1
      if (Math.abs(nav - Number(row.newNav || 0)) > 1e-9) row.newNav = String(Number(nav.toFixed(4)))
      if (item.date && item.date > latestDate) latestDate = item.date
    }
    if (okCount > 0) syncSource.value = 'mcp'
    const dateText = latestDate ? `（最新 ${latestDate}）` : ''
    if (okCount > 0) {
      const failedText = failures.length ? `；${failures.length} 只失败：${failures.slice(0, 2).join('，')}${failures.length > 2 ? ' 等' : ''}` : ''
      syncMcpMessage.value = `已拉取 ${okCount}/${syncRows.value.length} 只持仓最新净值${dateText}${failedText}`
      showToast(`Tushare MCP 已拉取 ${okCount} 只持仓净值`)
    } else {
      syncMcpError.value = true
      syncMcpMessage.value = `未拉取到最新净值：${failures.slice(0, 2).join('，') || result?.error || 'MCP 未返回数据'}`
    }
  } catch (err) {
    syncMcpError.value = true
    syncMcpMessage.value = `拉取失败：${cleanIpcError(err)}`
  } finally {
    mcpBusy.value = false
  }
}
const syncRowNewNav = r => {
  const n = Number(r.newNav)
  return Number.isFinite(n) && n >= 0 ? n : r.oldNav
}
const syncRowNewValue = r => round2(syncRowNewNav(r) * r.shares)
const syncRowChange = r => {
  const n = syncRowNewNav(r)
  if (!r.oldNav) return { text: '—', cls: 'muted' }
  const pct = (n - r.oldNav) / r.oldNav * 100
  return { text: fmtPct(pct), cls: cls(pct) }
}
const syncChangedCount = computed(() => syncRows.value.filter(r => Math.abs(syncRowNewNav(r) - r.oldNav) > 1e-9).length)
const syncNewTotal = computed(() => round2(syncRows.value.reduce((s, r) => s + syncRowNewValue(r), 0)))
const syncTotalDelta = computed(() => round2(syncNewTotal.value - summary.value.totalValue))
async function confirmSync() {
  const updates = syncRows.value
    .filter(r => Math.abs(syncRowNewNav(r) - r.oldNav) > 1e-9)
    .map(r => ({ holdingId: r.id, nav: syncRowNewNav(r) }))
  if (!updates.length) { showToast('净值没有变化'); return }
  const beforeTotal = summary.value.totalValue
  const data = await applyMutation(() => window.electronAPI.syncInvestmentNavs({ updates, source: syncSource.value, note: '更新净值' }))
  if (!data) return
  syncModalOpen.value = false
  const delta = round2((data.summary?.totalValue || 0) - beforeTotal)
  showToast(`已更新 ${updates.length} 只持仓 · 投资账户余额 ${fmtSignedMoney(delta)}（不生成收支流水）`)
}

/* ═══════════ 持仓弹窗 ═══════════ */
const holdingModalOpen = ref(false)
const holdingForm = reactive({
  id: null, accountId: '', name: '', code: '', assetClass: '股票类',
  shares: '', nav: '', cost: '', navUpdatedAt: '', note: ''
})
function openHoldingModal(h = null) {
  if (!investAccounts.value.length) {
    showToast('请先在财务「账户」页新建投资账户')
    return
  }
  if (h) {
    Object.assign(holdingForm, {
      id: h.id, accountId: String(h.accountId), name: h.name, code: h.code || '',
      assetClass: h.assetClass || '股票类', shares: String(h.shares), nav: String(h.nav),
      cost: String(h.cost), navUpdatedAt: h.navUpdatedAt || '', note: h.note || ''
    })
  } else {
    Object.assign(holdingForm, {
      id: null, accountId: String(investAccounts.value[0]?.id || ''), name: '', code: '',
      assetClass: '股票类', shares: '', nav: '', cost: '', navUpdatedAt: '', note: ''
    })
  }
  holdingModalOpen.value = true
}
async function saveHolding() {
  const payload = {
    accountId: Number(holdingForm.accountId),
    name: holdingForm.name,
    code: holdingForm.code,
    assetClass: holdingForm.assetClass,
    shares: holdingForm.shares === '' ? 0 : Number(holdingForm.shares),
    nav: holdingForm.nav === '' ? 0 : Number(holdingForm.nav),
    cost: holdingForm.cost === '' ? undefined : Number(holdingForm.cost),
    navUpdatedAt: holdingForm.navUpdatedAt || undefined,
    note: holdingForm.note
  }
  if (!payload.accountId) { showToast('请选择投资账户'); return }
  if (!String(payload.name || '').trim()) { showToast('请填写持仓名称'); return }
  if (!(payload.shares > 0)) { showToast('请输入正确的份额'); return }
  if (!(payload.nav >= 0)) { showToast('请输入正确的净值'); return }
  const data = holdingForm.id
    ? await applyMutation(() => window.electronAPI.updateInvestmentHolding(holdingForm.id, payload))
    : await applyMutation(() => window.electronAPI.createInvestmentHolding(payload))
  if (!data) return
  holdingModalOpen.value = false
  showToast(holdingForm.id ? '已保存持仓' : '已新增持仓')
}
async function removeHolding(h) {
  if (!window.confirm(`删除持仓「${h.name}」？\n该持仓的历史交易会保留，投资账户余额会同步重算。`)) return
  const data = await applyMutation(() => window.electronAPI.deleteInvestmentHolding(h.id))
  if (data) showToast(`已删除持仓「${h.name}」`)
}

/* ═══════════ 记一笔投资弹窗 ═══════════ */
const tradeModalOpen = ref(false)
const tradeForm = reactive({
  type: 'buy', date: todayStr(), holdingId: '', newName: '', newCode: '', newAssetClass: '股票类', newAccountId: '',
  accountId: '', shares: '', nav: '', amount: '', fee: '', cashAccountId: '', note: ''
})
const tradeNeedsHolding = computed(() => ['buy', 'sell', 'dividend', 'fee'].includes(tradeForm.type))
const tradeNeedsShares = computed(() => ['buy', 'sell'].includes(tradeForm.type))
const cashAccountsForTrade = computed(() => {
  if (['transfer_in', 'transfer_out'].includes(tradeForm.type)) return nonInvestAccounts.value
  return accounts.value
})
const tradePreviewAmount = computed(() => {
  const s = Number(tradeForm.shares) || 0
  const n = Number(tradeForm.nav) || 0
  return fmt(round2(s * n))
})
const tradeHint = computed(() => {
  const cash = accounts.value.find(a => String(a.id) === String(tradeForm.cashAccountId))
  const cashName = cash ? cash.name : '资金账户'
  const invest = investAccounts.value.find(a => String(a.id) === String(tradeForm.accountId || tradeForm.newAccountId))
  const investName = invest ? invest.name : '投资账户'
  const holding = holdings.value.find(h => String(h.id) === String(tradeForm.holdingId))
  const holdingName = holding ? holding.name : (tradeForm.newName || '新持仓')
  switch (tradeForm.type) {
    case 'buy':
      return `<b>买入</b>：资金从「${cashName}」划出，计入「${holdingName}」的成本与份额；属于资产内部转换，不计入支出，也不会出现在财务全部流水中。`
    case 'sell':
      return `<b>卖出</b>：份额减少、资金回到「${cashName}」，成交价与成本的差额记为已实现盈亏，不进入日常收入。`
    case 'dividend':
      return `<b>分红</b>：现金分红回流到「${cashName}」，计入投资已实现收益；不计入财务收入。`
    case 'fee':
      return `<b>手续费</b>：从「${cashName}」扣减并计入投资费用 / 已实现收益，不从日常消费中扣减。`
    case 'transfer_in':
      return `<b>转入</b>：从「${cashName}」划入「${investName}」的可用现金，属于资产内部转换，不计收入。`
    default:
      return `<b>转出</b>：从「${investName}」的可用现金转回「${cashName}」，属于资产内部转换，不计支出。`
  }
})
function setTradeType(type) {
  tradeForm.type = type
  tradeForm.shares = ''
  tradeForm.nav = ''
  tradeForm.amount = ''
  tradeForm.fee = ''
  tradeForm.note = ''
  if (['buy', 'sell', 'dividend', 'fee'].includes(type)) {
    tradeForm.holdingId = type === 'buy'
      ? (holdings.value.length ? String(holdings.value[0].id) : '__new__')
      : (holdings.value.length ? String(holdings.value[0].id) : '')
    onTradeHoldingChange()
  } else {
    tradeForm.holdingId = ''
  }
  tradeForm.cashAccountId = String(nonInvestAccounts.value[0]?.id || '')
  if (['transfer_in', 'transfer_out'].includes(type)) {
    tradeForm.accountId = String(investAccounts.value[0]?.id || '')
  } else {
    tradeForm.accountId = ''
  }
}
function onTradeHoldingChange() {
  if (tradeForm.holdingId === '__new__') {
    tradeForm.nav = ''
    return
  }
  const h = holdings.value.find(x => String(x.id) === String(tradeForm.holdingId))
  tradeForm.nav = h ? String(h.nav) : ''
}
function openTradeModal(type = 'buy', holdingId = null) {
  tradeForm.date = todayStr()
  tradeForm.newName = ''
  tradeForm.newCode = ''
  tradeForm.newAssetClass = '股票类'
  tradeForm.newAccountId = String(investAccounts.value[0]?.id || '')
  tradeForm.fee = ''
  tradeForm.note = ''
  tradeForm.amount = ''
  setTradeType(type)
  if (holdingId) {
    const h = holdings.value.find(x => x.id === holdingId)
    if (h) {
      tradeForm.holdingId = String(h.id)
      if (type === 'buy' && !holdings.value.length) tradeForm.holdingId = '__new__'
      onTradeHoldingChange()
    }
  }
  tradeModalOpen.value = true
}
async function saveTrade() {
  const f = tradeForm
  const payload = {
    type: f.type,
    date: f.date || todayStr(),
    fee: f.fee === '' ? 0 : Number(f.fee),
    note: f.note,
    cashAccountId: f.cashAccountId ? Number(f.cashAccountId) : undefined
  }
  if (!payload.cashAccountId) { showToast('请选择资金账户'); return }
  if (tradeNeedsShares.value) {
    payload.shares = Number(f.shares)
    payload.nav = Number(f.nav)
    if (!(payload.shares > 0)) { showToast('请输入正确的份额'); return }
    if (!(payload.nav > 0)) { showToast('请输入正确的净值'); return }
    if (f.type === 'buy') {
      if (f.holdingId === '__new__') {
        if (!String(f.newName || '').trim()) { showToast('请填写新持仓名称'); return }
        if (!f.newAccountId) { showToast('请选择投资账户'); return }
        payload.holdingName = f.newName
        payload.holdingCode = f.newCode
        payload.assetClass = f.newAssetClass
        payload.accountId = Number(f.newAccountId)
      } else {
        if (!f.holdingId) { showToast('请选择持仓'); return }
        payload.holdingId = Number(f.holdingId)
      }
    } else {
      if (!f.holdingId) { showToast('请选择持仓'); return }
      payload.holdingId = Number(f.holdingId)
    }
  } else if (['dividend', 'fee'].includes(f.type)) {
    if (!f.holdingId) { showToast('请选择持仓'); return }
    payload.holdingId = Number(f.holdingId)
    payload.amount = Number(f.amount)
    if (!(payload.amount > 0)) { showToast('请输入正确的金额'); return }
  } else {
    payload.accountId = f.accountId ? Number(f.accountId) : undefined
    payload.amount = Number(f.amount)
    if (!payload.accountId) { showToast('请选择投资账户'); return }
    if (!(payload.amount > 0)) { showToast('请输入正确的划转金额'); return }
  }
  const data = await applyMutation(() => window.electronAPI.createInvestmentTrade(payload))
  if (!data) return
  tradeModalOpen.value = false
  showToast('已保存投资交易 · 投资账户余额已联动更新')
}
async function removeTrade(t) {
  if (!window.confirm(`删除这笔${typeLabel(t.type)}交易？\n${t.holdingName || t.instrumentName || ''} ${fmt(t.amount)}\n将尽量回滚持仓与资金账户余额。`)) return
  const data = await applyMutation(() => window.electronAPI.deleteInvestmentTrade(t.id))
  if (data) showToast('已删除投资交易并回滚余额')
}

/* ═══════════ 生命周期 ═══════════ */
let offFinanceChanged = null
let refreshTimer = 0
const onViewChanged = e => {
  if (e?.detail?.view === 'investment') refresh()
}
const onInvestmentUpdated = () => {
  clearTimeout(refreshTimer)
  refreshTimer = window.setTimeout(refresh, 80)
}
onMounted(() => {
  refresh()
  refreshMcpStatus()
  const api = window.electronAPI
  if (api?.onFinanceChanged) offFinanceChanged = api.onFinanceChanged(onInvestmentUpdated)
  window.addEventListener('bm-finance-view', onViewChanged)
  window.addEventListener('bm-finance-investment-updated', onInvestmentUpdated)
})
onBeforeUnmount(() => {
  clearTimeout(refreshTimer)
  clearTimeout(toastTimer)
  cancelAnimationFrame(growthAnimRaf)
  cancelAnimationFrame(allocRaf)
  if (typeof offFinanceChanged === 'function') offFinanceChanged()
  window.removeEventListener('bm-finance-view', onViewChanged)
  window.removeEventListener('bm-finance-investment-updated', onInvestmentUpdated)
})
</script>

<style scoped>
.inv-root, .inv-modal, .inv-toast {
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
.inv-root {
  color: var(--ink);
  font-size: 13px;
  line-height: 1.4;
}
.inv-root *, .inv-modal * { box-sizing: border-box; }
.inv-root .num, .inv-modal .num { font-variant-numeric: tabular-nums; }
.inv-root .pos, .inv-modal .pos { color: var(--pos); }
.inv-root .neg, .inv-modal .neg { color: var(--neg); }
.inv-root .muted, .inv-modal .muted { color: var(--ink-4); }
.inv-root .faint, .inv-modal .faint { color: var(--ink-5); }
.inv-modal button { cursor: pointer; font: inherit; color: inherit; }
.inv-modal button:disabled { cursor: not-allowed; opacity: .5; }
.inv-modal input, .inv-modal select { font: inherit; color: inherit; }
.inv-root button { cursor: pointer; font: inherit; color: inherit; }
.inv-root button:disabled { cursor: not-allowed; opacity: .5; }
.inv-root input, .inv-root select { font: inherit; color: inherit; }

.inv-head { margin-bottom: 18px; }
.inv-title-row { display: flex; align-items: center; gap: 9px; }
.inv-head h1 { margin: 0; font-size: 26px; font-weight: 600; letter-spacing: -.025em; line-height: 1.15; }
.inv-head-tag { padding: 2px 8px; border-radius: 999px; background: var(--surface); color: var(--ink-4); font-size: 10.5px; font-weight: 500; }
.inv-head p { margin: 7px 0 0; color: var(--ink-5); font-size: 12.5px; max-width: 760px; }

.inv-toolbar { display: flex; align-items: center; gap: 8px; margin-bottom: 9px; flex-wrap: wrap; }
.inv-seg { display: inline-flex; gap: 2px; padding: 2px; border-radius: 999px; background: var(--surface); }
.inv-seg button {
  height: 24px; padding: 0 9px; border: 0; border-radius: 999px; background: none;
  color: var(--ink-4); font-size: 11px; font-weight: 500; display: inline-flex; align-items: center; gap: 4px;
  white-space: nowrap; transition: background .15s ease, color .15s ease, box-shadow .15s ease;
}
.inv-seg button:hover { color: var(--ink); }
.inv-seg button.on { background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(23,24,26,.08); }
.inv-seg .count { font-size: 9.5px; color: var(--ink-5); font-variant-numeric: tabular-nums; }
.inv-seg button.on .count { color: var(--ink-4); }
.inv-toolbar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.inv-sync-stamp {
  display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px;
  border-radius: 999px; background: var(--surface); font-size: 10.5px; color: var(--ink-4); white-space: nowrap;
}
.inv-sync-stamp i { width: 6px; height: 6px; border-radius: 50%; background: var(--pos); display: block; }
.inv-sync-stamp.off i { background: #bbb9b2; }

.inv-btn {
  height: 30px; padding: 0 12px; border: 1px solid var(--edge); border-radius: 999px;
  background: #fff; color: var(--ink-2); font-size: 11.5px; font-weight: 500;
  display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
  transition: background .15s ease, border-color .15s ease, transform .1s ease;
}
.inv-btn:hover { background: var(--surface); border-color: var(--edge-strong); }
.inv-btn:active { transform: scale(.98); }
.inv-btn svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.inv-btn.primary { background: var(--ink); border-color: var(--ink); color: #fff; }
.inv-btn.primary:hover { background: #2c2d30; border-color: #2c2d30; }
.inv-btn.sm { height: 25px; padding: 0 9px; font-size: 10.5px; }
.inv-btn.danger { color: var(--neg); }

.inv-tab { animation: invPanelIn .22s ease both; }
@keyframes invPanelIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

.inv-callout {
  display: flex; align-items: flex-start; gap: 10px; padding: 11px 14px; margin-bottom: 16px;
  border-radius: 14px; background: var(--surface); color: var(--ink-3); font-size: 12px; line-height: 1.55;
}
.inv-callout.error { background: #fbefe8; color: var(--neg); }
.inv-callout svg { width: 15px; height: 15px; flex: none; margin-top: 2px; fill: none; stroke: var(--ink-4); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.inv-callout b { font-weight: 600; color: var(--ink-2); }

.inv-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; margin-bottom: 9px; }
.inv-kpi { background: var(--surface); border-radius: 13px; padding: 10px 12px 9px; min-width: 0; }
.inv-kpi-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; color: var(--ink-4); font-size: 11px; }
.inv-kpi-badge { padding: 1px 6px; border-radius: 999px; background: #e5e5e3; color: var(--ink-3); font-size: 9.5px; font-weight: 500; white-space: nowrap; }
.inv-kpi-value { margin-top: 5px; font-size: 21px; font-weight: 500; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; }
.inv-kpi-hint { margin-top: 4px; font-size: 10px; color: var(--ink-5); line-height: 1.4; }

.inv-grid { display: grid; gap: 9px; }
.inv-grid.primary { grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); margin-bottom: 9px; align-items: stretch; }
.inv-grid.secondary { grid-template-columns: minmax(0, 1fr); }
.inv-overview-side { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
.inv-panel {
  background: #fff; border: 1px solid var(--edge); border-radius: 15px; padding: 12px 14px;
  min-width: 0; box-shadow: 0 1px 2px rgba(23, 24, 26, .02);
}
.inv-panel.flush { padding: 0; overflow: hidden; }
.inv-panel-head { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 8px; }
.inv-panel-head.padded { padding: 11px 14px 0; margin-bottom: 4px; }
.inv-panel-head h3 { margin: 0; font-size: 13px; font-weight: 500; letter-spacing: -.01em; }
.inv-panel-head p { margin: 1px 0 0; font-size: 10.5px; color: var(--ink-5); }
.inv-panel-head .right { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.inv-text-btn { border: 0; background: none; padding: 0; color: var(--ink-4); font-size: 11px; font-weight: 500; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.inv-text-btn:hover { color: var(--ink); }

.inv-chart-seg { display: inline-flex; gap: 2px; padding: 2px; border-radius: 999px; background: var(--surface); }
.inv-chart-seg button { height: 22px; padding: 0 8px; border: 0; border-radius: 999px; background: none; color: var(--ink-5); font-size: 9.5px; }
.inv-chart-seg button.on { background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(23,24,26,.08); }
.inv-chart-wrap { position: relative; margin-top: 4px; }
.inv-chart-wrap svg { display: block; width: 100%; height: auto; overflow: visible; }
.inv-growth-card { display: flex; flex-direction: column; min-width: 0; }
.inv-growth-headline { display: flex; align-items: baseline; gap: 4px 10px; flex-wrap: wrap; margin: 0 0 2px; }
.inv-growth-num { display: flex; align-items: baseline; font-size: 21px; font-weight: 500; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; color: var(--ink); }
.inv-growth-num .cur { font-size: 14px; margin-right: 2px; color: var(--ink-4); }
.inv-growth-meta { display: flex; align-items: baseline; gap: 3px 9px; flex-wrap: wrap; font-size: 10px; color: var(--ink-5); }
.inv-growth-meta .when { color: var(--ink-4); font-variant-numeric: tabular-nums; }
.inv-growth-meta b { margin-left: 2px; color: var(--ink-2); font-weight: 550; font-variant-numeric: tabular-nums; }
.inv-growth-plot-wrap { position: relative; margin: 4px 0 2px; cursor: crosshair; touch-action: pan-y; flex: 1; display: flex; align-items: center; }
.inv-growth-svg { display: block; width: 100%; height: auto; overflow: visible; }
.inv-value-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: invDraw 1.15s cubic-bezier(.22,.8,.22,1) forwards; }
.inv-cost-line { animation: invFadeIn .85s .25s ease both; }
.inv-area-anim { animation: invFadeIn .85s .32s ease both; }
.inv-scrub-dot { transform-box: fill-box; transform-origin: center; transition: transform .16s cubic-bezier(.24,1.34,.38,1); }
.inv-growth-svg[data-scrub] .inv-scrub-dot.value { transform: scale(1.16); }
.inv-overview-flow-chart svg { display: block; width: 100%; height: auto; }
.inv-flow-block { margin-top: 8px; padding: 8px 12px 6px; border-radius: 11px; background: var(--surface); }
.inv-flow-block-head { display: flex; align-items: flex-start; gap: 8px; }
.inv-flow-block-head h4 { margin: 0; font-size: 12px; font-weight: 500; color: var(--ink); }
.inv-flow-block-head p { margin: 1px 0 0; font-size: 9.5px; color: var(--ink-5); }
.inv-flow-block-stats { margin-left: auto; display: flex; align-items: center; gap: 4px 10px; flex-wrap: wrap; justify-content: flex-end; font-size: 9.5px; color: var(--ink-5); }
.inv-flow-block-stats span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.inv-flow-block-stats i { width: 6px; height: 6px; border-radius: 50%; display: block; }
.inv-flow-block-stats .buy i { background: #3d5afe; }
.inv-flow-block-stats .sell i { background: #c2733f; }
.inv-flow-block-stats b { margin-left: 1px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; }
.inv-flow-block-stats small { margin-left: 2px; font-size: 9px; color: var(--ink-5); }
.inv-flow-chart-wrap { position: relative; margin-top: 2px; }
.inv-flow-chart-wrap svg { display: block; width: 100%; height: auto; overflow: visible; }
.inv-flow-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: invDraw 1.25s cubic-bezier(.22,.8,.22,1) forwards; }
.inv-flow-line.sell { animation-delay: .18s; }
.inv-flow-dot { transform-box: fill-box; transform-origin: center; animation: invPop .32s .95s ease both; }
.flow-tip { transform: translate(-50%, -112%); }
.inv-overview-flow-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
.flow-stat { padding: 6px 8px; border-radius: 10px; background: var(--surface); display: grid; gap: 1px; min-width: 0; }
.flow-stat span { display: flex; align-items: center; gap: 4px; font-size: 9.5px; color: var(--ink-5); }
.flow-stat i { width: 6px; height: 6px; border-radius: 50%; display: block; flex: none; }
.flow-stat.buy i { background: #3d5afe; }
.flow-stat.sell i { background: #c2733f; }
.flow-stat b { font-size: 11.5px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
.flow-stat small { font-size: 9.5px; color: var(--ink-5); }
.inv-chart-tip {
  position: absolute; z-index: 3; min-width: 132px; padding: 9px 11px; border-radius: 12px;
  background: var(--ink); color: #fff; font-size: 11px; line-height: 1.6; pointer-events: none;
  transform: translate(-50%, -110%); box-shadow: 0 8px 24px rgba(23,24,26,.18); white-space: nowrap;
}
.inv-chart-tip .t { color: rgba(255,255,255,.62); font-size: 10px; margin-bottom: 3px; }
.inv-chart-tip .r { display: flex; justify-content: space-between; gap: 14px; font-variant-numeric: tabular-nums; }
.inv-chart-tip .r span:first-child { color: rgba(255,255,255,.62); }
.inv-chart-tip .r b { font-weight: 500; color: #fff; }
.inv-chart-tip .r b.pos { color: #86efac; }
.inv-chart-tip .r b.neg { color: #fdba74; }
.inv-chart-foot { display: flex; align-items: center; gap: 6px 10px; margin-top: 4px; padding-top: 7px; border-top: 1px solid var(--line-soft); color: var(--ink-4); font-size: 10px; flex-wrap: wrap; }
.inv-chart-foot .leg { display: inline-flex; align-items: center; gap: 4px; }
.inv-chart-foot .leg i { width: 12px; height: 0; border-top: 2px solid var(--ink); border-radius: 2px; display: block; }
.inv-chart-foot .leg i.solid.dark { border-color: #17181a; }
.inv-chart-foot .leg i.dash { border-top-style: dashed; border-color: #a6a59f; }
.inv-chart-foot .leg i.dot { width: 6px; height: 6px; border: 0; border-radius: 50%; }
.inv-chart-foot .leg i.dot.buy { background: #3d5afe; }
.inv-chart-foot .leg i.dot.sell { width: 0; height: 0; border-radius: 0; border-left: 3.5px solid transparent; border-right: 3.5px solid transparent; border-top: 6px solid #c2733f; }
.inv-chart-foot .spacer { flex: 1; }
.inv-chart-subfoot { display: flex; align-items: center; gap: 8px 16px; margin-top: 6px; color: var(--ink-4); font-size: 11px; flex-wrap: wrap; }
.inv-chart-subfoot .leg { display: inline-flex; align-items: center; gap: 5px; }
.inv-chart-subfoot .leg b { font-weight: 500; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.inv-chart-subfoot .flow { width: 14px; height: 0; border-top: 2px solid; display: block; }
.inv-chart-subfoot .flow.buy { border-color: #3d5afe; }
.inv-chart-subfoot .flow.sell { border-color: #c2733f; }
.inv-marker { cursor: pointer; }

.inv-alloc-layout { display: flex; align-items: center; gap: 10px; padding: 1px 0; }
.inv-donut { position: relative; flex: none; width: 116px; height: 116px; border-radius: 50%; }
.inv-donut-svg { display: block; width: 100%; height: 100%; overflow: visible; }
.inv-donut-center { position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; text-align: center; }
.inv-donut-center b { font-size: 13px; font-weight: 500; letter-spacing: -.02em; font-variant-numeric: tabular-nums; line-height: 1.15; }
.inv-donut-center span { font-size: 8px; color: var(--ink-5); margin-top: 1px; max-width: 68px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.inv-alloc-legend { flex: 1; display: grid; gap: 5px; min-width: 0; }
.inv-alloc-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: 6px; row-gap: 3px; padding: 2px 4px; margin: -2px -4px; border-radius: 7px; cursor: pointer; transition: background .15s ease; }
.inv-alloc-row.hot { background: var(--surface); }
.inv-alloc-row i { width: 6px; height: 6px; border-radius: 50%; display: block; }
.inv-alloc-row .nm { font-size: 11px; color: var(--ink-2); white-space: nowrap; }
.inv-alloc-row .pc { font-size: 9.5px; color: var(--ink-4); font-variant-numeric: tabular-nums; white-space: nowrap; }
.inv-alloc-row .bar { grid-column: 2 / 4; height: 2px; border-radius: 2px; background: var(--surface); overflow: hidden; }
.inv-alloc-row .bar b { display: block; height: 100%; border-radius: 2px; }
.inv-alloc-mini { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line-soft); display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.inv-alloc-mini span { display: block; font-size: 9.5px; color: var(--ink-5); }
.inv-alloc-mini b { display: block; margin-top: 1px; font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.inv-table-wrap { overflow-x: auto; }
.inv-table-wrap table { width: 100%; border-collapse: collapse; }
.inv-table-wrap th { text-align: left; padding: 7px 9px; font-size: 9.5px; font-weight: 500; color: var(--ink-5); white-space: nowrap; }
.inv-table-wrap th:first-child, .inv-table-wrap td:first-child { padding-left: 13px; }
.inv-table-wrap th:last-child, .inv-table-wrap td:last-child { padding-right: 13px; }
.inv-table-wrap th.r, .inv-table-wrap td.r { text-align: right; }
.inv-table-wrap td { padding: 5.5px 9px; border-top: 1px solid var(--line-soft); vertical-align: middle; font-size: 11px; white-space: nowrap; }
.inv-table-wrap tbody tr { transition: background .12s ease; }
.inv-table-wrap tbody tr.clickable { cursor: pointer; }
.inv-table-wrap tbody tr.clickable:hover { background: #fafaf9; }
.inv-hold-name { display: flex; align-items: center; gap: 8px; }
.inv-hold-glyph { width: 24px; height: 24px; border-radius: 8px; flex: none; display: grid; place-items: center; background: var(--surface); color: var(--ink-3); font-size: 10px; font-weight: 600; }
.inv-hold-name b { display: block; font-weight: 500; color: var(--ink); font-size: 11.5px; }
.inv-hold-name small { display: block; margin-top: 1px; font-size: 10px; color: var(--ink-5); }
.inv-type-tag { display: inline-flex; align-items: center; padding: 1.5px 6px; border-radius: 5px; font-size: 9.5px; font-weight: 500; background: var(--surface); color: var(--ink-3); white-space: nowrap; }
.inv-type-tag.blue { background: #eef0fc; color: #3e4fbb; }
.inv-type-tag.gold { background: #f8f1e4; color: #8f6a2a; }
.inv-type-tag.green { background: #eaf4ec; color: #267340; }
.inv-type-tag.gray { background: var(--surface-2); color: var(--ink-4); }
.inv-type-tag.red { background: #fbefe8; color: #a35432; }
.cell-sub { display: block; margin-top: 0; font-size: 9.5px; color: var(--ink-5); }
.nav-cell b { font-weight: 550; font-variant-numeric: tabular-nums; }
.inv-expand-btn { width: 24px; height: 24px; border: 0; border-radius: 8px; background: none; color: var(--ink-5); display: grid; place-items: center; transition: background .12s ease, transform .15s ease; }
.inv-expand-btn:hover { background: var(--surface); color: var(--ink); }
tr.open .inv-expand-btn { transform: rotate(90deg); }
.inv-detail-row td { padding: 0 12px 12px; border-top: 0; background: #fbfbfa; white-space: normal; }
.inv-detail-inner { margin-top: 2px; padding: 12px 14px; border-radius: 14px; background: #fff; border: 1px solid var(--line-soft); display: grid; grid-template-columns: 1.5fr 1fr auto; gap: 18px; align-items: center; }
.inv-detail-stats { display: flex; gap: 22px; flex-wrap: wrap; }
.inv-detail-stats span { display: block; font-size: 10.5px; color: var(--ink-5); }
.inv-detail-stats b { display: block; margin-top: 2px; font-size: 13px; font-weight: 550; font-variant-numeric: tabular-nums; }
.inv-detail-note { font-size: 11.5px; color: var(--ink-4); line-height: 1.55; }
.inv-detail-note b { color: var(--ink-2); font-weight: 500; }
.inv-detail-actions { display: flex; gap: 6px; flex-wrap: wrap; }

.inv-trade-list { display: grid; }
.inv-trade-item { display: flex; align-items: center; gap: 8px; padding: 4px 0; border-top: 1px solid var(--line-soft); }
.inv-trade-item:first-child { border-top: 0; padding-top: 0; }
.inv-trade-date { width: 34px; flex: none; font-size: 9.5px; color: var(--ink-5); line-height: 1.3; font-variant-numeric: tabular-nums; }
.inv-trade-main { min-width: 0; flex: 1; }
.inv-trade-main b { display: block; font-size: 11.5px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.inv-trade-main small { display: block; margin-top: 0; font-size: 10px; color: var(--ink-5); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.inv-trade-amt { text-align: right; flex: none; }
.inv-trade-amt b { display: block; font-size: 11.5px; font-weight: 500; font-variant-numeric: tabular-nums; }
.inv-trade-amt small { display: block; font-size: 9.5px; color: var(--ink-5); margin-top: 0; font-variant-numeric: tabular-nums; }

.inv-toolbar-row { display: flex; align-items: center; gap: 6px 8px; flex-wrap: wrap; padding: 10px 12px 0; margin-bottom: 0; }
.inv-search-box { display: flex; align-items: center; gap: 5px; height: 28px; padding: 0 9px; border-radius: 999px; background: var(--surface); min-width: 190px; }
.inv-search-box svg { width: 12px; height: 12px; fill: none; stroke: var(--ink-5); stroke-width: 1.7; stroke-linecap: round; }
.inv-search-box input { border: 0; outline: 0; background: transparent; font-size: 11px; width: 100%; }
.inv-search-box input::placeholder { color: var(--ink-5); }
.inv-chips { display: inline-flex; gap: 4px; flex-wrap: wrap; }
.inv-chip { height: 25px; padding: 0 9px; border-radius: 999px; border: 1px solid var(--edge); background: #fff; color: var(--ink-4); font-size: 10.5px; white-space: nowrap; }
.inv-chip:hover { background: var(--surface); }
.inv-chip.on { background: var(--ink); border-color: var(--ink); color: #fff; }
.inv-ledger-hint { display: flex; align-items: center; gap: 6px; margin: 0 13px 10px; padding-top: 8px; border-top: 1px solid var(--line-soft); font-size: 10px; color: var(--ink-5); line-height: 1.45; }
.inv-icon-btn { width: 26px; height: 26px; border: 0; border-radius: 7px; background: none; color: var(--ink-5); display: inline-grid; place-items: center; }
.inv-icon-btn:hover { background: #fbefe8; color: var(--neg); }

.inv-empty { padding: 24px 14px; text-align: center; color: var(--ink-5); font-size: 11px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.inv-empty b { color: var(--ink-2); font-weight: 500; font-size: 11.5px; }
.inv-empty .inv-btn { margin-top: 6px; }
.inv-empty.small-empty { padding: 18px 12px; }
.inv-empty.compact-empty { padding: 16px 12px; }
.inv-empty.chart-empty { padding: 36px 14px; }

.inv-snap-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(300px, 1fr); gap: 9px; align-items: start; }
.inv-flow-card { border-radius: 13px; padding: 10px 12px; background: var(--ink); color: #fff; margin-bottom: 8px; }
.inv-flow-card .fc-top { display: flex; align-items: center; gap: 9px; }
.inv-flow-card .fc-icon { width: 28px; height: 28px; border-radius: 9px; background: rgba(255,255,255,.12); display: grid; place-items: center; }
.inv-flow-card .fc-icon svg { width: 15px; height: 15px; fill: none; stroke: #fff; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.inv-flow-card .fc-title { min-width: 0; flex: 1; }
.inv-flow-card b { font-size: 12.5px; font-weight: 550; display: block; }
.inv-flow-card small { font-size: 10.5px; color: rgba(255,255,255,.58); display: block; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.inv-flow-card .fc-status { margin-left: auto; padding: 2px 8px; border-radius: 999px; background: rgba(34,197,94,.18); color: #86efac; font-size: 10px; font-weight: 500; white-space: nowrap; }
.inv-flow-card .fc-status.off { background: rgba(255,255,255,.14); color: rgba(255,255,255,.68); }
.inv-flow-card p { margin: 11px 0 12px; font-size: 11.5px; line-height: 1.6; color: rgba(255,255,255,.72); }
.inv-flow-card .fc-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.inv-flow-card .inv-btn { background: #fff; border-color: #fff; color: var(--ink); height: 30px; font-size: 11.5px; }
.inv-flow-card .inv-btn:hover { background: #ecebe7; }
.inv-steps { display: grid; gap: 10px; margin-top: 2px; }
.inv-steps .step { display: flex; gap: 10px; align-items: flex-start; }
.inv-steps .n { width: 20px; height: 20px; border-radius: 50%; flex: none; background: var(--surface); color: var(--ink-3); display: grid; place-items: center; font-size: 10px; font-weight: 600; }
.inv-steps b { display: block; font-size: 11.5px; font-weight: 550; }
.inv-steps span:not(.n) { display: block; margin-top: 1px; font-size: 10.5px; color: var(--ink-5); line-height: 1.55; }
.inv-recon-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid var(--line-soft); }
.inv-recon-row:first-child { border-top: 0; padding-top: 2px; }
.inv-acct-glyph { width: 26px; height: 26px; border-radius: 50%; background: var(--surface); display: grid; place-items: center; font-size: 10px; font-weight: 600; color: var(--ink-3); flex: none; }
.inv-recon-row .nm { flex: 1; min-width: 0; }
.inv-recon-row .nm b { display: block; font-size: 11.5px; font-weight: 500; }
.inv-recon-row .nm small { display: block; font-size: 10px; color: var(--ink-5); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.inv-recon-row .amt { text-align: right; font-size: 11.5px; font-weight: 550; font-variant-numeric: tabular-nums; }
.ok-pill { padding: 2px 7px; border-radius: 999px; background: #eaf4ec; color: #267340; font-size: 10px; font-weight: 500; white-space: nowrap; }
.ok-pill.warn { background: #fbefe8; color: #a35432; }
.inv-recon-note { margin-top: 10px; padding: 10px 12px; border-radius: 12px; background: var(--surface); font-size: 10.5px; color: var(--ink-4); line-height: 1.55; }
.inv-snap-source { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--ink-4); white-space: nowrap; }
.inv-snap-source i { width: 5px; height: 5px; border-radius: 50%; background: #2231dd; display: block; }
.inv-snap-source.manual i { background: #c59a4a; }
.inv-count-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 6px; margin-left: 5px; border-radius: 999px; background: var(--surface-2); color: var(--ink-4); font-size: 10px; font-weight: 500; vertical-align: 1px; }

/* 产品详情弹窗 */
.inv-prod-modal { width: min(880px, 100%); }
.inv-prod-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.inv-prod-status { padding: 2px 8px; border-radius: 999px; background: #eaf4ec; color: #267340; font-size: 10px; font-weight: 500; white-space: nowrap; }
.inv-prod-status.closed { background: #f1f1f0; color: #6f6e68; }
.inv-prod-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-bottom: 12px; }
.inv-prod-stats > div { padding: 7px 9px; border-radius: 10px; background: #f7f7f6; min-width: 0; }
.inv-prod-stats span { display: block; font-size: 10.5px; color: #85847e; }
.inv-prod-stats b { display: inline-block; margin-top: 2px; font-size: 13px; font-weight: 550; font-variant-numeric: tabular-nums; white-space: nowrap; }
.inv-prod-stats small { display: inline-block; margin-left: 5px; font-size: 10.5px; color: #85847e; font-variant-numeric: tabular-nums; }
.inv-prod-section-head { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 6px; }
.inv-prod-section-head h4 { margin: 0; font-size: 12.5px; font-weight: 550; color: #17181a; }
.inv-prod-section-head p { margin: 2px 0 0; font-size: 10.5px; color: #85847e; }
.inv-prod-chart-meta { margin-left: auto; display: flex; align-items: center; gap: 14px; font-size: 10.5px; color: #6f6e68; white-space: nowrap; }
.inv-prod-chart-meta b { margin-left: 3px; font-weight: 550; color: #17181a; font-variant-numeric: tabular-nums; }
.inv-prod-chart-meta b.pos { color: #15803d; }
.inv-prod-chart-meta b.neg { color: #b8431c; }
.inv-prod-chart { border: 1px solid rgba(23,24,26,.055); border-radius: 12px; padding: 6px 8px 2px; }
.inv-prod-chart svg { display: block; width: 100%; height: auto; overflow: visible; }
.inv-prod-nochart { padding: 11px 13px; border-radius: 12px; background: #f7f7f6; color: #6f6e68; font-size: 11px; text-align: center; }
.inv-prod-trades-scroll { max-height: 238px; overflow: auto; border: 1px solid rgba(23,24,26,.055); border-radius: 12px; }
.inv-prod-trades-scroll table { width: 100%; border-collapse: collapse; }
.inv-prod-trades-scroll th { position: sticky; top: 0; z-index: 1; background: #fff; text-align: left; padding: 7px 10px; font-size: 10px; font-weight: 500; color: #85847e; white-space: nowrap; }
.inv-prod-trades-scroll th.r, .inv-prod-trades-scroll td.r { text-align: right; }
.inv-prod-trades-scroll td { padding: 6px 10px; border-top: 1px solid rgba(23,24,26,.055); font-size: 11px; vertical-align: middle; white-space: nowrap; }
.inv-prod-trades-scroll tbody tr:hover td { background: #fafaf9; }

/* 产品详情整页 */
.inv-detail-page { animation: invPanelIn .22s ease both; }
.inv-detail-top { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 9px; }
.inv-back-btn {
  height: 25px; padding: 0 9px 0 6px; border: 1px solid var(--edge); border-radius: 999px;
  background: #fff; color: var(--ink-3); font-size: 10.5px; font-weight: 500;
  display: inline-flex; align-items: center; gap: 2px; flex: none;
  transition: background .15s ease, border-color .15s ease;
}
.inv-back-btn:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.inv-back-btn svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.inv-detail-title { min-width: 0; flex: 1; }
.inv-detail-title h1 { margin: 0; font-size: 15px; font-weight: 500; letter-spacing: -.01em; line-height: 1.25; }
.inv-detail-title p { margin: 2px 0 0; font-size: 10px; color: var(--ink-5); }
.inv-detail-top .inv-detail-actions { margin-left: auto; display: flex; gap: 5px; flex: none; flex-wrap: wrap; justify-content: flex-end; }
.inv-prod-kpis { margin-bottom: 9px; }
.inv-anim-card { animation: invCardIn .38s cubic-bezier(.22,.8,.22,1) both; animation-delay: calc(var(--i, 0) * 45ms); }
@keyframes invCardIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.inv-grid.detail-main { grid-template-columns: minmax(0, 2fr) minmax(270px, 1fr); margin-bottom: 9px; align-items: stretch; }
.inv-detail-chart-panel { display: flex; flex-direction: column; }
.inv-detail-chart-panel .inv-detail-chart-wrap, .inv-detail-chart-panel .inv-prod-nochart, .inv-detail-chart-panel .inv-empty { flex: 1; }
.inv-detail-chart-wrap { display: flex; align-items: center; }
.inv-detail-chart-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 4px; font-size: 9.5px; color: var(--ink-4); }
.inv-detail-chart-meta b { margin-left: 2px; color: var(--ink); font-weight: 550; font-variant-numeric: tabular-nums; }
.inv-detail-chart-meta b.pos { color: var(--pos); }
.inv-detail-chart-meta b.neg { color: var(--neg); }
.inv-detail-chart-meta .inv-mcp-inline-error { max-width: 360px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--neg); }
.inv-detail-chart-wrap { position: relative; }
.inv-detail-chart-wrap svg { display: block; width: 100%; height: auto; overflow: visible; }
.inv-detail-side { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
.inv-detail-mini { padding: 11px 13px; flex: 1; }
.inv-detail-flow-wrap svg { display: block; width: 100%; height: auto; }
.inv-detail-flow-legend { display: flex; gap: 4px 10px; flex-wrap: wrap; margin-top: 3px; font-size: 9.5px; color: var(--ink-4); }
.inv-detail-flow-legend span { display: inline-flex; align-items: center; gap: 5px; }
.inv-detail-flow-legend b { color: var(--ink-2); font-weight: 550; font-variant-numeric: tabular-nums; }
.inv-detail-flow-legend .flow { width: 13px; height: 0; border-top: 2px solid; display: block; }
.inv-detail-flow-legend .flow.buy { border-color: #3d5afe; }
.inv-detail-flow-legend .flow.sell { border-color: #c2733f; }
.inv-detail-rows { display: grid; }
.inv-detail-rows > div { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 0; border-top: 1px solid var(--line-soft); font-size: 10px; }
.inv-detail-rows > div:first-child { border-top: 0; padding-top: 0; }
.inv-detail-rows span { color: var(--ink-5); }
.inv-detail-rows b { font-weight: 550; color: var(--ink-2); font-variant-numeric: tabular-nums; text-align: right; }
.inv-return-meter { margin-top: 7px; padding-top: 7px; border-top: 1px solid var(--line-soft); }
.meter-labels { display: flex; justify-content: space-between; font-size: 10px; color: var(--ink-5); margin-bottom: 4px; }
.meter-labels b { color: var(--ink-2); font-weight: 550; font-variant-numeric: tabular-nums; }
.meter-track { height: 5px; border-radius: 999px; background: var(--surface); overflow: hidden; }
.meter-fill { display: block; height: 100%; border-radius: 999px; background: var(--ink-3); transform-origin: left; animation: invMeterGrow .85s .25s cubic-bezier(.22,.8,.22,1) both; }
.meter-fill.pos { background: var(--pos); }
.meter-fill.neg { background: var(--neg); }
@keyframes invMeterGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.inv-detail-trades { margin-top: 0; }
.inv-detail-trades-more { display: flex; justify-content: center; padding: 8px 13px 10px; }
.inv-anim-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: invDraw 1.15s cubic-bezier(.22,.8,.22,1) forwards; }
.inv-anim-line.slow { animation-duration: 1.35s; animation-delay: .15s; }
@keyframes invDraw { to { stroke-dashoffset: 0; } }
.inv-anim-area { animation: invFadeIn .85s .32s ease both; }
@keyframes invFadeIn { from { opacity: 0; } to { opacity: 1; } }
.inv-anim-marker { animation: invPop .32s ease both; transform-box: fill-box; transform-origin: center; }
@keyframes invPop { from { opacity: 0; transform: scale(.2); } to { opacity: 1; transform: scale(1); } }
.inv-nochart.detail-nochart { padding: 36px 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; }
.inv-nochart.detail-nochart .inv-btn { height: 26px; font-size: 10.5px; }

/* 弹窗 */
.inv-modal-backdrop { position: fixed; inset: 0; z-index: 100; background: rgba(23,24,26,.32); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; padding: 24px; }
.inv-modal { width: min(720px, 100%); max-height: calc(100vh - 48px); background: #fff; border-radius: 24px; box-shadow: 0 24px 80px rgba(23,24,26,.24); display: flex; flex-direction: column; animation: invModalIn .18s ease both; color: #17181a; font-family: var(--font-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', sans-serif); font-size: 13px; }
@keyframes invModalIn { from { opacity: 0; transform: translateY(8px) scale(.99); } to { opacity: 1; transform: none; } }
.inv-modal-head { padding: 18px 22px 12px; display: flex; align-items: flex-start; gap: 12px; }
.inv-modal-head h3 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -.015em; }
.inv-modal-head p { margin: 4px 0 0; font-size: 11.5px; color: #85847e; }
.inv-modal-close { margin-left: auto; width: 28px; height: 28px; border: 0; border-radius: 50%; background: #f7f7f6; color: #6f6e68; display: grid; place-items: center; font-size: 15px; line-height: 1; }
.inv-modal-close:hover { background: #f1f1f0; color: #17181a; }
.inv-modal-body { padding: 4px 22px 16px; overflow-y: auto; }
.inv-modal-foot { padding: 14px 22px 18px; border-top: 1px solid rgba(23,24,26,.055); display: flex; align-items: center; gap: 10px; }
.inv-modal-foot .note { font-size: 11px; color: #85847e; line-height: 1.5; flex: 1; }
.inv-modal-foot .actions { display: flex; gap: 8px; }

.inv-sync-table { width: 100%; border-collapse: collapse; }
.inv-sync-table th { text-align: left; padding: 8px; font-size: 10.5px; color: #85847e; font-weight: 500; white-space: nowrap; }
.inv-sync-table th.r, .inv-sync-table td.r { text-align: right; }
.inv-sync-table td { padding: 9px 8px; border-top: 1px solid rgba(23,24,26,.055); font-size: 11.5px; vertical-align: middle; }
.inv-nav-input { width: 88px; height: 29px; padding: 0 8px; text-align: right; border: 1px solid rgba(23,24,26,.14); border-radius: 8px; background: #fff; font-variant-numeric: tabular-nums; font-size: 11.5px; outline: 0; }
.inv-nav-input:focus { border-color: #2231dd; box-shadow: 0 0 0 2px rgba(34,49,221,.12); }
.inv-sync-summary { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; margin-top: 12px; padding: 11px 13px; border-radius: 12px; background: #f7f7f6; font-size: 11.5px; color: #6f6e68; }
.inv-sync-summary b { font-weight: 600; color: #17181a; font-variant-numeric: tabular-nums; }
.inv-sync-summary b.pos { color: #15803d; }
.inv-sync-summary b.neg { color: #b8431c; }
.inv-sync-source-pick { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.inv-sync-source-pick select { height: 26px; border: 1px solid rgba(23,24,26,.14); border-radius: 8px; background: #fff; padding: 0 6px; font-size: 11px; }
.inv-sync-mcp { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 11px; margin: 2px 0 9px; border-radius: 12px; background: var(--surface); }
.inv-sync-mcp-info { display: flex; flex-direction: column; gap: 1px; min-width: 0; font-size: 11px; color: var(--ink-4); }
.inv-sync-mcp-info b { font-size: 11.5px; font-weight: 550; color: var(--ink-2); }
.inv-sync-mcp-info .mask { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10.5px; color: var(--ink-5); }
.inv-sync-mcp-actions { display: flex; gap: 6px; flex: none; }
.inv-sync-mcp-msg { margin: 0 0 8px; font-size: 11px; line-height: 1.5; color: var(--pos); overflow-wrap: anywhere; }
.inv-sync-mcp-msg.error { color: var(--neg); }

.inv-mcp-modal { width: min(600px, 100%); }
.inv-mcp-status { display: flex; align-items: center; gap: 9px; padding: 10px 12px; margin: 4px 0 12px; border-radius: 12px; background: #eef7f0; color: #267340; }
.inv-mcp-status.off { background: var(--surface); color: var(--ink-4); }
.inv-mcp-status > i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex: none; }
.inv-mcp-status > div { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.inv-mcp-status b { font-size: 11.5px; font-weight: 550; color: var(--ink); }
.inv-mcp-status span { font-size: 10.5px; color: var(--ink-4); overflow-wrap: anywhere; line-height: 1.45; }
.inv-mcp-hint { margin: 10px 0 0; font-size: 10.5px; color: var(--ink-5); line-height: 1.6; }
.inv-mcp-hint code { padding: 1px 4px; border-radius: 4px; background: var(--surface); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9.5px; color: var(--ink-3); }
.inv-mcp-message { margin: 10px 0 0; padding: 8px 10px; border-radius: 9px; background: var(--surface); font-size: 11px; line-height: 1.5; color: var(--ink-3); overflow-wrap: anywhere; }
.inv-mcp-message.error { background: #fdf1ec; color: var(--neg); }

.inv-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 6px; }
.inv-form-grid .field { display: grid; gap: 5px; }
.inv-form-grid .field.full { grid-column: 1 / -1; }
.inv-form-grid .field label { font-size: 11px; color: #6f6e68; }
.inv-form-grid .field input, .inv-form-grid .field select { height: 34px; padding: 0 10px; border: 1px solid rgba(23,24,26,.14); border-radius: 10px; background: #fff; font-size: 12px; outline: 0; }
.inv-form-grid .field input:focus, .inv-form-grid .field select:focus { border-color: #2231dd; }
.inv-form-grid .field input[readonly] { background: #f7f7f6; color: #5c5b56; }
.inv-trade-type-seg { margin-top: 2px; flex-wrap: wrap; }

.inv-toast {
  position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 120;
  padding: 10px 16px; border-radius: 999px; background: #17181a; color: #fff; font-size: 12px;
  box-shadow: 0 10px 30px rgba(23,24,26,.22); white-space: nowrap; animation: invToastIn .18s ease both;
}
@keyframes invToastIn { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); } }

@media (max-width: 1080px) {
  .inv-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .inv-grid.primary, .inv-grid.secondary, .inv-snap-grid, .inv-grid.detail-main { grid-template-columns: 1fr; }
}
@media (max-width: 760px) {
  .inv-kpi-grid { grid-template-columns: 1fr; }
  .inv-form-grid { grid-template-columns: 1fr; }
  .inv-sync-stamp { display: none; }
  .inv-detail-inner { grid-template-columns: 1fr; }
  .inv-prod-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
