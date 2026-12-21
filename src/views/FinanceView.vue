<template>
  <div class="finance-root">
    <div class="app">
      <aside class="sidebar">
        <nav class="side-dock" id="side-dock" aria-label="导航">
          <button class="gdock-item" data-view="overview" data-active="true" aria-label="总览" aria-current="page">
            <span class="gdock-glyph"><svg viewBox="0 0 24 24"><path d="M4 10.5 12 4l8 6.5V20H4v-9.5Z"/><path d="M9.5 20v-6h5v6"/></svg></span>
            <span class="gdock-dot" data-on="true"></span>
          </button>
          <button class="gdock-item" data-view="ledger" aria-label="流水">
            <span class="gdock-glyph"><svg viewBox="0 0 24 24"><path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg></span>
            <span class="gdock-dot"></span>
          </button>
          <button class="gdock-item" data-view="accounts" aria-label="账户">
            <span class="gdock-glyph"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/></svg></span>
            <span class="gdock-dot"></span>
          </button>
          <button class="gdock-item" data-view="investment" aria-label="投资">
            <span class="gdock-glyph"><svg viewBox="0 0 24 24"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M7 15l4-4 3 2 5-6"/><path d="M15 7h4v4"/></svg></span>
            <span class="gdock-dot"></span>
          </button>
          <button class="gdock-item" data-view="fixed" aria-label="固定资产">
            <span class="gdock-glyph"><svg viewBox="0 0 24 24"><path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/><path d="M7 11h.01M17 11h.01"/></svg></span>
            <span class="gdock-dot"></span>
          </button>
          <button class="gdock-item" data-view="categories" aria-label="分类">
            <span class="gdock-glyph"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/></svg></span>
            <span class="gdock-dot"></span>
          </button>
          <span class="gdock-tip" id="dock-tip" aria-hidden="true"><span id="dock-tip-text">总览</span></span>
        </nav>
      </aside>

      <main class="main">
        <header class="topbar">
          <div class="crumb">
            <span id="crumb-view">总览</span><i>/</i><span id="crumb-month">2026 年 12 月</span>
          </div>
          <div class="top-actions">
            <div class="month-pill">
              <button type="button" id="month-prev" aria-label="上个月">‹</button>
              <b id="month-label">2026 年 12 月</b>
              <button type="button" id="month-next" aria-label="下个月">›</button>
            </div>

            <div class="sek" id="seek" data-off="true" data-open="false" data-press="false" data-busy="false" data-filled="false" style="--w:40px;--p:0;--say:0;--lx:0px;--ly:0px">
              <div class="sek-skin">
                <svg class="sek-lens" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.6" cy="7.6" r="5.4"/><path d="M11.6 11.6 15.4 15.4"/></svg>
                <input class="sek-field" id="search-input" type="text" placeholder="搜索全时段流水…" aria-label="搜索全时段流水" title="搜索全部流水，支持多个关键词（用空格分隔）" tabindex="-1" autocomplete="off" spellcheck="false">
                <button class="sek-clear" id="search-clear" type="button" aria-label="清除搜索" title="清除搜索">×</button>
                <button class="sek-hit" type="button" aria-label="打开搜索"></button>
              </div>
            </div>

            <button class="icon-btn" id="privacy-btn" title="隐私模式：隐藏账户总金额" aria-pressed="false" aria-label="切换隐私模式">
              <svg id="eye-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>


            <div class="crt-stage" id="create-widget">
              <div class="crt-blobs" aria-hidden="true"><div class="crt-body" id="crt-body"></div></div>
              <button class="crt-pill" id="create-btn" type="button" aria-expanded="false">
                <span class="crt-glyph" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>
                <span class="crt-say" id="crt-say"><span>记一笔</span></span>
              </button>
              <div class="crt-panel">
                <ul class="crt-menu">
                  <li class="crt-item"><button type="button" data-create="expense"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>记支出</button></li>
                  <li class="crt-item"><button type="button" data-create="income"><svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>记收入</button></li>
                  <li class="crt-item"><button type="button" data-create="transfer"><svg viewBox="0 0 24 24"><path d="M4 8h15l-4-4M20 16H5l4 4"/></svg>转账</button></li>
                  <li class="crt-item"><button type="button" data-create="account"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/></svg>新建账户</button></li>
                </ul>
              </div>
            </div>
          </div>
        </header>

        <!-- 总览 -->
        <section class="view on" id="view-overview">
          <div class="pull-goo" id="pull-goo" aria-hidden="true">
            <span class="drop"></span><span class="drop"></span><span class="drop"></span>
            <span class="drop"></span><span class="drop"></span><span class="drop"></span>
          </div>
          <div class="pull-sheet" id="pull-sheet">
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-head">
                <span>账户总资产</span>
              </div>
              <div class="kpi-value" id="total-assets">¥ —</div>
              <div class="kpi-hint" id="asset-hint">—</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-head"><span id="ov-exp-label">本月支出</span><span class="kpi-sub" id="ov-exp-count">—</span></div>
              <div class="kpi-value" id="ov-exp">—</div>
              <div class="kpi-hint">不含转账 · 已剔除投资调整</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-head"><span id="ov-inc-label">本月收入</span></div>
              <div class="kpi-value" id="ov-inc">—</div>
              <div class="kpi-hint">含非常规收入（他行汇入）</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-head"><span id="ov-net-label">本月结余</span></div>
              <div class="kpi-value" id="ov-net">—</div>
              <div class="kpi-hint" id="ov-net-hint">—</div>
            </div>
          </div>

          <div class="overview-grid top-grid">
            <div class="card spending-card flip-card" id="spending-card" data-side="front">
            <div class="spending-flip" id="spending-flip" data-side="front">
            <div class="spending-lift">
            <div class="spending-face spending-face-front">
            <div class="card-head">
            <div>
            <h3 id="ov-ring-title">本月支出</h3>
            <p class="card-sub" id="ov-ring-sub">按分类 · 2026 年 12 月</p>
            </div>
            <div class="spending-head-actions">
            <button class="text-btn detail-btn" data-goto="ledger">明细</button>
            <button type="button" class="summary-flip-btn" id="spending-flip-btn" title="翻转到年度支出" aria-label="翻转支出卡片">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/></svg>
            </button>
            </div>
            </div>
            <div class="spending-body">
            <div class="ring-wrap" id="ring-wrap"></div>
            <div class="ring-legend" id="ring-legend"></div>
            </div>
            <div class="summary-shade" aria-hidden="true"></div>
            </div>
            <div class="spending-face spending-face-back">
            <div class="card-head">
            <div>
            <h3>年度支出</h3>
            <p class="card-sub" id="ov-ring-year-sub">2026 年 · 按分类</p>
            </div>
            <div class="spending-head-actions">
            <button type="button" class="summary-flip-btn summary-flip-btn-back" id="spending-flip-btn-back" title="翻回本月支出" aria-label="翻回本月支出卡片">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/></svg>
            </button>
            </div>
            </div>
            <div class="spending-body">
            <div class="ring-wrap" id="ring-wrap-year"></div>
            <div class="ring-legend" id="ring-legend-year"></div>
            </div>
            <div class="summary-shade" aria-hidden="true"></div>
            </div>
            </div>
            </div>
            </div>

            <div class="stb-card" id="stb-card">
            <div class="stb" id="stb" aria-label="收支节奏">
            <div class="stb-head">
            <div class="stb-titles">
            <h3 class="stb-title" title="柱高按对数刻度平衡显示 · 点击色块查看当天流水">收支节奏</h3>
            </div>
            <div class="stb-head-actions">
            <div class="stb-seg-ctl" id="stb-ctl" data-stb-ctl data-mode="Day" role="tablist" aria-label="时间粒度">
            <span class="stb-thumb" aria-hidden="true"></span>
            <button class="stb-tab" type="button" role="tab" data-stbmode="Day" data-on>日</button>
            <button class="stb-tab" type="button" role="tab" data-stbmode="Week">周</button>
            </div>
            </div>
            </div>
            <div class="stb-duo">
            <div class="stb-mini" id="stb-expense-mini" data-stb-kind="expense">
            <div class="stb-mini-head">
            <span class="stb-mini-label">支出</span>
            <span class="stb-mini-fig"><span class="stb-num" data-stb-num></span><span class="stb-mini-unit">元</span></span>
            </div>
            <div class="stb-mini-plot" data-stb-plot></div>
            </div>
            <div class="stb-mini" id="stb-income-mini" data-stb-kind="income">
            <div class="stb-mini-head">
            <span class="stb-mini-label">收入</span>
            <span class="stb-mini-fig"><span class="stb-num" data-stb-num></span><span class="stb-mini-unit">元</span></span>
            </div>
            <div class="stb-mini-plot" data-stb-plot></div>
            </div>
            </div>
            <div class="stb-axis"><span data-stb-axis-a></span><span data-stb-axis-b></span></div>
            </div>
            </div>

            <div class="card spending-card income-card flip-card" id="income-card" data-side="front">
            <div class="spending-flip" id="income-flip" data-side="front">
            <div class="spending-lift">
            <div class="spending-face spending-face-front">
            <div class="card-head">
            <div>
            <h3 id="ov-income-ring-title">本月收入</h3>
            <p class="card-sub" id="ov-income-ring-sub">按分类 · 2026 年 12 月</p>
            </div>
            <div class="spending-head-actions">
            <button class="text-btn detail-btn" data-goto="ledger">明细</button>
            <button type="button" class="summary-flip-btn" id="income-flip-btn" title="翻转到年度收入" aria-label="翻转收入卡片">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/></svg>
            </button>
            </div>
            </div>
            <div class="spending-body">
            <div class="ring-wrap" id="income-ring-wrap"></div>
            <div class="ring-legend" id="income-ring-legend"></div>
            </div>
            <div class="summary-shade" aria-hidden="true"></div>
            </div>
            <div class="spending-face spending-face-back">
            <div class="card-head">
            <div>
            <h3>年度收入</h3>
            <p class="card-sub" id="ov-income-ring-year-sub">2026 年 · 按分类</p>
            </div>
            <div class="spending-head-actions">
            <button type="button" class="summary-flip-btn summary-flip-btn-back" id="income-flip-btn-back" title="翻回本月收入" aria-label="翻回本月收入卡片">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/></svg>
            </button>
            </div>
            </div>
            <div class="spending-body">
            <div class="ring-wrap" id="income-ring-wrap-year"></div>
            <div class="ring-legend" id="income-ring-legend-year"></div>
            </div>
            <div class="summary-shade" aria-hidden="true"></div>
            </div>
            </div>
            </div>
            </div>
          </div>

          <div class="overview-grid bottom-grid">
            <div class="card summary-card flip-card" id="summary-card" data-side="front">
            <div class="summary-flip" id="summary-flip" data-side="front">
            <div class="summary-lift" id="summary-lift">
            <div class="summary-face summary-front">
            <div class="card-head summary-head">
            <div class="summary-title-area">
            <div class="summary-title-row">
            <h3>年度汇总</h3>
            <div class="summary-year-nav" id="summary-year-nav" aria-label="汇总年份">
            <button type="button" id="summary-year-prev" aria-label="上一年">‹</button>
            <b id="summary-year-label">2026</b>
            <button type="button" id="summary-year-next" aria-label="下一年">›</button>
            </div>
            </div>
            <p class="card-sub summary-sub" id="summary-sub">2026 年 1 月 – 12 月 · 按月汇总</p>
            </div>
            <div class="summary-head-actions">
            <div class="seg summary-range" id="summary-range" role="tablist" aria-label="汇总时间范围">
            <span class="seg-thumb" aria-hidden="true"></span>
            <button type="button" class="on" data-range="ytd" title="今年到现在">今年</button>
            <button type="button" data-range="3m" title="过去三个月">3 个月</button>
            <button type="button" data-range="6m" title="过去 6 个月">6 个月</button>
            </div>
            <button type="button" class="summary-flip-btn" id="summary-flip-btn" title="翻转到年度结余" aria-label="翻转年度汇总卡片">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/></svg>
            </button>
            </div>
            </div>
            <div class="summary-body">
            <div class="summary-meter">
            <div class="summary-meter-top"><span>结余率</span><b id="summary-meter-val">0%</b></div>
            <div class="summary-meter-track"><i id="summary-meter-bar"></i></div>
            <div class="summary-meter-foot"><span id="summary-meter-range">—</span><span id="summary-meter-count">共 0 笔</span></div>
            </div>
            <div class="summary-table-wrap" id="summary-table-wrap"></div>
            <div class="summary-total" id="summary-total"></div>
            </div>
            <div class="summary-shade" aria-hidden="true"></div>
            </div>

            <div class="summary-face summary-back">
            <div class="bal" id="bal-card" data-phase="idle" style="--at:0px;--grow:8px;--p:0;--rpm:2400ms">
            <div class="bal-goo" id="bal-goo" aria-hidden="true">
            <span class="bal-drop"></span><span class="bal-drop"></span><span class="bal-drop"></span>
            <span class="bal-drop"></span><span class="bal-drop"></span><span class="bal-drop"></span>
            </div>
            <div class="bal-scroll" id="bal-scroll" tabindex="0" role="group" aria-label="年度结余。按回车刷新。">
            <div class="bal-sheet">
            <div class="bal-top">
            <span class="bal-title">年度结余</span>
            <button type="button" class="summary-flip-btn summary-flip-btn-back" id="summary-flip-btn-back" title="翻回年度汇总" aria-label="翻回年度汇总">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/></svg>
            </button>
            </div>
            <p class="bal-sum"><span class="bal-cur">¥</span><span id="bal-whole">0</span><span class="bal-dec" id="bal-cents">.00</span></p>
            <p class="bal-move" id="bal-move" data-up="true"><span id="bal-change">+0.00</span><span class="bal-when" id="bal-when">今年以来</span></p>
            <div class="bal-legend" id="bal-legend">
            <span class="bal-leg inc"><i></i>收入 <b id="bal-inc-total">¥0.00</b></span>
            <span class="bal-leg exp"><i></i>支出 <b id="bal-exp-total">¥0.00</b></span>
            </div>
            <span class="bal-plot" id="bal-plot">
            <svg class="bal-line" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
            <path class="bal-area bal-area-pos" id="bal-area-pos" d=""></path>
            <path class="bal-area bal-area-neg" id="bal-area-neg" d=""></path>
            <path class="bal-curve bal-curve-inc" id="bal-curve-inc" d=""></path>
            <path class="bal-curve bal-curve-exp" id="bal-curve-exp" d=""></path>
            </svg>
            <i class="bal-guide" id="bal-guide"></i>
            <i class="bal-tip bal-tip-inc" id="bal-tip-inc"></i>
            <i class="bal-tip bal-tip-exp" id="bal-tip-exp"></i>
            </span>
            <div class="bal-win" id="bal-win" role="group" aria-label="时间窗口" style="--win:2;--win-n:3">
            <span class="bal-win-pill" aria-hidden="true"></span>
            <button type="button" class="bal-win-btn" data-balwin="3m">3 个月</button>
            <button type="button" class="bal-win-btn" data-balwin="6m">6 个月</button>
            <button type="button" class="bal-win-btn" data-balwin="ytd" data-on>今年</button>
            </div>
            </div>
            </div>
            </div>
            <div class="summary-shade" aria-hidden="true"></div>
            </div>
            </div>
            </div>
            </div>

            <div class="card recent-card">
            <div class="card-head">
            <div>
            <h3>最近流水</h3>
            <p class="card-sub" id="ov-recent-sub">共 17 笔 · 数据截至 12 月 17 日</p>
            </div>
            <button class="text-btn" data-goto="ledger">全部流水 →</button>
            </div>
            <div class="recent-list" id="overview-recent"></div>
            </div>

            <div class="card accounts-card">
            <div class="card-head">
            <div>
            <h3>账户</h3>
            <p class="card-sub" id="ov-acct-sub">6 个资产账户 · 1 个负债</p>
            </div>
            <div class="accounts-head-actions">
            <button class="text-btn" id="open-account-top">＋ 新建</button>
            <button class="text-btn" data-goto="accounts">管理</button>
            </div>
            </div>
            <div class="mini-acct-list" id="overview-accounts"></div>
            <div class="card-foot">
            <span>本月净变动 <b id="ov-net-change">+42,452.09</b></span>
            <button class="text-btn" data-goto="accounts">全部账户 →</button>
            </div>
            </div>
          </div>
          </div>
        </section>

        <!-- 流水 -->
        <section class="view" id="view-ledger">
          <div class="panel">
            <div class="panel-toolbar ledger-toolbar">
              <div class="type-tabs" id="type-tabs">
                <span class="seg-thumb" aria-hidden="true"></span>
                <button class="on" data-type="all">全部</button>
                <button data-type="expense">支出</button>
                <button data-type="income">收入</button>
                <button data-type="transfer">转账</button>
              </div>
              <div class="seg ledger-range" id="ledger-range" role="tablist" aria-label="流水时间范围">
                <span class="seg-thumb" aria-hidden="true"></span>
                <button type="button" class="on" data-lrange="month" role="tab" aria-selected="true">月度</button>
                <button type="button" data-lrange="6m" role="tab" title="过去 6 个月，按月组织，每月显示前 50 笔">6 个月</button>
                <button type="button" data-lrange="12m" role="tab" title="过去 12 个月，按月组织，每月显示前 50 笔">12 个月</button>
              </div>
              <div class="ledger-filters">
                <select class="select" id="filter-account" aria-label="按账户筛选"></select>
                <select class="select" id="filter-category" aria-label="按分类筛选"></select>
              </div>
              <span id="active-filter-tags"></span>
              <button class="btn sm subtle clear" id="clear-filters" hidden>清除筛选</button>
              <div class="toolbar-right">
                <div class="month-sum">支出 <b class="neg" id="sum-exp">0.00</b></div>
                <div class="month-sum">收入 <b class="pos" id="sum-inc">0.00</b></div>
                <div class="month-sum">结余 <b id="sum-net">+0.00</b></div>
              </div>
            </div>
            <div id="ledger-wrap"></div>
          </div>
        </section>

        <!-- 账户 -->
        <section class="view" id="view-accounts">
          <div class="view-head">
            <h2>账户</h2>
            <p>管理银行、支付平台、投资、现金与信用卡</p>
            <div class="right">
              <button class="btn primary sm" id="open-account">＋ 新建账户</button>
            </div>
          </div>
          <div class="acct-summary" id="acct-summary"></div>
          <div class="panel" id="accounts-panel"></div>
        </section>

        <!-- 投资（独立台账） -->
        <section class="view" id="view-investment">
          <FinanceInvestment />
        </section>

        <!-- 固定资产与贷款（独立台账） -->
        <section class="view" id="view-fixed">
          <FinanceFixedAssets />
        </section>

        <!-- 分类 -->
        <section class="view" id="view-categories">
          <div class="view-head cat-view-head">
            <div class="cat-view-title">
              <h2>分类</h2>
              <p>管理分类名称、图标与颜色，或查看各类别的月度 / 年度统计</p>
            </div>
            <div class="seg cat-subtabs" id="cat-subtabs" role="tablist" aria-label="分类页面">
              <span class="seg-thumb" aria-hidden="true"></span>
              <button type="button" class="on" data-catsub="manage" role="tab">分类管理</button>
              <button type="button" data-catsub="stats" role="tab">分类统计</button>
            </div>
          </div>
          <div id="cat-sub-manage">
            <div class="cat-cols" id="cat-cols"></div>
          </div>
          <div id="cat-sub-detail" class="catdetail" hidden></div>
          <div id="cat-sub-stats" class="catstats" hidden>
            <div class="catstats-toolbar">
              <div class="seg catstats-seg" id="catstats-mode" role="tablist" aria-label="统计周期">
                <span class="seg-thumb" aria-hidden="true"></span>
                <button type="button" class="on" data-catstatmode="month">月度</button>
                <button type="button" data-catstatmode="year">年度</button>
              </div>
              <div class="seg catstats-seg" id="catstats-kind" role="tablist" aria-label="收支类型">
                <span class="seg-thumb" aria-hidden="true"></span>
                <button type="button" class="on" data-catstatkind="expense">支出</button>
                <button type="button" data-catstatkind="income">收入</button>
              </div>
              <div class="catstats-period">
                <button type="button" id="catstats-prev" aria-label="上一个周期">‹</button>
                <b id="catstats-period-label">2026 年 12 月</b>
                <button type="button" id="catstats-next" aria-label="下一个周期">›</button>
              </div>
            </div>
            <div class="catstats-cards" id="catstats-cards"></div>
            <div class="panel catstats-panel">
              <div class="catstats-head">
                <div>
                  <h3 id="catstats-title">支出分类统计</h3>
                  <p id="catstats-sub">按分类汇总</p>
                </div>
                <span class="catstats-head-meta" id="catstats-meta"></span>
              </div>
              <div class="catstats-list" id="catstats-list"></div>
            </div>
          </div>
        </section>
      </main>
    </div>

    <!-- ══════════ 记一笔 / 编辑流水 ══════════ -->
    <div class="overlay" id="modal-quick" aria-hidden="true">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="quick-title">
        <div class="m-head">
          <h3 id="quick-title">记一笔</h3>
          <span class="sub" id="quick-sub">手动记录会写入 [src:manual:…] 标记</span>
          <button class="close" data-close aria-label="关闭">×</button>
        </div>
        <div class="m-body">
          <div class="seg" id="quick-type">
            <span class="seg-thumb" aria-hidden="true"></span>
            <button class="on" data-qtype="expense">支出</button>
            <button data-qtype="income">收入</button>
            <button data-qtype="transfer">转账</button>
          </div>
          <div class="q-amount">
            <span>¥</span>
            <input id="quick-amount" type="text" inputmode="decimal" placeholder="0.00" aria-label="金额">
          </div>
          <div class="q-grid">
            <div class="field" id="field-date">
              <label for="quick-date">日期</label>
              <input id="quick-date" type="date" value="2026-12-17">
            </div>
            <div class="field" id="field-account">
              <label for="quick-account" id="label-account">账户</label>
              <select id="quick-account"></select>
            </div>
            <div class="field" id="field-to-account" hidden>
              <label for="quick-to-account">转入账户</label>
              <select id="quick-to-account"></select>
            </div>
            <div class="field full" id="field-category">
              <label>分类</label>
              <div class="chip-row" id="quick-categories"></div>
            </div>
            <div class="field full">
              <div class="lbi" data-lbi data-label="说明">
                <div class="lbi-box">
                  <svg class="lbi-ring" aria-hidden="true"></svg>
                  <label class="lbi-label" for="quick-desc"></label>
                  <input id="quick-desc" class="lbi-field" type="text" autocomplete="off" spellcheck="false">
                </div>
              </div>
            </div>
            <div class="field full">
              <div class="lbi" data-lbi data-label="备注（可选）">
                <div class="lbi-box">
                  <svg class="lbi-ring" aria-hidden="true"></svg>
                  <label class="lbi-label" for="quick-note"></label>
                  <input id="quick-note" class="lbi-field" type="text" autocomplete="off" spellcheck="false">
                </div>
              </div>
            </div>
          </div>
          <div class="form-hint">「转账」不计入收支统计，只在两个账户之间移动余额。</div>
        </div>
        <div class="m-foot">
          <span class="left" id="quick-marker"></span>
          <button class="btn" data-close>取消</button>
          <button class="btn primary" id="quick-save">保存这笔</button>
        </div>
      </div>
    </div>

    <!-- ══════════ 新建账户 ══════════ -->
    <div class="overlay" id="modal-account" aria-hidden="true">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="acct-title">
        <div class="m-head">
          <h3 id="acct-title">新建账户</h3>
          <span class="sub" id="acct-sub">资产账户会计入总资产，信用卡计入总负债</span>
          <button class="close" data-close aria-label="关闭">×</button>
        </div>
        <div class="m-body">
          <div class="q-grid">
            <div class="field full">
              <div class="lbi" data-lbi data-label="账户名称">
                <div class="lbi-box">
                  <svg class="lbi-ring" aria-hidden="true"></svg>
                  <label class="lbi-label" for="acct-name"></label>
                  <input id="acct-name" class="lbi-field" type="text" autocomplete="off">
                </div>
              </div>
            </div>
            <div class="field">
              <label for="acct-type">账户类型</label>
              <select id="acct-type">
                <option value="bank">储蓄卡 / 银行账户</option>
                <option value="payment">支付平台</option>
                <option value="invest">投资账户</option>
                <option value="cash">现金</option>
                <option value="credit">信用卡（负债）</option>
                <option value="other">其他</option>
              </select>
            </div>
            <div class="field">
              <label for="acct-balance">当前余额</label>
              <input id="acct-balance" type="text" inputmode="decimal" placeholder="0.00">
            </div>
            <div class="field full">
              <div class="lbi" data-lbi data-label="备注（可选）">
                <div class="lbi-box">
                  <svg class="lbi-ring" aria-hidden="true"></svg>
                  <label class="lbi-label" for="acct-note"></label>
                  <input id="acct-note" class="lbi-field" type="text" autocomplete="off">
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="m-foot">
          <div class="acct-edit-foot-left">
            <button class="btn acct-edit-docs-btn" type="button" id="acct-edit-docs" hidden>历史明细 <i id="acct-edit-docs-count">0</i></button>
            <button class="btn acct-edit-delete-btn" type="button" id="acct-edit-delete" hidden>删除账户</button>
          </div>
          <button class="btn" data-close>取消</button>
          <button class="btn primary" id="acct-save">创建账户</button>
        </div>
      </div>
    </div>

    <!-- ══════════ 新建 / 编辑分类 ══════════ -->
    <div class="overlay" id="modal-category" aria-hidden="true">
      <div class="modal" style="max-width: 460px" role="dialog" aria-modal="true" aria-labelledby="cat-title">
        <div class="m-head">
          <h3 id="cat-title">编辑分类</h3>
          <button class="close" data-close aria-label="关闭">×</button>
        </div>
        <div class="m-body">
          <div class="field">
            <div class="lbi" data-lbi data-label="分类名称">
              <div class="lbi-box">
                <svg class="lbi-ring" aria-hidden="true"></svg>
                <label class="lbi-label" for="cat-name"></label>
                <input id="cat-name" class="lbi-field" type="text" autocomplete="off">
              </div>
            </div>
          </div>
          <div class="field" style="margin-top: 12px">
            <label>分类颜色</label>
            <div class="cat-color-row">
              <div class="cat-color-swatches" id="cat-color-swatches" role="listbox" aria-label="选择分类颜色"></div>
              <label class="cat-color-custom">
                <input type="color" id="cat-color-input" aria-label="自定义分类颜色">
                <span>自定义</span>
              </label>
            </div>
          </div>
          <div class="field" style="margin-top: 12px">
            <label>分类图标</label>
            <div class="cat-icon-grid" id="cat-icon-grid" role="listbox" aria-label="选择分类图标"></div>
          </div>
        </div>
        <div class="m-foot">
          <button class="btn" data-close>取消</button>
          <button class="btn primary" id="cat-save">保存分类</button>
        </div>
      </div>
    </div>

    <!-- ══════════ 账户历史明细 ══════════ -->
    <div class="overlay" id="modal-account-docs" aria-hidden="true">
      <div class="modal acct-docs-modal" role="dialog" aria-modal="true" aria-labelledby="acct-docs-title">
        <div class="m-head">
          <h3 id="acct-docs-title">历史明细</h3>
          <span class="sub" id="acct-docs-sub">上传和管理该账户的历史明细文件</span>
          <button class="close" data-close aria-label="关闭">×</button>
        </div>
        <div class="m-body acct-docs-body">
          <div class="acct-docs-drop" id="acct-docs-drop" role="button" tabindex="0" aria-label="上传历史明细文件">
            <span class="acct-docs-drop-ic" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 15.5V4.8"/><path d="m7.8 9 4.2-4.2L16.2 9"/><path d="M5 15.5v2.4A2.1 2.1 0 0 0 7.1 20h9.8a2.1 2.1 0 0 0 2.1-2.1v-2.4"/></svg>
            </span>
            <span class="acct-docs-drop-copy">
              <b>拖拽历史明细文件到这里，或点击选择</b>
              <small>账单、流水导出等 · 支持 PDF / Excel / CSV / OFX / 图片 · 单文件 ≤ 50MB</small>
            </span>
            <span class="acct-docs-busy" id="acct-docs-busy" hidden>上传中…</span>
          </div>
          <div class="acct-docs-list" id="acct-docs-list"></div>
        </div>
        <div class="m-foot acct-docs-foot">
          <span class="left" id="acct-docs-sum"></span>
          <button class="btn" data-close>关闭</button>
        </div>
      </div>
    </div>

    <div class="toast-wrap" id="toast-wrap"></div>
  </div>
</template>

<script setup>
import { onActivated, onMounted, onBeforeUnmount } from 'vue'
import FinanceInvestment from '../components/FinanceInvestment.vue'
import FinanceFixedAssets from '../components/FinanceFixedAssets.vue'

defineOptions({ name: 'FinanceView' })
let disposeFinanceEvents = null
onActivated(() => {
  window.requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
})

onMounted(async () => {
const sfx = () => {};
let financeChangedTimer = 0;
let ledgerAnimKey = '';

  /* ══════════════ 颜色 ══════════════ */
  const CAT_COLORS = {
    '餐饮': '#ff9f0a', '购物': '#c168f5', '交通': '#ff7a1a', '住房': '#ffbe1a',
    '旅游': '#3d7bff', '娱乐': '#34c3d6', '医疗': '#34c759', '通讯': '#9a9a96',
    '教育': '#4f46e5', '办公': '#8b8bf0', '人情': '#ff8fb3', '其他': '#d0d0cc',
    '订阅': '#14b8a6', '投资': '#7c3aed', '个人护理': '#ec4899', '转账': '#64748b',
    '余额校准': '#ca8a04', '资产折旧': '#e5484d',
    '工资收入': '#15803d', '利息收入': '#15803d', '投资收入': '#15803d',
    '退款收入': '#15803d', '其他收入': '#15803d', '兼职收入': '#15803d'
  };
  const CAT_TEXT_COLORS = {
    '餐饮': '#b45309', '购物': '#7c3aed', '交通': '#c2410c', '住房': '#a16207',
    '旅游': '#1d4ed8', '娱乐': '#0e7490', '医疗': '#15803d', '通讯': '#57534e',
    '教育': '#2563eb', '办公': '#4f46e5', '人情': '#be185d', '其他': '#6b7280',
    '订阅': '#0f766e', '投资': '#7c3aed', '个人护理': '#be185d', '转账': '#475569',
    '余额校准': '#92400e', '资产折旧': '#9a3412',
    '工资收入': '#15803d', '利息收入': '#15803d', '投资收入': '#15803d',
    '退款收入': '#15803d', '其他收入': '#15803d', '兼职收入': '#15803d'
  };
  const CATEGORY_ICONS = {
    'utensils': '<svg viewBox="0 0 24 24"><path d="M5 3v7a2 2 0 0 0 2 2V3M7 12v9M17 3c-1.6 1-2.5 2.6-2.5 4.5S15.4 10 17 10v11"/></svg>',
    'bag': '<svg viewBox="0 0 24 24"><path d="M6 7h12l1 13H5L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    'car': '<svg viewBox="0 0 24 24"><path d="M5 16V9l2-4h10l2 4v7"/><path d="M5 12h14M7 16v3M17 16v3"/><circle cx="8" cy="16" r="1"/><circle cx="16" cy="16" r="1"/></svg>',
    'home': '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/></svg>',
    'music': '<svg viewBox="0 0 24 24"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>',
    'plane': '<svg viewBox="0 0 24 24"><path d="M3 14l18-7-4 12-5-4-4 4 1-5-6 0Z"/></svg>',
    'graduation': '<svg viewBox="0 0 24 24"><path d="M3 9l9-4 9 4-9 4-9-4Z"/><path d="M7 11v5c0 1.5 2.2 3 5 3s5-1.5 5-3v-5"/></svg>',
    'medical': '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    'phone': '<svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg>',
    'repeat': '<svg viewBox="0 0 24 24"><path d="M4 11a6 6 0 0 1 10-4l2 2"/><path d="M16 4v5h-5"/><path d="M20 13a6 6 0 0 1-10 4l-2-2"/><path d="M8 20v-5h5"/></svg>',
    'trend-up': '<svg viewBox="0 0 24 24"><path d="M4 17l5-5 4 3 7-8"/><path d="M15 7h5v5"/></svg>',
    'gift': '<svg viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8v12M4 12h16M12 8c-2-4-6-2-4 0M12 8c2-4 6-2 4 0"/></svg>',
    'briefcase': '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="12" rx="2"/><path d="M9 7V5h6v2M3 12h18"/></svg>',
    'sparkles': '<svg viewBox="0 0 24 24"><path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6L12 4Z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/></svg>',
    'dots': '<svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/></svg>',
    'transfer': '<svg viewBox="0 0 24 24"><path d="M4 8h15"/><path d="M15 4l4 4-4 4"/><path d="M20 16H5"/><path d="M9 12l-4 4 4 4"/></svg>',
    'scale': '<svg viewBox="0 0 24 24"><path d="M12 4v16"/><path d="M6 20h12"/><path d="M5 8h14"/><path d="M5 8l-2.5 5a3 3 0 0 0 5 0L5 8Z"/><path d="M19 8l-2.5 5a3 3 0 0 0 5 0L19 8Z"/></svg>',
    'trend-down': '<svg viewBox="0 0 24 24"><path d="M4 7l5 5 4-3 7 8"/><path d="M15 17h5v-5"/></svg>',
    'wallet': '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1"/></svg>',
    'coins': '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg>',
    'clock': '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
    'plus-circle': '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/></svg>',
    'transfer-in': '<svg viewBox="0 0 24 24"><path d="M4 7h10a4 4 0 0 1 4 4v6"/><path d="M14 13l4 4 4-4"/><path d="M4 17h6"/></svg>',
    'heart': '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.3-7-9.3A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 7 2.7C19 15.7 12 20 12 20Z"/></svg>',
    'refresh': '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>',
    'percent': '<svg viewBox="0 0 24 24"><path d="M6 18L18 6"/><circle cx="7.5" cy="7.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/></svg>',
    'refund': '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    'tag': '<svg viewBox="0 0 24 24"><path d="M3.5 11.2V4.5h6.7l9.8 9.8-6.7 6.7-9.8-9.8Z"/><circle cx="7.6" cy="7.6" r="1.1"/></svg>',
    'star': '<svg viewBox="0 0 24 24"><path d="M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8L12 4Z"/></svg>',
    'shield': '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z"/></svg>',
    'book': '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/></svg>',
    'leaf': '<svg viewBox="0 0 24 24"><path d="M5 19c0-8 5-13 14-14 1 9-4 14-12 14"/><path d="M5 19l7-7"/></svg>'
  };
  const DEFAULT_CATEGORY_ICONS = {
    expense: {
      '餐饮': 'utensils', '购物': 'bag', '交通': 'car', '住房': 'home', '娱乐': 'music',
      '旅游': 'plane', '教育': 'graduation', '医疗': 'medical', '通讯': 'phone', '订阅': 'repeat',
      '投资': 'trend-up', '人情': 'gift', '办公': 'briefcase', '个人护理': 'sparkles', '其他': 'dots',
      '转账': 'transfer', '余额校准': 'scale', '资产折旧': 'trend-down'
    },
    income: {
      '工资收入': 'wallet', '投资收入': 'coins', '兼职收入': 'clock', '其他收入': 'plus-circle',
      '转账': 'transfer-in', '人情': 'heart', '余额校准': 'refresh', '利息收入': 'percent', '退款收入': 'refund'
    }
  };
  const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS);
  const categoryIconKey = (kind, name) =>
    ((state.categoryIcons && state.categoryIcons[kind] && state.categoryIcons[kind][name]) ||
      (DEFAULT_CATEGORY_ICONS[kind] && DEFAULT_CATEGORY_ICONS[kind][name]) ||
      (kind === 'income' ? 'wallet' : 'tag'));
  const iconSvgByKey = key => CATEGORY_ICONS[key] || CATEGORY_ICONS.tag;
  const categoryIconSvg = (kind, name) => iconSvgByKey(categoryIconKey(kind, name));
  const ACCOUNT_TYPES = {
    bank:    { label: '储蓄卡', color: '#4f6ef7' },
    payment: { label: '支付平台', color: '#2b9bf4' },
    invest:  { label: '投资', color: '#b56df2' },
    fixed:   { label: '固定资产', color: '#3b8a7a' },
    loan:    { label: '贷款', color: '#c2410c' },
    cash:    { label: '现金', color: '#f0b429' },
    credit:  { label: '信用卡', color: '#f08a4b' },
    other:   { label: '其他', color: '#8b8f96' }
  };
  const RING_COLORS = {
    '餐饮': '#ff9f0a', '购物': '#c168f5', '交通': '#ff7a1a', '住房': '#ffbe1a',
    '旅游': '#3d7bff', '娱乐': '#34c3d6', '医疗': '#34c759', '通讯': '#9a9a96',
    '教育': '#4f46e5', '办公': '#8b8bf0', '人情': '#ff8fb3', '其他': '#d0d0cc',
    '订阅': '#14b8a6', '投资': '#7c3aed', '个人护理': '#ec4899', '转账': '#64748b',
    '余额校准': '#ca8a04', '资产折旧': '#e5484d'
  };
  const CATEGORY_COLOR_PALETTE = [
    '#ff9f0a', '#ff7a1a', '#ffbe1a', '#c168f5', '#7c3aed', '#3d7bff',
    '#34c3d6', '#14b8a6', '#34c759', '#8b8bf0', '#ff8fb3', '#ec4899',
    '#ca8a04', '#e5484d', '#9a9a96', '#d0d0cc', '#84cc16', '#06b6d4'
  ];
  const categoryColor = (name, kind = 'expense') => {
    const stored = state.categoryColors?.[kind]?.[name];
    if (stored) return stored;
    const known = RING_COLORS[name] || (kind === 'expense' ? CAT_COLORS[name] : '');
    if (known) return known;
    const text = String(name || '未分类');
    if (!name || text === '未分类') return '#b9b9b5';
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    return CATEGORY_COLOR_PALETTE[hash % CATEGORY_COLOR_PALETTE.length];
  };
  const categoryTextColor = (name, kind = 'expense') => {
    const color = categoryColor(name, kind);
    return `color-mix(in srgb, ${color} 72%, #17181a)`;
  };
  const SWATCHES = ['#0d99ff', '#3d7bff', '#6366f1', '#c168f5', '#34c759', '#ffbe1a', '#ff7a1a', '#17181a'];

  /* ══════════════ 数据 ══════════════ */
  const PRIVACY_KEY = 'bm-finance-privacy';
  const readPrivacy = () => { try { return localStorage.getItem(PRIVACY_KEY) === '1'; } catch { return false; } };
  const savePrivacy = value => { try { localStorage.setItem(PRIVACY_KEY, value ? '1' : '0'); } catch { /* noop */ } };
  const _now = new Date();
  const TODAY = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, '0')}-${String(_now.getDate()).padStart(2, '0')}`;
  const TODAY_MONTH = TODAY.slice(0, 7);
  const state = {
    privacy: readPrivacy(),
    month: TODAY_MONTH,
    summaryYear: TODAY_MONTH.slice(0, 4),
    range: 'ytd',
    view: 'overview',
    ledgerRange: 'month',
    txType: 'all',
    filterAccount: 'all',
    filterCategory: 'all',
    dateFrom: '',
    dateTo: '',
    search: '',
    accounts: [],
    categories: { expense: [], income: [] },
    categoryIcons: { expense: {}, income: {} },
    categoryColors: { expense: {}, income: {} },
    categorySub: 'manage',
    catStatsMode: 'month',
    catStatsKind: 'expense',
    catStatsMonth: TODAY_MONTH,
    catStatsYear: TODAY_MONTH.slice(0, 4),
    catDetail: null,
    transactions: [],
    accountDocuments: [],
    accountDocsAccountId: null,
    accountDocsEditingId: null,
    accountDocsBusy: false,
    yearStartAssets: 0
  };
  let searchDebounceTimer = 0;

  function setSearchInputValue(value, syncState = false) {
    const input = $('#search-input');
    const root = $('#seek');
    const next = value == null ? '' : String(value);
    if (input && input.value !== next) input.value = next;
    if (root) root.dataset.filled = next.trim() ? 'true' : 'false';
    if (syncState) state.search = next;
  }

  function clearSearch({ close = false, render = true } = {}) {
    clearTimeout(searchDebounceTimer);
    state.search = '';
    setSearchInputValue('');
    if (close) window.__closeSeek?.();
    if (render) {
      renderFilterChips();
      renderLedger({ animate: false });
    }
  }

  /* ══════════════ 工具 ══════════════ */
  const $ = sel => document.querySelector(sel);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const money = n => Number(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const signed = n => (n < 0 ? '−' : '+') + money(Math.abs(n));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const masked = txt => state.privacy ? '****' : txt;
  const toast = msg => {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('#toast-wrap').appendChild(el);
    setTimeout(() => el.remove(), 2400);
  };
  const cleanIpcError = err => String(err?.message || err || '操作失败').replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');
  const monthKey = date => String(date || '').slice(0, 7);
  const monthLabel = key => {
    const [y, m] = String(key || TODAY_MONTH).split('-');
    return `${y} 年 ${Number(m)} 月`;
  };
  const monthShort = key => `${Number(String(key || TODAY_MONTH).split('-')[1])} 月`;
  const shiftMonth = (key, delta) => {
    const [y, m] = String(key).split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  const currentSummaryYear = () => TODAY_MONTH.slice(0, 4);
  const getSummaryYear = () => String(state.summaryYear || currentSummaryYear());
  const availableSummaryYears = () => {
    const years = new Set();
    for (const t of state.transactions) {
      const key = monthKey(t.date);
      if (/^\d{4}-\d{2}$/.test(key)) years.add(key.slice(0, 4));
    }
    years.add(currentSummaryYear());
    years.add(getSummaryYear());
    return [...years].sort();
  };
  const inMonth = (t, key = state.month) => monthKey(t.date) === key;
  const monthPrefix = () => state.month === TODAY_MONTH ? '本月' : monthShort(state.month);
  const weekday = dateStr => {
    const d = new Date(dateStr + 'T00:00:00');
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
  };
  const accountById = id => state.accounts.find(a => a.id === id);
  const applyTxEffect = (tx, sign) => {
    const from = accountById(tx.accountId);
    if (from) {
      const delta = tx.type === 'expense' ? -tx.amount : tx.amount;
      from.balance += sign * delta;
      from.monthChange += sign * delta;
    }
    if (tx.type === 'transfer') {
      const to = accountById(tx.toAccountId);
      if (to) {
        to.balance += sign * tx.amount;
        to.monthChange += sign * tx.amount;
      }
    }
  };
  async function refreshFromDb() {
    if (!window.electronAPI?.getFinanceData) return;
    const data = await window.electronAPI.getFinanceData();
    state.accounts = (data.accounts || []).map(a => ({
      id: String(a.id), name: a.name, type: a.type, glyph: a.glyph || String(a.name || '').slice(0, 1),
      balance: Number(a.balance) || 0, note: a.note || '', monthChange: Number(a.monthChange) || 0,
      docCount: Number(a.documentCount) || 0
    }));
    state.accountDocuments = (data.accountDocuments || []).map(d => ({
      id: Number(d.id),
      accountId: String(d.account_id),
      accountName: d.account_name || '',
      filename: d.filename || '',
      originalFilename: d.original_filename || '未命名文件',
      fileSize: Number(d.file_size) || 0,
      mimeType: d.mime_type || 'application/octet-stream',
      note: d.note || '',
      createdAt: d.created_at || ''
    }));
    state.categories = {
      expense: [...((data.categories && data.categories.expense) || [])],
      income: [...((data.categories && data.categories.income) || [])]
    };
    state.categoryIcons = {
      expense: { ...((data.categoryIcons && data.categoryIcons.expense) || {}) },
      income: { ...((data.categoryIcons && data.categoryIcons.income) || {}) }
    };
    state.categoryColors = {
      expense: { ...((data.categoryColors && data.categoryColors.expense) || {}) },
      income: { ...((data.categoryColors && data.categoryColors.income) || {}) }
    };
    const accountTypeById = new Map(state.accounts.map(a => [a.id, a.type]));
    // 投资独立台账：历史投资相关流水不进入财务流水与收支统计
    const isInvestmentRelated = t => {
      if (t.category === '投资' || t.category === '投资收入') return true;
      if (accountTypeById.get(String(t.accountId)) === 'invest') return true;
      if (t.toAccountId != null && accountTypeById.get(String(t.toAccountId)) === 'invest') return true;
      return false;
    };
    // 固定资产折旧/重估、购置互转、贷款本金转账属于账面调整，不进入日常流水与消费统计；贷款利息仍保留为支出
    const isFixedBookAdjustment = t => {
      if (t.category === '资产折旧') return true;
      const fixedTypes = ['fixed', 'loan'];
      if (fixedTypes.includes(accountTypeById.get(String(t.accountId)))) return true;
      if (t.toAccountId != null && fixedTypes.includes(accountTypeById.get(String(t.toAccountId)))) return true;
      return false;
    };
    state.transactions = (data.transactions || []).filter(t => !isInvestmentRelated(t) && !isFixedBookAdjustment(t)).map(t => ({
      id: Number(t.id), date: t.date, time: t.time || '', desc: t.desc || '', note: t.note || '',
      type: t.type, amount: Number(t.amount) || 0, category: t.category || '',
      accountId: String(t.accountId), toAccountId: t.toAccountId == null ? null : String(t.toAccountId),
      src: t.src || ''
    }));
    state.yearStartAssets = Number(data.yearStartAssets) || 0;
  }

  const REDUCE_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Bencho 的 frame-based spring（见 seek/useSpring）：tune 0..100 → k/d */
  function animateTune(from, to, tune, onUpdate, onDone) {
    if (REDUCE_MOTION) { onUpdate(to); if (onDone) onDone(); return () => {}; }
    let cur = from, vel = 0, raf = 0, prev = 0, cancelled = false;
    const k = 0.08 + (tune / 100) * 0.16;
    const d = 0.62 + (tune / 100) * 0.2;
    const tick = t => {
      if (cancelled) return;
      const dt = prev ? Math.min(2.5, Math.max(0, (t - prev) / 16.67)) : 1;
      prev = t;
      vel += (to - cur) * k * dt;
      vel *= Math.pow(d, dt);
      cur += vel * dt;
      if (Math.abs(to - cur) < 0.02 && Math.abs(vel) < 0.02) {
        onUpdate(to); raf = 0; if (onDone) onDone(); return;
      }
      onUpdate(cur);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelled = true; if (raf) cancelAnimationFrame(raf); };
  }

  /* 通用 css spring：用于 Stacked bars 的 ring/tooltip 与 liq-create 形变 */
  function createSpringValue(initial, cfg, onUpdate) {
    const stiffness = cfg.stiffness ?? 380, damping = cfg.damping ?? 34, mass = cfg.mass ?? 1;
    let value = initial, velocity = 0, target = initial, raf = 0, last = 0;
    const step = ts => {
      if (!last) last = ts;
      const elapsed = Math.min(64, ts - last) / 1000; last = ts;
      const steps = Math.max(1, Math.ceil(elapsed / (1 / 120)));
      const h = elapsed / steps;
      for (let i = 0; i < steps; i++) {
        const a = (-stiffness * (value - target) - damping * velocity) / mass;
        velocity += a * h; value += velocity * h;
      }
      if (Math.abs(value - target) < 0.08 && Math.abs(velocity) < 0.8) {
        value = target; velocity = 0; raf = 0; onUpdate(value, true); return;
      }
      onUpdate(value, false);
      raf = requestAnimationFrame(step);
    };
    return {
      current: () => value,
      set(to, instant = false) {
        target = to;
        if (instant || REDUCE_MOTION) { value = to; velocity = 0; if (raf) { cancelAnimationFrame(raf); raf = 0; } onUpdate(value, true); return; }
        if (!raf) { last = 0; raf = requestAnimationFrame(step); }
      }
    };
  }

  /* 数字顺滑过渡：easeOutQuart，避免弹簧过冲把金额短暂显示成错误值 */
  const springStates = new WeakMap();
  const blurFilter = px => px > 0.05 ? `blur(${px.toFixed(2)}px)` : '';
  function cancelSpring(el) {
    const st = el && springStates.get(el);
    if (st && st.raf) cancelAnimationFrame(st.raf);
    if (st) { st.raf = 0; st.last = 0; }
    if (el && el.style) el.style.filter = '';
  }
  function springSet(el, target, format) {
    if (!el) return;
    if (REDUCE_MOTION) { el.textContent = format(target); return; }
    let st = springStates.get(el);
    if (!st) { st = { value: 0, raf: 0, last: 0 }; springStates.set(el, st); }
    if (st.raf) cancelAnimationFrame(st.raf);
    st.raf = 0;
    const from = st.value;
    const eps = Math.max(0.004, Math.abs(target) * 0.00001);
    if (Math.abs(target - from) < eps) { st.value = target; el.textContent = format(target); el.style.filter = ''; return; }
    const duration = 720;
    const startTs = performance.now();
    const tick = now => {
      const t = Math.min(1, Math.max(0, (now - startTs) / duration));
      const ease = 1 - Math.pow(1 - t, 4);
      st.value = from + (target - from) * ease;
      if (t >= 1) { st.value = target; st.raf = 0; el.textContent = format(target); el.style.filter = ''; return; }
      el.textContent = format(st.value);
      const blur = Math.pow(1 - t, 1.45) * 3.64;
      el.style.filter = blurFilter(blur);
      st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
  }

  function updateNavGlider() {
    const glider = $('#nav-glider');
    const active = $('#side-nav .side-btn.on');
    if (!glider || !active) return;
    glider.style.height = active.offsetHeight + 'px';
    glider.style.transform = `translateY(${active.offsetTop}px)`;
  }
  function updateSegThumb(container) {
    if (!container) return;
    const thumb = container.querySelector('.seg-thumb');
    const active = container.querySelector('button.on');
    if (!thumb || !active) return;
    thumb.style.width = active.offsetWidth + 'px';
    thumb.style.transform = `translateX(${active.offsetLeft}px)`;
  }

  const acctGlyph = a => `<span class="g">${esc(a.glyph)}</span>`;

  const assetAccounts = () => state.accounts.filter(a => a.type !== 'credit' && a.type !== 'loan');
  const liabilityAccounts = () => state.accounts.filter(a => a.type === 'credit' || a.type === 'loan');
  const totalAssets = () => assetAccounts().reduce((s, a) => s + (Number(a.balance) || 0), 0)
    + liabilityAccounts().reduce((s, a) => s + Math.max(0, Number(a.balance) || 0), 0);
  const totalLiab = () => Math.abs(liabilityAccounts().reduce((s, a) => s + Math.min(0, Number(a.balance) || 0), 0));

  /* ══════════════ 渲染：总览与侧栏 ══════════════ */
  function renderMonthUI() {
    const label = monthLabel(state.month);
    const crumbMonth = $('#crumb-month'); if (crumbMonth) crumbMonth.textContent = label;
    const monthEl = $('#month-label'); if (monthEl) monthEl.textContent = label;
    const prefix = monthPrefix();
    const expLbl = $('#ov-exp-label'); if (expLbl) expLbl.textContent = `${prefix}支出`;
    const incLbl = $('#ov-inc-label'); if (incLbl) incLbl.textContent = `${prefix}收入`;
    const netLbl = $('#ov-net-label'); if (netLbl) netLbl.textContent = `${prefix}结余`;
    const ringTitle = $('#ov-ring-title'); if (ringTitle) ringTitle.textContent = `${prefix}支出`;
    const ringSub = $('#ov-ring-sub'); if (ringSub) ringSub.textContent = `按分类 · ${label}`;
    const ringYearSub = $('#ov-ring-year-sub'); if (ringYearSub) ringYearSub.textContent = `${getSummaryYear()} 年 · 按分类`;
    const incRingTitle = $('#ov-income-ring-title'); if (incRingTitle) incRingTitle.textContent = `${prefix}收入`;
    const incRingSub = $('#ov-income-ring-sub'); if (incRingSub) incRingSub.textContent = `按分类 · ${label}`;
    const incRingYearSub = $('#ov-income-ring-year-sub'); if (incRingYearSub) incRingYearSub.textContent = `${getSummaryYear()} 年 · 按分类`;
  }

  function renderSummary() {
    const ta = totalAssets(), tl = totalLiab(), tn = ta - tl;
    const setTxt = (sel, val) => { const el = $(sel); if (el) el.textContent = val; };
    const totalEl = $('#total-assets');
    if (totalEl) {
      totalEl.classList.toggle('masked', state.privacy);
      if (state.privacy) { cancelSpring(totalEl); totalEl.textContent = '¥ ****'; }
      else springSet(totalEl, ta, v => '¥ ' + money(v));
    }
    setTxt('#total-net', state.privacy ? '****' : '¥ ' + money(tn));
    setTxt('#total-liab', state.privacy ? '****' : '¥ ' + money(tl));
    const pbtn = $('#privacy-btn');
    if (pbtn) {
      pbtn.classList.toggle('on', state.privacy);
      pbtn.setAttribute('aria-pressed', String(state.privacy));
      pbtn.title = state.privacy ? '点击显示账户总金额' : '隐私模式：隐藏账户总金额';
    }
    const eye = $('#eye-icon');
    if (eye) eye.innerHTML = state.privacy
      ? '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.7 9.7 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17.6 18.2 0 0 1-3.2 4"/><path d="M6.4 7.4C3.7 9.2 2 12 2 12s3.6 6.5 10 6.5c1.2 0 2.3-.2 3.3-.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'
      : '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
    setTxt('#nav-tx-count', state.transactions.length);
    setTxt('#nav-acct-count', state.accounts.length);
    setTxt('#nav-cat-count', state.categories.expense.length + state.categories.income.length);
    const monthTx = state.transactions.filter(t => inMonth(t));
    const hint = $('#asset-hint');
    if (hint) {
      const currentAssets = totalAssets();
      const startAssets = Number(state.yearStartAssets) || 0;
      let yoyHtml = '较年初 <b>—</b>';
      if (startAssets > 0) {
        const pct = ((currentAssets - startAssets) / startAssets) * 100;
        const up = pct >= 0;
        const label = `${up ? '+' : '−'}${Math.abs(pct).toFixed(1)}%`;
        yoyHtml = `较年初 <b${up ? '' : ' style="color:var(--neg)"'}>${label}</b>`;
      }
      hint.innerHTML = `${yoyHtml} · ${assetAccounts().length} 个资产账户 · ${monthPrefix()}已记 ${monthTx.length} 笔`;
    }

    const exp = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const inc = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const net = inc - exp;
    const expCount = monthTx.filter(t => t.type === 'expense').length;
    const expEl = $('#ov-exp'), incEl = $('#ov-inc'), netEl2 = $('#ov-net'), netHint = $('#ov-net-hint');
    springSet(expEl, exp, v => money(v));
    springSet(incEl, inc, v => money(v));
    springSet(netEl2, net, v => (v >= 0 ? '+' : '−') + money(Math.abs(v)));
    if (netEl2) netEl2.className = 'kpi-value ' + (net >= 0 ? 'pos' : 'neg');
    if (netHint) {
      if (state.privacy) { cancelSpring(netHint); netHint.textContent = '净资产 ****'; }
      else springSet(netHint, tn, v => '净资产 ¥ ' + money(v));
    }
    setTxt('#ov-exp-count', `${expCount} 笔`);
    setTxt('#side-exp', '−' + money(exp));
    setTxt('#side-inc', '+' + money(inc));
    setTxt('#side-net', (net >= 0 ? '+' : '−') + money(Math.abs(net)));
    const change = state.accounts.reduce((s, a) => s + a.monthChange, 0);
    setTxt('#ov-net-change', masked((change >= 0 ? '+' : '−') + money(Math.abs(change))));
    const sub = $('#ov-recent-sub');
    if (sub) {
      const latest = monthTx.reduce((m, t) => (t.date > m ? t.date : m), '');
      sub.textContent = monthTx.length
        ? `共 ${monthTx.length} 笔 · 数据截至 ${Number(latest.slice(5, 7))} 月 ${Number(latest.slice(8, 10))} 日`
        : '共 0 笔 · 该月暂无流水';
    }
    const acctSub = $('#ov-acct-sub'); if (acctSub) acctSub.textContent = `${assetAccounts().length} 个资产账户 · ${liabilityAccounts().length} 个负债`;
  }

  function renderOverviewAccounts() {
    const wrap = $('#overview-accounts');
    if (!wrap) return;
    const ordered = assetAccounts().sort((a, b) => b.balance - a.balance).slice(0, 4);
    wrap.innerHTML = ordered.map(a => {
      const isCredit = a.type === 'credit';
      const bal = state.privacy ? '****' : (isCredit && a.balance < 0 ? '−' : '') + money(Math.abs(a.balance));
      const deltaTxt = masked(signed(a.monthChange));
      const up = a.monthChange >= 0;
      return `
        <button class="ov-account" data-ov-acct="${a.id}">
          <span class="avatar">${esc(a.glyph)}</span>
          <span class="ov-acct-main">
            <b>${esc(a.name)}</b>
            <small>${esc(a.note || '')}${a.note ? ' · ' : ''}${isCredit ? '负债' : ACCOUNT_TYPES[a.type].label}</small>
          </span>
          <span class="ov-acct-right">
            <span class="status-pill ${up ? 'up' : 'down'}">本月 ${deltaTxt}</span>
            <b class="ov-acct-bal">${bal}</b>
          </span>
        </button>`;
    }).join('');
    wrap.querySelectorAll('[data-ov-acct]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.ovAcct;
        const clicked = accountById(id);
        if (clicked && (clicked.type === 'fixed' || clicked.type === 'loan' || clicked.type === 'invest')) {
          setView(clicked.type === 'invest' ? 'investment' : 'fixed');
          renderAll();
          return;
        }
        state.filterAccount = state.filterAccount === id ? 'all' : id;
        state.filterCategory = 'all';
        state.dateFrom = ''; state.dateTo = '';
        state.txType = 'all';
        state.ledgerRange = 'month';
        clearSearch({ render: false, close: true });
        $$('#type-tabs button').forEach(b => b.classList.toggle('on', b.dataset.type === 'all'));
        setView('ledger');
        renderAll();
      });
    });
  }

  function ringData(mode = 'month', kind = 'expense') {
    const yearPrefix = mode === 'year' ? getSummaryYear() : String(state.month || TODAY_MONTH).slice(0, 4);
    const type = kind === 'income' ? 'income' : 'expense';
    const rows = state.transactions.filter(t => t.type === type && (mode === 'year' ? String(t.date || '').startsWith(yearPrefix) : inMonth(t)));
    const total = rows.reduce((s, t) => s + t.amount, 0);
    if (!total) return { total: 0, entries: [], count: rows.length };
    const map = new Map();
    rows.forEach(t => {
      const entry = map.get(t.category) || { name: t.category, amount: 0, count: 0 };
      entry.amount += t.amount; entry.count += 1;
      map.set(t.category, entry);
    });
    let entries = [...map.values()].sort((a, b) => b.amount - a.amount);
    if (entries.length > 6) {
      // 保留前 5 个非「其他」分类；剩余分类与真实「其他」合并成唯一的「其他」桶，避免出现两个「其他」
      const named = entries.filter(e => e.name !== '其他');
      const existingOther = entries.find(e => e.name === '其他');
      const tail = [...named.slice(5), ...(existingOther ? [existingOther] : [])];
      const head = named.slice(0, 5);
      const other = { name: '其他', amount: tail.reduce((s, e) => s + e.amount, 0), count: tail.reduce((s, e) => s + e.count, 0) };
      if (other.amount > 0) head.push(other);
      entries = head.sort((a, b) => b.amount - a.amount);
    }
    return { total, entries, count: rows.length };
  }

  function ringIconSvg(kind, name) {
    const raw = iconSvgByKey(categoryIconKey(kind, name));
    return raw.replace('<svg ', '<svg class="fpr-icon" x="-10" y="-10" width="20" height="20" ');
  }

  function rollDigits(el, text, animate) {
    if (!el) return;
    const prev = el.dataset.text || '';
    el.dataset.text = text;
    const chars = [...text];
    if (!animate || REDUCE_MOTION) {
      el.innerHTML = chars.map(ch => `<span class="fpr-wheel"><span class="fpr-digit">${esc(ch)}</span></span>`).join('');
      return;
    }
    const prevChars = [...prev];
    const changedAll = prev.length !== text.length;
    el.innerHTML = chars.map((ch, i) => {
      const changed = changedAll || prevChars[i] !== ch;
      return `<span class="fpr-wheel"><span class="fpr-digit${changed ? ' roll-in' : ''}" style="--d:${i}">${esc(ch)}</span></span>`;
    }).join('');
  }

  function swapLabel(el, text) {
    if (!el || el.textContent === text) return;
    el.textContent = text;
    if (REDUCE_MOTION) return;
    el.classList.remove('swap');
    void el.offsetWidth;
    el.classList.add('swap');
  }

  let ringMeasureCtx = null;
  function measureRingText(text, fontSize) {
    if (!ringMeasureCtx) ringMeasureCtx = document.createElement('canvas').getContext('2d');
    ringMeasureCtx.font = `500 ${fontSize}px Inter, -apple-system, sans-serif`;
    return ringMeasureCtx.measureText(text).width;
  }

  function colorLuminance(input) {
    let raw = String(input || '').trim();
    let r = 128, g = 128, b = 128;
    if (/^#([0-9a-f]{3})$/i.test(raw)) {
      const [, h] = raw.match(/^#([0-9a-f]{3})$/i);
      r = parseInt(h[0] + h[0], 16); g = parseInt(h[1] + h[1], 16); b = parseInt(h[2] + h[2], 16);
    } else if (/^#([0-9a-f]{6})$/i.test(raw)) {
      const h = raw.slice(1);
      r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
    } else {
      const m = raw.match(/^rgba?\(([^)]+)\)$/i);
      if (m) {
        const parts = m[1].split(',').map(v => parseFloat(v));
        if (parts.length >= 3) { r = parts[0]; g = parts[1]; b = parts[2]; }
      }
    }
    const lin = v => {
      const c = Math.min(255, Math.max(0, Number(v) || 0)) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function ringTextColor(bgColor) {
    const bgL = colorLuminance(bgColor);
    const candidates = [
      { color: '#17181a', lum: colorLuminance('#17181a') },
      { color: '#ffffff', lum: 1 },
      { color: '#5c5b56', lum: colorLuminance('#5c5b56') }
    ];
    let best = candidates[0];
    let bestRatio = -1;
    for (const item of candidates) {
      const ratio = (Math.max(bgL, item.lum) + 0.05) / (Math.min(bgL, item.lum) + 0.05);
      if (ratio > bestRatio) { bestRatio = ratio; best = item; }
    }
    return best.color;
  }

  function renderRingInto(wrap, legend, mode = 'month', kind = 'expense') {
    if (!wrap || !legend) return;
    const type = kind === 'income' ? 'income' : 'expense';
    const kindLabel = type === 'income' ? '收入' : '支出';
    const { total, entries, count } = ringData(mode, type);
    const year = getSummaryYear();
    const baseLabel = mode === 'year' ? `${year} 年${kindLabel}` : `${monthPrefix()}${kindLabel}`;
    if (!entries.length) {
      wrap.innerHTML = `<div class="ring-empty">${mode === 'year' ? `${year} 年还没有${kindLabel}记录` : `${monthPrefix()}还没有${kindLabel}记录`}</div>`;
      legend.innerHTML = '';
      return;
    }
    const R = 102, SW = 38, SIZE = 268, C = 134;
    const GAP_ANGLE = 44 / R;
    const totalShare = entries.reduce((s, e) => s + e.amount, 0) || total;
    const shares = entries.map(e => e.amount / totalShare);
    const n = entries.length;
    const S = Math.PI * 2 - n * GAP_ANGLE;
    let baseSweeps = shares.map(sh => Math.max(0.015, sh * S));
    const sumBase = baseSweeps.reduce((a, b) => a + b, 0);
    baseSweeps = baseSweeps.map(v => v * S / sumBase);
    const NUM_FONT = 14;
    const numTexts = entries.map(e => '¥' + Math.round(e.amount).toLocaleString('zh-CN'));
    const numWidths = numTexts.map(t => measureRingText(t, NUM_FONT));
    const minLens = numWidths.map(w => Math.max((w / 2 + 13) / 0.8, (w / 2 - 17) > 0 ? 20 * (w / 2 - 17) : 0) + 1);

    function sweepsFor(hoverIdx, factor = 1.3) {
      let sweeps = baseSweeps.slice();
      if (hoverIdx !== null && hoverIdx >= 0 && hoverIdx < n) {
        const baseHot = baseSweeps[hoverIdx];
        const hot = Math.min(S * 0.92, baseHot * factor);
        const rest = Math.max(0.001, S - hot);
        const otherSum = S - baseHot || 1;
        sweeps = baseSweeps.map((b, i) => i === hoverIdx ? hot : Math.max(0.012, b / otherSum * rest));
        const sum = sweeps.reduce((a, b) => a + b, 0);
        sweeps = sweeps.map(v => v * S / sum);
      }
      return sweeps;
    }

    function anglesFromSweeps(sweeps) {
      const out = [];
      let cursor = -Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const a0 = cursor + GAP_ANGLE / 2;
        const a1 = a0 + sweeps[i];
        out.push({ a0, a1 });
        cursor += sweeps[i] + GAP_ANGLE;
      }
      return out;
    }

    const shortAmt = i => '¥' + Math.round(entries[i].amount).toLocaleString('zh-CN');
    let partsHtml = '';
    entries.forEach((e, i) => {
      const color = categoryColor(e.name, type);
      const glyph = ringTextColor(color);
      partsHtml += `
        <g class="fpr-part" data-ring-part="${i}" style="--c:${color};--glyph:${glyph};--k:${i};--thick:${SW}px">
          <path class="fpr-arc" pathLength="1" d=""></path>
          <g class="fpr-ic" data-ring-ic="${i}">${ringIconSvg(type, e.name)}</g>
          <g class="fpr-num-g" data-ring-num="${i}"><text class="fpr-num" x="0" y="4" text-anchor="middle">${shortAmt(i)}</text></g>
        </g>`;
    });
    wrap.innerHTML = `
      <svg class="ring-svg" viewBox="-${C} -${C} ${SIZE} ${SIZE}" role="img" aria-label="${esc(baseLabel)}分类环形图">
        ${partsHtml}
      </svg>
      <div class="fpr-mid">
        <span class="fpr-mid-label">${esc(baseLabel)}</span>
        <span class="fpr-mid-num"><span class="fpr-roll" data-text=""></span></span>
        <span class="fpr-mid-unit">共 ${count} 笔</span>
      </div>`;
    legend.innerHTML = entries.map((e, i) => {
      const share = e.amount / totalShare;
      return `<div class="ring-row" data-ring-row="${i}">
        <span class="nm" style="color:${categoryTextColor(e.name, type)}">${esc(e.name)}</span>
        <span class="amt">¥${money(e.amount)}</span>
        <span class="pct">${(share * 100).toFixed(share < .1 ? 1 : 0)}%</span>
      </div>`;
    }).join('');

    const centerLabel = wrap.querySelector('.fpr-mid-label');
    const centerRoll = wrap.querySelector('.fpr-roll');
    const centerSub = wrap.querySelector('.fpr-mid-unit');
    const setCenter = (label, amountText, sub, animate = true) => {
      if (!centerLabel || !centerRoll || !centerSub) return;
      swapLabel(centerLabel, label);
      rollDigits(centerRoll, amountText, animate);
      swapLabel(centerSub, sub);
    };
    const parts = [...wrap.querySelectorAll('.fpr-part')];
    const rows = [...legend.querySelectorAll('.ring-row')];
    const paths = parts.map(p => p.querySelector('.fpr-arc'));
    const icons = parts.map(p => p.querySelector('.fpr-ic'));
    const nums = parts.map(p => p.querySelector('.fpr-num-g'));

    function applyAngles(angles) {
      for (let i = 0; i < n; i++) {
        const { a0, a1 } = angles[i];
        const sweep = Math.max(0.001, a1 - a0);
        const x0 = R * Math.cos(a0), y0 = R * Math.sin(a0);
        const x1 = R * Math.cos(a1), y1 = R * Math.sin(a1);
        const large = sweep > Math.PI ? 1 : 0;
        paths[i].setAttribute('d', `M${x0.toFixed(2)},${y0.toFixed(2)}A${R},${R} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`);
        const arcLen = sweep * R;
        const showNum = arcLen >= minLens[i];
        const iconA = showNum ? a0 + sweep * 0.95 : (a0 + a1) / 2;
        const numA = a0 + sweep * 0.05;
        const ix = R * Math.cos(iconA), iy = R * Math.sin(iconA);
        const nx = R * Math.cos(numA), ny = R * Math.sin(numA);
        icons[i].setAttribute('transform', `translate(${ix.toFixed(2)},${iy.toFixed(2)})`);
        // 数字沿环的切线方向旋转，并保持文字大致朝上可读，避免横向溢出弧带
        let numDeg = (numA + Math.PI / 2) * 180 / Math.PI;
        numDeg = ((numDeg + 180) % 360 + 360) % 360 - 180;
        if (numDeg > 90) numDeg -= 180;
        else if (numDeg < -90) numDeg += 180;
        nums[i].setAttribute('transform', `translate(${nx.toFixed(2)},${ny.toFixed(2)}) rotate(${numDeg.toFixed(2)})`);
        nums[i].style.opacity = showNum ? '1' : '0';
      }
    }

    let currentSweeps = baseSweeps.slice();
    applyAngles(anglesFromSweeps(currentSweeps));
    let animRaf = 0;
    const SWEEP_DUR = 320;
    const smooth = u => u * u * (3 - 2 * u);
    function animateAngles(hoverIdx) {
      const targetSweeps = sweepsFor(hoverIdx);
      const hasHot = hoverIdx !== null && hoverIdx >= 0 && hoverIdx < n;
      const overshootSweeps = hasHot ? sweepsFor(hoverIdx, 1.34) : null;
      if (REDUCE_MOTION) {
        currentSweeps = targetSweeps;
        applyAngles(anglesFromSweeps(currentSweeps));
        return;
      }
      const from = currentSweeps.slice();
      const startTs = performance.now();
      const TP = 0.42;
      cancelAnimationFrame(animRaf);
      const step = now => {
        const t = Math.min(1, (now - startTs) / SWEEP_DUR);
        let sweeps;
        if (overshootSweeps) {
          if (t <= TP) {
            const e = smooth(t / TP);
            sweeps = from.map((v, i) => v + (overshootSweeps[i] - v) * e);
          } else {
            const e = smooth((t - TP) / (1 - TP));
            sweeps = overshootSweeps.map((v, i) => v + (targetSweeps[i] - v) * e);
          }
        } else {
          const e = smooth(t);
          sweeps = from.map((v, i) => v + (targetSweeps[i] - v) * e);
        }
        currentSweeps = sweeps;
        applyAngles(anglesFromSweeps(currentSweeps));
        if (t < 1) animRaf = requestAnimationFrame(step);
        else {
          currentSweeps = targetSweeps;
          applyAngles(anglesFromSweeps(currentSweeps));
        }
      };
      animRaf = requestAnimationFrame(step);
    }

    rollDigits(centerRoll, '¥' + money(total), true);

    const focusIndex = idx => {
      const entry = entries[idx];
      if (!entry) return;
      sfx('tick', { volume: .26, pitch: .82 + idx * .06 });
      parts.forEach((el, i) => {
        if (i === idx) { el.setAttribute('data-hot', ''); el.removeAttribute('data-dim'); }
        else { el.removeAttribute('data-hot'); el.setAttribute('data-dim', ''); }
      });
      rows.forEach((el, i) => el.classList.toggle('hot', i === idx));
      animateAngles(idx);
      setCenter(entry.name, '¥' + money(entry.amount), `${(entry.amount / totalShare * 100).toFixed(1)}% · ${entry.count} 笔`, true);
    };
    const clearFocus = () => {
      parts.forEach(el => { el.removeAttribute('data-hot'); el.removeAttribute('data-dim'); });
      rows.forEach(el => el.classList.remove('hot'));
      animateAngles(null);
      setCenter(baseLabel, '¥' + money(total), `共 ${count} 笔`, true);
    };
    const pickCategory = idx => {
      const entry = entries[idx]; if (!entry) return;
      sfx('latch', { volume: .35 });
      state.filterCategory = entry.name === '其他' ? 'all' : entry.name;
      state.filterAccount = 'all';
      state.dateFrom = ''; state.dateTo = '';
      state.txType = entry.name === '其他' ? 'all' : type;
      state.ledgerRange = 'month';
      clearSearch({ render: false, close: true });
      if (mode === 'year') {
        const latest = state.transactions
          .filter(t => t.type === type && String(t.date || '').startsWith(year) && (entry.name === '其他' || t.category === entry.name))
          .map(t => monthKey(t.date)).filter(Boolean).sort().pop();
        if (latest) state.month = latest;
      }
      $$('#type-tabs button').forEach(b => b.classList.toggle('on', b.dataset.type === state.txType));
      setView('ledger');
      renderAll();
    };
    parts.forEach((el, idx) => {
      el.addEventListener('mouseenter', () => focusIndex(idx));
      el.addEventListener('mouseleave', clearFocus);
      el.addEventListener('click', () => pickCategory(idx));
    });
    rows.forEach((el, idx) => {
      el.addEventListener('mouseenter', () => focusIndex(idx));
      el.addEventListener('mouseleave', clearFocus);
      el.addEventListener('click', () => pickCategory(idx));
    });
  }

  function renderRing() {
    renderRingInto($('#ring-wrap'), $('#ring-legend'), 'month', 'expense');
    renderRingInto($('#ring-wrap-year'), $('#ring-legend-year'), 'year', 'expense');
    renderRingInto($('#income-ring-wrap'), $('#income-ring-legend'), 'month', 'income');
    renderRingInto($('#income-ring-wrap-year'), $('#income-ring-legend-year'), 'year', 'income');
  }

  function renderOverviewRecent() {
    const wrap = $('#overview-recent');
    if (!wrap) return;
    const list = state.transactions.filter(t => inMonth(t)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 6);
    if (!list.length) {
      wrap.innerHTML = `<div class="recent-empty">${monthPrefix()}还没有流水记录</div>`;
      return;
    }
    wrap.innerHTML = list.map(t => {
      const acct = accountById(t.accountId);
      let amt;
      if (t.type === 'income') amt = `<span class="recent-amt pos">+${money(t.amount)}</span>`;
      else if (t.type === 'expense') amt = `<span class="recent-amt">−${money(t.amount)}</span>`;
      else amt = `<span class="recent-amt muted">${money(t.amount)}</span>`;
      const color = t.type === 'transfer' ? '#9a9a96' : categoryColor(t.category, t.type);
      const glyph = t.type === 'transfer' ? '转' : (t.category || '记').slice(0, 1);
      const meta = `${t.time || ''} · ${acct ? acct.name : ''} · ${t.type === 'transfer' ? '账户互转' : t.category}`;
      return `<div class="recent-row" data-ov-tx="${t.id}">
        <span class="recent-ic" style="background:color-mix(in srgb, ${color} 16%, #fff);color:${color}">${esc(glyph)}</span>
        <span class="recent-main"><b>${esc(t.desc)}</b><small>${esc(meta)}${t.note ? ' · ' + esc(t.note) : ''}</small></span>
        ${amt}
      </div>`;
    }).join('');
    wrap.querySelectorAll('[data-ov-tx]').forEach(row => {
      row.addEventListener('click', () => openQuickModal(Number(row.dataset.ovTx)));
    });
  }

  /* ══════════════ 渲染：流水 ══════════════ */
  const LEDGER_MONTH_LIMIT = 50;
  const LEDGER_SEARCH_LIMIT = 200;
  let txHayCache = new WeakMap();
  const resetTxHayCache = () => { txHayCache = new WeakMap(); };
  const escapeRegExp = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function normalizeSearchTerms(raw = state.search) {
    return String(raw || '').trim().toLowerCase().split(/[\s\u3000]+/).filter(Boolean);
  }

  function txSearchHay(t) {
    let hay = txHayCache.get(t);
    if (hay != null) return hay;
    const acct = accountById(t.accountId);
    const toAcct = t.toAccountId ? accountById(t.toAccountId) : null;
    const amt = Number(t.amount) || 0;
    const typeText = t.type === 'expense' ? '支出 消费'
      : t.type === 'income' ? '收入'
        : t.type === 'transfer' ? '转账 转入 转出 账户互转' : '';
    hay = [
      t.desc, t.note, t.category, t.src, typeText,
      acct?.name || '', acct?.note || '',
      toAcct?.name || '', toAcct?.note || '',
      t.date || '', String(t.date || '').slice(5),
      t.time || '',
      String(amt), amt.toFixed(2), money(amt)
    ].join(' ').toLowerCase();
    txHayCache.set(t, hay);
    return hay;
  }

  function highlightSearchText(value, terms) {
    const raw = String(value ?? '');
    if (!terms || !terms.length) return esc(raw);
    const pattern = terms.slice().sort((a, b) => b.length - a.length).map(escapeRegExp).join('|');
    if (!pattern) return esc(raw);
    let re;
    try { re = new RegExp(`(${pattern})`, 'gi'); } catch { return esc(raw); }
    return raw.split(re).map((part, i) => (i % 2 === 1 ? `<mark class="search-hl">${esc(part)}</mark>` : esc(part))).join('');
  }

  function ledgerMonths() {
    if (state.ledgerRange === 'month') return [state.month];
    const n = state.ledgerRange === '6m' ? 6 : 12;
    const out = [];
    for (let i = n - 1; i >= 0; i--) out.push(shiftMonth(state.month, -i));
    return out;
  }

  function ledgerRangeLabel() {
    if (state.ledgerRange === '6m') return '过去 6 个月';
    if (state.ledgerRange === '12m') return '过去 12 个月';
    return monthLabel(state.month);
  }

  function ledgerSpanText() {
    const months = ledgerMonths();
    if (!months.length) return '';
    const first = months[0];
    const last = months[months.length - 1];
    if (first === last) return monthLabel(first);
    const [fy, fm] = first.split('-');
    const [ly, lm] = last.split('-');
    return fy === ly
      ? `${fy} 年 ${Number(fm)} 月 – ${Number(lm)} 月`
      : `${fy} 年 ${Number(fm)} 月 – ${ly} 年 ${Number(lm)} 月`;
  }

  function syncLedgerRangeUI(searching) {
    const range = $('#ledger-range');
    if (!range) return;
    range.querySelectorAll('button').forEach(btn => {
      const on = btn.dataset.lrange === state.ledgerRange;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    range.classList.toggle('is-searching', Boolean(searching));
    range.title = searching ? '搜索时覆盖全部时段，不受时间范围限制' : '';
  }

  function filteredTransactions(terms = normalizeSearchTerms()) {
    const searching = terms.length > 0;
    const months = searching ? null : new Set(ledgerMonths());
    return state.transactions
      .filter(t => {
        if (!searching && !months.has(monthKey(t.date))) return false;
        const dateKey = String(t.date || '').slice(0, 10);
        if (state.dateFrom && dateKey < state.dateFrom) return false;
        if (state.dateTo && dateKey > state.dateTo) return false;
        if (state.txType !== 'all' && t.type !== state.txType) return false;
        if (state.filterAccount !== 'all' && t.accountId !== state.filterAccount && t.toAccountId !== state.filterAccount) return false;
        if (state.filterCategory !== 'all' && t.category !== state.filterCategory) return false;
        if (searching) {
          const hay = txSearchHay(t);
          for (const term of terms) {
            if (!hay.includes(term)) return false;
          }
        }
        return true;
      })
      .sort((a, b) => `${b.date || ''} ${b.time || ''}`.localeCompare(`${a.date || ''} ${a.time || ''}`));
  }

  function rowHtml(t, animIdx = 0, opts = {}) {
    const terms = opts.terms || [];
    const acct = accountById(t.accountId) || { name: '未知账户', glyph: '?' };
    const toAcct = t.toAccountId ? accountById(t.toAccountId) : null;
    let amtHtml, amtClass = '';
    if (t.type === 'income') amtHtml = `<span class="pos">+${money(t.amount)}</span>`;
    else if (t.type === 'expense') amtHtml = `<span class="neg">−${money(t.amount)}</span>`;
    else { amtHtml = `<span>${money(t.amount)}</span>`; amtClass = 'transfer'; }
    const catHtml = t.type === 'transfer'
      ? `<span class="cat" style="color:var(--ink-4)">${highlightSearchText('账户互转', terms)}</span>`
      : `<span class="cat" style="color:${categoryTextColor(t.category, t.type)}"><span class="cat-ic-sm">${categoryIconSvg(t.type, t.category)}</span>${highlightSearchText(t.category, terms)}</span>`;
    const acctHtml = t.type === 'transfer' && toAcct
      ? `<span class="acct-cell">${acctGlyph(acct)} ${highlightSearchText(acct.name, terms)} <span class="faint">→</span> ${highlightSearchText(toAcct.name, terms)}</span>`
      : `<span class="acct-cell">${acctGlyph(acct)} ${highlightSearchText(acct.name, terms)}</span>`;
    const timeCell = opts.showDate
      ? `<td class="time with-date"><b>${esc(String(t.date || '').slice(5))}</b><span>${esc(t.time || '')}</span></td>`
      : `<td class="time">${esc(t.time || '')}</td>`;
    return `
      <tr class="row" data-id="${t.id}" style="--i:${animIdx}">
        ${timeCell}
        <td class="desc">
          <b>${highlightSearchText(t.desc, terms)}</b>
          ${t.note ? `<span class="note">${highlightSearchText(t.note, terms)}</span>` : ''}
        </td>
        <td>${catHtml}</td>
        <td>${acctHtml}</td>
        <td class="amt ${amtClass}">${amtHtml}</td>
        <td class="act">
          <span class="row-actions">
            <button class="act-btn edit" data-edit="${t.id}" title="编辑" aria-label="编辑">
              <svg viewBox="0 0 24 24"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="M13.5 6.5l3 3"/></svg>
            </button>
            <button class="act-btn del" data-del="${t.id}" title="删除" aria-label="删除">
              <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>
            </button>
          </span>
        </td>
      </tr>`;
  }

  function renderLedger(options = {}) {
    const terms = normalizeSearchTerms();
    const searching = terms.length > 0;
    const list = filteredTransactions(terms);
    const sumExp = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const sumInc = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const sumNet = sumInc - sumExp;
    const directSums = options.animate === false;
    const setSumText = (el, target, format) => {
      if (!el) return;
      if (directSums) {
        const st = springStates.get(el);
        if (st && st.raf) cancelAnimationFrame(st.raf);
        if (st) { st.value = target; st.raf = 0; st.last = 0; }
        el.textContent = format(target);
        el.style.filter = '';
      } else {
        springSet(el, target, format);
      }
    };
    const sumExpEl = $('#sum-exp');
    setSumText(sumExpEl, sumExp, v => money(v));
    const sumIncEl = $('#sum-inc');
    setSumText(sumIncEl, sumInc, v => money(v));
    const sumNetEl = $('#sum-net');
    if (sumNetEl) {
      setSumText(sumNetEl, sumNet, v => (v >= 0 ? '+' : '−') + money(Math.abs(v)));
      sumNetEl.className = sumNet > 0 ? 'pos' : sumNet < 0 ? 'neg' : '';
    }
    const wrap = $('#ledger-wrap');
    if (!wrap) return;
    syncLedgerRangeUI(searching);
    const groupedByMonth = searching || state.ledgerRange !== 'month';
    let groups = [];
    let shownCount = 0;
    let truncated = false;
    let searchTruncated = false;
    if (groupedByMonth) {
      if (searching) {
        const limited = list.slice(0, LEDGER_SEARCH_LIMIT);
        searchTruncated = list.length > limited.length;
        shownCount = limited.length;
        const byMonth = new Map();
        for (const t of limited) {
          const key = monthKey(t.date) || '未知月份';
          if (!byMonth.has(key)) byMonth.set(key, []);
          byMonth.get(key).push(t);
        }
        groups = [...byMonth.entries()].map(([month, items]) => ({ month, allItems: items, shownItems: items }));
      } else {
        const byMonth = new Map();
        for (const t of list) {
          const key = monthKey(t.date) || '未知月份';
          if (!byMonth.has(key)) byMonth.set(key, { all: [], shown: [] });
          const bucket = byMonth.get(key);
          bucket.all.push(t);
          if (bucket.shown.length < LEDGER_MONTH_LIMIT) bucket.shown.push(t);
          else truncated = true;
        }
        groups = [...byMonth.entries()].map(([month, b]) => ({ month, allItems: b.all, shownItems: b.shown }));
        shownCount = groups.reduce((s, g) => s + g.shownItems.length, 0);
      }
    } else {
      shownCount = list.length;
    }
    const sig = [
      state.view, state.month, state.ledgerRange, state.txType, state.filterAccount, state.filterCategory,
      state.dateFrom, state.dateTo, searching ? terms.join(' ') : '', list.length, shownCount,
      list.length ? list[0].id : '', list.length ? list[list.length - 1].id : '',
      Math.round(sumExp * 100), Math.round(sumInc * 100)
    ].join('|');
    const animate = options.animate !== false && sig !== ledgerAnimKey && shownCount <= 160;
    ledgerAnimKey = sig;
    wrap.classList.toggle('ledger-anim', animate);
    if (!list.length) {
      if (searching) {
        wrap.innerHTML = `<div class="empty"><b>没有找到匹配「${esc(state.search.trim())}」的流水</b><span class="empty-tip">已搜索全部时段的说明、备注、分类、账户、金额与日期；试试减少关键词，或清除筛选条件。</span><button class="btn sm" type="button" data-clear-search>清除搜索</button></div>`;
      } else {
        const rangeTxt = state.ledgerRange === 'month' ? monthLabel(state.month) : `${ledgerRangeLabel()}（${ledgerSpanText()}）`;
        wrap.innerHTML = `<div class="empty"><b>没有符合条件的流水</b><span class="empty-tip">${esc(rangeTxt)}内暂无匹配记录。可调整筛选条件，或点右上角「记一笔」新增一条。</span></div>`;
      }
    } else {
      let body = '';
      let animIdx = 0;
      const nextDelay = () => Math.min(animIdx++, 14);
      if (groupedByMonth) {
        for (const group of groups) {
          const all = group.allItems;
          const shown = group.shownItems;
          const exp = all.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
          const inc = all.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
          const stats = [];
          if (all.length > shown.length) stats.push(`共 ${all.length} 笔 · 显示前 ${shown.length} 笔`);
          else stats.push(`共 ${all.length} 笔`);
          if (exp) stats.push(`支出 ${money(exp)}`);
          if (inc) stats.push(`收入 ${money(inc)}`);
          const d = new Date(`${group.month}-01T00:00:00`);
          const label = Number.isNaN(d.getTime())
            ? group.month
            : `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`;
          body += `<tr class="month-row" style="--i:${nextDelay()}"><td colspan="6"><span class="month-title">${esc(label)}</span><span class="stats">${stats.join(' · ')}</span></td></tr>`;
          body += shown.map(t => rowHtml(t, nextDelay(), { terms, showDate: true })).join('');
        }
      } else {
        const byDate = new Map();
        for (const t of list) {
          if (!byDate.has(t.date)) byDate.set(t.date, []);
          byDate.get(t.date).push(t);
        }
        for (const [date, items] of byDate) {
          const exp = items.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
          const inc = items.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
          const stats = [];
          if (exp) stats.push(`支出 ${money(exp)}`);
          if (inc) stats.push(`收入 ${money(inc)}`);
          const d = new Date(date + 'T00:00:00');
          const label = `${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${weekday(date)}`;
          body += `<tr class="date-row" style="--i:${nextDelay()}"><td colspan="6">${label}<span class="stats">${stats.join(' · ')}</span></td></tr>`;
          body += items.map(t => rowHtml(t, nextDelay(), { terms })).join('');
        }
      }
      let footLeft;
      let footRight;
      if (searching) {
        const qLabel = esc(state.search.trim());
        if (searchTruncated) {
          footLeft = `全时段搜索「${qLabel}」· 共 ${list.length} 笔 · 显示最近 ${shownCount} 笔`;
          footRight = '按月份组织 · 可继续输入关键词缩小范围';
        } else {
          footLeft = `全时段搜索「${qLabel}」· 共 ${list.length} 笔`;
          footRight = '按月份组织 · 不受账期限制';
        }
      } else if (state.ledgerRange === 'month') {
        const monthTotal = state.transactions.filter(t => inMonth(t)).length;
        footLeft = `显示 ${shownCount} 笔${shownCount !== monthTotal ? `（当月共 ${monthTotal} 笔）` : ''}`;
        footRight = `${state.month === TODAY_MONTH ? '本月账期' : '账期'} · ${monthLabel(state.month)}`;
      } else {
        footLeft = `显示 ${shownCount} 笔（区间共 ${list.length} 笔）${truncated ? ` · 每月最多显示 ${LEDGER_MONTH_LIMIT} 笔` : ''}`;
        footRight = `${ledgerRangeLabel()} · ${ledgerSpanText()}`;
      }
      wrap.innerHTML = `
        <table class="ledger">
          <thead>
            <tr>
              <th>时间</th><th>说明</th><th>分类</th><th>账户</th><th class="r">金额</th><th></th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
        <div class="ledger-foot">
          <span>${footLeft}</span>
          <span>${footRight}</span>
        </div>`;
    }
  }

  /* ══════════════ 年度汇总（按月汇总表） ══════════════ */
  function periodMonths() {
    const year = getSummaryYear();
    const isCurrentYear = year === currentSummaryYear();
    const [, tm] = TODAY_MONTH.split('-').map(Number);
    if (state.range === '3m' || state.range === '6m') {
      const n = state.range === '3m' ? 3 : 6;
      const anchorMonth = isCurrentYear ? tm : 12;
      const out = [];
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(Date.UTC(Number(year), anchorMonth - 1 - i, 1));
        out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
      }
      return out;
    }
    const out = [];
    const endMonth = isCurrentYear ? tm : 12;
    for (let i = 1; i <= endMonth; i++) out.push(`${year}-${String(i).padStart(2, '0')}`);
    return out;
  }

  function renderPeriodSummary() {
    const tableWrap = $('#summary-table-wrap');
    if (!tableWrap) return;
    const months = periodMonths();
    const rows = months.map(key => {
      let exp = 0, inc = 0, count = 0;
      for (const t of state.transactions) {
        if (monthKey(t.date) !== key) continue;
        if (t.type === 'expense') { exp += t.amount; count += 1; }
        else if (t.type === 'income') { inc += t.amount; count += 1; }
      }
      return { key, exp, inc, net: inc - exp, count };
    });
    const totalExp = rows.reduce((s, r) => s + r.exp, 0);
    const totalInc = rows.reduce((s, r) => s + r.inc, 0);
    const totalNet = totalInc - totalExp;
    const totalCount = rows.reduce((s, r) => s + r.count, 0);
    const first = months[0], last = months[months.length - 1];
    const [fy, fm] = first.split('-'); const [ly, lm] = last.split('-');
    const spanTxt = fy === ly
      ? `${fy} 年 ${Number(fm)} 月 – ${Number(lm)} 月`
      : `${fy} 年 ${Number(fm)} 月 – ${ly} 年 ${Number(lm)} 月`;
    const sub = $('#summary-sub'); if (sub) sub.textContent = `${spanTxt} · 按月汇总`;
    const yearLabel = $('#summary-year-label'); if (yearLabel) yearLabel.textContent = getSummaryYear();
    const years = availableSummaryYears();
    const yearIdx = years.indexOf(getSummaryYear());
    const yearPrev = $('#summary-year-prev'); if (yearPrev) yearPrev.disabled = yearIdx <= 0;
    const yearNext = $('#summary-year-next'); if (yearNext) yearNext.disabled = yearIdx < 0 || yearIdx >= years.length - 1;
    const ytdLabelBtn = $('#summary-range button[data-range="ytd"]');
    if (ytdLabelBtn) {
      const isCur = getSummaryYear() === currentSummaryYear();
      ytdLabelBtn.textContent = isCur ? '今年' : '全年';
      ytdLabelBtn.title = isCur ? '今年到现在' : `${getSummaryYear()} 年全年`;
    }
    const rangeMeta = $('#summary-meter-range'); if (rangeMeta) rangeMeta.textContent = spanTxt;
    const countMeta = $('#summary-meter-count'); if (countMeta) countMeta.textContent = `共 ${totalCount} 笔`;
    const rate = totalInc > 0 ? Math.max(0, Math.min(100, (totalNet / totalInc) * 100)) : 0;
    const meterVal = $('#summary-meter-val'); if (meterVal) meterVal.textContent = `${Math.round(rate)}%`;
    const meterBar = $('#summary-meter-bar');
    if (meterBar) {
      meterBar.style.width = '0%';
      requestAnimationFrame(() => requestAnimationFrame(() => { meterBar.style.width = rate.toFixed(1) + '%'; }));
    }
    const body = rows.slice().reverse().map(r => {
      const d = new Date(r.key + '-01T00:00:00');
      const on = r.key === state.month;
      const empty = r.count === 0;
      const expCls = r.exp > 0 ? ' neg' : '';
      const incCls = r.inc > 0 ? ' pos' : '';
      const netCls = r.net > 0 ? ' pos' : r.net < 0 ? ' neg' : '';
      const netTxt = (r.net >= 0 ? '+' : '−') + money(Math.abs(r.net));
      return `<tr class="summary-row${on ? ' on' : ''}${empty ? ' isEmpty' : ''}" data-sum-month="${r.key}" title="查看 ${esc(monthLabel(r.key))}">
        <td class="m">${d.getMonth() + 1} 月</td>
        <td class="r num${expCls}">${money(r.exp)}</td>
        <td class="r num${incCls}">${money(r.inc)}</td>
        <td class="r num${netCls}">${netTxt}</td>
      </tr>`;
    }).join('');
    const totalNetCls = totalNet > 0 ? ' pos' : totalNet < 0 ? ' neg' : '';
    const totalNetTxt = (totalNet >= 0 ? '+' : '−') + money(Math.abs(totalNet));
    const cols = '<colgroup><col style="width:18%"><col style="width:27.3%"><col style="width:27.3%"><col style="width:27.4%"></colgroup>';
    tableWrap.innerHTML = `<table class="summary-table">
      ${cols}<thead><tr><th>月份</th><th class="r">支出</th><th class="r">收入</th><th class="r">结余</th></tr></thead>
      <tbody>${body}</tbody>
    </table>`;
    const totalEl = $('#summary-total');
    if (totalEl) totalEl.innerHTML = `<table class="summary-table summary-total-table">
      ${cols}<tbody><tr><td>合计</td><td class="r num${totalExp > 0 ? ' neg' : ''}">${money(totalExp)}</td><td class="r num${totalInc > 0 ? ' pos' : ''}">${money(totalInc)}</td><td class="r num${totalNetCls}">${totalNetTxt}</td></tr></tbody>
    </table>`;
    tableWrap.querySelectorAll('[data-sum-month]').forEach(tr => tr.addEventListener('click', () => {
      state.month = tr.dataset.sumMonth;
      state.dateFrom = ''; state.dateTo = '';
      clearStbScrub();
      renderAll();
      if (state.view === 'overview') renderStackedBars(true, true);
    }));
    $$('#summary-range button').forEach(b => b.classList.toggle('on', b.dataset.range === state.range));
    updateSegThumb($('#summary-range'));
  }

  /* ══════════════ 年度汇总翻转 + 背面年度收支 Balance 卡片 ══════════════ */
  const BAL_THRESHOLD = 58;
  const BAL_RESISTANCE = 50;
  const BAL_MORPH = 64;
  const BAL_MORPH_MS = 420;
  const balClamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const balMix = (a, b, t) => a + (b - a) * t;
  const balState = {
    scrub: null, key: '', onScreen: null, goal: null, model: null, raf: 0,
    phase: 'idle', raw: 0, grab: null, workTimer: 0, suppressClickUntil: 0,
    spring: { value: 0, vel: 0, target: 0, raf: 0, last: 0 }
  };
  function balSegments(pt) {
    return pt.slice(0, -1).map((p1, i) => {
      const p0 = pt[i - 1] ?? p1;
      const p2 = pt[i + 1] ?? p1;
      const p3 = pt[i + 2] ?? p2;
      return {
        p1, p2,
        c1: { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
        c2: { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
      };
    });
  }
  function balTrace(pt) {
    let d = `M${pt[0].x.toFixed(2)} ${pt[0].y.toFixed(2)}`;
    for (const g of balSegments(pt)) {
      d += ` C${g.c1.x.toFixed(2)} ${g.c1.y.toFixed(2)} ${g.c2.x.toFixed(2)} ${g.c2.y.toFixed(2)} ${g.p2.x.toFixed(2)} ${g.p2.y.toFixed(2)}`;
    }
    return d;
  }
  function balDualCurve(incs, exps, w, h, pad) {
    const prep = arr => arr.length >= 2 ? arr : [arr[0] ?? 0, arr[0] ?? 0];
    const incVals = prep(incs), expVals = prep(exps);
    const all = [...incVals, ...expVals];
    const lo = Math.min(0, ...all);
    const hi = Math.max(1, ...all);
    const mapY = v => h - pad - ((v - lo) / (hi - lo || 1)) * (h - pad * 2);
    const build = vals => {
      const pts = vals.map((v, i) => ({ x: (i / (vals.length - 1)) * w, y: mapY(v) }));
      const seg = balSegments(pts);
      const d = balTrace(pts);
      const at = u => {
        const i = Math.min(seg.length - 1, Math.max(0, Math.floor(u)));
        const g = seg[i];
        const t = Math.min(1, Math.max(0, u - i));
        const m = 1 - t;
        return {
          x: m ** 3 * g.p1.x + 3 * m * m * t * g.c1.x + 3 * m * t * t * g.c2.x + t ** 3 * g.p2.x,
          y: m ** 3 * g.p1.y + 3 * m * m * t * g.c1.y + 3 * m * t * t * g.c2.y + t ** 3 * g.p2.y
        };
      };
      return { d, at };
    };
    return { inc: build(incVals), exp: build(expVals), lo, hi };
  }
  function balanceModel() {
    const year = getSummaryYear();
    const isCurrentYear = year === currentSummaryYear();
    const months = periodMonths();
    const monthly = months.map(key => {
      let inc = 0, exp = 0;
      for (const t of state.transactions) {
        if (monthKey(t.date) !== key) continue;
        if (t.type === 'income') inc += Number(t.amount) || 0;
        else if (t.type === 'expense') exp += Number(t.amount) || 0;
      }
      return { key, inc, exp };
    });
    const winDefs = [
      { id: '3m', label: '3 个月', span: '近 3 个月' },
      { id: '6m', label: '6 个月', span: '近 6 个月' },
      { id: 'ytd', label: isCurrentYear ? '今年' : '全年', span: isCurrentYear ? '今年以来' : `${year} 年全年` }
    ];
    const winIndex = Math.max(0, winDefs.findIndex(w => w.id === state.range));
    const crossYear = months.length > 0 && months[0].slice(0, 4) !== months[months.length - 1].slice(0, 4);
    return {
      months, monthly, keys: months,
      incs: monthly.map(x => x.inc), exps: monthly.map(x => x.exp),
      winDefs, winIndex, span: winDefs[winIndex].span,
      year, isCurrentYear, crossYear
    };
  }
  function balGoal(model) {
    const last = Math.max(0, model.incs.length - 1);
    const c = balDualCurve(model.incs, model.exps, 100, 40, 4);
    const sampleAt = i => last > 0 ? (i / (BAL_MORPH - 1)) * last : 0;
    const incPts = Array.from({ length: BAL_MORPH }, (_, i) => c.inc.at(sampleAt(i)));
    const expPts = Array.from({ length: BAL_MORPH }, (_, i) => c.exp.at(sampleAt(i)));
    const totalInc = model.incs.reduce((a, b) => a + b, 0);
    const totalExp = model.exps.reduce((a, b) => a + b, 0);
    const value = totalInc - totalExp;
    const pct = totalInc > 0 ? (value / totalInc) * 100 : null;
    return { incPts, expPts, c, value, totalInc, totalExp, pct };
  }
  function balAreaPaths(incPts, expPts) {
    let pos = '', neg = '';
    const quad = pts => 'M' + pts.map(p => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L') + 'Z';
    for (let i = 0; i < incPts.length - 1; i++) {
      const i0 = incPts[i], e0 = expPts[i];
      const i1 = incPts[i + 1], e1 = expPts[i + 1];
      const d0 = e0.y - i0.y;
      const d1 = e1.y - i1.y;
      if (d0 >= 0 && d1 >= 0) pos += quad([i0, i1, e1, e0]);
      else if (d0 <= 0 && d1 <= 0) neg += quad([i0, i1, e1, e0]);
      else {
        const denom = d0 - d1;
        const f = Math.abs(denom) < 1e-6 ? 0.5 : d0 / denom;
        const mid = {
          x: i0.x + (i1.x - i0.x) * f,
          y: i0.y + (i1.y - i0.y) * f
        };
        if (d0 > 0) {
          pos += quad([i0, mid, e0]);
          neg += quad([mid, i1, e1]);
        } else {
          neg += quad([i0, mid, e0]);
          pos += quad([mid, i1, e1]);
        }
      }
    }
    return { pos, neg };
  }
  function balSplitMoney(n) {
    const s = money(Math.abs(n));
    const dot = s.lastIndexOf('.');
    return [s.slice(0, dot), s.slice(dot)];
  }
  function paintBalance(model, show, morphing) {
    const whole = $('#bal-whole'), cents = $('#bal-cents'), move = $('#bal-move');
    const plot = $('#bal-plot'), guide = $('#bal-guide'), tipInc = $('#bal-tip-inc'), tipExp = $('#bal-tip-exp');
    const win = $('#bal-win'), changeEl = $('#bal-change'), whenEl = $('#bal-when');
    const curveInc = $('#bal-curve-inc'), curveExp = $('#bal-curve-exp');
    const areaPos = $('#bal-area-pos'), areaNeg = $('#bal-area-neg');
    const incTotalEl = $('#bal-inc-total'), expTotalEl = $('#bal-exp-total');
    if (!whole || !cents || !move || !plot || !curveInc || !curveExp) return;
    const last = Math.max(0, model.incs.length - 1);
    const scrub = balState.scrub;
    let netVal = show.value;
    let pctVal = show.pct;
    let changeText, whenText;
    let u = last;
    if (scrub !== null) {
      u = balClamp(scrub, 0, last);
      const lo = Math.floor(u), hi = Math.min(last, Math.ceil(u));
      const frag = u - lo;
      const incVal = balMix(model.incs[lo] ?? 0, model.incs[hi] ?? 0, frag);
      const expVal = balMix(model.exps[lo] ?? 0, model.exps[hi] ?? 0, frag);
      netVal = incVal - expVal;
      pctVal = incVal > 0 ? (netVal / incVal) * 100 : null;
      changeText = `收入 ¥${money(incVal)} · 支出 ¥${money(expVal)}`;
      const key = model.keys[Math.min(model.keys.length - 1, Math.max(0, Math.round(u)))] || TODAY_MONTH;
      whenText = model.crossYear ? monthLabel(key) : monthShort(key);
    } else {
      changeText = `结余率 ${pctVal === null || pctVal === undefined ? '—' : Math.abs(pctVal).toFixed(0) + '%'}`;
      whenText = model.span;
    }
    const [w, c] = balSplitMoney(netVal);
    whole.textContent = (netVal < 0 ? '−' : '') + w;
    cents.textContent = c;
    move.dataset.up = String(netVal >= 0);
    if (changeEl) changeEl.textContent = changeText;
    if (whenEl) whenEl.textContent = whenText;
    if (incTotalEl) incTotalEl.textContent = '¥' + money(show.totalInc);
    if (expTotalEl) expTotalEl.textContent = '¥' + money(show.totalExp);
    if (morphing) {
      curveInc.setAttribute('d', balTrace(show.incPts));
      curveExp.setAttribute('d', balTrace(show.expPts));
    } else {
      curveInc.setAttribute('d', show.c.inc.d);
      curveExp.setAttribute('d', show.c.exp.d);
    }
    if (areaPos && areaNeg) {
      const areas = balAreaPaths(show.incPts, show.expPts);
      areaPos.setAttribute('d', areas.pos);
      areaNeg.setAttribute('d', areas.neg);
    }
    let dInc, dExp;
    if (morphing) {
      dInc = show.incPts[BAL_MORPH - 1];
      dExp = show.expPts[BAL_MORPH - 1];
    } else {
      dInc = show.c.inc.at(u);
      dExp = show.c.exp.at(u);
    }
    if (dInc && dExp && guide && tipInc && tipExp) {
      guide.style.left = ((dInc.x + dExp.x) / 2).toFixed(2) + '%';
      tipInc.style.left = dInc.x.toFixed(2) + '%';
      tipExp.style.left = dExp.x.toFixed(2) + '%';
      tipInc.style.setProperty('--tip', (dInc.y / 40).toFixed(4));
      tipExp.style.setProperty('--tip', (dExp.y / 40).toFixed(4));
    }
    if (scrub === null) plot.removeAttribute('data-scrub');
    else plot.setAttribute('data-scrub', '');
    if (win) {
      win.style.setProperty('--win', String(model.winIndex));
      win.style.setProperty('--win-n', '3');
      win.querySelectorAll('.bal-win-btn').forEach(btn => {
        const on = btn.dataset.balwin === state.range;
        if (on) btn.setAttribute('data-on', ''); else btn.removeAttribute('data-on');
        btn.setAttribute('aria-pressed', String(on));
      });
    }
  }
  function renderBalanceCard(animate = true) {
    const root = $('#bal-card');
    if (!root || !$('#bal-plot')) return;
    const model = balanceModel();
    const goal = balGoal(model);
    const balTitle = root.querySelector('.bal-title');
    if (balTitle) balTitle.textContent = `${model.year} 年度结余`;
    const ytdWinBtn = root.querySelector('#bal-win .bal-win-btn[data-balwin="ytd"]');
    if (ytdWinBtn) {
      ytdWinBtn.textContent = model.isCurrentYear ? '今年' : '全年';
      ytdWinBtn.title = model.isCurrentYear ? '今年到现在' : `${model.year} 年全年`;
    }
    balState.model = model;
    balState.goal = goal;
    const key = `${state.range}:${model.incs.map(v => v.toFixed(2)).join(',')}:${model.exps.map(v => v.toFixed(2)).join(',')}`;
    const prevKey = balState.key;
    const prev = balState.onScreen;
    balState.key = key;
    if (balState.raf) { cancelAnimationFrame(balState.raf); balState.raf = 0; }
    if (animate && prevKey && prevKey !== key && prev && !REDUCE_MOTION && balState.scrub === null) {
      const from = prev;
      const t0 = performance.now();
      const tick = now => {
        const t = Math.min(1, (now - t0) / BAL_MORPH_MS);
        const m = 1 - Math.pow(1 - t, 4);
        const pct = from.pct === null || goal.pct === null
          ? (t < 0.5 ? from.pct : goal.pct)
          : balMix(from.pct, goal.pct, m);
        const show = {
          incPts: goal.incPts.map((p, i) => ({ x: balMix(from.incPts[i].x, p.x, m), y: balMix(from.incPts[i].y, p.y, m) })),
          expPts: goal.expPts.map((p, i) => ({ x: balMix(from.expPts[i].x, p.x, m), y: balMix(from.expPts[i].y, p.y, m) })),
          value: balMix(from.value, goal.value, m),
          totalInc: balMix(from.totalInc, goal.totalInc, m),
          totalExp: balMix(from.totalExp, goal.totalExp, m),
          pct,
          c: goal.c
        };
        paintBalance(model, show, true);
        if (t < 1) balState.raf = requestAnimationFrame(tick);
        else {
          balState.raf = 0;
          balState.onScreen = goal;
          paintBalance(model, goal, false);
        }
      };
      balState.raf = requestAnimationFrame(tick);
      return;
    }
    balState.onScreen = goal;
    paintBalance(model, goal, false);
  }

  function initBalanceCard() {
    const root = $('#bal-card');
    const scroll = $('#bal-scroll');
    const plot = $('#bal-plot');
    if (!root || !scroll || !plot) return;
    const tuneK = 0.08 + (58 / 100) * 0.16;
    const tuneD = 0.62 + (58 / 100) * 0.2;
    const apply = () => {
      const val = balState.spring.value;
      const at = Math.max(0, val);
      const grow = val >= 0 ? 110 * Math.tanh(val / 110) : Math.max(-8, val);
      const p = balClamp(at / BAL_THRESHOLD, 0, 1);
      root.style.setProperty('--at', at.toFixed(2) + 'px');
      root.style.setProperty('--grow', (8 + grow).toFixed(2) + 'px');
      root.style.setProperty('--p', p.toFixed(3));
      if (p >= 1) root.dataset.armed = 'true'; else root.removeAttribute('data-armed');
      const spreads = balState.phase === 'work' ? 12 : 12 + 3 - p * 3;
      const turn = balState.phase === 'work' ? 0 : p * 220;
      const drops = root.querySelectorAll('.bal-drop');
      drops.forEach((d, i) => {
        const a = (((i / drops.length) * 360 + turn) * Math.PI) / 180;
        d.style.setProperty('--dx', (Math.sin(a) * spreads).toFixed(2));
        d.style.setProperty('--dy', (-Math.cos(a) * spreads).toFixed(2));
      });
    };
    const tick = ts => {
      const sp = balState.spring;
      const dt = sp.last ? balClamp((ts - sp.last) / 16.67, 0, 2.5) : 1;
      sp.last = ts;
      sp.vel += (sp.target - sp.value) * tuneK * dt;
      sp.vel *= Math.pow(tuneD, dt);
      sp.value += sp.vel * dt;
      if (Math.abs(sp.target - sp.value) < 0.02 && Math.abs(sp.vel) < 0.02) {
        sp.value = sp.target; sp.vel = 0; sp.raf = 0; sp.last = 0; apply(); return;
      }
      apply();
      sp.raf = requestAnimationFrame(tick);
    };
    const springTo = (target, instant) => {
      const sp = balState.spring;
      sp.target = target;
      if (instant || REDUCE_MOTION) {
        sp.value = target; sp.vel = 0;
        if (sp.raf) { cancelAnimationFrame(sp.raf); sp.raf = 0; }
        sp.last = 0;
        apply();
        return;
      }
      if (!sp.raf) { sp.last = 0; sp.raf = requestAnimationFrame(tick); }
    };
    const refresh = () => {
      if (balState.phase === 'work') return;
      balState.phase = 'work';
      root.dataset.phase = 'work';
      balState.scrub = null;
      springTo(BAL_THRESHOLD, false);
      clearTimeout(balState.workTimer);
      balState.workTimer = window.setTimeout(async () => {
        try { await refreshFromDb(); } catch (err) { /* noop */ }
        balState.phase = 'idle';
        root.dataset.phase = 'idle';
        springTo(0, false);
        renderAll();
      }, 1150);
    };
    const scrubAt = e => {
      if (balState.phase === 'work' || (balState.grab && balState.grab.on)) return;
      const b = plot.getBoundingClientRect();
      if (!b.width) return;
      const last = Math.max(0, (balState.model?.incs.length || 1) - 1);
      const t = balClamp((e.clientX - b.left) / b.width, 0, 1);
      if (balState.raf) { cancelAnimationFrame(balState.raf); balState.raf = 0; }
      balState.onScreen = balState.goal;
      balState.scrub = t * last;
      paintBalance(balState.model, balState.goal, false);
    };
    plot.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      scrubAt(e);
    });
    plot.addEventListener('pointermove', e => {
      if (balState.grab) return;
      scrubAt(e);
    });
    plot.addEventListener('pointerleave', () => {
      if (balState.grab && balState.grab.on) return;
      if (balState.phase === 'work') return;
      balState.scrub = null;
      paintBalance(balState.model, balState.goal, false);
    });
    scroll.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      if (balState.phase === 'work') return;
      balState.grab = { x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
    });
    const onMove = e => {
      const g = balState.grab;
      if (!g) return;
      const dy = e.clientY - g.y;
      const dx = e.clientX - g.x;
      if (!g.on) {
        if (dy < -4) { balState.grab = null; return; }
        if (Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(dy)) { balState.grab = null; return; }
        if (dy < 4) return;
        g.on = true;
        try { scroll.setPointerCapture?.(e.pointerId); } catch (err) { /* noop */ }
        balState.scrub = null;
        balState.phase = 'hold';
        root.dataset.phase = 'hold';
        if (balState.raf) { cancelAnimationFrame(balState.raf); balState.raf = 0; }
        paintBalance(balState.model, balState.goal, false);
      }
      balState.raw = Math.max(0, dy);
      const R = 700 - (BAL_RESISTANCE / 100) * 380;
      const drawn = (R * balState.raw) / (R + balState.raw);
      balState.suppressClickUntil = Date.now() + 280;
      springTo(drawn, true);
    };
    const onUp = () => {
      const g = balState.grab;
      if (!g) return;
      balState.grab = null;
      balState.raw = 0;
      if (!g.on) return;
      balState.suppressClickUntil = Date.now() + 280;
      try { scroll.releasePointerCapture?.(g.id); } catch (err) { /* noop */ }
      const p = balClamp(Math.max(0, balState.spring.value) / BAL_THRESHOLD, 0, 1);
      if (p >= 1) refresh();
      else {
        balState.phase = 'idle';
        root.dataset.phase = 'idle';
        springTo(0, false);
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    scroll.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      refresh();
    });
    $$('#bal-win .bal-win-btn').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const range = btn.dataset.balwin;
      if (!range || state.range === range) return;
      state.range = range;
      balState.scrub = null;
      sfx('tick', { volume: .24 });
      renderPeriodSummary();
      updateSegThumb($('#summary-range'));
      renderBalanceCard();
    }));
    apply();
    renderBalanceCard(false);
  }

  let summaryFlipTimer = 0;
  function initSummaryFlip() {
    const card = $('#summary-card');
    const flip = $('#summary-flip');
    if (!card || !flip) return;
    const toggle = () => {
      const next = flip.dataset.side === 'back' ? 'front' : 'back';
      flip.dataset.side = next;
      card.dataset.side = next;
      flip.classList.remove('is-flipping');
      void flip.offsetWidth;
      flip.classList.add('is-flipping');
      clearTimeout(summaryFlipTimer);
      summaryFlipTimer = setTimeout(() => flip.classList.remove('is-flipping'), 660);
      if (next === 'back') {
        balState.scrub = null;
        renderBalanceCard(false);
      }
      sfx('tick', { volume: .3 });
    };
    const frontBtn = $('#summary-flip-btn');
    const backBtn = $('#summary-flip-btn-back');
    if (frontBtn) frontBtn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    if (backBtn) backBtn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    card.addEventListener('click', e => {
      if (e.target.closest('button, a, input, select, textarea, tr, .seg, .bal-plot, .bal-win, .bal-scroll')) return;
      if (Date.now() < balState.suppressClickUntil) return;
      toggle();
    });
  }

  function initRingFlip(cardSel, flipSel, frontBtnSel, backBtnSel) {
    const card = $(cardSel);
    const flip = $(flipSel);
    if (!card || !flip) return;
    let flipTimer = 0;
    const toggle = () => {
      const next = flip.dataset.side === 'back' ? 'front' : 'back';
      flip.dataset.side = next;
      card.dataset.side = next;
      flip.classList.remove('is-flipping');
      void flip.offsetWidth;
      flip.classList.add('is-flipping');
      clearTimeout(flipTimer);
      flipTimer = setTimeout(() => flip.classList.remove('is-flipping'), 660);
      if (next === 'back') renderRing();
      sfx('tick', { volume: .3 });
    };
    const frontBtn = $(frontBtnSel);
    const backBtn = $(backBtnSel);
    if (frontBtn) frontBtn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    if (backBtn) backBtn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    card.addEventListener('click', e => {
      if (e.target.closest('button, a, input, select, textarea, .ring-wrap, .ring-legend, .fpr-part, .text-btn')) return;
      toggle();
    });
  }

  function renderFilterOptions() {
    const accSel = $('#filter-account');
    if (!accSel) return;
    accSel.innerHTML = `<option value="all">全部账户</option>` + state.accounts.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    accSel.value = state.filterAccount;

    const cats = [...new Set([...state.categories.expense, ...state.categories.income])];
    const catSel = $('#filter-category');
    if (!catSel) return;
    catSel.innerHTML = `<option value="all">全部分类</option>` + cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    catSel.value = state.filterCategory;
  }

  function renderFilterChips() {
    const chips = [];
    if (state.filterAccount !== 'all') chips.push({ key: 'account', text: '账户：' + (accountById(state.filterAccount)?.name || '') });
    if (state.filterCategory !== 'all') chips.push({ key: 'category', text: '分类：' + state.filterCategory });
    if (state.dateFrom) {
      const dateTxt = state.dateTo && state.dateTo !== state.dateFrom ? `${state.dateFrom} – ${state.dateTo}` : state.dateFrom;
      chips.push({ key: 'date', text: '日期：' + dateTxt });
    }
    if (state.search.trim()) chips.push({ key: 'search', text: '搜索：' + state.search.trim() });
    const tagsEl = $('#active-filter-tags');
    if (tagsEl) {
      tagsEl.innerHTML = chips.map(c => `<span class="active-tag">${esc(c.text)} <button data-clear="${c.key}" aria-label="移除筛选">×</button></span>`).join('');
      $$('#active-filter-tags [data-clear]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.clear;
          if (k === 'account') state.filterAccount = 'all';
          if (k === 'category') state.filterCategory = 'all';
          if (k === 'date') { state.dateFrom = ''; state.dateTo = ''; }
          if (k === 'search') clearSearch({ render: false, close: true });
          renderAll();
        });
      });
    }
    const clearBtn = $('#clear-filters');
    if (clearBtn) clearBtn.hidden = chips.length === 0;
  }

  function renderFilters() {
    renderFilterOptions();
    renderFilterChips();
  }

  /* ══════════════ 渲染：账户 ══════════════ */
  function renderAccounts() {
    const assets = assetAccounts();
    const credits = liabilityAccounts();
    $('#acct-summary').innerHTML = `
      <div class="as-card"><span>总资产</span><b>${state.privacy ? '****' : '¥ ' + money(totalAssets())}</b></div>
      <div class="as-card"><span>总负债</span><b class="neg">${state.privacy ? '****' : '¥ ' + money(totalLiab())}</b></div>
      <div class="as-card"><span>净资产</span><b>${state.privacy ? '****' : '¥ ' + money(totalAssets() - totalLiab())}</b></div>`;

    const row = a => {
      const isLiability = a.type === 'credit' || a.type === 'loan';
      const isInvest = a.type === 'invest';
      const isFixed = a.type === 'fixed' || a.type === 'loan';
      const typeMeta = ACCOUNT_TYPES[a.type] || ACCOUNT_TYPES.other;
      const bal = a.balance;
      const balTxt = state.privacy ? '****' : (isLiability && bal < 0 ? '−' : '') + '¥ ' + money(Math.abs(bal));
      const openTitle = isInvest ? '查看投资' : isFixed ? '查看固定资产' : '查看流水';
      return `
        <tr class="acct-row-link" data-acct-id="${a.id}" tabindex="0" title="点击${openTitle}">
          <td>
            <div class="acct-name">
              <span class="g">${esc(a.glyph)}</span>
              <span>${esc(a.name)}<small>${esc(a.note || '暂无备注')}</small></span>
            </div>
          </td>
          <td><span class="badge">${typeMeta.label}</span></td>
          <td class="r amt">${balTxt}</td>
          <td class="r delta ${a.monthChange >= 0 ? 'pos' : 'neg'}">${masked(signed(a.monthChange))}</td>
          <td class="r">
            ${isFixed ? '' : `<span class="acct-row-actions"><button type="button" class="mini-btn" data-acct-edit="${a.id}">编辑</button></span>`}
          </td>
        </tr>`;
    };

    let html = `<div class="panel">`;
    html += `<div class="group-lbl">资产账户 <span>${assets.length} 个 · 合计 ${state.privacy ? '****' : '¥ ' + money(totalAssets())}</span></div>`;
    html += `<table class="acct-table"><thead><tr><th>账户</th><th>类型</th><th class="r">当前余额</th><th class="r">本月变动</th><th></th></tr></thead><tbody>${assets.map(row).join('')}</tbody></table>`;
    if (credits.length) {
      const creditNet = credits.reduce((s, a) => s + a.balance, 0);
      html += `<div class="group-lbl">信用与负债 <span>${credits.length} 个 · 合计 ${state.privacy ? '****' : (creditNet < 0 ? '−' : '') + '¥ ' + money(Math.abs(creditNet))}</span></div>`;
      html += `<table class="acct-table"><thead><tr><th>账户</th><th>类型</th><th class="r">当前余额</th><th class="r">本月变动</th><th></th></tr></thead><tbody>${credits.map(row).join('')}</tbody></table>`;
    }
    html += `</div>`;
    $('#accounts-panel').innerHTML = html;

    const openAccountDestination = accountId => {
      const a = accountById(String(accountId));
      if (!a) return;
      const isInvest = a.type === 'invest';
      const isFixed = a.type === 'fixed' || a.type === 'loan';
      if (isInvest) {
        setView('investment');
        renderAll();
        return;
      }
      if (isFixed) {
        setView('fixed');
        renderAll();
        return;
      }
      state.filterAccount = a.id;
      state.filterCategory = 'all';
      state.txType = 'all';
      state.ledgerRange = 'month';
      clearSearch({ render: false, close: true });
      $$('#type-tabs button').forEach(b => b.classList.toggle('on', b.dataset.type === 'all'));
      setView('ledger');
      renderAll();
    };
    $$('[data-acct-id]').forEach(row => {
      row.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        openAccountDestination(row.dataset.acctId);
      });
      row.addEventListener('keydown', e => {
        if (e.target !== row) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openAccountDestination(row.dataset.acctId);
        }
      });
    });
    $$('[data-acct-edit]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        openAccountModal(btn.dataset.acctEdit);
      });
    });
  }

  async function deleteAccountFromModal(accountId) {
    const a = accountById(String(accountId));
    if (!a) return;
    const ok = window.confirm(`确认删除账户「${a.name}」？\n仅删除账户，不会自动删除其他账户的流水。`);
    if (!ok) return;
    try {
      if (window.electronAPI?.deleteFinanceAccount) {
        try {
          await window.electronAPI.deleteFinanceAccount(Number(a.id), { force: false });
        } catch (firstErr) {
          const msg = cleanIpcError(firstErr);
          if (!/关联流水/.test(msg)) throw firstErr;
          const forceOk = window.confirm(`${msg}\n\n将一并删除这些关联流水后删除账户，且无法恢复，继续？`);
          if (!forceOk) return;
          await window.electronAPI.deleteFinanceAccount(Number(a.id), { force: true });
        }
        await refreshFromDb();
      } else {
        if (state.transactions.some(t => t.accountId === a.id || t.toAccountId === a.id)) throw new Error(`「${a.name}」还有关联流水，先保留它`);
        state.accounts = state.accounts.filter(x => x.id !== a.id);
      }
      if (state.filterAccount === a.id) state.filterAccount = 'all';
      closeOverlays();
      renderAll();
      toast(`已删除账户「${a.name}」`);
    } catch (err) { toast(cleanIpcError(err)); }
  }

  /* ══════════════ 账户历史明细 ══════════════ */
  const ACCOUNT_DOC_ICONS = {
    pdf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M8.5 13h7M8.5 16.5h5"/></svg>',
    sheet: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2.4"/><path d="M4 10h16M4 14.5h16M10 5v14"/></svg>',
    image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2.4"/><circle cx="9" cy="10" r="1.4"/><path d="m5 17 4.5-4 3 2.5 2.5-2 4 3.5"/></svg>',
    text: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M8.5 12h7M8.5 15.5h7M8.5 19h4.5"/></svg>',
    file: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/></svg>'
  };
  const accountDocKind = name => {
    const ext = String(name || '').split('.').pop().toLowerCase();
    if (ext === 'pdf') return 'pdf';
    if (['xls', 'xlsx', 'csv', 'numbers'].includes(ext)) return 'sheet';
    if (['png', 'jpg', 'jpeg', 'webp', 'heic', 'gif'].includes(ext)) return 'image';
    if (['txt', 'ofx', 'qfx', 'json', 'md', 'xml'].includes(ext)) return 'text';
    return 'file';
  };
  const formatDocSize = bytes => {
    const n = Math.max(0, Number(bytes) || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0).replace(/\.0$/, '')} KB`;
    return `${(n / 1024 / 1024).toFixed(1).replace(/\.0$/, '')} MB`;
  };
  const formatDocTime = value => {
    const raw = String(value || '').trim();
    if (!raw) return '—';
    const iso = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}${/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? '' : 'Z'}`;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return raw.slice(0, 16);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const accountDocumentById = id => state.accountDocuments.find(d => d.id === Number(id));
  const accountDocumentsFor = accountId => state.accountDocuments.filter(d => d.accountId === String(accountId));

  function setAccountDocsBusy(busy) {
    state.accountDocsBusy = Boolean(busy);
    const busyEl = $('#acct-docs-busy');
    if (busyEl) busyEl.hidden = !state.accountDocsBusy;
    const drop = $('#acct-docs-drop');
    if (drop) drop.classList.toggle('is-busy', state.accountDocsBusy);
  }

  function renderAccountDocs() {
    const acct = accountById(state.accountDocsAccountId);
    if (!acct) {
      state.accountDocsAccountId = null;
      const overlay = $('#modal-account-docs');
      if (overlay && overlay.classList.contains('on')) closeOverlays();
      return;
    }
    const docs = accountDocumentsFor(acct.id);
    const sub = $('#acct-docs-sub');
    if (sub) sub.textContent = `${acct.name} · ${docs.length} 个文件`;
    const list = $('#acct-docs-list');
    if (list) {
      list.innerHTML = docs.length
        ? docs.map(doc => {
            const kind = accountDocKind(doc.originalFilename);
            const editing = state.accountDocsEditingId === doc.id;
            return `
              <div class="acct-doc-item${editing ? ' is-editing' : ''}" data-doc-id="${doc.id}">
                <span class="acct-doc-ic kind-${kind}" aria-hidden="true">${ACCOUNT_DOC_ICONS[kind] || ACCOUNT_DOC_ICONS.file}</span>
                <div class="acct-doc-main">
                  ${editing
                    ? `<div class="acct-doc-rename">
                        <input type="text" class="acct-doc-rename-input" data-doc-rename-input value="${esc(doc.originalFilename)}" autocomplete="off" spellcheck="false" aria-label="重命名历史明细文件">
                        <button type="button" class="mini-btn" data-doc-rename-save="${doc.id}">保存</button>
                        <button type="button" class="mini-btn" data-doc-rename-cancel="${doc.id}">取消</button>
                      </div>`
                    : `<button type="button" class="acct-doc-name" data-doc-open="${doc.id}" title="打开 ${esc(doc.originalFilename)}">${esc(doc.originalFilename)}</button>`}
                  <div class="acct-doc-meta">
                    <span>${formatDocSize(doc.fileSize)}</span><i></i><span>${esc(formatDocTime(doc.createdAt))}</span>${doc.note ? `<i></i><span class="acct-doc-note">${esc(doc.note)}</span>` : ''}
                  </div>
                </div>
                ${editing ? '' : `<span class="acct-doc-acts">
                  <button type="button" class="acct-doc-act" data-doc-rename="${doc.id}" title="重命名" aria-label="重命名 ${esc(doc.originalFilename)}">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m13.5 7.5 3 3"/></svg>
                  </button>
                  <button type="button" class="acct-doc-act danger" data-doc-del="${doc.id}" title="删除" aria-label="删除 ${esc(doc.originalFilename)}">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15"/><path d="M9.5 7V4.8h5V7"/><path d="M6.8 7l.8 12.2h8.8L17.2 7"/><path d="M10.2 10.5v5.5M13.8 10.5v5.5"/></svg>
                  </button>
                </span>`}
              </div>`;
          }).join('')
        : `<div class="acct-docs-empty"><b>还没有历史明细文件</b><span>可以把银行账单、流水导出等文件拖到这里，或点击上方上传。</span></div>`;
    }
    const sum = $('#acct-docs-sum');
    if (sum) {
      sum.textContent = docs.length
        ? `共 ${docs.length} 个文件 · ${formatDocSize(docs.reduce((total, doc) => total + doc.fileSize, 0))}`
        : '支持拖拽上传，AI 也可以通过 MCP 管理';
    }
    setAccountDocsBusy(state.accountDocsBusy);
    if (state.accountDocsEditingId) {
      requestAnimationFrame(() => {
        const input = $('#acct-docs-list [data-doc-rename-input]');
        if (!input) return;
        input.focus();
        const dot = input.value.lastIndexOf('.');
        input.setSelectionRange(0, dot > 0 ? dot : input.value.length);
      });
    }
  }

  function openAccountDocs(accountId) {
    const acct = accountById(String(accountId));
    if (!acct) return;
    state.accountDocsAccountId = String(accountId);
    state.accountDocsEditingId = null;
    state.accountDocsBusy = false;
    renderAccountDocs();
    openOverlay('#modal-account-docs');
  }

  const readAccountDocBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = () => reject(new Error(`读取 ${file.name} 失败`));
    reader.readAsDataURL(file);
  });

  async function uploadAccountDocuments(accountId, payloads) {
    if (!payloads?.length || state.accountDocsBusy) return;
    if (!window.electronAPI?.addFinanceAccountDocumentFile) { toast('当前环境不支持上传'); return; }
    state.accountDocsEditingId = null;
    setAccountDocsBusy(true);
    let added = 0;
    try {
      for (const payload of payloads) {
        if (!payload) continue;
        if ((Number(payload.size) || 0) > 50 * 1024 * 1024) throw new Error(`${payload.name || '文件'} 超过 50MB`);
        await window.electronAPI.addFinanceAccountDocumentFile(Number(accountId), payload);
        added += 1;
      }
      await refreshFromDb();
      renderAll();
      if (added) toast(`已添加 ${added} 个历史明细文件`);
    } catch (err) {
      if (added) {
        try { await refreshFromDb(); renderAll(); } catch { /* ignore */ }
      }
      toast(cleanIpcError(err));
    } finally {
      setAccountDocsBusy(false);
    }
  }

  async function pickAccountDocuments() {
    const acctId = state.accountDocsAccountId;
    if (!acctId || state.accountDocsBusy) return;
    if (!window.electronAPI?.pickFinanceAccountDocuments) { toast('当前环境不支持上传'); return; }
    try {
      const picked = await window.electronAPI.pickFinanceAccountDocuments();
      if (!picked || picked.cancelled || !Array.isArray(picked) || !picked.length) return;
      await uploadAccountDocuments(acctId, picked);
    } catch (err) {
      toast(cleanIpcError(err));
    }
  }

  async function handleAccountDocFiles(fileList) {
    const acctId = state.accountDocsAccountId;
    if (!acctId || state.accountDocsBusy) return;
    const files = [...(fileList || [])];
    if (!files.length) return;
    try {
      const payloads = [];
      for (const file of files) {
        if (file.size > 50 * 1024 * 1024) throw new Error(`${file.name} 超过 50MB`);
        payloads.push({
          name: file.name,
          size: file.size,
          mime_type: file.type || 'application/octet-stream',
          bufferBase64: await readAccountDocBase64(file)
        });
      }
      await uploadAccountDocuments(acctId, payloads);
    } catch (err) {
      toast(err.message || '读取文件失败');
    }
  }

  async function openAccountDocument(id) {
    if (!window.electronAPI?.openFinanceAccountDocument) return;
    try {
      const res = await window.electronAPI.openFinanceAccountDocument(Number(id));
      if (res && res.success === false) toast(res.error || '无法打开历史明细文件');
    } catch (err) { toast(cleanIpcError(err)); }
  }

  async function saveAccountDocumentRename(id) {
    const input = $('#acct-docs-list [data-doc-rename-input]');
    if (!input) return;
    const name = input.value.trim();
    if (!name) { toast('文件名不能为空'); input.focus(); return; }
    const doc = accountDocumentById(id);
    if (!doc) return;
    if (name === doc.originalFilename) {
      state.accountDocsEditingId = null;
      renderAccountDocs();
      return;
    }
    try {
      await window.electronAPI.renameFinanceAccountDocument(Number(id), name);
      state.accountDocsEditingId = null;
      await refreshFromDb();
      renderAll();
      toast(`已重命名为「${name}」`);
    } catch (err) { toast(cleanIpcError(err)); }
  }

  async function removeAccountDocument(id) {
    const doc = accountDocumentById(id);
    if (!doc) return;
    if (!window.confirm(`确认删除历史明细「${doc.originalFilename}」？\n文件会被永久删除，无法恢复。`)) return;
    try {
      await window.electronAPI.deleteFinanceAccountDocument(Number(id));
      if (state.accountDocsEditingId === Number(id)) state.accountDocsEditingId = null;
      await refreshFromDb();
      renderAll();
      toast(`已删除「${doc.originalFilename}」`);
    } catch (err) { toast(cleanIpcError(err)); }
  }

  const acctDocsListEl = $('#acct-docs-list');
  if (acctDocsListEl) {
    acctDocsListEl.addEventListener('click', e => {
      const openBtn = e.target.closest('[data-doc-open]');
      if (openBtn) { openAccountDocument(openBtn.dataset.docOpen); return; }
      const renameBtn = e.target.closest('[data-doc-rename]');
      if (renameBtn) { state.accountDocsEditingId = Number(renameBtn.dataset.docRename); renderAccountDocs(); return; }
      const saveBtn = e.target.closest('[data-doc-rename-save]');
      if (saveBtn) { saveAccountDocumentRename(saveBtn.dataset.docRenameSave); return; }
      const cancelBtn = e.target.closest('[data-doc-rename-cancel]');
      if (cancelBtn) { state.accountDocsEditingId = null; renderAccountDocs(); return; }
      const delBtn = e.target.closest('[data-doc-del]');
      if (delBtn) { removeAccountDocument(delBtn.dataset.docDel); return; }
    });
    acctDocsListEl.addEventListener('keydown', e => {
      const input = e.target.closest('[data-doc-rename-input]');
      if (!input) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        const item = input.closest('[data-doc-id]');
        if (item) saveAccountDocumentRename(item.dataset.docId);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        state.accountDocsEditingId = null;
        renderAccountDocs();
      }
    });
  }
  const acctDocsDropEl = $('#acct-docs-drop');
  if (acctDocsDropEl) {
    acctDocsDropEl.addEventListener('click', () => pickAccountDocuments());
    acctDocsDropEl.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickAccountDocuments(); }
    });
  }
  const acctDocsModalEl = $('#modal-account-docs .acct-docs-modal');
  if (acctDocsModalEl) {
    const setDocsDragActive = active => {
      acctDocsModalEl.classList.toggle('is-dragging', active);
      acctDocsDropEl?.classList.toggle('drag', active);
    };
    acctDocsModalEl.addEventListener('dragenter', e => {
      if (!state.accountDocsAccountId) return;
      if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
      e.preventDefault();
      setDocsDragActive(true);
    });
    acctDocsModalEl.addEventListener('dragover', e => {
      if (!state.accountDocsAccountId) return;
      if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      setDocsDragActive(true);
    });
    acctDocsModalEl.addEventListener('dragleave', e => {
      if (!acctDocsModalEl.contains(e.relatedTarget)) setDocsDragActive(false);
    });
    acctDocsModalEl.addEventListener('drop', e => {
      if (!state.accountDocsAccountId) return;
      e.preventDefault();
      setDocsDragActive(false);
      if (state.accountDocsBusy) return;
      handleAccountDocFiles(e.dataTransfer?.files);
    });
  }

  /* ══════════════ 渲染：分类 ══════════════ */
  let catEditKind = 'expense';
  let catEditOldName = null;
  let catModalIcon = 'tag';
  let catModalColor = '#ff9f0a';

  function renderCategoryIconGrid() {
    const grid = $('#cat-icon-grid');
    if (!grid) return;
    grid.innerHTML = CATEGORY_ICON_KEYS.map(key =>
      `<button type="button" class="cat-icon-opt${key === catModalIcon ? ' on' : ''}" data-cat-icon="${key}" role="option" aria-selected="${key === catModalIcon}" title="${key}">${iconSvgByKey(key)}</button>`
    ).join('');
    grid.querySelectorAll('[data-cat-icon]').forEach(btn => btn.addEventListener('click', () => {
      catModalIcon = btn.dataset.catIcon;
      renderCategoryIconGrid();
      sfx('tick', { volume: .22 });
    }));
  }

  function renderCategoryColorPicker() {
    const wrap = $('#cat-color-swatches');
    if (wrap) {
      const current = String(catModalColor || '').toLowerCase();
      wrap.innerHTML = CATEGORY_COLOR_PALETTE.map(color =>
        `<button type="button" class="cat-color-opt${color.toLowerCase() === current ? ' on' : ''}" style="--c:${color}" data-cat-color="${color}" role="option" aria-selected="${color.toLowerCase() === current}" title="${color}" aria-label="${color}"></button>`
      ).join('');
      wrap.querySelectorAll('[data-cat-color]').forEach(btn => btn.addEventListener('click', () => {
        catModalColor = btn.dataset.catColor;
        renderCategoryColorPicker();
        sfx('tick', { volume: .22 });
      }));
    }
    const input = $('#cat-color-input');
    if (input && /^#[0-9a-f]{6}$/i.test(String(catModalColor))) input.value = catModalColor;
  }

  const catColorInput = $('#cat-color-input');
  if (catColorInput) {
    catColorInput.addEventListener('input', e => {
      catModalColor = e.target.value;
      renderCategoryColorPicker();
    });
  }

  function openCategoryModal(kind = 'expense', editName = null, presetName = '') {
    catEditKind = kind === 'income' ? 'income' : 'expense';
    catEditOldName = editName;
    const isEdit = editName !== null;
    const title = $('#cat-title');
    const label = catEditKind === 'income' ? '收入' : '支出';
    if (title) title.textContent = isEdit ? `编辑${label}分类` : `新建${label}分类`;
    const input = $('#cat-name');
    if (input) input.value = isEdit ? editName : presetName;
    const currentIcon = isEdit ? (state.categoryIcons[catEditKind]?.[editName] || '') : '';
    if (currentIcon) {
      catModalIcon = currentIcon;
    } else {
      const nameForDefault = isEdit ? editName : (presetName || '');
      const used = new Set([
        ...Object.values(state.categoryIcons.expense || {}),
        ...Object.values(state.categoryIcons.income || {})
      ]);
      const preferred = DEFAULT_CATEGORY_ICONS[catEditKind]?.[nameForDefault];
      catModalIcon = preferred && !used.has(preferred)
        ? preferred
        : (CATEGORY_ICON_KEYS.find(k => !used.has(k)) || 'tag');
    }
    const colorName = isEdit ? editName : (presetName || '');
    if (!colorName) {
      const usedColors = new Set(Object.values(state.categoryColors?.[catEditKind] || {}).filter(Boolean));
      catModalColor = CATEGORY_COLOR_PALETTE.find(c => !usedColors.has(c)) || CATEGORY_COLOR_PALETTE[0];
    } else {
      catModalColor = categoryColor(colorName, catEditKind);
    }
    renderCategoryColorPicker();
    renderCategoryIconGrid();
    openOverlay('#modal-category');
    setTimeout(() => input && input.focus(), 30);
  }

  function renderCategories() {
    const col = (title, kind, list) => {
      const counts = {};
      state.transactions.filter(t => t.type === kind).forEach(t => { counts[t.category] = (counts[t.category] || 0) + 1; });
      return `
        <div class="panel">
          <div class="group-lbl">${title} <span>${list.length} 个</span></div>
          <div class="cat-list">
            ${list.map(c => {
              const color = categoryColor(c, kind);
              const textColor = categoryTextColor(c, kind);
              return `
              <div class="cat-item" data-cat-row="${kind}:${esc(c)}">
                <span class="cat-ic" style="color:${color}">${categoryIconSvg(kind, c)}</span>
                <span class="cat-color-dot" style="--c:${color}"></span>
                <span class="nm" style="color:${textColor}">${esc(c)}</span>
                <span class="cnt">${counts[c] || 0} 笔</span>
                <span class="cat-actions">
                  <button class="act-btn" data-cat-edit="${kind}:${esc(c)}" title="编辑分类" aria-label="编辑分类">
                    <svg viewBox="0 0 24 24"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="M13.5 6.5l3 3"/></svg>
                  </button>
                  <button class="act-btn del" data-cat-del="${kind}:${esc(c)}" title="删除分类" aria-label="删除分类">
                    <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>
                  </button>
                </span>
              </div>`;
            }).join('')}
          </div>
          <div class="add-inline">
            <input type="text" data-cat-input="${kind}" placeholder="添加${kind === 'expense' ? '支出' : '收入'}分类，如：宠物">
            <button class="btn sm" data-cat-add="${kind}">添加</button>
          </div>
        </div>`;
    };
    $('#cat-cols').innerHTML =
      col('支出分类', 'expense', state.categories.expense) +
      col('收入分类', 'income', state.categories.income);

    $$('[data-cat-row]').forEach(row => {
      row.addEventListener('click', e => {
        if (e.target.closest('[data-cat-del]')) return;
        const [kind, ...rest] = row.dataset.catRow.split(':');
        openCategoryModal(kind, rest.join(':'));
      });
    });

    $$('[data-cat-add]').forEach(btn => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.catAdd;
        const input = $(`[data-cat-input="${kind}"]`);
        const name = input.value.trim();
        if (!name) { input.focus(); return; }
        if (state.categories[kind].includes(name)) { toast('这个分类已经存在'); return; }
        openCategoryModal(kind, null, name);
      });
    });
    $$('[data-cat-input]').forEach(input => {
      input.addEventListener('keydown', e => { if (e.key === 'Enter') $(`[data-cat-add="${input.dataset.catInput}"]`).click(); });
    });
    $$('[data-cat-del]').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.stopPropagation();
        const [kind, ...rest] = btn.dataset.catDel.split(':');
        const name = rest.join(':');
        if (state.transactions.some(t => t.type === kind && t.category === name)) {
          toast(`「${name}」下面还有流水，不能删除`);
          return;
        }
        try {
          if (window.electronAPI?.deleteFinanceCategory) {
            await window.electronAPI.deleteFinanceCategory({ kind, name });
            await refreshFromDb();
          } else {
            state.categories[kind] = state.categories[kind].filter(c => c !== name);
            if (state.categoryIcons?.[kind]) delete state.categoryIcons[kind][name];
            if (state.categoryColors?.[kind]) delete state.categoryColors[kind][name];
          }
          if (state.filterCategory === name) state.filterCategory = 'all';
          renderAll();
          toast(`已删除分类「${name}」`);
        } catch (err) { toast(cleanIpcError(err)); }
      });
    });
    renderCategorySubtabs();
  }

  /* ══════════════ 渲染：分类统计 ══════════════ */
  function categoryStatsData() {
    const mode = state.catStatsMode === 'year' ? 'year' : 'month';
    const kind = state.catStatsKind === 'income' ? 'income' : 'expense';
    const kindLabel = kind === 'income' ? '收入' : '支出';
    const periodKey = mode === 'year' ? String(state.catStatsYear) : String(state.catStatsMonth);
    const list = state.transactions.filter(t => {
      if (t.type !== kind) return false;
      const d = String(t.date || '');
      return mode === 'year' ? d.startsWith(periodKey) : d.slice(0, 7) === periodKey;
    });
    const map = new Map();
    let total = 0;
    for (const t of list) {
      const name = t.category || '未分类';
      const amount = Number(t.amount) || 0;
      const entry = map.get(name) || { name, amount: 0, count: 0 };
      entry.amount += amount;
      entry.count += 1;
      total += amount;
      map.set(name, entry);
    }
    const rows = [...map.values()]
      .filter(r => r.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .map(r => ({ ...r, color: categoryColor(r.name, kind) }));
    const periodLabel = mode === 'year'
      ? `${periodKey} 年`
      : (() => { const [y, m] = String(periodKey).split('-'); return `${y} 年 ${Number(m)} 月`; })();
    return { mode, kind, kindLabel, rows, total, count: list.length, periodLabel, top: rows[0] || null };
  }

  function renderCategoryStats() {
    const data = categoryStatsData();
    const label = $('#catstats-period-label'); if (label) label.textContent = data.periodLabel;
    const title = $('#catstats-title'); if (title) title.textContent = `${data.kindLabel}分类统计`;
    const sub = $('#catstats-sub'); if (sub) sub.textContent = `${data.periodLabel} · 按分类汇总`;
    const meta = $('#catstats-meta'); if (meta) meta.textContent = `${data.rows.length} 个分类 · ${data.count} 笔`;
    const modeWrap = $('#catstats-mode');
    if (modeWrap) {
      modeWrap.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.catstatmode === data.mode));
      updateSegThumb(modeWrap);
    }
    const kindWrap = $('#catstats-kind');
    if (kindWrap) {
      kindWrap.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.catstatkind === data.kind));
      updateSegThumb(kindWrap);
    }
    const cards = $('#catstats-cards');
    if (cards) {
      const top = data.top;
      let avg = 0;
      if (data.mode === 'year') avg = data.total / 12;
      else {
        const [y, m] = String(state.catStatsMonth).split('-').map(Number);
        avg = data.total / Math.max(1, new Date(y, m, 0).getDate());
      }
      cards.innerHTML = `
        <div class="catstat-card" style="--i:0">
          <span class="catstat-card-k">${data.kindLabel}合计</span>
          <b class="catstat-card-v" data-stat-v="total">¥${money(data.total)}</b>
          <small>${esc(data.periodLabel)}</small>
        </div>
        <div class="catstat-card" style="--i:1">
          <span class="catstat-card-k">交易笔数</span>
          <b class="catstat-card-v" data-stat-v="count">${fmt2(data.count)} 笔</b>
          <small>${data.mode === 'year' ? '年度累计' : '当月合计'}</small>
        </div>
        <div class="catstat-card" style="--i:2">
          <span class="catstat-card-k">使用分类</span>
          <b class="catstat-card-v">${data.rows.length} 类</b>
          <small>${top ? esc(top.name) + ' 最高' : '暂无记录'}</small>
        </div>
        <div class="catstat-card" style="--i:3">
          <span class="catstat-card-k">${data.mode === 'year' ? '月均' : '日均'}</span>
          <b class="catstat-card-v" data-stat-v="avg">¥${money(avg)}</b>
          <small>${top ? `最高 ¥${money(top.amount)}` : '暂无记录'}</small>
        </div>`;
      const totalEl = cards.querySelector('[data-stat-v="total"]');
      const countEl = cards.querySelector('[data-stat-v="count"]');
      const avgEl = cards.querySelector('[data-stat-v="avg"]');
      if (totalEl) { totalEl.textContent = '¥0.00'; springSet(totalEl, data.total, v => '¥' + money(v)); }
      if (countEl) { countEl.textContent = '0 笔'; springSet(countEl, data.count, v => Math.round(v).toLocaleString('zh-CN') + ' 笔'); }
      if (avgEl) { avgEl.textContent = '¥0.00'; springSet(avgEl, avg, v => '¥' + money(v)); }
    }
    const listEl = $('#catstats-list');
    if (!listEl) return;
    if (!data.rows.length) {
      listEl.innerHTML = `<div class="catstats-empty"><b>该周期暂无${data.kindLabel}分类记录</b><span>切换周期或记一笔${data.kindLabel}后再查看统计</span></div>`;
      return;
    }
    listEl.innerHTML = data.rows.map((row, i) => {
      const pct = data.total > 0 ? (row.amount / data.total) * 100 : 0;
      const pctTxt = pct >= 10 ? pct.toFixed(0) : pct.toFixed(1);
      return `
        <div class="catstat-row" role="button" tabindex="0" aria-label="查看${esc(row.name)}${data.kindLabel}明细" style="--i:${i};--c:${row.color}">
          <div class="catstat-main">
            <span class="catstat-rank">${i + 1}</span>
            <span class="catstat-ic" style="color:${categoryTextColor(row.name, data.kind)}">${categoryIconSvg(data.kind, row.name)}</span>
            <span class="catstat-name">${esc(row.name)}</span>
            <span class="catstat-count">${row.count} 笔</span>
            <span class="catstat-amt">¥${money(row.amount)}</span>
            <span class="catstat-pct">${pctTxt}%</span>
            <span class="catstat-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6"/></svg></span>
          </div>
          <div class="catstat-bar"><i style="width:${pct.toFixed(2)}%"></i></div>
        </div>`;
    }).join('');
    const periodKey = data.mode === 'year' ? String(state.catStatsYear) : String(state.catStatsMonth);
    listEl.querySelectorAll('.catstat-row').forEach((el, i) => {
      const row = data.rows[i];
      if (!row) return;
      const open = () => openCategoryDetail(row.name, data.kind, data.mode, periodKey);
      el.addEventListener('click', open);
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    });
  }

  /* ══════════════ 分类明细子页面 ══════════════ */
  function scrollCategoriesTop() {
    const view = $('#view-categories');
    if (!view) return;
    const rect = view.getBoundingClientRect();
    if (rect.top < 0 || rect.top > window.innerHeight * 0.4) {
      const top = window.scrollY + rect.top - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: REDUCE_MOTION ? 'auto' : 'smooth' });
    }
  }

  function openCategoryDetail(name, kind, mode, periodKey) {
    state.catDetail = { name, kind, mode, periodKey };
    state.categorySub = 'stats';
    sfx('tick', { volume: .26 });
    renderCategorySubtabs();
    scrollCategoriesTop();
  }

  function closeCategoryDetail() {
    if (!state.catDetail) return;
    state.catDetail = null;
    state.categorySub = 'stats';
    sfx('tick', { volume: .22 });
    renderCategorySubtabs();
    scrollCategoriesTop();
  }

  function categoryDetailData() {
    const detail = state.catDetail;
    if (!detail) return null;
    const kind = detail.kind === 'income' ? 'income' : 'expense';
    const kindLabel = kind === 'income' ? '收入' : '支出';
    const mode = detail.mode === 'year' ? 'year' : 'month';
    const periodKey = String(detail.periodKey || '');
    const periodLabel = mode === 'year'
      ? `${periodKey} 年`
      : (() => { const [y, m] = periodKey.split('-'); return `${y} 年 ${Number(m)} 月`; })();
    const list = state.transactions.filter(t => {
      if (t.type !== kind) return false;
      if ((t.category || '未分类') !== detail.name) return false;
      const d = String(t.date || '');
      return mode === 'year' ? d.startsWith(periodKey) : d.slice(0, 7) === periodKey;
    }).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || b.id - a.id);
    const total = list.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const count = list.length;
    const days = new Set(list.map(t => String(t.date || '').slice(0, 10))).size;
    let avg = 0;
    if (mode === 'year') avg = total / 12;
    else {
      const [y, m] = periodKey.split('-').map(Number);
      avg = total / Math.max(1, new Date(y, m, 0).getDate());
    }
    const maxTx = list.reduce((m, t) => (!m || t.amount > m.amount ? t : m), null);
    return {
      name: detail.name, kind, kindLabel, mode, periodKey, periodLabel,
      list, total, count, days, avg, maxTx,
      color: categoryColor(detail.name, kind)
    };
  }

  function renderCategoryDetail() {
    const el = $('#cat-sub-detail');
    if (!el) return;
    const data = categoryDetailData();
    if (!data) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    const textColor = categoryTextColor(data.name, data.kind);
    let listHtml = '';
    if (!data.list.length) {
      listHtml = `<div class="catstats-empty"><b>该周期暂无${esc(data.name)}${data.kindLabel}记录</b><span>返回分类统计查看其他分类或周期</span></div>`;
    } else {
      const groups = new Map();
      for (const t of data.list) {
        const key = String(t.date || '').slice(0, 10);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(t);
      }
      let body = '';
      let animIdx = 0;
      const nextDelay = () => Math.min(animIdx++, 14);
      for (const [date, items] of groups) {
        const dayTotal = items.reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const d = new Date(date + 'T00:00:00');
        const label = `${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${weekday(date)}`;
        body += `<tr class="date-row" style="--i:${nextDelay()}"><td colspan="4">${label}<span class="stats">${items.length} 笔 · ${data.kindLabel} ${money(dayTotal)}</span></td></tr>`;
        body += items.map(t => {
          const acct = accountById(t.accountId);
          const acctHtml = acct ? `<span class="acct-cell">${acctGlyph(acct)} ${esc(acct.name)}</span>` : '<span class="faint">—</span>';
          const sign = t.type === 'income' ? '+' : '−';
          const amtClass = t.type === 'income' ? 'pos' : 'neg';
          return `<tr class="row" data-detail-tx="${t.id}" style="--i:${nextDelay()}">
            <td class="time">${esc(t.time || '—')}</td>
            <td class="desc"><b>${esc(t.desc || '未命名')}</b>${t.note ? `<span class="note">${esc(t.note)}</span>` : ''}</td>
            <td>${acctHtml}</td>
            <td class="amt"><span class="${amtClass}">${sign}${money(t.amount)}</span></td>
          </tr>`;
        }).join('');
      }
      listHtml = `<table class="ledger detail-ledger"><thead><tr><th>时间</th><th>说明</th><th>账户</th><th class="r">金额</th></tr></thead><tbody>${body}</tbody></table>`;
    }
    const avgLabel = data.mode === 'year' ? '月均' : '日均';
    const avgHint = data.mode === 'year' ? '按 12 个月分摊' : '按当月自然日分摊';
    el.innerHTML = `
      <div class="catdetail-top">
        <button type="button" class="catdetail-back" id="catdetail-back">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>
          返回分类统计
        </button>
        <span class="catdetail-crumb">分类统计 <i>/</i> <b>${esc(data.name)}</b></span>
      </div>
      <div class="catdetail-hero" style="--c:${data.color}">
        <span class="catdetail-ic" style="color:${textColor}">${categoryIconSvg(data.kind, data.name)}</span>
        <div class="catdetail-hero-main">
          <h3>${esc(data.name)}</h3>
          <p>${data.kindLabel}明细 · ${esc(data.periodLabel)} · ${data.count} 笔${data.days ? ` · 分布于 ${data.days} 天` : ''}</p>
        </div>
        <span class="catdetail-tag" style="color:${textColor};background:color-mix(in srgb, ${data.color} 12%, #fff)">${data.kindLabel} · ${data.mode === 'year' ? '年度' : '月度'}</span>
      </div>
      <div class="catstats-cards" id="catdetail-cards">
        <div class="catstat-card" style="--i:0">
          <span class="catstat-card-k">${data.kindLabel}合计</span>
          <b class="catstat-card-v" data-detail-v="total">¥${money(data.total)}</b>
          <small>${esc(data.periodLabel)}</small>
        </div>
        <div class="catstat-card" style="--i:1">
          <span class="catstat-card-k">交易笔数</span>
          <b class="catstat-card-v" data-detail-v="count">${data.count} 笔</b>
          <small>${data.days ? `分布于 ${data.days} 天` : (data.mode === 'year' ? '年度累计' : '当月合计')}</small>
        </div>
        <div class="catstat-card" style="--i:2">
          <span class="catstat-card-k">${avgLabel}</span>
          <b class="catstat-card-v" data-detail-v="avg">¥${money(data.avg)}</b>
          <small>${avgHint}</small>
        </div>
        <div class="catstat-card" style="--i:3">
          <span class="catstat-card-k">单笔最高</span>
          <b class="catstat-card-v" data-detail-v="max">¥${money(data.maxTx ? data.maxTx.amount : 0)}</b>
          <small>${data.maxTx ? esc(data.maxTx.desc || '未命名') : '暂无记录'}</small>
        </div>
      </div>
      <div class="panel catdetail-panel">
        <div class="catstats-head">
          <div>
            <h3>${esc(data.name)} · ${data.kindLabel}明细</h3>
            <p>${esc(data.periodLabel)} · 点击任意流水可编辑</p>
          </div>
          <span class="catstats-head-meta">共 ${data.count} 笔</span>
        </div>
        <div class="catdetail-list">${listHtml}</div>
        ${data.list.length ? `<div class="ledger-foot"><span>显示 ${data.count} 笔${data.kindLabel}</span><span>${esc(data.periodLabel)}</span></div>` : ''}
      </div>`;
    const back = el.querySelector('#catdetail-back');
    if (back) back.addEventListener('click', closeCategoryDetail);
    const totalEl = el.querySelector('[data-detail-v="total"]');
    if (totalEl) { totalEl.textContent = '¥0.00'; springSet(totalEl, data.total, v => '¥' + money(v)); }
    const countEl = el.querySelector('[data-detail-v="count"]');
    if (countEl) { countEl.textContent = '0 笔'; springSet(countEl, data.count, v => Math.round(v).toLocaleString('zh-CN') + ' 笔'); }
    const avgEl = el.querySelector('[data-detail-v="avg"]');
    if (avgEl) { avgEl.textContent = '¥0.00'; springSet(avgEl, data.avg, v => '¥' + money(v)); }
    const maxEl = el.querySelector('[data-detail-v="max"]');
    if (maxEl) { maxEl.textContent = '¥0.00'; springSet(maxEl, data.maxTx ? data.maxTx.amount : 0, v => '¥' + money(v)); }
    el.querySelectorAll('[data-detail-tx]').forEach(tr => {
      tr.addEventListener('click', () => openQuickModal(Number(tr.dataset.detailTx)));
    });
  }

  function renderCategorySubtabs() {
    const isStats = state.categorySub === 'stats';
    const detail = isStats ? state.catDetail : null;
    $$('#cat-subtabs button').forEach(btn => btn.classList.toggle('on', btn.dataset.catsub === state.categorySub));
    const manage = $('#cat-sub-manage');
    const stats = $('#cat-sub-stats');
    const detailEl = $('#cat-sub-detail');
    if (manage) manage.hidden = isStats;
    if (stats) stats.hidden = !isStats || !!detail;
    if (detailEl) detailEl.hidden = !detail;
    updateSegThumb($('#cat-subtabs'));
    if (isStats && detail) {
      renderCategoryDetail();
    } else if (isStats) {
      if (detailEl) { detailEl.hidden = true; detailEl.innerHTML = ''; }
      renderCategoryStats();
      requestAnimationFrame(() => {
        updateSegThumb($('#catstats-mode'));
        updateSegThumb($('#catstats-kind'));
      });
    }
  }

  /* ══════════════ 视图切换 ══════════════ */
  function setView(view) {
    if (view !== 'overview') clearStbScrub();
    if (view !== 'categories' && state.catDetail) state.catDetail = null;
    state.view = view;
    const topbar = $('.topbar');
    if (topbar) topbar.classList.toggle('is-hidden', view === 'accounts' || view === 'categories' || view === 'investment' || view === 'fixed');
    const seek = $('#seek');
    if (seek) seek.dataset.off = view === 'ledger' ? 'false' : 'true';
    if (view !== 'ledger') {
      const searchField = $('#search-input');
      if (searchField && document.activeElement === searchField) searchField.blur();
    }
    syncDockActive(view);
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + view));
    const names = { overview: '总览', ledger: '流水', accounts: '账户', investment: '投资', fixed: '固定资产', categories: '分类' };
    const crumb = $('#crumb-view');
    if (crumb) crumb.textContent = names[view] || '总览';
    window.dispatchEvent(new CustomEvent('bm-finance-view', { detail: { view } }));
    requestAnimationFrame(() => {
      updateSegThumb($('#type-tabs'));
      updateSegThumb($('#ledger-range'));
      if (view === 'categories') {
        updateSegThumb($('#cat-subtabs'));
        updateSegThumb($('#catstats-mode'));
        updateSegThumb($('#catstats-kind'));
      }
      if (view === 'overview') renderStackedBars(false);
    });
  }

  function renderAll() {
    resetTxHayCache();
    renderMonthUI();
    renderSummary();
    renderPeriodSummary();
    renderBalanceCard();
    renderOverviewAccounts();
    renderRing();
    renderOverviewRecent();
    renderFilters();
    renderLedger();
    renderAccounts();
    renderCategories();
    updateSegThumb($('#type-tabs'));
    updateSegThumb($('#ledger-range'));
    if (state.view === 'overview') renderStackedBars(false, true);
    if (state.accountDocsAccountId) renderAccountDocs();
    const editDocsBtn = $('#acct-edit-docs');
    if (editDocsBtn && !editDocsBtn.hidden) {
      const editAcct = accountById(editDocsBtn.dataset.accountId || '');
      const editDocsCount = $('#acct-edit-docs-count');
      if (editAcct && editDocsCount) editDocsCount.textContent = String(editAcct.docCount || 0);
    }
  }

  /* ══════════════ 弹层通用 ══════════════ */
  function openOverlay(id) {
    $$('.overlay').forEach(o => { o.classList.remove('on'); o.setAttribute('aria-hidden', 'true'); });
    const el = $(id);
    el.classList.add('on');
    el.setAttribute('aria-hidden', 'false');
    sfx('wisp', { volume: .22 });
    requestAnimationFrame(() => {
      $$('[data-lbi]').forEach(r => { if (r._layoutLbi) r._layoutLbi(); if (r._syncLbi) r._syncLbi(); });
      updateSegThumb($('#quick-type'));
    });
  }
  function closeOverlays() {
    $$('.overlay').forEach(o => { o.classList.remove('on'); o.setAttribute('aria-hidden', 'true'); });
    state.accountDocsAccountId = null;
    state.accountDocsEditingId = null;
    state.accountDocsBusy = false;
    const docsModal = $('#modal-account-docs .acct-docs-modal');
    if (docsModal) docsModal.classList.remove('is-dragging');
    $('#acct-docs-drop')?.classList.remove('drag', 'is-busy');
    const busyEl = $('#acct-docs-busy');
    if (busyEl) busyEl.hidden = true;
  }
  $$('[data-close]').forEach(b => b.addEventListener('click', closeOverlays));
  $$('.overlay').forEach(o => o.addEventListener('click', e => { if (e.target === o) closeOverlays(); }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if ($('.overlay.on')) closeOverlays();
      else if (state.view === 'categories' && state.catDetail) closeCategoryDetail();
      else if (state.view === 'ledger' && (state.search || $('#search-input')?.value)) {
        clearSearch({ close: true });
        $('#search-input')?.blur();
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      if (state.view !== 'ledger' || $('.overlay.on')) return;
      e.preventDefault();
      window.__focusSeek?.();
    }
  });

  /* ══════════════ 记一笔 / 编辑 ══════════════ */
  const quick = {
    editingId: null,
    type: 'expense',
    category: '餐饮'
  };

  function accountOptions(select, selectedId, excludeId) {
    select.innerHTML = state.accounts
      .filter(a => a.id !== excludeId)
      .map(a => `<option value="${a.id}">${esc(a.name)}${a.note ? ' · ' + esc(a.note) : ''}</option>`)
      .join('');
    if (selectedId && select.querySelector(`option[value="${selectedId}"]`)) select.value = selectedId;
  }

  function renderQuickCategories() {
    const wrap = $('#quick-categories');
    const list = state.categories[quick.type] || [];
    wrap.innerHTML = list.map(c => `<button class="cat-chip ${quick.category === c ? 'on' : ''}" style="color:${categoryTextColor(c, quick.type)}" data-qcat="${esc(c)}"><span class="cat-chip-ic">${categoryIconSvg(quick.type, c)}</span>${esc(c)}</button>`).join('');
    wrap.querySelectorAll('[data-qcat]').forEach(btn => {
      btn.addEventListener('click', () => { quick.category = btn.dataset.qcat; renderQuickCategories(); });
    });
  }

  function applyQuickTypeUI() {
    const isTransfer = quick.type === 'transfer';
    $('#field-category').hidden = isTransfer;
    $('#field-to-account').hidden = !isTransfer;
    $('#label-account').textContent = isTransfer ? '转出账户' : '账户';
    // 转账：日期独占一行，转出 / 转入并排
    $('#field-date').classList.toggle('full', isTransfer);
    if (isTransfer) {
      const from = $('#quick-account').value;
      accountOptions($('#quick-to-account'), $('#quick-to-account').value, from);
    }
    if (!isTransfer) {
      quick.category = state.categories[quick.type].includes(quick.category)
        ? quick.category : state.categories[quick.type][0];
      renderQuickCategories();
    } else {
      const from = $('#quick-account').value;
      accountOptions($('#quick-account'), from);
      const toSel = $('#quick-to-account');
      accountOptions(toSel, toSel.value, from);
    }
  }

  function openQuickModal(editId = null, presetType = null) {
    quick.editingId = editId;
    const tx = editId ? state.transactions.find(t => t.id === editId) : null;
    $('#quick-title').textContent = tx ? '编辑流水' : '记一笔';
    $('#quick-sub').textContent = tx ? '修改后会更新这条流水' : '手动记录会带来源标记，可随时修改';
    $('#quick-amount').value = tx ? String(tx.amount) : '';
    $('#quick-date').value = tx ? tx.date : (state.month === TODAY_MONTH ? TODAY : `${state.month}-01`);
    $('#quick-desc').value = tx ? tx.desc : '';
    $('#quick-note').value = tx ? (tx.note || '') : '';
    quick.type = tx ? tx.type : (presetType || 'expense');
    quick.category = tx && tx.category ? tx.category : '餐饮';
    $$('#quick-type button').forEach(b => b.classList.toggle('on', b.dataset.qtype === quick.type));

    accountOptions($('#quick-account'), tx ? tx.accountId : 'alipay');
    accountOptions($('#quick-to-account'), tx ? tx.toAccountId : 'cmb-credit', $('#quick-account').value);
    $('#quick-marker').textContent = tx ? (tx.src || '') : '';
    applyQuickTypeUI();
    $$('#quick-type button').forEach(b => b.classList.toggle('on', b.dataset.qtype === quick.type));
    syncLabelInputs();
    openOverlay('#modal-quick');
    requestAnimationFrame(() => updateSegThumb($('#quick-type')));
    setTimeout(() => $('#quick-amount').focus(), 30);
  }

  $$('#quick-type button').forEach(btn => {
    btn.addEventListener('click', () => {
      quick.type = btn.dataset.qtype;
      $$('#quick-type button').forEach(b => b.classList.toggle('on', b === btn));
      updateSegThumb($('#quick-type'));
      applyQuickTypeUI();
    });
  });
  $('#quick-account').addEventListener('change', () => {
    if (quick.type === 'transfer') applyQuickTypeUI();
  });
  function pad(n) { return String(n).padStart(2, '0'); }
  $('#quick-save').addEventListener('click', async () => {
    const amount = parseFloat($('#quick-amount').value.replace(/,/g, ''));
    if (!amount || amount <= 0) { toast('请输入正确的金额'); $('#quick-amount').focus(); return; }
    const date = $('#quick-date').value || (state.month === TODAY_MONTH ? TODAY : `${state.month}-01`);
    const accountId = $('#quick-account').value;
    const toAccountId = $('#quick-to-account').value;
    if (quick.type === 'transfer' && accountId === toAccountId) { toast('转出和转入账户不能相同'); return; }
    let desc = $('#quick-desc').value.trim();
    const note = $('#quick-note').value.trim();
    if (!desc) desc = quick.type === 'transfer' ? '账户互转' : (quick.category || '手动记账');
    const now = new Date();
    const time = pad(now.getHours()) + ':' + pad(now.getMinutes());
    const markerId = date.replaceAll('-', '') + '-' + Math.round(amount) + '-' + Math.floor(Math.random() * 90 + 10);
    const marker = `[src:manual:${markerId}]`;
    const existing = quick.editingId ? state.transactions.find(t => t.id === quick.editingId) : null;
    const payload = {
      date, time: existing ? existing.time : time, desc, note,
      type: quick.type, amount,
      category: quick.type === 'transfer' ? '' : quick.category,
      accountId: Number(accountId),
      toAccountId: quick.type === 'transfer' ? Number(toAccountId) : null,
      src: existing ? (existing.src || marker) : marker
    };
    try {
      if (window.electronAPI?.createFinanceTransaction) {
        if (quick.editingId) await window.electronAPI.updateFinanceTransaction(quick.editingId, payload);
        else await window.electronAPI.createFinanceTransaction(payload);
        await refreshFromDb();
        if (!quick.editingId) {
          // 新交易时间由 DB 默认补，如果 payload.time 为空沿用当前时间
        }
      } else if (quick.editingId) {
        const tx = state.transactions.find(t => t.id === quick.editingId);
        if (!tx) return;
        Object.assign(tx, { date, desc, type: quick.type, amount, category: payload.category, accountId, toAccountId: quick.type === 'transfer' ? toAccountId : null, note, src: tx.src || marker });
      } else {
        state.transactions.push({ id: Date.now(), ...payload, accountId, toAccountId: quick.type === 'transfer' ? toAccountId : null });
      }
      state.month = monthKey(date);
      state.summaryYear = state.month.slice(0, 4);
      state.dateFrom = ''; state.dateTo = '';
      closeOverlays();
      renderAll();
      if (state.view === 'overview') renderStackedBars(true, true);
      if (quick.editingId) toast('已更新这笔流水');
      else {
        const typeLabel = { expense: '支出', income: '收入', transfer: '转账' }[quick.type];
        toast(`已记入${typeLabel} ¥${money(amount)}`);
      }
    } catch (err) { toast(err.message || '保存失败'); }
  });

  /* ══════════════ 新建 / 编辑账户 ══════════════ */
  let acctColor = SWATCHES[0];
  let acctEditId = null;
  function renderAcctSwatches() {
    if (!$('#acct-swatches')) return;
    $('#acct-swatches').innerHTML = SWATCHES.map(c => `<button class="swatch ${c === acctColor ? 'on' : ''}" style="--c:${c}" data-swatch="${c}" aria-label="选择颜色"></button>`).join('');
    $$('#acct-swatches [data-swatch]').forEach(b => {
      b.addEventListener('click', () => { acctColor = b.dataset.swatch; renderAcctSwatches(); });
    });
  }
  function openAccountModal(editId = null) {
    acctEditId = editId;
    const a = editId ? accountById(editId) : null;
    $('#acct-title').textContent = a ? '编辑账户' : '新建账户';
    $('#acct-sub').textContent = a ? '修改名称、类型或余额，不会影响已有流水' : '资产账户会计入总资产，信用卡计入总负债';
    $('#acct-save').textContent = a ? '保存修改' : '创建账户';
    $('#acct-name').value = a ? a.name : '';
    $('#acct-type').value = a ? a.type : 'bank';
    $('#acct-balance').value = a ? String(Math.abs(a.balance)) : '';
    $('#acct-note').value = a ? (a.note || '') : '';
    acctColor = a ? a.color : SWATCHES[Math.floor(Math.random() * SWATCHES.length)];
    renderAcctSwatches();
    const docsBtn = $('#acct-edit-docs');
    if (docsBtn) {
      docsBtn.hidden = !a;
      docsBtn.dataset.accountId = a ? a.id : '';
      const count = $('#acct-edit-docs-count');
      if (count) count.textContent = String(a?.docCount || 0);
    }
    const deleteBtn = $('#acct-edit-delete');
    if (deleteBtn) {
      deleteBtn.hidden = !a;
      deleteBtn.dataset.accountId = a ? a.id : '';
    }
    openOverlay('#modal-account');
    setTimeout(() => $('#acct-name').focus(), 30);
  }
  $('#open-account').addEventListener('click', () => openAccountModal(null));
  $('#open-account-top').addEventListener('click', () => openAccountModal(null));
  $('#acct-edit-docs')?.addEventListener('click', () => {
    if (acctEditId) openAccountDocs(acctEditId);
  });
  $('#acct-edit-delete')?.addEventListener('click', () => {
    const id = $('#acct-edit-delete')?.dataset.accountId || acctEditId;
    if (id) deleteAccountFromModal(id);
  });
  $('#acct-save').addEventListener('click', async () => {
    const name = $('#acct-name').value.trim();
    if (!name) { toast('请填写账户名称'); $('#acct-name').focus(); return; }
    if (state.accounts.some(a => a.name === name && a.id !== acctEditId)) { toast('已有同名账户'); return; }
    const type = $('#acct-type').value;
    let balance = parseFloat(($('#acct-balance').value || '0').replace(/,/g, ''));
    if (Number.isNaN(balance)) balance = 0;
    if (type === 'credit' && balance > 0) balance = -balance;
    if (type !== 'credit' && balance < 0 && acctEditId === null) balance = Math.abs(balance);
    const note = $('#acct-note').value.trim();
    try {
      if (window.electronAPI?.createFinanceAccount) {
        if (acctEditId) await window.electronAPI.updateFinanceAccount(Number(acctEditId), { name, type, balance, note });
        else await window.electronAPI.createFinanceAccount({ name, type, balance, note });
        await refreshFromDb();
      } else if (acctEditId) {
        const a = accountById(acctEditId);
        if (!a) return;
        Object.assign(a, { name, type, balance, note, glyph: name.slice(0, 1) });
      } else {
        state.accounts.push({ id: 'acct' + Date.now(), name, type, glyph: name.slice(0, 1), balance, note, monthChange: 0 });
      }
      closeOverlays();
      renderAll();
      toast(acctEditId ? `已更新账户「${name}」` : `已创建账户「${name}」`);
    } catch (err) { toast(err.message || '保存失败'); }
  });

  /* ══════════════ 分类编辑弹层 ══════════════ */
  $('#cat-save').addEventListener('click', async () => {
    const name = ($('#cat-name')?.value || '').trim();
    if (!name) { toast('请填写分类名称'); return; }
    const icon = catModalIcon || 'tag';
    const color = catModalColor || categoryColor(name, catEditKind);
    try {
      if (window.electronAPI?.updateFinanceCategory) {
        if (catEditOldName !== null) {
          await window.electronAPI.updateFinanceCategory(catEditKind, catEditOldName, { name, icon, color });
          if (state.filterCategory === catEditOldName && name !== catEditOldName) state.filterCategory = name;
        } else {
          await window.electronAPI.createFinanceCategory({ kind: catEditKind, name, icon, color });
        }
        await refreshFromDb();
      } else {
        const list = state.categories[catEditKind];
        if (catEditOldName !== null) {
          if (name !== catEditOldName && list.includes(name)) throw new Error('已有同名分类');
          const idx = list.indexOf(catEditOldName);
          if (idx >= 0) list[idx] = name;
          state.transactions.forEach(t => { if (t.type === catEditKind && t.category === catEditOldName) t.category = name; });
          delete state.categoryIcons[catEditKind][catEditOldName];
          state.categoryIcons[catEditKind][name] = icon;
          if (state.categoryColors?.[catEditKind]) {
            delete state.categoryColors[catEditKind][catEditOldName];
            state.categoryColors[catEditKind][name] = color;
          }
        } else {
          if (list.includes(name)) throw new Error('这个分类已经存在');
          list.push(name);
          state.categoryIcons[catEditKind][name] = icon;
          if (state.categoryColors?.[catEditKind]) state.categoryColors[catEditKind][name] = color;
        }
      }
      closeOverlays();
      renderAll();
      toast(catEditOldName !== null ? `已更新分类「${name}」` : `已添加分类「${name}」`);
    } catch (err) { toast(err.message || '保存失败'); }
  });
  $('#cat-name').addEventListener('keydown', e => { if (e.key === 'Enter') $('#cat-save').click(); });

  /* ══════════════ 分类页 subtab / 统计交互 ══════════════ */
  $$('#cat-subtabs button').forEach(btn => btn.addEventListener('click', () => {
    const next = btn.dataset.catsub;
    if (state.categorySub === next && !state.catDetail) return;
    state.categorySub = next;
    state.catDetail = null;
    sfx('tick', { volume: .26 });
    renderCategorySubtabs();
  }));
  $$('#catstats-mode button').forEach(btn => btn.addEventListener('click', () => {
    if (state.catStatsMode === btn.dataset.catstatmode) return;
    state.catStatsMode = btn.dataset.catstatmode;
    if (state.catStatsMode === 'year') state.catStatsYear = String(state.catStatsMonth).slice(0, 4);
    else state.catStatsMonth = `${state.catStatsYear}-${String(state.catStatsMonth).slice(5, 7) || String(new Date().getMonth() + 1).padStart(2, '0')}`;
    sfx('tick', { volume: .24 });
    renderCategoryStats();
  }));
  $$('#catstats-kind button').forEach(btn => btn.addEventListener('click', () => {
    if (state.catStatsKind === btn.dataset.catstatkind) return;
    state.catStatsKind = btn.dataset.catstatkind;
    sfx('tick', { volume: .24 });
    renderCategoryStats();
  }));
  const shiftCatStatsPeriod = delta => {
    if (state.catStatsMode === 'year') state.catStatsYear = String(Number(state.catStatsYear) + delta);
    else state.catStatsMonth = shiftMonth(state.catStatsMonth, delta);
    sfx('tick', { volume: .22 });
    renderCategoryStats();
  };
  const catStatsPrev = $('#catstats-prev'); if (catStatsPrev) catStatsPrev.addEventListener('click', () => shiftCatStatsPeriod(-1));
  const catStatsNext = $('#catstats-next'); if (catStatsNext) catStatsNext.addEventListener('click', () => shiftCatStatsPeriod(1));

  /* ══════════════ Dock（竖向，复现 GlassDock 距离放大 + 滑动标签） ══════════════ */
  function initDock() {
    const dock = $('#side-dock');
    if (!dock) return;
    const items = [...dock.querySelectorAll('.gdock-item')];
    const tip = $('#dock-tip'), tipText = $('#dock-tip-text');
    const labels = { overview: '总览', ledger: '流水', accounts: '账户', investment: '投资', fixed: '固定资产', categories: '分类' };
    let hover = null, down = false;
    const setHover = idx => {
      if (hover === idx) return;
      if (idx !== null) sfx('glint', { volume: .08, pitch: .88 + idx * .05 });
      hover = idx;
      items.forEach((el, i) => {
        const d = hover === null ? 99 : Math.abs(i - hover);
        if (d <= 1) el.dataset.near = String(d); else delete el.dataset.near;
        const f = d > 2 ? 0 : (1 + Math.cos(Math.PI * d / 3)) / 2;
        const scale = 1 + (1.32 - 1) * f;
        const lift = 8 * f;
        el.style.setProperty('--dock-x', (lift * 0.7).toFixed(2) + 'px');
        el.style.setProperty('--dock-s', scale.toFixed(3));
      });
      if (hover !== null && tip && tipText) {
        const item = items[hover];
        tipText.textContent = labels[item.dataset.view] || '';
        const y = item.offsetTop + item.offsetHeight / 2 - 15;
        tip.style.setProperty('--ty', y + 'px');
        tip.style.width = (tipText.scrollWidth + 24) + 'px';
        tip.dataset.on = 'true';
      } else if (tip) tip.dataset.on = 'false';
    };
    const atY = cy => {
      let best = 0, gap = Infinity;
      items.forEach((el, i) => {
        const b = el.getBoundingClientRect();
        const d = Math.abs(cy - (b.top + b.height / 2));
        if (d < gap) { gap = d; best = i; }
      });
      return best;
    };
    dock.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' && !down) return;
      setHover(atY(e.clientY));
    });
    dock.addEventListener('pointerdown', e => { down = true; setHover(atY(e.clientY)); });
    window.addEventListener('pointerup', () => { down = false; });
    dock.addEventListener('pointerleave', () => { if (!down) setHover(null); });
    items.forEach(el => el.addEventListener('click', () => {
      sfx('tick', { volume: .4 });
      setView(el.dataset.view);
      renderAll();
    }));
  }
  function syncDockActive(view) {
    $$('#side-dock .gdock-item').forEach(b => {
      const on = b.dataset.view === view;
      b.dataset.active = on ? 'true' : 'false';
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      const dot = b.querySelector('.gdock-dot');
      if (dot) dot.dataset.on = on ? 'true' : 'false';
    });
  }

  /* ══════════════ Seek（复现 Seek：搜索图标 → 输入框） ══════════════ */
  function initSeek() {
    const root = $('#seek');
    const field = $('#search-input');
    if (!root || !field) return;
    const hit = root.querySelector('.sek-hit');
    const SHUT = 36, WIDE = 210;
    let open = false, w = SHUT, cancelAnim = null, busyTimer = 0, pressTimer = 0;
    const applyWidth = val => {
      w = val;
      const p = Math.max(0, Math.min(1, (val - SHUT) / (WIDE - SHUT)));
      const say = Math.max(0, Math.min(1, (p - .55) / .45));
      root.style.setProperty('--w', val.toFixed(2) + 'px');
      root.style.setProperty('--say', say.toFixed(3));
    };
    const toWidth = target => {
      if (cancelAnim) cancelAnim();
      cancelAnim = animateTune(w, target, 20, v => applyWidth(v));
    };
    const openNow = () => {
      root.dataset.press = 'false';
      open = true;
      root.dataset.open = 'true';
      field.tabIndex = 0;
      toWidth(WIDE);
      field.focus();
    };
    const start = () => {
      if (open) {
        field.focus();
        return;
      }
      root.dataset.press = 'true';
      sfx('wisp', { volume: .45 });
      clearTimeout(pressTimer);
      pressTimer = setTimeout(openNow, REDUCE_MOTION ? 0 : 90);
    };
    const close = () => {
      if (!open) return;
      open = false;
      root.dataset.open = 'false';
      field.tabIndex = -1;
      toWidth(SHUT);
      sfx('hush', { volume: .4 });
    };
    hit.addEventListener('click', start);
    const skin = root.querySelector('.sek-skin');
    if (skin) {
      skin.addEventListener('pointerdown', e => {
        if (!open) return;
        if (e.target === field || e.target.closest('.sek-clear')) return;
        e.preventDefault();
        field.focus();
      });
      skin.addEventListener('click', e => {
        if (!open || e.target === field || e.target.closest('.sek-clear')) return;
        field.focus();
      });
    }
    field.addEventListener('focus', () => { if (!open) start(); });
    field.addEventListener('input', () => {
      root.dataset.busy = 'true';
      clearTimeout(busyTimer);
      busyTimer = setTimeout(() => { root.dataset.busy = 'false'; }, 340);
      sfx('glint', { volume: .12 });
    });
    field.addEventListener('blur', () => { if (!field.value.trim()) close(); });
    let lx = 0, ly = 0;
    document.addEventListener('pointermove', e => {
      if (open || REDUCE_MOTION) {
        if (lx || ly) { lx = 0; ly = 0; root.style.setProperty('--lx', '0px'); root.style.setProperty('--ly', '0px'); }
        return;
      }
      const b = root.getBoundingClientRect();
      const dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
      const d = Math.hypot(dx, dy), R = 110;
      let nx = 0, ny = 0;
      if (d <= R) {
        const pull = Math.pow(1 - d / R, 1.4) * (2 + 2.5);
        nx = (dx / (d || 1)) * pull; ny = (dy / (d || 1)) * pull;
      }
      if (Math.abs(nx - lx) > .05 || Math.abs(ny - ly) > .05) {
        lx = nx; ly = ny;
        root.style.setProperty('--lx', nx.toFixed(2) + 'px');
        root.style.setProperty('--ly', ny.toFixed(2) + 'px');
      }
    }, { passive: true });
    document.addEventListener('pointerleave', () => {
      lx = 0; ly = 0; root.style.setProperty('--lx', '0px'); root.style.setProperty('--ly', '0px');
    });
    window.__openSeek = start;
    window.__focusSeek = () => {
      if (!open) {
        clearTimeout(pressTimer);
        openNow();
      }
      field.focus();
      field.select();
    };
    window.__closeSeek = close;
  }

  /* ══════════════ Liquid Create（复现 liq-create） ══════════════ */
  function initCreate() {
    const stage = $('#create-widget');
    if (!stage) return;
    const body = $('#crt-body'), btn = $('#create-btn'), say = $('#crt-say');
    const items = [...stage.querySelectorAll('.crt-item')];
    let open = false, sinkTimer = 0, animCancel = null;
    let pillW = 102, w = 102, h = 36, r = 18;
    const measurePill = () => {
      const inner = say.firstElementChild;
      const tw = inner ? inner.offsetWidth : 38;
      pillW = Math.round(14 + 14 + 6 + tw + 24);
      stage.style.setProperty('--stage-w', pillW + 'px');
      return pillW;
    };
    const setShape = () => {
      body.style.setProperty('--w', w.toFixed(2) + 'px');
      body.style.setProperty('--h', h.toFixed(2) + 'px');
      body.style.setProperty('--r', r.toFixed(2) + 'px');
    };
    const morphTo = (toW, toH, toR) => {
      if (animCancel) animCancel();
      const from = { w, h, r };
      if (REDUCE_MOTION) { w = toW; h = toH; r = toR; setShape(); return; }
      let raf = 0, last = 0, val = 0, vel = 0, cancelled = false;
      const stiffness = 420, damping = 30, mass = .5;
      const step = ts => {
        if (cancelled) return;
        if (!last) last = ts;
        const elapsed = Math.min(64, ts - last) / 1000; last = ts;
        const steps = Math.max(1, Math.ceil(elapsed / (1 / 120)));
        const dt = elapsed / steps;
        for (let i = 0; i < steps; i++) {
          const a = (-stiffness * (val - 1) - damping * vel) / mass;
          vel += a * dt; val += vel * dt;
        }
        if (Math.abs(1 - val) < 0.001 && Math.abs(vel) < 0.05) {
          w = toW; h = toH; r = toR; setShape(); raf = 0; return;
        }
        w = from.w + (toW - from.w) * val;
        h = from.h + (toH - from.h) * val;
        r = from.r + (toR - from.r) * val;
        setShape();
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      animCancel = () => { cancelled = true; if (raf) cancelAnimationFrame(raf); };
    };
    measurePill();
    w = pillW; h = 36; r = 18; setShape();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { const old = pillW; measurePill(); if (!open) { w = pillW; setShape(); } }).catch(() => {});
    }
    const openMenu = () => {
      open = true;
      btn.setAttribute('aria-expanded', 'true');
      stage.dataset.open = 'true';
      items.forEach((it, i) => { it.style.transitionDelay = (30 + i * 22) + 'ms'; });
      morphTo(196, 150, 18);
      sfx('plop', { volume: .45 });
    };
    const closeMenu = (silent = false) => {
      if (!open) return;
      open = false;
      btn.setAttribute('aria-expanded', 'false');
      stage.dataset.open = 'false';
      items.forEach(it => { it.style.transitionDelay = '0ms'; });
      morphTo(pillW, 36, 18);
      if (!silent) sfx('hush', { volume: .35 });
    };
    btn.addEventListener('click', () => {
      if (open) return;
      stage.dataset.sink = 'true';
      clearTimeout(sinkTimer);
      sinkTimer = setTimeout(() => {
        stage.dataset.sink = 'false';
        openMenu();
      }, REDUCE_MOTION ? 0 : 60);
    });
    document.addEventListener('pointerdown', e => {
      if (!open) return;
      if (!stage.contains(e.target)) closeMenu();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && open) closeMenu();
    });
    items.forEach(it => {
      const row = it.querySelector('button');
      if (!row) return;
      row.addEventListener('click', () => {
        const type = row.dataset.create;
        closeMenu(true);
        sfx('tick', { volume: .45 });
        if (type === 'account') openAccountModal(null);
        else openQuickModal(null, type);
      });
    });
    window.__closeCreate = () => closeMenu(true);
  }

  /* ══════════════ Label Input（复现 LabelInput 的 SVG 描边、缺口与字母跳动） ══════════════ */
  function mountLabelInput(root) {
    const box = root.querySelector('.lbi-box');
    const svg = root.querySelector('.lbi-ring');
    const label = root.querySelector('.lbi-label');
    const input = root.querySelector('.lbi-field');
    if (!box || !svg || !label || !input) return;
    const text = root.dataset.label || '';
    label.innerHTML = [...text].map((ch, i) => `<span style="--i:${i}">${esc(ch)}</span>`).join('');
    const r = 12, H = 46, S = .78, IN = .75, lx = 16;
    const layout = () => {
      const W = Math.max(180, box.clientWidth || 420);
      const lw = label.offsetWidth || 40;
      const x0 = Math.max(r * .6, lx - 5), x1 = lx + lw * S + 5;
      const a = r - IN, R = W - IN, B = H - IN, mid = W / 2;
      const nm = (x0 + x1) / 2;
      const gapL = `M${nm},${IN} L${x0},${IN}`;
      const gapR = `M${nm},${IN} L${x1},${IN}`;
      const right = `M${x1},${IN} L${W - r},${IN} A${a},${a} 0 0 1 ${R},${r} L${R},${H - r} A${a},${a} 0 0 1 ${W - r},${B} L${mid},${B}`;
      const left = `M${x0},${IN} L${r},${IN} A${a},${a} 0 0 0 ${IN},${r} L${IN},${H - r} A${a},${a} 0 0 0 ${r},${B} L${mid},${B}`;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<path d="${right}"/><path d="${left}"/><path class="lbi-gap" d="${gapL}" pathLength="1"/><path class="lbi-gap" d="${gapR}" pathLength="1"/>`;
      root.style.setProperty('--lbi-x', lx + 'px');
    };
    const sync = () => {
      const focused = document.activeElement === input;
      root.dataset.up = (focused || input.value.length > 0) ? 'true' : 'false';
      root.dataset.focus = focused ? 'true' : 'false';
      root.dataset.filled = input.value.length > 0 ? 'true' : 'false';
    };
    input.addEventListener('focus', () => { sync(); sfx('tick', { volume: .18, pitch: 1.08 }); });
    input.addEventListener('blur', sync);
    input.addEventListener('input', sync);
    if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(box);
    root._layoutLbi = layout;
    root._syncLbi = sync;
    layout(); sync();
    requestAnimationFrame(layout);
  }
  function syncLabelInputs() {
    $$('[data-lbi]').forEach(root => {
      if (root._layoutLbi) root._layoutLbi();
      if (root._syncLbi) root._syncLbi();
    });
  }

  /* ══════════════ Stacked bars（复现 StackedBars 的堆叠柱、悬停环/提示与日周切换） ══════════════ */
  const STB_KINDS = ['expense', 'income'];
  const stbState = {
    mode: 'Day',
    states: {
      expense: { kind: 'expense', root: null, plot: null, numEl: null, ctl: null, at: null, rs: null },
      income: { kind: 'income', root: null, plot: null, numEl: null, ctl: null, at: null, rs: null }
    }
  };
  function stbCategories(kind = 'expense') {
    const totals = new Map();
    for (const t of state.transactions) {
      if (t.type !== kind || !inMonth(t)) continue;
      const name = t.category || '未分类';
      totals.set(name, (totals.get(name) || 0) + (Number(t.amount) || 0));
    }
    return [...totals.entries()]
      .filter(([, amount]) => amount > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => ({ name, color: categoryColor(name, kind) }));
  }
  function makeStbBars(mode, cats, kind = 'expense') {
    const [yy, mm] = state.month.split('-').map(Number);
    const DAY = 86400000;
    const monthStart = Date.UTC(yy, mm - 1, 1);
    const monthEnd = Date.UTC(yy, mm, 0);
    const todayUtc = (() => {
      const [ty, tm, td] = TODAY.split('-').map(Number);
      return Date.UTC(ty, tm - 1, td);
    })();
    const LAST = state.month === TODAY_MONTH ? todayUtc : monthEnd;
    const fmtD = ms => { const d = new Date(ms); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
    const days = Math.round((LAST - monthStart) / DAY) + 1;
    const emptyVals = () => cats.map(() => 0);
    const out = [];
    if (mode === 'Day') {
      for (let i = 0; i < days; i++) {
        const ms = monthStart + i * DAY;
        const key = new Date(ms).toISOString().slice(0, 10);
        out.push({ startMs: ms, endMs: ms, key, dateFrom: key, dateTo: key, vals: emptyVals(), label: fmtD(ms), short: fmtD(ms) });
      }
    } else {
      for (let i = 0; i < days; i += 7) {
        const startMs = monthStart + i * DAY;
        const endMs = Math.min(LAST, startMs + 6 * DAY);
        const label = new Date(startMs).getUTCMonth() === new Date(endMs).getUTCMonth()
          ? `${fmtD(startMs)} – ${new Date(endMs).getUTCDate()}`
          : `${fmtD(startMs)} – ${fmtD(endMs)}`;
        out.push({
          startMs, endMs,
          dateFrom: new Date(startMs).toISOString().slice(0, 10),
          dateTo: new Date(endMs).toISOString().slice(0, 10),
          vals: emptyVals(), label, short: fmtD(startMs)
        });
      }
    }
    const dayIndex = new Map();
    if (mode === 'Day') out.forEach((b, i) => dayIndex.set(b.key, i));
    const idxByName = new Map(cats.map((c, i) => [c.name, i]));
    const otherIdx = idxByName.get('其他');
    for (const t of state.transactions) {
      if (t.type !== kind) continue;
      const dateStr = String(t.date || '').slice(0, 10);
      const ms = Date.parse(`${dateStr}T00:00:00Z`);
      if (Number.isNaN(ms) || ms < monthStart || ms > LAST) continue;
      let idx;
      if (mode === 'Day') {
        idx = dayIndex.get(dateStr);
        if (idx === undefined) continue;
      } else {
        idx = Math.floor((ms - monthStart) / (7 * DAY));
        if (idx < 0 || idx >= out.length) continue;
      }
      let cat = idxByName.get(t.category || '未分类');
      if (cat === undefined && otherIdx !== undefined) cat = otherIdx;
      if (cat === undefined) continue;
      out[idx].vals[cat] += Number(t.amount) || 0;
    }
    return out;
  }
  function renderStackedBars(popHeadline = false, reuse = false) {
    renderStackedFace('expense', popHeadline, reuse);
    renderStackedFace('income', popHeadline, reuse);
    const axisData = makeStbBars(stbState.mode, [], 'expense');
    const axisA = $('[data-stb-axis-a]');
    const axisB = $('[data-stb-axis-b]');
    if (axisA) axisA.textContent = axisData.length ? axisData[0].short : '';
    if (axisB) axisB.textContent = axisData.length ? axisData[axisData.length - 1].short : '';
  }
  function renderStackedFace(kind, popHeadline = false, reuse = false) {
    const fs = stbState.states[kind];
    const root = fs.root, plot = fs.plot, numEl = fs.numEl;
    if (!root || !plot || !numEl) return;
    const isFuture = state.month > TODAY_MONTH;
    const CW = Math.max(220, plot.clientWidth || plot.getBoundingClientRect().width || 437);
    const CH = Math.max(24, Math.round(plot.clientHeight || 46));
    const LIFT = 2, SEG_GAP = 1.8, TIP_W = 124;
    const cats = isFuture ? [] : stbCategories(kind);
    const catKey = cats.map(c => c.name).join('|');
    const data = isFuture ? [] : makeStbBars(stbState.mode, cats, kind);
    const n = Math.max(1, data.length);
    const hasData = !isFuture && data.some(b => b.vals.some(v => v > 0));
    const kindLabel = kind === 'income' ? '收入' : '支出';
    if (!hasData) {
      fs.at = null;
      fs.rs = null;
      root.removeAttribute('data-scrub');
      plot.innerHTML = `<div class="stb-empty">${isFuture ? `未来月份暂无${kindLabel}记录` : `该时段暂无${kindLabel}记录`}</div>`;
      numEl.innerHTML = `<span class="stb-digit">0.00</span>`;
      return;
    }
    const gap = 5;
    const g = n > 1 ? Math.max(1, Math.min(gap, (CW - 3 * n) / (n - 1))) : 0;
    const bw = (CW - g * (n - 1)) / n;
    const r = Math.min(2.5, bw / 2);
    root.style.setProperty('--stb-r', r + 'px');
    root.style.setProperty('--stb-rr', (r + 3) + 'px');
    const totals = data.map(b => b.vals.reduce((s, v) => s + v, 0));
    const maxLog = Math.max(1e-6, ...totals.map(v => Math.log1p(v || 0)));
    const maxBarHeight = CH - LIFT - 1;
    const distributeHeights = (vals, budget, minH) => {
      const heights = vals.map(() => 0);
      let unresolved = vals.map((v, k) => ({ v, k })).filter(x => x.v > 0);
      if (!unresolved.length) return heights;
      let remaining = Math.max(budget, unresolved.length * minH);
      while (unresolved.length) {
        const sumV = unresolved.reduce((s, x) => s + x.v, 0) || 1;
        const next = [];
        let fixed = false;
        for (const item of unresolved) {
          const h = remaining * item.v / sumV;
          if (h < minH) {
            heights[item.k] = minH;
            remaining -= minH;
            fixed = true;
          } else {
            next.push(item);
          }
        }
        if (!fixed) {
          const nextSum = next.reduce((s, x) => s + x.v, 0) || 1;
          for (const item of next) heights[item.k] = remaining * item.v / nextSum;
          break;
        }
        unresolved = next;
      }
      return heights;
    };
    const layout = data.map((b, i) => {
      const total = totals[i] || 0;
      const posCount = b.vals.filter(v => v > 0).length;
      if (!(total > 0) || !posCount) {
        return { segs: b.vals.map(() => ({ bottom: 0, h: 0 })), top: 0 };
      }
      const minH = 1.4;
      const segGap = posCount > 1
        ? Math.min(SEG_GAP, Math.max(0.5, (maxBarHeight - posCount * minH) / (posCount - 1)))
        : 0;
      const dayHeight = (Math.log1p(total) / maxLog) * maxBarHeight;
      const segmentBudget = Math.max(posCount * minH, dayHeight - segGap * (posCount - 1));
      const heights = distributeHeights(b.vals, segmentBudget, minH);
      let y = 0;
      const segs = b.vals.map((v, k) => {
        if (!(v > 0)) return { bottom: y, h: 0 };
        const h = heights[k];
        const s = { bottom: y, h };
        y += h + segGap;
        return s;
      });
      return { segs, top: y > 0 ? Math.max(0, y - segGap) : 0 };
    });
    const total = totals.reduce((s, v) => s + v, 0);
    numEl.innerHTML = [...money(total)].map((ch, i) =>
      `<span class="stb-digit"${popHeadline ? ` data-pop style="--i:${i}"` : ''}>${esc(ch)}</span>`
    ).join('');
    const existingCols = plot.querySelectorAll('.stb-col').length === n && plot.querySelector('.stb-ring');
    const canReuse = reuse && existingCols && fs.rs && fs.rs.catKey === catKey;
    const applyBarGeom = () => {
      data.forEach((_, i) => {
        const col = layout[i];
        plot.querySelectorAll(`.stb-bar[data-col="${i}"]`).forEach((el, k) => {
          el.style.bottom = (1 + LIFT + col.segs[k].bottom) + 'px';
          el.style.height = col.segs[k].h + 'px';
        });
      });
    };
    if (canReuse) {
      applyBarGeom();
    } else {
      let colsHtml = `<span class="stb-base"></span>`;
      data.forEach((_, i) => {
        const left = i * (bw + g);
        const segs = layout[i].segs.map((s, k) =>
          `<span class="stb-bar" data-col="${i}" data-k="${k}" style="--c:${cats[k].color};--i:${i};bottom:${1 + LIFT}px;height:0px"></span>`
        ).join('');
        colsHtml += `<div class="stb-col" data-col="${i}" style="left:${left.toFixed(2)}px;width:${bw.toFixed(2)}px">
          ${segs}
        </div>`;
      });
      colsHtml += `<span class="stb-ring" data-stb-ring aria-hidden="true" style="width:${(bw + 6).toFixed(2)}px;transform:translate(0px,0px);height:0px"></span>
        <div class="stb-tip" data-stb-tip style="width:${TIP_W}px;transform:translate(0px,var(--ty,0px))" aria-hidden="true"></div>`;
      plot.innerHTML = colsHtml;
      requestAnimationFrame(() => requestAnimationFrame(() => { if (plot.isConnected) applyBarGeom(); }));
    }
    const ringEl = plot.querySelector('[data-stb-ring]'), tipEl = plot.querySelector('[data-stb-tip]');
    const ringX = createSpringValue(0, { stiffness: 380, damping: 34 }, v => { if (ringEl) ringEl.style.transform = `translate(${v.toFixed(2)}px, ${ringH.current().toFixed(2)}px)`; });
    const ringY = createSpringValue(0, { stiffness: 380, damping: 34 }, v => { if (ringEl) ringEl.style.transform = `translate(${ringX.current().toFixed(2)}px, ${v.toFixed(2)}px)`; });
    const ringH = createSpringValue(0, { stiffness: 380, damping: 34 }, v => { if (ringEl) { ringEl.style.height = v.toFixed(2) + 'px'; } });
    const tipX = createSpringValue(0, { stiffness: 380, damping: 34 }, v => { if (tipEl) tipEl.style.transform = `translate(${v.toFixed(2)}px, var(--ty, 0px))`; });
    fs.rs = { kind, data, totals, layout, bw, g, CH, LIFT, TIP_W, CW, n, cats, catKey, ringX, ringY, ringH, tipX, ringEl, tipEl, was: null, lastHeard: -1 };
    if (fs.at !== null) {
      const at = Math.min(fs.at, n - 1);
      const cur = data[at];
      if (cur && cur.vals.some(v => v > 0)) updateStbScrub(at, kind);
      else updateStbScrub(null, kind);
    }
  }
  function fmt2(v) { return Math.round(v).toLocaleString('zh-CN'); }
  function clearStbScrub() {
    STB_KINDS.forEach(kind => {
      const fs = stbState.states[kind];
      fs.at = null;
      if (fs.root) fs.root.removeAttribute('data-scrub');
      if (fs.plot) fs.plot.querySelectorAll('.stb-col[data-on]').forEach(el => el.removeAttribute('data-on'));
      if (fs.rs) { fs.rs.was = null; fs.rs.lastHeard = -1; }
    });
  }
  function setStbMode(mode) {
    if (stbState.mode === mode) return;
    stbState.mode = mode;
    STB_KINDS.forEach(kind => {
      const ctl = stbState.states[kind].ctl;
      if (!ctl) return;
      ctl.dataset.mode = mode;
      ctl.querySelectorAll('.stb-tab').forEach(btn => {
        if (btn.dataset.stbmode === mode) btn.setAttribute('data-on', '');
        else btn.removeAttribute('data-on');
      });
    });
    renderStackedBars(true, true);
    clearStbScrub();
  }
  function updateStbScrub(idx, kind = 'expense') {
    const fs = stbState.states[kind];
    const rs = fs.rs, root = fs.root, plot = fs.plot;
    if (!rs || !root || !plot) return;
    if (idx === null || idx < 0 || idx >= rs.n) {
      fs.at = null;
      root.removeAttribute('data-scrub');
      plot.querySelectorAll('.stb-col[data-on]').forEach(el => el.removeAttribute('data-on'));
      rs.was = null;
      return;
    }
    const hit = rs.data[idx];
    if (!hit || (rs.totals[idx] || 0) === 0) {
      updateStbScrub(null, kind);
      return;
    }
    fs.at = idx;
    root.setAttribute('data-scrub', '');
    plot.querySelectorAll('.stb-col').forEach(el => {
      if (Number(el.dataset.col) === idx) el.setAttribute('data-on', ''); else el.removeAttribute('data-on');
    });
    const L = rs.layout[idx];
    const left = idx * (rs.bw + rs.g);
    const x = left - 3;
    const y = Math.max(0, rs.CH - rs.LIFT - L.top - 3);
    const h = L.top + rs.LIFT + 6;
    const right = left + rs.bw + 8;
    const tx = (right + rs.TIP_W <= rs.CW || left - 8 - rs.TIP_W < 0)
      ? Math.min(rs.CW - rs.TIP_W, right)
      : left - 8 - rs.TIP_W;
    const instant = rs.was === null;
    rs.ringX.set(x, instant); rs.ringY.set(y, instant); rs.ringH.set(h, instant); rs.tipX.set(tx, instant);
    rs.was = idx;
    const cur = rs.data[idx];
    const allRows = cur.vals.map((v, k) => ({ v, k })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    const rows = allRows.slice(0, 9);
    const rest = allRows.slice(9);
    const restTotal = rest.reduce((s, x) => s + x.v, 0);
    if (rs.tipEl) {
      rs.tipEl.innerHTML = `
        <div class="stb-tip-head"><span>${esc(cur.label)}</span><b>${money(rs.totals[idx])}</b></div>
        ${rows.map(({ v, k }) => `<div class="stb-tip-row"><i style="--c:${rs.cats[k].color}"></i><span>${esc(rs.cats[k].name)}</span><b>${money(v)}</b></div>`).join('')}
        ${rest.length ? `<div class="stb-tip-row" data-more><i></i><span>其余 ${rest.length} 类</span><b>${money(restTotal)}</b></div>` : ''}`;
      const cardEl = $('#stb');
      const cardRect = (cardEl || root).getBoundingClientRect();
      const plotRect = plot.getBoundingClientRect();
      const available = Math.max(48, cardRect.bottom - plotRect.top - 8);
      const tipHeight = rs.tipEl.offsetHeight;
      rs.tipEl.style.setProperty('--ty', (tipHeight > available ? available - tipHeight : 0).toFixed(1) + 'px');
    }
    if (idx !== rs.lastHeard) {
      rs.lastHeard = idx;
      const ratio = Math.max(0, Math.min(1, rs.totals[idx] / 2500));
      sfx('tick', { volume: .22, pitch: .82 + ratio * .5 });
    }
  }
  function initStackedBars() {
    STB_KINDS.forEach(kind => {
      const fs = stbState.states[kind];
      const root = kind === 'income' ? $('#stb-income-mini') : $('#stb-expense-mini');
      if (!root) return;
      fs.root = root;
      fs.plot = root.querySelector('[data-stb-plot]');
      fs.numEl = root.querySelector('[data-stb-num]');
      fs.ctl = $('#stb-ctl');
      const plot = fs.plot;
      if (!plot) return;
      const pick = e => {
        const b = plot.getBoundingClientRect();
        if (!b.width) return null;
        const n = fs.rs ? fs.rs.n : 1;
        const i = Math.floor(((e.clientX - b.left) / b.width) * n);
        return Math.max(0, Math.min(n - 1, i));
      };
      let pointerDown = null;
      let dragged = false;
      plot.addEventListener('pointerdown', e => {
        dragged = false;
        pointerDown = { x: e.clientX, y: e.clientY };
        try { plot.setPointerCapture(e.pointerId); } catch (err) {}
        updateStbScrub(pick(e), kind);
      });
      plot.addEventListener('pointermove', e => {
        if (pointerDown && (Math.abs(e.clientX - pointerDown.x) > 4 || Math.abs(e.clientY - pointerDown.y) > 4)) dragged = true;
        updateStbScrub(pick(e), kind);
      });
      plot.addEventListener('pointerup', e => {
        pointerDown = null;
        try { plot.releasePointerCapture(e.pointerId); } catch (err) {}
        if (e.pointerType !== 'mouse') updateStbScrub(null, kind);
      });
      plot.addEventListener('pointercancel', () => { pointerDown = null; dragged = false; updateStbScrub(null, kind); });
      plot.addEventListener('pointerleave', () => updateStbScrub(null, kind));
      plot.addEventListener('click', e => {
        if (dragged) { dragged = false; return; }
        const rs = fs.rs;
        if (!rs) return;
        const idx = pick(e);
        if (idx === null || !((rs.totals[idx] || 0) > 0)) return;
        const bar = rs.data[idx];
        if (!bar) return;
        const from = bar.dateFrom || bar.key;
        const to = bar.dateTo || from;
        if (!from) return;
        state.month = monthKey(from);
        state.summaryYear = state.month.slice(0, 4);
        state.dateFrom = from;
        state.dateTo = to;
        state.filterAccount = 'all';
        state.filterCategory = 'all';
        state.txType = kind === 'income' ? 'income' : 'all';
        state.ledgerRange = 'month';
        clearSearch({ render: false, close: true });
        $$('#type-tabs button').forEach(b => b.classList.toggle('on', b.dataset.type === state.txType));
        sfx('latch', { volume: .34 });
        clearStbScrub();
        setView('ledger');
        renderAll();
      });
    });
    const ctl = $('#stb-ctl');
    if (ctl) {
      ctl.querySelectorAll('.stb-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.stbmode;
          if (mode === stbState.mode) return;
          setStbMode(mode);
          sfx('latch', { volume: .35 });
        });
      });
    }
    renderStackedBars(false);
  }

  /* ══════════════ Pull（复现 Pull 下拉刷新） ══════════════ */
  function initPull() {
    const view = $('#view-overview'), sheet = $('#pull-sheet'), goo = $('#pull-goo');
    if (!view || !sheet || !goo) return;
    const drops = [...goo.querySelectorAll('.drop')];
    const THRESHOLD = 58, RESISTANCE = 50, R = 700 - (RESISTANCE / 100) * 380;
    const DEADZONE = 4, SQUASH = 8, GROW = 110;
    let grab = null, phase = 'idle', at = 0, raw = 0, cancelHome = null, workTimer = 0;
    const setDots = spread => {
      drops.forEach((el, i) => {
        const a = (i / drops.length) * Math.PI * 2 - Math.PI / 2;
        el.style.setProperty('--dx', (Math.cos(a) * spread).toFixed(2));
        el.style.setProperty('--dy', (Math.sin(a) * spread).toFixed(2));
      });
    };
    const applyPull = v => {
      at = Math.max(0, v);
      const p = Math.max(0, Math.min(1, at / THRESHOLD));
      view.style.setProperty('--pull-p', p.toFixed(3));
      sheet.style.setProperty('--pull-at', at.toFixed(2) + 'px');
      if (phase === 'work') setDots(10);
      else setDots(13 - (13 - 2.6) * p);
    };
    setDots(13);
    const arm = () => { if (phase === 'hold' && at >= THRESHOLD) sfx('glint', { volume: .12, pitch: 1.1 }); };
    const home = () => {
      if (cancelHome) cancelHome();
      const from = at;
      if (from === 0) { applyPull(0); return; }
      cancelHome = animateTune(from, 0, 58, v => applyPull(v), () => { phase = 'idle'; view.removeAttribute('data-holding'); view.removeAttribute('data-phase'); applyPull(0); });
    };
    const refresh = () => {
      phase = 'work';
      view.dataset.phase = 'work';
      setDots(10);
      clearTimeout(workTimer);
      workTimer = setTimeout(async () => {
        try { await refreshFromDb(); } catch (err) { /* noop */ }
        sfx('landed', { volume: .45 });
        phase = 'idle';
        view.removeAttribute('data-phase');
        const from = at;
        cancelHome = animateTune(from, 0, 58, v => applyPull(v), () => { view.removeAttribute('data-holding'); phase = 'idle'; applyPull(0); });
        renderAll();
        toast('已刷新 · 账本已同步');
      }, 1150);
    };
    const interactive = target => target.closest('button, a, input, select, textarea, .stb, .crt-stage, .sek, .ov-account, .recent-row, .fpr-part, .gdock-item');
    view.addEventListener('pointerdown', e => {
      if (phase === 'work' || window.scrollY > 0) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (interactive(e.target)) return;
      grab = { x: e.clientX, y: e.clientY, on: false };
    });
    window.addEventListener('pointermove', e => {
      if (!grab) return;
      const dy = e.clientY - grab.y, dx = e.clientX - grab.x;
      if (!grab.on) {
        if (dy < -DEADZONE) { grab = null; return; }
        if (Math.abs(dx) > DEADZONE && Math.abs(dx) > Math.abs(dy)) { grab = null; return; }
        if (dy < DEADZONE) return;
        if (window.scrollY > 0) { grab = null; return; }
        grab.on = true; phase = 'hold';
        if (cancelHome) { cancelHome(); cancelHome = null; }
        view.dataset.holding = 'true';
      }
      raw = Math.max(0, dy);
      const drawn = (R * raw) / (R + raw);
      applyPull(drawn);
      arm();
    }, { passive: true });
    const done = () => {
      if (!grab) return;
      const wasOn = grab.on;
      grab = null;
      if (!wasOn) return;
      view.removeAttribute('data-holding');
      if (phase === 'hold' && at >= THRESHOLD) {
        applyPull(THRESHOLD);
        sfx('wisp', { volume: .45 });
        refresh();
      } else if (phase === 'hold') {
        home();
      }
    };
    window.addEventListener('pointerup', done);
    window.addEventListener('pointercancel', done);
  }
  window.addEventListener('resize', () => {
    clearTimeout(window.__stbResizeTimer);
    window.__stbResizeTimer = setTimeout(() => {
      if (state.view === 'overview') renderStackedBars(false);
    }, 160);
  });

  /* ══════════════ 页头与筛选事件 ══════════════ */
  const legacyQuickBtn = $('#open-quick');
  if (legacyQuickBtn) legacyQuickBtn.addEventListener('click', () => openQuickModal(null));
  $('#privacy-btn').addEventListener('click', () => {
    sfx('tick', { volume: .4 });
    state.privacy = !state.privacy;
    savePrivacy(state.privacy);
    renderAll();
    toast(state.privacy ? '隐私模式已开启：账户金额已隐藏' : '已显示账户金额');
  });
  /* dock 事件在 initDock 中绑定 */
  $$('#type-tabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      sfx('tick', { volume: .22 });
      state.txType = btn.dataset.type;
      $$('#type-tabs button').forEach(b => b.classList.toggle('on', b === btn));
      updateSegThumb($('#type-tabs'));
      renderLedger();
    });
  });
  $$('#ledger-range button').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.lrange;
      if (next === state.ledgerRange && !normalizeSearchTerms().length) return;
      sfx('tick', { volume: .22 });
      if (normalizeSearchTerms().length) clearSearch({ render: false, close: true });
      state.ledgerRange = next;
      state.dateFrom = ''; state.dateTo = '';
      syncLedgerRangeUI(false);
      updateSegThumb($('#ledger-range'));
      renderLedger();
    });
  });
  $('#filter-account').addEventListener('change', e => { sfx('tick', { volume: .2 }); state.filterAccount = e.target.value; renderAll(); });
  $('#filter-category').addEventListener('change', e => { sfx('tick', { volume: .2 }); state.filterCategory = e.target.value; renderAll(); });
  $('#clear-filters').addEventListener('click', () => {
    state.filterAccount = 'all'; state.filterCategory = 'all';
    state.dateFrom = ''; state.dateTo = '';
    clearSearch({ render: false, close: true });
    renderAll();
  });
  const searchInputEl = $('#search-input');
  if (searchInputEl) {
    let searchComposing = false;
    const flushSearchRender = () => {
      clearTimeout(searchDebounceTimer);
      state.search = searchInputEl.value;
      setSearchInputValue(searchInputEl.value);
      renderFilterChips();
      renderLedger({ animate: false });
    };
    const scheduleSearchRender = () => {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(flushSearchRender, 90);
    };
    searchInputEl.addEventListener('compositionstart', () => { searchComposing = true; });
    searchInputEl.addEventListener('compositionend', () => {
      searchComposing = false;
      state.search = searchInputEl.value;
      setSearchInputValue(searchInputEl.value);
      scheduleSearchRender();
    });
    searchInputEl.addEventListener('input', e => {
      if (searchComposing || e.isComposing) return;
      state.search = searchInputEl.value;
      setSearchInputValue(searchInputEl.value);
      scheduleSearchRender();
    });
    searchInputEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        flushSearchRender();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        clearSearch({ close: true });
        searchInputEl.blur();
      }
    });
  }
  const searchClearBtn = $('#search-clear');
  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', e => {
      e.stopPropagation();
      clearSearch({ render: true, close: false });
      $('#search-input')?.focus();
    });
  }
  const ledgerWrapEl = $('#ledger-wrap');
  if (ledgerWrapEl) {
    ledgerWrapEl.addEventListener('click', async e => {
      const clearSearchBtn = e.target.closest('[data-clear-search]');
      if (clearSearchBtn) {
        clearSearch({ render: true, close: false });
        $('#search-input')?.focus();
        return;
      }
      const editBtn = e.target.closest('[data-edit]');
      if (editBtn) {
        e.stopPropagation();
        openQuickModal(Number(editBtn.dataset.edit));
        return;
      }
      const delBtn = e.target.closest('[data-del]');
      if (delBtn) {
        e.stopPropagation();
        const id = Number(delBtn.dataset.del);
        const t = state.transactions.find(x => x.id === id);
        if (!t) return;
        try {
          if (window.electronAPI?.deleteFinanceTransaction) {
            await window.electronAPI.deleteFinanceTransaction(id);
            await refreshFromDb();
          } else {
            state.transactions = state.transactions.filter(x => x.id !== id);
          }
          renderAll();
          toast(`已删除「${t.desc}」`);
        } catch (err) { toast(err.message || '删除失败'); }
        return;
      }
      const row = e.target.closest('tr.row');
      if (row) openQuickModal(Number(row.dataset.id));
    });
  }
  $$('[data-goto]').forEach(btn => btn.addEventListener('click', () => { setView(btn.dataset.goto); renderAll(); }));
  const stepMonth = delta => {
    state.month = shiftMonth(state.month, delta);
    state.summaryYear = state.month.slice(0, 4);
    state.dateFrom = ''; state.dateTo = '';
    clearStbScrub();
    renderAll();
    if (state.view === 'overview') renderStackedBars(true, true);
  };
  const monthPrev = $('#month-prev'); if (monthPrev) monthPrev.addEventListener('click', () => stepMonth(-1));
  const monthNext = $('#month-next'); if (monthNext) monthNext.addEventListener('click', () => stepMonth(1));
  const stepSummaryYear = delta => {
    const years = availableSummaryYears();
    const cur = getSummaryYear();
    const idx = years.indexOf(cur);
    const next = idx >= 0 ? years[idx + delta] : null;
    if (!next) return;
    state.summaryYear = next;
    balState.scrub = null;
    sfx('tick', { volume: .24 });
    renderMonthUI();
    renderPeriodSummary();
    renderBalanceCard();
    renderRing();
  };
  const syPrev = $('#summary-year-prev'); if (syPrev) syPrev.addEventListener('click', e => { e.stopPropagation(); stepSummaryYear(-1); });
  const syNext = $('#summary-year-next'); if (syNext) syNext.addEventListener('click', e => { e.stopPropagation(); stepSummaryYear(1); });
  $$('#summary-range button').forEach(btn => btn.addEventListener('click', () => {
    if (state.range === btn.dataset.range) return;
    state.range = btn.dataset.range;
    balState.scrub = null;
    sfx('tick', { volume: .24 });
    renderPeriodSummary();
    updateSegThumb($('#summary-range'));
    renderBalanceCard();
  }));

  window.addEventListener('resize', () => {
    updateSegThumb($('#type-tabs'));
    updateSegThumb($('#ledger-range'));
    updateSegThumb($('#quick-type'));
    updateSegThumb($('#cat-subtabs'));
    updateSegThumb($('#catstats-mode'));
    updateSegThumb($('#catstats-kind'));
  });

  // 从本地 SQLite 加载账本数据
  await refreshFromDb();
  if (state.transactions.length && !state.transactions.some(t => inMonth(t, state.month))) {
    const latest = state.transactions.map(t => monthKey(t.date)).filter(Boolean).sort().pop();
    if (latest) {
      state.month = latest;
      state.summaryYear = latest.slice(0, 4);
    }
  }

  // 初始化各组件
  $$('[data-lbi]').forEach(mountLabelInput);
  initDock();
  initSeek();
  initCreate();
  initStackedBars();

  initPull();
  initSummaryFlip();
  initRingFlip('#spending-card', '#spending-flip', '#spending-flip-btn', '#spending-flip-btn-back');
  initRingFlip('#income-card', '#income-flip', '#income-flip-btn', '#income-flip-btn-back');
  initBalanceCard();

  renderAll();
  syncDockActive(state.view);
  requestAnimationFrame(() => { updateSegThumb($('#type-tabs')); updateSegThumb($('#ledger-range')); renderStackedBars(false); syncLabelInputs(); });

  const onFinanceChanged = () => {
    clearTimeout(financeChangedTimer);
    financeChangedTimer = window.setTimeout(async () => {
      try { await refreshFromDb(); } catch (err) { /* noop */ }
      renderAll();
    }, 120);
  };
  const offFinanceChanged = window.electronAPI?.onFinanceChanged?.(onFinanceChanged);
  const onInvestmentUpdated = () => {
    clearTimeout(financeChangedTimer);
    financeChangedTimer = window.setTimeout(async () => {
      try { await refreshFromDb(); } catch (err) { /* noop */ }
      renderAll();
    }, 60);
  };
  window.addEventListener('bm-finance-investment-updated', onInvestmentUpdated);
  const onFixedUpdated = () => {
    clearTimeout(financeChangedTimer);
    financeChangedTimer = window.setTimeout(async () => {
      try { await refreshFromDb(); } catch (err) { /* noop */ }
      renderAll();
    }, 60);
  };
  window.addEventListener('bm-finance-fixed-updated', onFixedUpdated);
  disposeFinanceEvents = () => {
    clearTimeout(financeChangedTimer);
    window.removeEventListener('bm-finance-investment-updated', onInvestmentUpdated);
    window.removeEventListener('bm-finance-fixed-updated', onFixedUpdated);
    if (typeof offFinanceChanged === 'function') offFinanceChanged();
  };
})

onBeforeUnmount(() => {
  if (disposeFinanceEvents) {
    disposeFinanceEvents();
    disposeFinanceEvents = null;
  }
})
</script>

<style>

.finance-root {

    --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif;
    --bg: #ffffff;
    --board: #ffffff;
    --card: #f7f7f6;
    --surface: #f7f7f6;
    --surface-2: #f1f1f0;
    --surface-3: #ecebe7;
    --ink: #17181a;
    --ink-rgb: 23, 24, 26;
    --ink-2: #3c3b37;
    --ink-3: #5c5b56;
    --ink-4: #6f6e68;
    --ink-5: #85847e;
    --on-ink: #ffffff;
    --pane-edge: rgba(23, 24, 26, 0.08);
    --pane-edge-strong: rgba(23, 24, 26, 0.14);
    --line-soft: rgba(23, 24, 26, 0.055);
    --pick: #0d99ff;
    --signal: #2231dd;
    --ok: #15803d;
    --ember: #b8431c;
    --pos: #15803d;
    --neg: #b8431c;
  
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: 13px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
  overflow-x: clip;
  min-height: calc(100vh - var(--bm-navbar-height, 56px));
  padding-bottom: 0;
}
.finance-root *,
.finance-root *::before,
.finance-root *::after { box-sizing: border-box; }
.finance-root [hidden] { display: none !important; }
.finance-root .app {
  min-height: calc(100vh - var(--bm-navbar-height, 56px));
  margin: 0 auto;
  max-width: 1480px;
}
.finance-root .sidebar {
  top: var(--bm-navbar-height, 56px);
  height: calc(100vh - var(--bm-navbar-height, 56px));
}
.finance-root button { cursor: pointer; }
.finance-root input, .finance-root select, .finance-root textarea { font: inherit; color: inherit; }
@media (max-width: 820px) {
  .finance-root .sidebar { top: auto; height: auto; }
}

/* Bootstrap 全局样式隔离：抵消 .row / .modal / .card / .btn / .badge 与原型同名类的冲突 */
.finance-root tr.row {
  display: table-row;
  flex-wrap: nowrap;
  margin: 0;
}
.finance-root tr.row > td,
.finance-root tr.row > th {
  flex-shrink: 1;
  width: auto;
  max-width: none;
  margin-top: 0;
}
.finance-root .modal {
  position: static;
  top: auto;
  left: auto;
  z-index: auto;
  display: block;
  height: auto;
  overflow: visible;
  outline: 0;
}
.finance-root .card {
  position: static;
  display: block;
  flex-direction: row;
  height: auto;
  min-width: 0;
  color: inherit;
  word-wrap: normal;
}
.finance-root .badge {
  font-weight: inherit;
  line-height: inherit;
  text-align: inherit;
  white-space: nowrap;
  vertical-align: baseline;
}
.finance-root .btn {
  font-family: inherit;
  line-height: inherit;
  text-align: inherit;
  vertical-align: baseline;
  box-shadow: none;
}


  @font-face {
    font-family: 'Inter';
    src: url('../assets/inter-latin.woff2') format('woff2');
    font-weight: 300 700;
    font-style: normal;
    font-display: swap;
  }

  .finance-root{
    --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif;
    --bg: #ffffff;
    --board: #ffffff;
    --card: #f7f7f6;
    --surface: #f7f7f6;
    --surface-2: #f1f1f0;
    --surface-3: #ecebe7;
    --ink: #17181a;
    --ink-rgb: 23, 24, 26;
    --ink-2: #3c3b37;
    --ink-3: #5c5b56;
    --ink-4: #6f6e68;
    --ink-5: #85847e;
    --on-ink: #ffffff;
    --pane-edge: rgba(23, 24, 26, 0.08);
    --pane-edge-strong: rgba(23, 24, 26, 0.14);
    --line-soft: rgba(23, 24, 26, 0.055);
    --pick: #0d99ff;
    --signal: #2231dd;
    --ok: #15803d;
    --ember: #b8431c;
    --pos: #15803d;
    --neg: #b8431c;
  }

  .finance-root *{ box-sizing: border-box; }
  .finance-root [hidden]{ display: none !important; }
  
  
  
  .finance-root button, .finance-root input, .finance-root select, .finance-root textarea{ font: inherit; color: inherit; }
  .finance-root button{ cursor: pointer; }
  .finance-root ::selection{ background: #d9ecff; color: var(--ink); }
  .finance-root :focus-visible{ outline: 2px solid var(--signal); outline-offset: 2px; }

  .finance-root .pos{ color: var(--pos); }
  .finance-root .neg{ color: var(--neg); }
  .finance-root .muted{ color: var(--ink-4); }
  .finance-root .faint{ color: var(--ink-5); }
  .finance-root .mono{ font-variant-numeric: tabular-nums; }

  /* ══════════════ 应用骨架 ══════════════ */
  .finance-root .app{
    display: grid; grid-template-columns: 228px minmax(0, 1fr);
    max-width: 1480px; margin: 0 auto; min-height: 100vh;
  }

  /* 侧栏（Kova 风格） */
  .finance-root .sidebar{
    position: sticky; top: 0; height: 100vh;
    display: flex; flex-direction: column;
    padding: 24px 14px 18px; background: #fff;
    border-right: 1px solid var(--pane-edge);
  }
  .finance-root .brand{ display: flex; align-items: center; gap: 10px; padding: 0 8px 24px; }
  .finance-root .brand-orb{
    width: 28px; height: 28px; border-radius: 50%; flex: none;
    background: radial-gradient(circle at 32% 28%, #8ad8ff 0%, #2ba7ff 32%, #0d99ff 58%, #2456f2 100%);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .28), 0 2px 6px rgba(13, 153, 255, .28);
  }
  .finance-root .brand-name{ font-size: 17px; font-weight: 600; letter-spacing: -.01em; color: var(--ink); }
  .finance-root .brand-sub{ margin-left: auto; font-size: 11px; color: var(--ink-5); }

  .finance-root .side-nav{ display: flex; flex-direction: column; gap: 2px; }
  .finance-root .side-btn{
    display: flex; align-items: center; gap: 10px; width: 100%;
    height: 38px; padding: 0 10px; border: 0; border-radius: 10px;
    background: none; color: var(--ink-3);
    font-size: 13.5px; font-weight: 500; text-align: left; white-space: nowrap;
    transition: background .15s ease, color .15s ease;
  }
  .finance-root .side-btn:hover{ background: var(--surface); color: var(--ink); }
  .finance-root .side-btn.on{ background: var(--surface-2); color: var(--ink); }
  .finance-root .side-btn svg{ width: 17px; height: 17px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; color: var(--ink-4); flex: none; }
  .finance-root .side-btn.on svg{ color: var(--ink); }
  .finance-root .side-btn .n{ margin-left: auto; font-size: 11.5px; font-weight: 400; color: var(--ink-5); font-variant-numeric: tabular-nums; }

  .finance-root .side-sec{ margin-top: 26px; padding: 0 2px; }
  .finance-root .side-sec h5{ margin: 0 8px 7px; font-size: 11px; font-weight: 500; color: var(--ink-5); letter-spacing: .02em; }
  .finance-root .quick-tag{
    display: flex; align-items: center; gap: 8px; width: 100%;
    height: 30px; padding: 0 8px; border: 0; border-radius: 8px; background: none;
    text-align: left; font-size: 12.5px; color: var(--ink-3);
  }
  .finance-root .quick-tag:hover{ background: var(--surface); color: var(--ink); }
  .finance-root .quick-tag .n{ margin-left: auto; font-size: 11px; color: var(--ink-5); font-variant-numeric: tabular-nums; }

  .finance-root .side-foot{ margin-top: auto; padding-top: 18px; }
  .finance-root .side-note{ background: var(--surface); border-radius: 14px; padding: 12px 13px; font-size: 11.5px; color: var(--ink-5); }
  .finance-root .side-note .row{ display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 3px 0; }
  .finance-root .side-note .row b{ font-weight: 500; font-size: 12px; color: var(--ink); font-variant-numeric: tabular-nums; }
  .finance-root .side-note .row b.neg{ color: var(--neg); }
  .finance-root .side-note .row b.pos{ color: var(--pos); }
  .finance-root .side-note .hr{ height: 1px; background: var(--pane-edge); margin: 6px 0; }

  /* 主区域 */
  .finance-root .main{ min-width: 0; padding: 24px 32px 64px; }

  .finance-root .topbar{ position: relative; z-index: 30; display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 22px; }
  .finance-root .crumb{ display: flex; align-items: center; gap: 7px; font-size: 13px; color: var(--ink-5); white-space: nowrap; }
  .finance-root .crumb #crumb-view{ color: var(--ink); font-weight: 500; }
  .finance-root .crumb i{ font-style: normal; color: #c6c6c2; }
  .finance-root .crumb-more{ border: 0; background: none; padding: 2px 4px; color: var(--ink-5); font-size: 15px; line-height: 1; border-radius: 6px; }
  .finance-root .crumb-more:hover{ background: var(--surface); color: var(--ink); }
  .finance-root .top-actions{ display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }

  .finance-root .month-pill{
    display: inline-flex; align-items: center; gap: 1px; height: 36px; padding: 0 4px;
    background: var(--surface); border-radius: 999px;
  }
  .finance-root .month-pill button{ width: 26px; height: 26px; border: 0; border-radius: 50%; background: none; color: var(--ink-4); font-size: 14px; display: grid; place-items: center; }
  .finance-root .month-pill button:hover{ background: #fff; color: var(--ink); }
  .finance-root .month-pill b{ padding: 0 6px; font-size: 12.5px; font-weight: 500; color: var(--ink-2); white-space: nowrap; }

  .finance-root .search{
    display: flex; align-items: center; gap: 7px; height: 36px; width: 220px; padding: 0 11px;
    background: var(--surface); border-radius: 999px; color: var(--ink-5);
    transition: box-shadow .15s ease, background .15s ease;
  }
  .finance-root .search:focus-within{ background: #fff; box-shadow: inset 0 0 0 1px var(--pane-edge-strong), 0 0 0 3px rgba(23, 24, 26, .05); }
  .finance-root .search svg{ flex: none; }
  .finance-root .search input{ flex: 1; min-width: 0; border: 0; outline: 0; background: none; font-size: 12.5px; color: var(--ink); }
  .finance-root .search input::placeholder{ color: var(--ink-5); }
  .finance-root .search kbd{ padding: 1px 5px; border: 1px solid var(--pane-edge); border-radius: 5px; background: #fff; color: var(--ink-5); font-size: 10px; font-family: var(--font-ui); }

  .finance-root .icon-btn{
    width: 36px; height: 36px; flex: none; display: grid; place-items: center;
    border: 0; border-radius: 50%; background: var(--surface); color: var(--ink-3);
    transition: background .15s, color .15s;
  }
  .finance-root .icon-btn:hover{ background: var(--surface-2); color: var(--ink); }
  .finance-root .icon-btn.on{ background: var(--ink); color: #fff; }

  .finance-root .pill-btn{
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 36px; padding: 0 14px; border: 0; border-radius: 999px;
    background: var(--ink); color: #fff; font-size: 12.5px; font-weight: 500; white-space: nowrap;
    transition: background .15s, transform .1s;
  }
  .finance-root .pill-btn:hover{ background: #2e2f33; }
  .finance-root .pill-btn:active{ transform: scale(.98); }
  .finance-root .pill-btn svg{ width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; }

  /* 通用按钮 */
  .finance-root .btn{
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 34px; padding: 0 14px; border: 1px solid var(--pane-edge); border-radius: 999px;
    background: #fff; color: var(--ink-2); font-size: 12.5px; font-weight: 500; white-space: nowrap;
    transition: background .15s, border-color .15s, color .15s;
  }
  .finance-root .btn:hover{ background: var(--surface); border-color: var(--pane-edge-strong); color: var(--ink); }
  .finance-root .btn.primary{ background: var(--ink); border-color: var(--ink); color: #fff; }
  .finance-root .btn.primary:hover{ background: #2e2f33; border-color: #2e2f33; }
  .finance-root .btn.subtle{ border-color: transparent; background: transparent; color: var(--ink-4); }
  .finance-root .btn.subtle:hover{ background: var(--surface); color: var(--ink); }
  .finance-root .btn.sm{ height: 28px; padding: 0 11px; font-size: 11.5px; }
  .finance-root .btn.icon{ width: 34px; padding: 0; }
  .finance-root .btn.icon.on{ background: var(--ink); border-color: var(--ink); color: #fff; }
  .finance-root .link-btn{ border: 0; background: none; padding: 0; color: var(--ink-4); font-size: 12px; }
  .finance-root .link-btn:hover{ color: var(--ink); }

  .finance-root .view{ display: none; }
  .finance-root .view.on{ display: block; }

  /* ══════════════ 总览 ══════════════ */
  .finance-root .kpi-grid{ display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 16px; }
  .finance-root .kpi-card{ background: var(--surface); border-radius: 18px; padding: 16px 18px 15px; min-width: 0; }
  .finance-root .kpi-head{ display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ink-4); }
  .finance-root .kpi-badge{ padding: 2px 7px; border-radius: 999px; background: #e5e5e3; color: var(--ink-3); font-size: 10.5px; font-weight: 500; }
  .finance-root .kpi-sub{ margin-left: auto; font-size: 11.5px; color: var(--ink-5); }
  .finance-root .kpi-value{
    margin-top: 11px; font-size: 28px; font-weight: 500; letter-spacing: -.035em; line-height: 1.1;
    font-variant-numeric: tabular-nums; color: var(--ink); white-space: nowrap;
  }
  .finance-root .kpi-value.masked{ letter-spacing: .05em; }
  .finance-root .kpi-hint{ margin-top: 8px; font-size: 11.5px; color: var(--ink-5); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .kpi-hint b{ color: var(--ok); font-weight: 500; }

  .finance-root .card{
    background: #fff; border: 1px solid var(--pane-edge); border-radius: 22px;
    box-shadow: 0 1px 2px rgba(23, 24, 26, .02);
  }
  .finance-root .overview-grid{ display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: 16px; margin-bottom: 16px; align-items: stretch; }
  .finance-root .card-head{ display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 20px 22px 0; }
  .finance-root .card-head h3{ margin: 0; font-size: 15px; font-weight: 500; letter-spacing: -.01em; color: var(--ink); }
  .finance-root .card-sub{ margin: 4px 0 0; font-size: 12px; color: var(--ink-5); }
  .finance-root .text-btn{ border: 0; background: none; padding: 2px 0; font-size: 12.5px; color: var(--ink-4); white-space: nowrap; }
  .finance-root .text-btn:hover{ color: var(--ink); }
  .finance-root .detail-btn{
    display: inline-flex; align-items: center; height: 24px; padding: 0 10px;
    border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff;
    color: var(--ink-3); font-size: 11px; line-height: 1;
    box-shadow: 0 1px 2px rgba(23, 24, 26, .03);
  }
  .finance-root .detail-btn:hover{ background: var(--surface); border-color: var(--pane-edge-strong); color: var(--ink); }
  .finance-root .card-foot{
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 12px 22px; border-top: 1px solid var(--line-soft);
    font-size: 12px; color: var(--ink-5);
  }
  .finance-root .card-foot b{ color: var(--ink); font-weight: 500; font-variant-numeric: tabular-nums; }

  /* 支出环（直接对齐 Bencho Arc ring 的几何、描边与过渡） */
  .finance-root .spending-card{ display: flex; flex-direction: column; }
  .finance-root .spending-body{ display: grid; grid-template-columns: 268px minmax(0, 1fr); gap: 22px; align-items: center; padding: 14px 22px 24px; flex: 1; }
  .finance-root .ring-wrap{ position: relative; width: 268px; height: 268px; margin: 0 auto; }
  .finance-root .ring-svg{ width: 268px; height: 268px; display: block; overflow: visible; }
  .finance-root .fpr-part{ --glyph: #17181a; cursor: pointer; }
  .finance-root .fpr-arc{
    fill: none; stroke: var(--c); stroke-width: var(--thick, 38px); stroke-linecap: round;
    stroke-dasharray: 1; stroke-dashoffset: 1;
    animation: fpr-draw .72s cubic-bezier(.22, 1, .36, 1) calc(var(--k, 0) * 90ms) both;
    transition: stroke-width .42s cubic-bezier(.24, 1.6, .38, 1), stroke .22s ease;
  }
  .finance-root .fpr-part[data-hot] .fpr-arc{ stroke-width: 42px; }
  .finance-root .fpr-part[data-dim] .fpr-arc{ stroke-width: 35px; stroke: #efeeec; }
  .finance-root .fpr-icon{
    color: var(--glyph); fill: none; stroke: currentColor; stroke-width: 2;
    stroke-linecap: round; stroke-linejoin: round; pointer-events: none;
    animation: fpr-in .26s ease calc(var(--k, 0) * 90ms + .42s) both;
    transition: color .22s ease;
  }
  .finance-root .fpr-num{
    fill: var(--glyph); font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums;
    pointer-events: none; opacity: .9;
    animation: fpr-in .26s ease calc(var(--k, 0) * 90ms + .42s) both;
    transition: fill .22s ease;
  }
  .finance-root .fpr-part[data-dim] .fpr-icon{ color: #c2c2be; }
  .finance-root .fpr-part[data-dim] .fpr-num{ fill: #94938e; opacity: .78; }
  @keyframes fpr-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  @keyframes fpr-in { from { opacity: 0; } to { opacity: 1; } }
  .finance-root .fpr-mid{
    position: absolute; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center; text-align: center; pointer-events: none;
    padding: 0 48px;
  }
  .finance-root .fpr-mid-label{ font-size: 12px; line-height: 16px; color: var(--ink-5); }
  .finance-root .fpr-mid-label.swap{ animation: labelIn .28s cubic-bezier(.22, 1, .36, 1) both; }
  .finance-root .fpr-mid-num{
    margin-top: 3px; font-size: 27px; line-height: 34px; font-weight: 500;
    letter-spacing: -.045em; color: var(--ink); font-variant-numeric: proportional-nums;
    white-space: nowrap;
  }
  .finance-root .fpr-mid-unit{ margin-top: 2px; font-size: 12px; line-height: 16px; color: var(--ink-5); }
  .finance-root .fpr-mid-unit.swap{ animation: labelIn .28s cubic-bezier(.22, 1, .36, 1) both; }
  .finance-root .fpr-roll{ display: inline-flex; }
  .finance-root .fpr-wheel{ height: 1.1em; display: inline-block; position: relative; overflow: hidden; }
  .finance-root .fpr-digit{ line-height: 1.1em; display: block; }
  .finance-root .fpr-digit.roll-in{ animation: digitIn .46s cubic-bezier(.22, 1, .36, 1) both; animation-delay: calc(var(--d, 0) * 18ms); will-change: filter, transform; }
  @keyframes digitIn {
    0% { opacity: 0; transform: translateY(62%); filter: blur(3.15px); }
    60% { opacity: 1; filter: blur(0.84px); }
    100% { opacity: 1; transform: translateY(0); filter: blur(0); }
  }
  @keyframes labelIn {
    from { opacity: 0; transform: translateY(4px); }
    to { opacity: 1; transform: none; }
  }
  .finance-root .ring-legend{ display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .finance-root .ring-row{
    display: grid; grid-template-columns: minmax(0, 1fr) auto 44px; align-items: center; gap: 9px;
    padding: 8px 9px; border-radius: 10px; cursor: pointer; transition: background .15s ease;
  }
  .finance-root .ring-row:hover, .finance-root .ring-row.hot{ background: var(--surface); }
  .finance-root .ring-row .nm{ font-size: 12.5px; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .ring-row .amt{ font-size: 12.5px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .finance-root .ring-row .pct{ font-size: 11.5px; color: var(--ink-5); text-align: right; font-variant-numeric: tabular-nums; }
  .finance-root .ring-empty{ padding: 30px 10px; text-align: center; color: var(--ink-5); font-size: 12.5px; }

  /* 总览账户列表（Payees 风格） */
  .finance-root .accounts-card{ display: flex; flex-direction: column; min-width: 0; }
  .finance-root .accounts-card .card-head{ padding-bottom: 6px; }
  .finance-root .accounts-head-actions{ display: flex; gap: 12px; align-items: center; }
  .finance-root .mini-acct-list{ padding: 4px 10px 8px; flex: 1; display: flex; flex-direction: column; }
  .finance-root .ov-account{
    display: flex; align-items: center; gap: 11px; width: 100%; padding: 7px 12px;
    border: 0; border-radius: 12px; background: none; text-align: left; transition: background .15s ease;
  }
  .finance-root .ov-account:hover{ background: var(--surface); }
  .finance-root .avatar{
    width: 36px; height: 36px; border-radius: 50%; flex: none;
    display: grid; place-items: center; color: #fff; font-size: 13px; font-weight: 600;
  }
  .finance-root .ov-acct-main{ flex: 1; min-width: 0; }
  .finance-root .ov-acct-main b{ display: block; font-size: 13px; font-weight: 500; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .ov-acct-main small{ display: block; margin-top: 2px; font-size: 11.5px; color: var(--ink-5); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .ov-acct-right{ display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex: none; }
  .finance-root .status-pill{ padding: 2px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 500; line-height: 1.35; white-space: nowrap; }
  .finance-root .status-pill.up{ background: #eaf8ee; color: #15803d; }
  .finance-root .status-pill.down{ background: #fdf4e5; color: #b45309; }
  .finance-root .status-pill.muted-pill{ background: var(--surface-2); color: var(--ink-4); }
  .finance-root .ov-acct-bal{ font-size: 13px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; letter-spacing: -.01em; }

  /* 最近流水 */
  .finance-root .recent-card{ margin-bottom: 0; }
  .finance-root .recent-list{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px 10px; padding: 10px 10px 14px; }
  .finance-root .recent-row{ min-width: 0; overflow: hidden; }
  .finance-root .recent-amt{ flex: none; }
  .finance-root .recent-row{
    display: flex; align-items: center; gap: 11px; padding: 9px 12px; border-radius: 12px;
    cursor: pointer; transition: background .15s ease;
  }
  .finance-root .recent-row:hover{ background: var(--surface); }
  .finance-root .recent-ic{
    width: 32px; height: 32px; border-radius: 50%; flex: none;
    display: grid; place-items: center; font-size: 12px; font-weight: 600;
  }
  .finance-root .recent-main{ flex: 1; min-width: 0; }
  .finance-root .recent-main b{ display: block; font-size: 12.5px; font-weight: 500; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .recent-main small{ display: block; margin-top: 2px; font-size: 11.5px; color: var(--ink-5); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .recent-amt{ font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; letter-spacing: -.01em; white-space: nowrap; }

  /* ══════════════ 子视图头部 ══════════════ */
  .finance-root .view-head{ display: flex; align-items: flex-end; gap: 10px; margin-bottom: 14px; padding: 0 2px; }
  .finance-root .view-head h2{ margin: 0; font-size: 17px; font-weight: 500; letter-spacing: -.01em; }
  .finance-root .view-head p{ margin: 0 0 2px; font-size: 12.5px; color: var(--ink-5); }
  .finance-root .view-head .right{ margin-left: auto; display: flex; gap: 8px; }

  /* 流水 */
  .finance-root .panel{
    background: #fff; border: 1px solid var(--pane-edge); border-radius: 22px;
    overflow: hidden; box-shadow: 0 1px 2px rgba(23, 24, 26, .02);
  }
  .finance-root .panel-toolbar{ display: flex; align-items: center; gap: 12px; padding: 16px 20px 12px; }
  .finance-root .ledger-toolbar{ flex-wrap: wrap; gap: 8px 10px; }
  .finance-root .seg.ledger-range{ margin-bottom: 0; padding: 2px; flex: none; background: var(--surface); transition: opacity .18s ease; }
  .finance-root .seg.ledger-range button{ height: 24px; padding: 0 9px; font-size: 11px; }
  .finance-root .seg.ledger-range .seg-thumb{ top: 2px; bottom: 2px; }
  .finance-root .seg.ledger-range.is-searching{ opacity: .5; }
  .finance-root .seg.ledger-range.is-searching:hover{ opacity: .78; }
  .finance-root .ledger-filters{ display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .finance-root #active-filter-tags{ display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .finance-root .ledger-toolbar .clear{ flex: none; }
  .finance-root .type-tabs{ display: inline-flex; gap: 2px; padding: 3px; border-radius: 999px; background: var(--surface); }
  .finance-root .type-tabs button{
    height: 28px; padding: 0 12px; border: 0; border-radius: 999px; background: none;
    color: var(--ink-4); font-size: 12px; font-weight: 500; white-space: nowrap;
    transition: background .15s, color .15s, box-shadow .15s;
  }
  .finance-root .type-tabs button:hover{ color: var(--ink); }
  .finance-root .type-tabs button.on{ background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(23, 24, 26, .08); }
  .finance-root .toolbar-right{ margin-left: auto; display: flex; align-items: center; gap: 15px; flex-wrap: wrap; justify-content: flex-end; }
  .finance-root .month-sum{ display: flex; align-items: baseline; gap: 5px; font-size: 11.5px; color: var(--ink-5); white-space: nowrap; }
  .finance-root .month-sum b{ font-size: 12.5px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; }
  .finance-root .month-sum b.neg{ color: var(--neg); }
  .finance-root .month-sum b.pos{ color: var(--pos); }
  .finance-root .filterbar{ display: flex; align-items: center; gap: 8px; padding: 0 20px 12px; flex-wrap: wrap; }
  .finance-root .select{
    height: 30px; padding: 0 25px 0 11px; border: 1px solid var(--pane-edge); border-radius: 999px;
    background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5' viewBox='0 0 8 5'%3E%3Cpath d='M1 1l3 3 3-3' fill='none' stroke='%2385847e' stroke-width='1.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 9px center;
    appearance: none; -webkit-appearance: none; font-size: 12px; color: var(--ink-2);
    transition: border-color .15s, background-color .15s;
  }
  .finance-root .select:hover{ border-color: var(--pane-edge-strong); }
  .finance-root .select:focus{ outline: 0; border-color: var(--ink); }
  .finance-root .filterbar .clear{ margin-left: auto; }
  .finance-root .active-tag{
    display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px;
    background: var(--surface-2); color: var(--ink-2); font-size: 11.5px;
  }
  .finance-root .active-tag button{ border: 0; background: none; padding: 0; color: inherit; font-size: 12px; line-height: 1; }

  .finance-root table.ledger{ width: 100%; border-collapse: collapse; }
  .finance-root .ledger thead th{
    padding: 10px 14px; text-align: left; color: var(--ink-5); font-size: 11px; font-weight: 500;
    letter-spacing: .01em; border-top: 1px solid var(--line-soft); border-bottom: 1px solid var(--pane-edge);
    background: #fff; white-space: nowrap;
  }
  .finance-root .ledger thead th:first-child, .finance-root .ledger .date-row td, .finance-root .ledger tbody td:first-child{ padding-left: 20px; }
  .finance-root .ledger thead th:last-child, .finance-root .ledger-foot, .finance-root .ledger tbody td:last-child{ padding-right: 20px; }
  .finance-root .ledger thead th.r{ text-align: right; }
  .finance-root .ledger .date-row td{
    padding: 14px 14px 6px; color: var(--ink-4); font-size: 11.5px; font-weight: 500;
    border-bottom: 0; background: #fff;
  }
  .finance-root .ledger .date-row .stats{ margin-left: 8px; color: var(--ink-5); font-weight: 400; font-size: 11px; }
  .finance-root .ledger .month-row td{
    padding: 15px 14px 6px; color: var(--ink); font-size: 12.5px; font-weight: 500;
    border-bottom: 0; background: #fff;
  }
  .finance-root .ledger .month-row:not(:first-child) td{ border-top: 1px solid var(--line-soft); }
  .finance-root .ledger .month-row .month-title{ font-weight: 500; }
  .finance-root .ledger .month-row .stats{ margin-left: 8px; color: var(--ink-5); font-weight: 400; font-size: 11px; }
  .finance-root .ledger td.time.with-date{ width: 64px; line-height: 1.25; white-space: nowrap; }
  .finance-root .ledger td.time.with-date b{ display: block; font-weight: 500; font-size: 11px; color: var(--ink-3); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .finance-root .ledger td.time.with-date span{ display: block; font-size: 10px; color: var(--ink-5); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .finance-root .ledger mark.search-hl{ background: #fff1b8; color: inherit; border-radius: 3px; padding: 0 1px; }
  .finance-root .ledger tbody tr.row{ cursor: pointer; }
  .finance-root .ledger tbody tr.row:hover td{ background: #fafafa; }
  .finance-root .ledger tbody tr.row td{ padding: 9px 14px; border-bottom: 1px solid var(--line-soft); vertical-align: middle; }
  .finance-root .ledger td.time{ width: 54px; color: var(--ink-5); font-size: 11.5px; font-variant-numeric: tabular-nums; }
  .finance-root .ledger td.desc{ max-width: 310px; }
  .finance-root .ledger td.desc b{ display: block; font-weight: 500; font-size: 12.5px; color: var(--ink); }
  .finance-root .ledger td.desc .note{ display: block; margin-top: 2px; color: var(--ink-5); font-size: 11.5px; }
  .finance-root .ledger td.desc .src{ display: none; }
  .finance-root .cat{ display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--ink-3); white-space: nowrap; }
  .finance-root .tags-cell{ display: flex; flex-wrap: wrap; gap: 4px; }
  .finance-root .tagchip{ display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border-radius: 6px; font-size: 10.5px; font-weight: 500; line-height: 1.4; white-space: nowrap; }
  .finance-root .acct-cell{ display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--ink-3); white-space: nowrap; }
  .finance-root .acct-cell .g{ width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-size: 9px; font-weight: 600; flex: none; }
  .finance-root .ledger td.amt{ text-align: right; font-size: 13px; font-weight: 500; letter-spacing: -.01em; white-space: nowrap; font-variant-numeric: tabular-nums; color: var(--ink); }
  .finance-root .ledger td.amt.transfer{ color: var(--ink-4); font-weight: 400; }
  .finance-root .ledger td.act{ width: 72px; text-align: right; white-space: nowrap; }
  .finance-root .row-actions{ display: inline-flex; gap: 2px; opacity: 0; transition: opacity .12s; }
  .finance-root .row:hover .row-actions{ opacity: 1; }
  .finance-root .act-btn{
    width: 26px; height: 26px; border: 0; border-radius: 8px; background: none;
    color: var(--ink-5); display: inline-grid; place-items: center; padding: 0;
    transition: background .15s, color .15s;
  }
  .finance-root .act-btn:hover{ background: var(--surface-2); color: var(--ink); }
  .finance-root .act-btn.del:hover{ background: #fdeceb; color: #b91c1c; }
  .finance-root .act-btn svg{ width: 13px; height: 13px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .ledger-foot{ display: flex; align-items: center; justify-content: space-between; padding: 13px 20px; color: var(--ink-5); font-size: 11.5px; background: #fff; }
  .finance-root .empty{ padding: 46px 20px; text-align: center; color: var(--ink-5); }
  .finance-root .empty b{ display: block; margin-bottom: 5px; color: var(--ink-2); font-weight: 500; font-size: 13px; }
  .finance-root .empty .empty-tip{ display: block; margin: 0 auto 10px; max-width: 420px; line-height: 1.55; font-size: 11.5px; color: var(--ink-5); }
  .finance-root .empty .btn{ margin-top: 2px; }

  /* 账户页 */
  .finance-root .acct-summary{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 16px; }
  .finance-root .as-card{ padding: 15px 18px; border-radius: 18px; background: var(--surface); }
  .finance-root .as-card span{ display: block; color: var(--ink-4); font-size: 12.5px; }
  .finance-root .as-card b{ display: block; margin-top: 9px; font-size: 24px; font-weight: 500; letter-spacing: -.03em; font-variant-numeric: tabular-nums; line-height: 1.1; }
  .finance-root .group-lbl{
    display: flex; align-items: baseline; gap: 6px; padding: 16px 20px 10px;
    color: var(--ink); font-size: 12.5px; font-weight: 500; border-bottom: 1px solid var(--pane-edge);
    background: #fff;
  }
  .finance-root .group-lbl span{ color: var(--ink-5); font-weight: 400; font-size: 11.5px; }
  .finance-root table.acct-table{ width: 100%; border-collapse: collapse; }
  .finance-root .acct-table th{ padding: 10px 14px; text-align: left; color: var(--ink-5); font-size: 11px; font-weight: 500; border-bottom: 1px solid var(--pane-edge); }
  .finance-root .acct-table th:first-child, .finance-root .acct-table td:first-child{ padding-left: 20px; }
  .finance-root .acct-table th:last-child, .finance-root .acct-table td:last-child{ padding-right: 20px; }
  .finance-root .acct-table th.r, .finance-root .acct-table td.r{ text-align: right; }
  .finance-root .acct-table td{ padding: 10px 14px; border-bottom: 1px solid var(--line-soft); vertical-align: middle; }
  .finance-root .acct-table tr:last-child td{ border-bottom: 0; }
  .finance-root .acct-table tbody tr:hover td{ background: #fafafa; }
  .finance-root .acct-name{ display: flex; align-items: center; gap: 10px; font-size: 12.5px; font-weight: 500; }
  .finance-root .acct-name .g{ width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-size: 11px; font-weight: 600; flex: none; }
  .finance-root .acct-name small{ display: block; margin-top: 1px; color: var(--ink-5); font-weight: 400; font-size: 11px; }
  .finance-root .acct-table td.amt{ font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
  .finance-root .acct-table td.delta{ font-size: 12px; font-variant-numeric: tabular-nums; }
  .finance-root .badge{ display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 999px; background: var(--surface); color: var(--ink-3); font-size: 11px; }
  .finance-root .acct-actions{ display: inline-flex; gap: 5px; }
  .finance-root .mini-btn{ height: 27px; padding: 0 10px; border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff; color: var(--ink-3); font-size: 11.5px; }
  .finance-root .mini-btn:hover{ background: var(--surface); border-color: var(--pane-edge-strong); color: var(--ink); }
  .finance-root .mini-btn.danger:hover{ color: #b91c1c; border-color: #f1c9c4; background: #fdf6f5; }

  /* 分类页 */
  .finance-root .cat-cols{ display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .finance-root .cat-list{ padding: 6px 0; }
  .finance-root .cat-item{ display: flex; align-items: center; gap: 9px; padding: 9px 20px; font-size: 12.5px; }
  .finance-root .cat-item:hover{ background: #fafafa; }
  .finance-root .cat-item .nm{ flex: 1; color: var(--ink); }
  .finance-root .cat-item .cnt{ color: var(--ink-5); font-size: 11.5px; font-variant-numeric: tabular-nums; }
  .finance-root .cat-item .act-btn{ opacity: 0; }
  .finance-root .cat-item:hover .act-btn{ opacity: 1; }
  .finance-root .add-inline{ display: flex; align-items: center; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--line-soft); }
  .finance-root .add-inline input{ flex: 1; height: 32px; padding: 0 11px; border: 1px solid transparent; border-radius: 10px; background: var(--surface); font-size: 12px; outline: 0; }
  .finance-root .add-inline input:focus{ background: #fff; border-color: var(--ink); }
  .finance-root .add-inline input::placeholder{ color: var(--ink-5); }
  .finance-root .cat-view-head{ align-items: flex-end; justify-content: space-between; }
  .finance-root .cat-view-title{ min-width: 0; display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
  .finance-root .cat-subtabs, .finance-root .catstats-seg{ position: relative; display: inline-flex; gap: 2px; padding: 3px; border-radius: 999px; background: var(--surface); flex: none; }
  .finance-root .cat-subtabs button, .finance-root .catstats-seg button{
    position: relative; z-index: 1; height: 28px; padding: 0 12px; border: 0; background: transparent;
    border-radius: 999px; font-size: 11.5px; font-weight: 500; color: var(--ink-4); white-space: nowrap;
    transition: color .18s ease;
  }
  .finance-root .cat-subtabs button:hover, .finance-root .catstats-seg button:hover{ color: var(--ink); }
  .finance-root .cat-subtabs button.on, .finance-root .catstats-seg button.on{ color: var(--ink); }
  .finance-root .cat-color-dot{ width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
  .finance-root .cat-color-row{ display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 8px; }
  .finance-root .cat-color-swatches{ display: flex; flex-wrap: wrap; gap: 6px; flex: 1; min-width: 0; }
  .finance-root .cat-color-opt{
    width: 24px; height: 24px; padding: 0; border: 2px solid transparent; border-radius: 50%;
    background: var(--c); transition: transform .18s cubic-bezier(.34,1.56,.64,1), box-shadow .18s ease;
  }
  .finance-root .cat-color-opt:hover{ transform: scale(1.12); }
  .finance-root .cat-color-opt.on{ border-color: #fff; box-shadow: 0 0 0 2px var(--ink); }
  .finance-root .cat-color-custom{
    display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 9px 0 4px;
    border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff; font-size: 11px; color: var(--ink-3); cursor: pointer;
  }
  .finance-root .cat-color-custom input{ width: 21px; height: 21px; padding: 0; border: 0; background: none; cursor: pointer; }
  .finance-root .catstats{ display: flex; flex-direction: column; gap: 12px; }
  .finance-root .catstats-toolbar{ display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .finance-root .catstats-seg button{ height: 26px; padding: 0 12px; font-size: 11px; }
  .finance-root .catstats-period{
    margin-left: auto; display: inline-flex; align-items: center; gap: 2px; height: 32px; padding: 0 4px;
    border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff;
  }
  .finance-root .catstats-period button{
    width: 24px; height: 24px; border: 0; border-radius: 50%; background: none; color: var(--ink-4);
    font-size: 14px; display: grid; place-items: center; transition: background .15s, color .15s, transform .18s;
  }
  .finance-root .catstats-period button:hover{ background: var(--surface); color: var(--ink); transform: scale(1.06); }
  .finance-root .catstats-period b{ min-width: 112px; text-align: center; font-size: 11.5px; font-weight: 500; color: var(--ink-2); font-variant-numeric: tabular-nums; }
  .finance-root .catstats-cards{ display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .finance-root .catstat-card{
    padding: 12px 14px; border: 1px solid var(--pane-edge); border-radius: 16px; background: #fff;
    box-shadow: 0 1px 2px rgba(23,24,26,.02);
    animation: catstatCardIn .48s cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--i) * 55ms);
  }
  .finance-root .catstat-card-k{ display: block; font-size: 10.5px; color: var(--ink-5); }
  .finance-root .catstat-card-v{ display: block; margin-top: 5px; font-size: 19px; line-height: 1.2; font-weight: 500; letter-spacing: -.03em; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .catstat-card small{ display: block; margin-top: 4px; font-size: 10px; color: var(--ink-5); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .catstats-panel{ padding: 0; overflow: hidden; }
  .finance-root .catstats-head{ display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; padding: 14px 18px 10px; }
  .finance-root .catstats-head h3{ margin: 0; font-size: 13px; font-weight: 500; color: var(--ink); }
  .finance-root .catstats-head p{ margin: 3px 0 0; font-size: 11px; color: var(--ink-5); }
  .finance-root .catstats-head-meta{ font-size: 11px; color: var(--ink-5); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .finance-root .catstats-list{ padding: 2px 10px 12px; display: flex; flex-direction: column; gap: 2px; }
  .finance-root .catstat-row{
    padding: 8px 8px 7px; border-radius: 10px; transition: background .15s;
    animation: catstatRowIn .5s cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--i) * 32ms + 80ms);
  }
  .finance-root .catstat-row:hover{ background: var(--surface); }
  .finance-root .catstat-main{ display: grid; grid-template-columns: 22px 24px minmax(0, 1fr) auto auto 46px; align-items: center; gap: 8px; }
  .finance-root .catstat-rank{ font-size: 10px; color: var(--ink-5); font-variant-numeric: tabular-nums; text-align: center; }
  .finance-root .catstat-ic{ width: 24px; height: 24px; border-radius: 8px; display: grid; place-items: center; background: color-mix(in srgb, var(--c) 13%, transparent); }
  .finance-root .catstat-ic svg{ width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .catstat-name{ font-size: 12px; color: var(--ink); font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .catstat-count{ font-size: 10.5px; color: var(--ink-5); white-space: nowrap; }
  .finance-root .catstat-amt{ font-size: 12px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .finance-root .catstat-pct{ font-size: 10.5px; color: var(--ink-4); font-variant-numeric: tabular-nums; text-align: right; }
  .finance-root .catstat-bar{ height: 5px; margin: 7px 0 0 54px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .finance-root .catstat-bar i{
    display: block; height: 100%; border-radius: inherit; background: var(--c); transform-origin: left center;
    animation: catstatBarGrow .7s cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--i) * 38ms + 120ms);
  }
  .finance-root .catstats-empty{ padding: 34px 16px 38px; text-align: center; color: var(--ink-5); font-size: 11.5px; display: flex; flex-direction: column; gap: 5px; }
  .finance-root .catstats-empty b{ font-size: 12.5px; font-weight: 500; color: var(--ink-2); }
  @keyframes catstatCardIn { from{ opacity: 0; transform: translateY(8px) scale(.985); } to{ opacity: 1; transform: none; } }
  @keyframes catstatRowIn { from{ opacity: 0; transform: translateY(7px); } to{ opacity: 1; transform: none; } }
  @keyframes catstatBarGrow { from{ transform: scaleX(0); } to{ transform: scaleX(1); } }
  @media (max-width: 1180px){
    .finance-root .catstats-cards{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 640px){
    .finance-root .catstats-cards{ grid-template-columns: 1fr; }
    .finance-root .catstats-period{ margin-left: 0; }
  }

  /* 标签页 */
  .finance-root .tag-grid{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding: 16px 20px 20px; }
  .finance-root .tag-card{ padding: 14px 16px; border: 1px solid var(--pane-edge); border-radius: 16px; background: #fff; transition: border-color .15s; }
  .finance-root .tag-card:hover{ border-color: var(--pane-edge-strong); }
  .finance-root .tag-card .top{ display: flex; align-items: center; gap: 7px; }
  .finance-root .tag-card .top b{ font-size: 13px; font-weight: 500; }
  .finance-root .tag-card .top .more{ margin-left: auto; display: flex; gap: 2px; }
  .finance-root .tag-card .counts{ display: flex; gap: 18px; margin-top: 12px; color: var(--ink-5); font-size: 11.5px; }
  .finance-root .tag-card .counts b{ display: block; margin-top: 3px; color: var(--ink); font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }
  .finance-root .tag-card .foot{ margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line-soft); display: flex; }
  .finance-root .tag-card .foot button{ border: 0; background: none; padding: 0; color: var(--ink-4); font-size: 11.5px; }
  .finance-root .tag-card .foot button:hover{ color: var(--ink); }

  .finance-root .recent-empty{ grid-column: 1 / -1; padding: 26px 8px; text-align: center; color: var(--ink-5); font-size: 12px; }

  /* ══════════════ 弹层 ══════════════ */
  .finance-root .overlay{
    position: fixed; inset: 0; z-index: 2000;
    display: none; align-items: center; justify-content: center;
    padding: 24px 20px; overflow-y: auto;
    background: rgba(23, 24, 26, .28); backdrop-filter: blur(6px);
  }
  .finance-root .overlay.on{ display: flex; }
  .finance-root .modal{
    position: relative; display: flex; flex-direction: column;
    width: 100%; max-width: 560px; max-height: calc(100vh - 48px);
    background: #fff; border-radius: 24px; overflow: hidden;
    box-shadow: 0 0 0 1px var(--pane-edge), 0 8px 20px rgba(23, 24, 26, .08), 0 32px 70px rgba(23, 24, 26, .18);
  }
  .finance-root .m-head{ display: flex; align-items: center; gap: 10px; padding: 20px 22px 14px; }
  .finance-root .m-head h3{ margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -.01em; }
  .finance-root .m-head .sub{ color: var(--ink-5); font-size: 11.5px; }
  .finance-root .m-head .close{
    margin-left: auto; width: 30px; height: 30px; border: 0; border-radius: 50%;
    background: var(--surface); color: var(--ink-4); font-size: 17px; line-height: 1;
    display: grid; place-items: center;
  }
  .finance-root .m-head .close:hover{ background: var(--surface-2); color: var(--ink); }
  .finance-root .m-body{ padding: 0 22px 20px; overflow-y: auto; min-height: 0; }
  .finance-root .m-head, .finance-root .m-foot{ flex: none; }
  .finance-root .seg{ display: inline-flex; gap: 2px; padding: 3px; border-radius: 999px; background: var(--surface); margin-bottom: 14px; }
  .finance-root .seg button{ height: 28px; border: 0; background: none; padding: 0 15px; border-radius: 999px; color: var(--ink-4); font-size: 12px; font-weight: 500; white-space: nowrap; }
  .finance-root .seg button:hover{ color: var(--ink); }
  .finance-root .seg button.on{ background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(23, 24, 26, .08); }
  .finance-root .q-amount{ display: flex; align-items: baseline; gap: 8px; padding: 8px 4px 12px; border-bottom: 1px solid var(--pane-edge); }
  .finance-root .q-amount span{ font-size: 22px; color: var(--ink-5); font-weight: 400; }
  .finance-root .q-amount input{
    flex: 1; border: 0; outline: 0; background: none;
    font-size: 36px; font-weight: 500; letter-spacing: -.035em; color: var(--ink); font-variant-numeric: tabular-nums;
  }
  .finance-root .q-amount input::placeholder{ color: #c7c7c3; }
  .finance-root .q-grid{ display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; }
  .finance-root .field{ display: flex; flex-direction: column; gap: 6px; }
  .finance-root .field.full{ grid-column: 1 / -1; }
  .finance-root .field label{ color: var(--ink-4); font-size: 11.5px; }
  .finance-root .field input[type="text"], .finance-root .field input[type="date"], .finance-root .field input[type="number"], .finance-root .field select, .finance-root .field textarea{
    height: 38px; padding: 0 11px; border: 1px solid transparent; border-radius: 10px;
    background: var(--surface); font-size: 12.5px; outline: 0; width: 100%;
    transition: border-color .15s, background .15s, box-shadow .15s;
  }
  .finance-root .field textarea{ height: 58px; padding: 9px 11px; resize: vertical; line-height: 1.5; }
  .finance-root .field input:focus, .finance-root .field select:focus, .finance-root .field textarea:focus{
    background: #fff; border-color: var(--ink); box-shadow: 0 0 0 3px rgba(23, 24, 26, .06);
  }
  .finance-root .field input::placeholder, .finance-root .field textarea::placeholder{ color: var(--ink-5); }
  .finance-root .chip-row{ display: flex; flex-wrap: wrap; gap: 6px; }
  .finance-root .cat-chip{ border: 0; background: var(--surface); border-radius: 999px; padding: 5px 11px; font-size: 12px; color: var(--ink-3); }
  .finance-root .cat-chip:hover{ background: var(--surface-2); color: var(--ink); }
  .finance-root .cat-chip.on{ background: var(--ink); color: #fff; font-weight: 500; }
  .finance-root .tag-chip-btn{ display: inline-flex; align-items: center; gap: 5px; border: 0; background: var(--surface); border-radius: 8px; padding: 5px 10px; font-size: 12px; color: var(--ink-3); }
  .finance-root .tag-chip-btn:hover{ background: var(--surface-2); color: var(--ink); }
  .finance-root .tag-chip-btn.on{ background: var(--ink); color: #fff; font-weight: 500; }
  .finance-root .tag-chip-btn.add{ background: transparent; box-shadow: inset 0 0 0 1px var(--pane-edge-strong); color: var(--ink-4); }
  .finance-root .tag-chip-btn.add:hover{ background: var(--surface); color: var(--ink); }
  .finance-root .inline-add{ display: flex; gap: 6px; margin-top: 8px; }
  .finance-root .inline-add input{ flex: 1; height: 34px; padding: 0 10px; border: 1px solid var(--pane-edge); border-radius: 10px; background: #fff; font-size: 12px; outline: 0; }
  .finance-root .inline-add input:focus{ border-color: var(--ink); }
  .finance-root .form-hint{ margin-top: 12px; color: var(--ink-5); font-size: 11px; line-height: 1.5; }
  .finance-root .m-foot{ display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 14px 22px 18px; border-top: 1px solid var(--pane-edge); background: #fbfbfa; }
  .finance-root .m-foot .left{ margin-right: auto; color: var(--ink-5); font-size: 11px; font-family: 'SFMono-Regular', Menlo, monospace; }
  .finance-root .swatches{ display: flex; gap: 8px; flex-wrap: wrap; }
  .finance-root .swatch{ width: 26px; height: 26px; border-radius: 50%; border: 2px solid transparent; background: var(--c); padding: 0; position: relative; }
  .finance-root .swatch:hover{ transform: scale(1.06); }
  .finance-root .swatch.on{ border-color: #fff; box-shadow: 0 0 0 2px var(--ink); }
  .finance-root .toast-wrap{ position: fixed; left: 50%; bottom: 28px; z-index: 200; transform: translateX(-50%); display: flex; flex-direction: column; gap: 6px; align-items: center; pointer-events: none; }
  .finance-root .toast{
    padding: 9px 15px; border-radius: 999px; background: var(--ink); color: #fff;
    font-size: 12px; font-weight: 500; box-shadow: 0 10px 28px rgba(23, 24, 26, .22);
    animation: toastIn .22s cubic-bezier(.22, 1, .36, 1);
  }
  @keyframes toastIn { from { opacity: 0; transform: translateY(8px) scale(.96); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) {
    .finance-root *{ transition: none !important; animation: none !important; }
    .finance-root .fpr-arc{ stroke-dashoffset: 0 !important; }
  }

  /* ══════════════ 动效（Bencho 风格：弹簧 / 滑动指示 / 入场） ══════════════ */
  .finance-root .pill-btn, .finance-root .btn, .finance-root .icon-btn, .finance-root .mini-btn, .finance-root .text-btn, .finance-root .act-btn, .finance-root .ov-account, .finance-root .recent-row{
    transition: transform .2s cubic-bezier(.34, 1.56, .64, 1), background .15s, color .15s, border-color .15s, box-shadow .15s;
  }
  .finance-root .pill-btn:active, .finance-root .btn:active, .finance-root .icon-btn:active, .finance-root .mini-btn:active{ transform: scale(.94); }
  .finance-root .text-btn:active{ transform: scale(.95); }
  .finance-root .act-btn:active{ transform: scale(.88); }
  .finance-root .kpi-card{ transition: background .2s ease, transform .28s cubic-bezier(.22, 1, .36, 1); }
  .finance-root .kpi-card:hover{ background: var(--surface-2); }
  .finance-root .card{ transition: border-color .25s ease, box-shadow .25s ease; }
  .finance-root .card:hover{ border-color: var(--pane-edge-strong); }
  .finance-root .avatar, .finance-root .recent-ic, .finance-root .acct-cell .g, .finance-root .acct-name .g{
    transition: transform .3s cubic-bezier(.34, 1.56, .64, 1);
  }
  .finance-root .ov-account:hover .avatar, .finance-root .recent-row:hover .recent-ic{ transform: scale(1.07); }
  .finance-root .acct-table tbody tr:hover .acct-name .g{ transform: scale(1.06); }

  /* 侧栏滑动选中块 */
  .finance-root .side-nav{ position: relative; }
  .finance-root .nav-glider{
    position: absolute; left: 0; right: 0; top: 0; height: 38px; border-radius: 10px;
    background: var(--surface-2); pointer-events: none; z-index: 0;
    transition: transform .38s cubic-bezier(.34, 1.56, .64, 1), height .3s cubic-bezier(.34, 1.56, .64, 1);
  }
  .finance-root .side-btn{ position: relative; z-index: 1; background: transparent; }
  .finance-root .side-btn:hover{ background: rgba(23, 24, 26, .035); }
  .finance-root .side-btn.on{ background: transparent; }

  /* 分段控件滑块 */
  .finance-root .type-tabs, .finance-root .seg{ position: relative; }
  .finance-root .seg-thumb{
    position: absolute; top: 3px; bottom: 3px; left: 0; border-radius: 999px;
    background: #fff; box-shadow: 0 1px 2px rgba(23, 24, 26, .08); pointer-events: none; z-index: 0;
    transition: transform .32s cubic-bezier(.22, 1, .36, 1), width .32s cubic-bezier(.22, 1, .36, 1);
  }
  .finance-root .type-tabs button, .finance-root .seg button{ position: relative; z-index: 1; background: transparent; }
  .finance-root .type-tabs button.on, .finance-root .seg button.on{ background: transparent; box-shadow: none; color: var(--ink); }

  /* 卡片入场 */
  @keyframes riseIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  .finance-root .view.on .kpi-card, .finance-root .view.on .overview-grid > .card, .finance-root .view.on .recent-card, .finance-root .view.on > .panel, .finance-root .view.on > .view-head, .finance-root .view.on .cat-cols > .panel, .finance-root .view.on .acct-summary .as-card{
    animation: riseIn .55s cubic-bezier(.22, 1, .36, 1) both;
  }
  .finance-root .view.on .kpi-card:nth-child(1){ animation-delay: .02s; }
  .finance-root .view.on .kpi-card:nth-child(2){ animation-delay: .06s; }
  .finance-root .view.on .kpi-card:nth-child(3){ animation-delay: .1s; }
  .finance-root .view.on .kpi-card:nth-child(4){ animation-delay: .14s; }
  .finance-root .view.on .overview-grid > .card:nth-child(1){ animation-delay: .08s; }
  .finance-root .view.on .overview-grid > .card:nth-child(2){ animation-delay: .14s; }
  .finance-root .view.on .recent-card{ animation-delay: .18s; }

  /* 弹窗与 toast 弹簧入场 */
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes modalIn { from { opacity: 0; transform: translateY(14px) scale(.96); } to { opacity: 1; transform: none; } }
  .finance-root .overlay.on{ animation: fadeIn .2s ease both; }
  .finance-root .overlay.on .modal{ animation: modalIn .36s cubic-bezier(.34, 1.45, .64, 1) both; }
  .finance-root .toast{ animation: toastIn .34s cubic-bezier(.34, 1.56, .64, 1) both; }
  @keyframes toastIn { from { opacity: 0; transform: translateY(16px) scale(.9); } to { opacity: 1; transform: none; } }
  .finance-root .m-body .field input, .finance-root .m-body .field select, .finance-root .m-body .field textarea{ transition: border-color .2s, background .2s, box-shadow .2s; }
  .finance-root .cat-chip, .finance-root .tag-chip-btn{ transition: background .16s ease, color .16s ease, transform .2s cubic-bezier(.34, 1.56, .64, 1); }
  .finance-root .cat-chip:active, .finance-root .tag-chip-btn:active{ transform: scale(.94); }

  /* ══════════════ 色彩收敛：颜色只出现在标签（以及环形图本身） ══════════════ */
  .finance-root .pos, .finance-root .neg{ color: inherit; }
  .finance-root .kpi-hint b{ color: var(--ink); }
  .finance-root .side-note .row b.neg, .finance-root .side-note .row b.pos{ color: var(--ink); }
  .finance-root .month-sum b.neg, .finance-root .month-sum b.pos{ color: var(--ink); }
  .finance-root .status-pill, .finance-root .status-pill.up, .finance-root .status-pill.down{ background: var(--surface-2); color: var(--ink-4); }
  .finance-root .avatar{ background: var(--surface-2); color: var(--ink-3); }
  .finance-root .acct-cell .g, .finance-root .acct-name .g{ background: var(--surface-2); color: var(--ink-3); }
  .finance-root .recent-ic{ background: var(--surface-2); color: var(--ink-3); }
  .finance-root .ledger td.amt, .finance-root .ledger td.amt .pos, .finance-root .ledger td.amt .neg{ color: var(--ink); }
  .finance-root .acct-table td.amt, .finance-root .acct-table td.delta, .finance-root .acct-table td.delta.pos, .finance-root .acct-table td.delta.neg, .finance-root .as-card b.neg{ color: var(--ink); }
  .finance-root .recent-amt, .finance-root .recent-amt.pos, .finance-root .recent-amt.neg{ color: var(--ink); }
  .finance-root .tag-pill{ display: inline-flex; align-items: center; padding: 3px 10px; border-radius: 8px; font-size: 13px; font-weight: 500; line-height: 1.45; }
  .finance-root .tag-card .top b{ font-size: 13px; font-weight: 500; }

  /* ══════════════ 竖向 Dock 侧栏（复现 GlassDock） ══════════════ */
  .finance-root .app{ grid-template-columns: 108px minmax(0, 1fr); }
  .finance-root .sidebar{
    align-items: center; padding: 24px 12px 20px; background: #fff;
    z-index: 200; isolation: isolate;
  }
  .finance-root .brand{
    flex-direction: column; gap: 7px; padding: 0 0 22px; align-items: center;
  }
  .finance-root .brand-sub{ display: none; }
  .finance-root .brand-name{ font-size: 13px; font-weight: 600; }
  .finance-root .side-dock{
    position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px;
    padding: 12px 10px; border-radius: 28px; background: var(--surface);
    touch-action: pan-y; z-index: 5;
  }
  .finance-root .gdock-item{
    --dock-x: 0px; --dock-s: 1;
    position: relative; width: 44px; height: 44px; padding: 0; border: 0; background: none;
    color: var(--ink); opacity: .42; display: grid; place-items: center; cursor: pointer;
    transition: opacity 220ms ease;
  }
  .finance-root .gdock-glyph{
    display: grid; place-items: center; transform-origin: center center;
    transform: translateX(var(--dock-x)) scale(var(--dock-s));
    transition: transform 420ms cubic-bezier(.24, 1.34, .38, 1);
  }
  .finance-root .gdock-glyph svg{ width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .gdock-item[data-near="1"]{ opacity: .66; }
  .finance-root .gdock-item[data-near="0"]{ opacity: 1; }
  .finance-root .gdock-item[data-active="true"]{ opacity: 1; }
  .finance-root .gdock-item:focus-visible{ outline: 1.5px solid var(--ink); outline-offset: 3px; border-radius: 10px; }
  .finance-root .gdock-dot{
    --dot-s: .4;
    position: absolute; left: 50%; bottom: 2px; width: 3px; height: 3px; margin-left: -1.5px;
    border-radius: 50%; background: var(--ink); opacity: 0;
    transform: translateX(var(--dock-x)) scale(calc(var(--dot-s) * var(--dock-s)));
    transition: opacity 220ms ease, transform 420ms cubic-bezier(.24, 1.34, .38, 1);
  }
  .finance-root .gdock-dot[data-on="true"]{ --dot-s: 1; opacity: .55; }
  .finance-root .gdock-tip{
    position: absolute; left: calc(100% + 12px); top: 0; height: 30px; padding: 0;
    display: inline-flex; align-items: center; justify-content: center; overflow: hidden;
    border-radius: 999px; width: 44px;
    background: var(--ink); color: #fff; font-family: var(--font-ui); font-size: 12px; white-space: nowrap;
    opacity: 0; pointer-events: none; z-index: 30; letter-spacing: 0;
    transform: translateY(var(--ty, 0px));
    transition: transform 160ms cubic-bezier(.22, 1, .36, 1), width 160ms cubic-bezier(.22, 1, .36, 1), opacity 160ms cubic-bezier(.22, 1, .36, 1);
  }
  .finance-root .gdock-tip[data-on="true"]{ opacity: 1; }
  .finance-root .gdock-tip > span{ flex: none; }
  .finance-root .side-bottom{ margin-top: auto; padding-bottom: 4px; display: grid; place-items: center; }
  .finance-root .side-bottom .sound-mini{ width: 34px; height: 34px; }

  /* ══════════════ Seek（复现 Seek：搜索图标展开成输入框） ══════════════ */
  .finance-root .sek{
    position: relative; display: block; flex: none;
    width: var(--w, 40px); height: 40px; font-family: var(--font-ui);
  }
  .finance-root .sek-skin{
    position: relative; width: 100%; height: 40px; border-radius: 999px;
    background: var(--surface); overflow: hidden; isolation: isolate;
    transform: translate(var(--lx, 0px), var(--ly, 0px)) scale(var(--sk, 1));
    transition: transform 220ms cubic-bezier(.22, 1, .36, 1), background 220ms ease;
  }
  .finance-root .sek[data-open="true"] .sek-skin{
    background: #fff; cursor: text;
    box-shadow: inset 0 0 0 1px var(--pane-edge-strong), 0 0 0 3px rgba(23, 24, 26, .05);
  }
  .finance-root .sek:not([data-open="true"]) .sek-skin:hover{ --sk: 1.045; background: var(--surface-2); }
  .finance-root .sek:not([data-open="true"])[data-press="true"] .sek-skin{
    --sk: .93; transition: transform 160ms cubic-bezier(.22, 1, .36, 1);
  }
  .finance-root .sek-lens{
    position: absolute; left: 11.5px; top: 50%; width: 17px; height: 17px; margin-top: -8.5px;
    fill: none; stroke: var(--ink-3); stroke-width: 1.5; stroke-linecap: round; pointer-events: none;
    transition: stroke 220ms ease, stroke-width 220ms ease;
  }
  .finance-root .sek-skin:hover .sek-lens{ stroke: var(--ink); }
  .finance-root .sek[data-open="true"] .sek-lens{ stroke: var(--ink-4); }
  .finance-root .sek[data-busy="true"] .sek-lens{ stroke: var(--ink-2); stroke-width: 1.8; }
  .finance-root .sek[data-off="true"]{ display: none; }
  .finance-root .sek-field{
    position: absolute; left: 36px; right: 14px; top: 0; height: 100%; padding: 0;
    border: 0; background: none; font: inherit; font-size: 13px; letter-spacing: -.01em;
    color: var(--ink); outline: none; opacity: var(--say, 0);
    transform: translateX(calc((1 - var(--say, 0)) * -6px));
    pointer-events: var(--say-hit, none);
  }
  .finance-root .sek[data-open="true"] .sek-field{ --say-hit: auto; right: 30px; cursor: text; }
  .finance-root .sek-field::placeholder{ color: var(--ink-5); }
  .finance-root .sek-hit{
    position: absolute; inset: 0; border: 0; border-radius: inherit; background: none;
    cursor: pointer; z-index: 2;
  }
  .finance-root .sek[data-open="true"] .sek-hit{ pointer-events: none; }
  .finance-root .sek-hit:focus-visible{ outline: none; box-shadow: 0 0 0 2px #fff, 0 0 0 4px rgba(23, 24, 26, .4); }
  .finance-root .sek-clear{
    position: absolute; right: 7px; top: 50%; transform: translateY(-50%);
    width: 20px; height: 20px; padding: 0; border: 0; border-radius: 50%;
    display: none; place-items: center; cursor: pointer; z-index: 3;
    background: var(--surface-2); color: var(--ink-4); font-size: 13px; line-height: 1;
    transition: background .15s ease, color .15s ease;
  }
  .finance-root .sek-clear:hover{ background: var(--surface); color: var(--ink); }
  .finance-root .sek[data-open="true"][data-filled="true"] .sek-clear{ display: grid; }

  /* ══════════════ Liquid Create（复现 liq-create） ══════════════ */
  .finance-root .crt-stage{
    position: relative; flex: none; height: 36px; width: var(--stage-w, 102px);
    font-family: var(--font-ui); z-index: 40;
  }
  .finance-root .crt-blobs{ position: absolute; inset: 0; pointer-events: none; }
  .finance-root .crt-body{
    position: absolute; right: 0; top: 0; width: var(--w, 102px); height: var(--h, 36px);
    border-radius: var(--r, 18px); background: var(--ink); z-index: 1;
    box-shadow: 0 2px 6px rgba(23, 24, 26, .14);
    transition: scale 420ms cubic-bezier(.22, 1, .36, 1), background 200ms ease, box-shadow 240ms ease;
  }
  .finance-root .crt-stage[data-open="true"] .crt-body{
    background: #fff;
    box-shadow: 0 0 0 1px var(--pane-edge), 0 18px 42px rgba(23, 24, 26, .16);
  }
  .finance-root .crt-stage[data-sink="true"] .crt-body, .finance-root .crt-stage[data-sink="true"] .crt-pill{ scale: .94; }
  .finance-root .crt-stage[data-sink="true"] .crt-body{ transition: scale 160ms cubic-bezier(.22, 1, .36, 1); }
  .finance-root .crt-pill{
    position: absolute; right: 0; top: 0; width: 100%; height: 36px;
    display: flex; align-items: center; justify-content: center; gap: 6px;
    border: 0; background: none; color: #fff; font: inherit; font-size: 12.5px; font-weight: 500;
    cursor: pointer; z-index: 2; border-radius: 999px;
    transition: opacity 160ms ease, scale 420ms cubic-bezier(.22, 1, .36, 1);
  }
  .finance-root .crt-stage[data-sink="true"] .crt-pill{ transition: scale 160ms cubic-bezier(.22, 1, .36, 1); }
  .finance-root .crt-stage[data-open="true"] .crt-pill{ opacity: 0; pointer-events: none; }
  .finance-root .crt-glyph{ display: grid; place-items: center; }
  .finance-root .crt-glyph svg{ width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; }
  .finance-root .crt-say{ display: block; overflow: hidden; white-space: nowrap; text-align: left; }
  .finance-root .crt-say > span{ display: inline-block; }
  .finance-root .crt-panel{
    position: absolute; right: 0; top: 0; width: 212px; height: 166px; padding: 12px;
    pointer-events: none; z-index: 3; opacity: 0; color: var(--ink); font-family: var(--font-ui);
  }
  .finance-root .crt-stage[data-open="true"] .crt-panel{ pointer-events: auto; opacity: 1; }
  .finance-root .crt-menu{ margin: 0; padding: 0; list-style: none; display: grid; align-content: start; gap: 2px; }
  .finance-root .crt-item{
    opacity: 0; transform: translateY(6px);
    transition: opacity 160ms ease, transform 220ms cubic-bezier(.22, 1, .36, 1);
  }
  .finance-root .crt-stage[data-open="true"] .crt-item{ opacity: 1; transform: none; }
  .finance-root .crt-item button{
    position: relative; isolation: isolate; width: 100%; display: flex; align-items: center; gap: 12px;
    height: 34px; padding: 0 14px; border: 0; border-radius: 999px; background: none;
    color: var(--ink-3); font-family: var(--font-ui); font-size: 13px; text-align: left; cursor: pointer;
    transition: color 200ms ease;
  }
  .finance-root .crt-item button:hover{ color: var(--ink); }
  .finance-root .crt-item button::before{
    content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit;
    background: var(--surface); opacity: 0; transition: opacity 200ms ease; pointer-events: none;
  }
  .finance-root .crt-item button:hover::before{ opacity: 1; }
  .finance-root .crt-item svg{ width: 16px; height: 16px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }

  /* ══════════════ Label Input（复现 label-input） ══════════════ */
  .finance-root .lbi{ position: relative; font-family: var(--font-ui); display: block; width: 100%; padding-top: 12px; }
  .finance-root .lbi-box{ position: relative; width: 100%; height: 52px; cursor: text; }
  .finance-root .lbi-ring{ position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; display: block; }
  .finance-root .lbi-ring path{
    fill: none; stroke: #b8b7b2; stroke-width: 1; stroke-linecap: butt;
    transition: stroke 220ms ease, stroke-width 220ms ease;
  }
  .finance-root .lbi[data-focus="true"] .lbi-ring path{ stroke: var(--ink); stroke-width: 1.5; }
  .finance-root .lbi-gap{
    stroke-dasharray: 1 2; stroke-dashoffset: 0;
    transition: stroke 220ms ease, stroke-width 220ms ease, stroke-dashoffset 420ms cubic-bezier(.22, 1, .36, 1);
  }
  .finance-root .lbi[data-up="true"] .lbi-gap{ stroke-dashoffset: -1; }
  .finance-root .lbi-label{
    position: absolute; left: var(--lbi-x, 16px); top: 50%; font-family: var(--font-ui);
    font-size: 14px; line-height: 1; letter-spacing: -.01em; white-space: pre; color: var(--ink-5);
    transform-origin: left center; transform: translateY(-50%);
    transition: transform 420ms cubic-bezier(.22, 1, .36, 1), color 220ms ease;
    cursor: text; pointer-events: none; user-select: none;
  }
  .finance-root .lbi[data-up="true"] .lbi-label{ transform: translateY(-50%) translateY(-26px) scale(.78); color: var(--ink-4); }
  .finance-root .lbi[data-focus="true"] .lbi-label{ color: var(--ink); }
  .finance-root .lbi-label span{ display: inline-block; }
  .finance-root .lbi[data-focus="true"] .lbi-label span{
    animation: lbi-hop 460ms cubic-bezier(.3, .7, .3, 1) both;
    animation-delay: calc(var(--i) * 24ms);
  }
  @keyframes lbi-hop { 0% { transform: translateY(0); } 38% { transform: translateY(-3px); } 100% { transform: translateY(0); } }
  .finance-root .field .lbi .lbi-field, .finance-root .lbi .lbi-field{
    position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important;
    padding: 0 0 0 var(--lbi-x, 16px) !important; border: 0 !important; border-radius: inherit !important;
    background: transparent !important; box-shadow: none !important; font-family: var(--font-ui) !important;
    font-size: 14px !important; letter-spacing: -.01em; color: var(--ink); outline: none;
  }
  .finance-root .field .lbi .lbi-field:focus{ border: 0 !important; background: transparent !important; box-shadow: none !important; }
  .finance-root .field .lbi-ring path{ stroke: #b8b7b2; }
  .finance-root .lbi-box:hover .lbi-ring path{ stroke: var(--ink-4); }
  .finance-root .lbi[data-focus="true"] .lbi-box:hover .lbi-ring path{ stroke: var(--ink); stroke-width: 1.5; }

  /* ══════════════ Stacked bars（复现 StackedBars） ══════════════ */
  .finance-root .stb{
    --stb-soft: color-mix(in srgb, #17181a 72%, #fff);
    --stb-mute: color-mix(in srgb, #17181a 52%, #fff);
    --stb-faint: color-mix(in srgb, #17181a 32%, #fff);
    --stb-w6: rgba(23, 24, 26, .06);
    --stb-w12: rgba(23, 24, 26, .12);
    --stb-r: 2.5px;
    --stb-rr: 5.5px;
    position: relative; box-sizing: border-box; width: 100%; padding: 18px 22px 16px;
    border: 1px solid var(--pane-edge); border-radius: 22px; background: #fff;
    color: var(--ink); font-family: var(--font-ui); font-size: 13px; user-select: none;
    margin-bottom: 16px; box-shadow: 0 1px 2px rgba(23, 24, 26, .02);
  }
  .finance-root .stb-head{ display: flex; align-items: center; gap: 12px; }
  .finance-root .stb-titles{ flex: 1; min-width: 0; }
  .finance-root .stb-head-actions{ display: flex; align-items: center; gap: 6px; flex: none; }
  .finance-root .stb-title{ font-size: 15px; font-weight: 500; letter-spacing: -.01em; line-height: 22px; }
  .finance-root .stb-sub{ font-size: 12px; color: var(--stb-mute); line-height: 18px; font-variant-numeric: tabular-nums; margin-top: 2px; }
  .finance-root .stb-seg-ctl{
    position: relative; display: grid; grid-template-columns: 1fr 1fr; padding: 2px;
    border-radius: 999px; background: var(--stb-w6);
  }
  .finance-root .stb-thumb{
    position: absolute; top: 2px; bottom: 2px; left: 2px; width: calc(50% - 2px);
    border-radius: 999px; background: #fff; box-shadow: 0 1px 2px rgba(23, 24, 26, .08);
    transition: transform 220ms cubic-bezier(.22, 1, .36, 1);
  }
  .finance-root .stb-seg-ctl[data-mode="Week"] .stb-thumb{ transform: translateX(100%); }
  .finance-root .stb-tab{
    position: relative; appearance: none; border: 0; background: none; padding: 0 12px; height: 30px;
    font: inherit; font-size: 12px; font-weight: 500; color: var(--stb-mute); cursor: pointer;
    border-radius: 999px; transition: color 160ms ease;
  }
  .finance-root .stb-tab[data-on]{ color: var(--ink); }
  .finance-root .stb-tab:hover:not([data-on]){ color: var(--stb-soft); }
  .finance-root .stb-figure{ display: flex; align-items: baseline; gap: 8px; margin: 10px 0 4px; }
  .finance-root .stb-num{
    font-size: 28px; font-weight: 500; letter-spacing: -.02em; line-height: 32px;
    font-variant-numeric: proportional-nums; white-space: nowrap;
  }
  .finance-root .stb-unit{ font-size: 12px; color: var(--stb-mute); }
  .finance-root .stb-digit{ display: inline-block; }
  .finance-root .stb-digit[data-pop]{
    animation: stb-pop 500ms cubic-bezier(.34, 1.45, .64, 1) both;
    animation-delay: calc(var(--i, 0) * 70ms);
  }
  .finance-root .stb-plot{ position: relative; width: 100%; touch-action: none; cursor: crosshair; }
  .finance-root .stb-base{ position: absolute; left: 0; right: 0; height: 1px; background: var(--stb-w12); }
  .finance-root .stb-col{ position: absolute; top: 0; bottom: 0; }
  .finance-root .stb-bar{
    position: absolute; left: 0; right: 0; border-radius: var(--stb-r);
    transition:
      height 600ms cubic-bezier(.22, 1, .36, 1) calc(var(--i) * 14ms),
      bottom 600ms cubic-bezier(.22, 1, .36, 1) calc(var(--i) * 14ms),
      background-color 160ms ease;
    background-color: var(--c);
  }
  .finance-root .stb-mini[data-scrub] .stb-col:not([data-on]) .stb-bar{
    background-color: color-mix(in srgb, var(--c) 38%, #fff);
  }
  .finance-root .stb-ring{
    position: absolute; top: 0; left: 0; box-sizing: border-box; border: 1.5px solid var(--stb-mute);
    border-radius: var(--stb-rr); pointer-events: none; opacity: 0; transition: opacity 160ms ease;
  }
  .finance-root .stb-mini[data-scrub] .stb-ring{ opacity: 1; }
  .finance-root .stb-tip{
    position: absolute; top: 0; left: 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 2px;
    padding: 5px 8px; border-radius: 8px; background: #fff;
    border: 1px solid rgba(23, 24, 26, .1); font-size: 11px; line-height: 13px;
    pointer-events: none; opacity: 0; transition: opacity 160ms ease; z-index: 4;
    box-shadow: 0 6px 18px rgba(23, 24, 26, .07);
  }
  .finance-root .stb-mini[data-scrub] .stb-tip{ opacity: 1; }
  .finance-root .stb-tip-head, .finance-root .stb-tip-row{ display: flex; align-items: center; gap: 6px; white-space: nowrap; }
  .finance-root .stb-tip-head{ justify-content: space-between; color: var(--stb-mute); margin-bottom: 0; }
  .finance-root .stb-tip b{ font-weight: 500; font-variant-numeric: tabular-nums; color: var(--ink); }
  .finance-root .stb-tip-row span{ flex: 1; color: var(--stb-soft); }
  .finance-root .stb-tip-row b{ font-weight: 400; }
  .finance-root .stb-tip-row i{ flex: none; width: 7px; height: 7px; border-radius: 2px; background-color: var(--c); }
  .finance-root .stb-tip-row[data-more] i{ background-color: transparent; }
  .finance-root .stb-tip-row[data-more] span{ color: var(--ink-4); }
  .finance-root .stb-axis{
    display: flex; justify-content: space-between; margin-top: 6px; font-size: 11px; line-height: 14px;
    color: var(--stb-faint); font-variant-numeric: tabular-nums;
  }
  @keyframes stb-pop {
    0% { transform: translateY(.22em); opacity: 0; filter: blur(2.8px); }
    60% { opacity: 1; filter: blur(0.84px); }
    100% { transform: none; opacity: 1; filter: blur(0); }
  }

  /* ══════════════ Pull（复现 Pull 下拉刷新） ══════════════ */
  .finance-root #view-overview{ position: relative; }
  .finance-root .pull-goo{
    position: absolute; left: 50%; top: 30px; width: 60px; height: 60px; margin: -30px 0 0 -30px;
    z-index: 0; pointer-events: none; display: grid; place-items: center;
    opacity: var(--pull-p, 0); scale: calc(.82 + var(--pull-p, 0) * .18);
  }
  .finance-root #view-overview[data-phase="work"] .pull-goo{
    opacity: 1; scale: 1; animation: bal-spin .9s linear infinite;
  }
  .finance-root .pull-goo .drop{
    grid-area: 1 / 1; width: 4px; height: 4px; border-radius: 999px;
    background: rgba(23, 24, 26, .32);
    transform: translate(calc(var(--dx, 0) * 1px), calc(var(--dy, 0) * 1px));
  }
  @keyframes bal-spin { to { rotate: 360deg; } }
  .finance-root .pull-sheet{
    position: relative; z-index: 1; transform: translateY(var(--pull-at, 0px));
    touch-action: pan-x; background: var(--bg);
  }
  .finance-root #view-overview[data-holding="true"] .pull-sheet{ cursor: grabbing; }

  /* 顶部操作区微调 */
  .finance-root .top-actions{ align-items: center; }
  .finance-root .crt-stage{ margin-left: 2px; }
  .finance-root .stb-card-wrap{ margin-bottom: 16px; }
  .finance-root .stb-card-wrap .stb{ margin-bottom: 0; }

  @media (max-width: 1180px) {
    .finance-root .app{ grid-template-columns: 196px minmax(0, 1fr); }
    .finance-root .main{ padding: 20px 22px 60px; }
    .finance-root .kpi-grid{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .finance-root .overview-grid{ grid-template-columns: 1fr; }
    .finance-root .recent-list{ grid-template-columns: 1fr; }
    .finance-root .spending-body{ grid-template-columns: 1fr; justify-items: center; }
    .finance-root .ring-legend{ width: 100%; max-width: 420px; }
    .finance-root .tag-grid{ grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 820px) {
    .finance-root .app{ grid-template-columns: 1fr; }
    .finance-root .sidebar{ position: static; height: auto; border-right: 0; border-bottom: 1px solid var(--pane-edge); padding: 14px 16px; }
    .finance-root .brand{ padding-bottom: 12px; }
    .finance-root .side-nav{ flex-direction: row; flex-wrap: wrap; }
    .finance-root .side-btn{ width: auto; height: 34px; }
    .finance-root .nav-glider{ display: none; }
    .finance-root .side-btn.on{ background: var(--surface-2); }
    .finance-root .side-sec, .finance-root .side-foot{ display: none; }
    .finance-root .topbar{ flex-direction: column; align-items: flex-start; }
    .finance-root .top-actions{ width: 100%; justify-content: flex-start; }
    .finance-root .search{ flex: 1; min-width: 160px; }
    .finance-root .cat-cols{ grid-template-columns: 1fr; }
    .finance-root .tag-grid{ grid-template-columns: 1fr; }
    .finance-root .acct-summary{ grid-template-columns: 1fr; }
    .finance-root .month-pill{ display: none; }
  }


  @media (max-width: 820px) {
    .finance-root .sidebar{ flex-direction: row; align-items: center; gap: 10px; padding: 12px 16px; }
    .finance-root .brand{ flex-direction: row; padding: 0 8px 0 0; }
    .finance-root .side-dock{ flex-direction: row; padding: 6px 10px; gap: 4px; }
    .finance-root .gdock-tip{ display: none; }
    .finance-root .gdock-item{ width: 38px; height: 38px; }
    .finance-root .topbar{ z-index: auto; }
    .finance-root .crt-panel{ top: 42px; }
  }
  /* ══════════════ 配色回归：分类与金额上色；账户保持中性 ══════════════ */
  .finance-root .pos{ color: var(--pos) !important; }
  .finance-root .neg{ color: var(--neg) !important; }
  .finance-root .kpi-hint b{ color: var(--pos); }
  .finance-root .kpi-value.pos{ color: var(--pos); }
  .finance-root .kpi-value.neg{ color: var(--neg); }
  .finance-root #ov-exp{ color: var(--neg); }
  .finance-root #ov-inc{ color: var(--pos); }
  .finance-root .status-pill.up{ background: #eaf8ee; color: #15803d; }
  .finance-root .status-pill.down{ background: #fdf4e5; color: #b45309; }
  .finance-root .ledger td.amt .pos, .finance-root .recent-amt.pos, .finance-root .acct-table td.delta.pos, .finance-root .side-note .row b.pos, .finance-root .month-sum b.pos{ color: var(--pos) !important; }
  .finance-root .ledger td.amt .neg, .finance-root .recent-amt.neg, .finance-root .acct-table td.delta.neg, .finance-root .side-note .row b.neg, .finance-root .month-sum b.neg{ color: var(--neg) !important; }
  .finance-root .cat{ font-weight: 500; }
  .finance-root .cat-chip.on{ background: var(--ink) !important; color: #fff !important; }
  .finance-root .avatar, .finance-root .acct-cell .g, .finance-root .acct-name .g{ background: var(--surface-2); color: var(--ink-3); }

  /* ══════════════ 紧凑化：整体密度、间距、卡片内边距 ══════════════ */
  .finance-root .app{ grid-template-columns: 88px minmax(0, 1fr); }
  .finance-root .sidebar{ padding: 16px 8px 14px; }
  .finance-root .brand{ padding: 0 0 12px; gap: 4px; }
  .finance-root .brand-orb{ width: 24px; height: 24px; }
  .finance-root .brand-name{ font-size: 12px; }
  .finance-root .side-dock{ padding: 8px 7px; gap: 5px; border-radius: 22px; }
  .finance-root .gdock-item{ width: 36px; height: 36px; }
  .finance-root .gdock-glyph svg{ width: 18px; height: 18px; }
  .finance-root .gdock-dot{ bottom: 1px; }
  .finance-root .gdock-tip{ left: calc(100% + 8px); height: 26px; font-size: 11px; }

  .finance-root .main{ padding: 15px 20px 40px; }
  .finance-root .topbar{ margin-bottom: 11px; gap: 10px; }
  .finance-root .crumb{ font-size: 12px; }
  .finance-root .top-actions{ gap: 6px; }
  .finance-root .month-pill{ height: 34px; }
  .finance-root .month-pill button{ width: 24px; height: 24px; }
  .finance-root .month-pill b{ font-size: 12px; }
  .finance-root .icon-btn{ width: 34px; height: 34px; }
  .finance-root .icon-btn svg{ width: 15px; height: 15px; }
  .finance-root .sek, .finance-root .sek-skin{ height: 36px; }
  .finance-root .sek-lens{ left: 10.5px; width: 15px; height: 15px; margin-top: -7.5px; }
  .finance-root .sek-field{ left: 33px; right: 10px; font-size: 12px; }
  .finance-root .crt-stage{ height: 36px; }
  .finance-root .crt-panel{ width: 196px; height: 150px; padding: 10px; }
  .finance-root .crt-item button{ height: 31px; padding: 0 12px; font-size: 12px; gap: 9px; }
  .finance-root .crt-item svg{ width: 14px; height: 14px; }

  .finance-root .kpi-grid{ gap: 9px; margin-bottom: 9px; }
  .finance-root .kpi-card{ padding: 10px 12px 9px; border-radius: 13px; }
  .finance-root .kpi-head{ font-size: 11px; gap: 6px; }
  .finance-root .kpi-badge{ font-size: 9.5px; padding: 1px 6px; }
  .finance-root .kpi-value{ margin-top: 5px; font-size: 21px; letter-spacing: -.03em; }
  .finance-root .kpi-hint{ margin-top: 4px; font-size: 10px; }
  .finance-root .kpi-sub{ font-size: 10px; }

  .finance-root .overview-grid{ gap: 9px; margin-bottom: 9px; align-items: start; }
  .finance-root .card{ border-radius: 15px; }
  .finance-root .card-head{ padding: 11px 14px 0; }
  .finance-root .card-head h3{ font-size: 13px; }
  .finance-root .card-sub{ margin-top: 1px; font-size: 10.5px; }
  .finance-root .text-btn{ font-size: 11px; }
  .finance-root .spending-body{ grid-template-columns: 188px minmax(0, 1fr); gap: 6px; padding: 2px 14px 10px; align-items: center; }
  .finance-root .ring-wrap, .finance-root .ring-svg{ width: 188px; height: 188px; }
  .finance-root .fpr-mid{ padding: 0 31px; }
  .finance-root .fpr-mid-label{ font-size: 9.5px; line-height: 12px; }
  .finance-root .fpr-mid-num{ font-size: 19px; line-height: 23px; margin-top: 1px; letter-spacing: -.045em; }
  .finance-root .fpr-mid-unit{ font-size: 9.5px; line-height: 12px; margin-top: 1px; }
  .finance-root .fpr-num{ font-size: 13px; }
  .finance-root .ring-legend{ gap: 0; }
  .finance-root .ring-row{ grid-template-columns: minmax(0, 1fr) auto 34px; gap: 6px; padding: 3.5px 6px; border-radius: 7px; }
  .finance-root .ring-row .nm, .finance-root .ring-row .amt{ font-size: 11px; }
  .finance-root .ring-row .pct{ font-size: 10px; }

  .finance-root .accounts-card .card-head{ padding: 11px 14px 0; }
  .finance-root .mini-acct-list{ padding: 2px 5px 3px; }
  .finance-root .ov-account{ padding: 3px 7px; gap: 8px; border-radius: 8px; }
  .finance-root .avatar{ width: 27px; height: 27px; font-size: 10.5px; }
  .finance-root .ov-acct-main b{ font-size: 11.5px; }
  .finance-root .ov-acct-main small{ font-size: 10px; margin-top: 0; }
  .finance-root .status-pill{ font-size: 9.5px; padding: 1px 5px; }
  .finance-root .ov-acct-bal{ font-size: 11.5px; }
  .finance-root .card-foot{ padding: 7px 14px; font-size: 10.5px; }
  .finance-root .accounts-head-actions{ gap: 9px; }

  .finance-root .stb{ padding: 10px 14px 8px; border-radius: 15px; margin-bottom: 9px; }
  .finance-root .stb-head{ gap: 8px; }
  .finance-root .stb-title{ font-size: 13px; line-height: 17px; }
  .finance-root .stb-sub{ font-size: 10px; line-height: 14px; margin-top: 0; }
  .finance-root .stb-seg-ctl{ padding: 2px; }
  .finance-root .stb-tab{ height: 24px; padding: 0 10px; font-size: 11px; }
  .finance-root .stb-figure{ margin: 4px 0 0; gap: 5px; }
  .finance-root .stb-num{ font-size: 21px; line-height: 25px; }
  .finance-root .stb-unit{ font-size: 10.5px; }
  .finance-root .stb-axis{ margin-top: 1px; font-size: 10px; line-height: 12px; }
  .finance-root .stb-tip{ padding: 6px 8px; font-size: 11px; line-height: 14px; gap: 2px; border-radius: 8px; }
  .finance-root .stb-tip-row i{ width: 6px; height: 6px; }

  .finance-root .recent-card .card-head{ padding: 11px 14px 0; }
  .finance-root .recent-list{ padding: 3px 5px 6px; gap: 0 6px; }
  .finance-root .recent-row{ padding: 4px 7px; gap: 8px; border-radius: 8px; }
  .finance-root .recent-ic{ width: 25px; height: 25px; font-size: 10px; }
  .finance-root .recent-main b{ font-size: 11.5px; }
  .finance-root .recent-main small{ font-size: 10px; margin-top: 0; }
  .finance-root .recent-amt{ font-size: 11.5px; }

  .finance-root .panel{ border-radius: 15px; }
  .finance-root .panel-toolbar{ padding: 10px 12px; gap: 7px 8px; }
  .finance-root .type-tabs{ padding: 2px; }
  .finance-root .type-tabs button{ height: 24px; padding: 0 9px; font-size: 11px; }
  .finance-root .toolbar-right{ gap: 10px; }
  .finance-root .month-sum{ font-size: 10px; gap: 3px; }
  .finance-root .month-sum b{ font-size: 11px; }
  .finance-root .select{ height: 26px; padding: 0 21px 0 8px; font-size: 10.5px; background-position: right 6px center; }
  .finance-root .active-tag{ padding: 2px 7px; font-size: 10.5px; }
  .finance-root .ledger thead th{ padding: 7px 9px; font-size: 9.5px; }
  .finance-root .ledger thead th:first-child, .finance-root .ledger .date-row td, .finance-root .ledger tbody td:first-child{ padding-left: 13px; }
  .finance-root .ledger thead th:last-child, .finance-root .ledger-foot, .finance-root .ledger tbody td:last-child{ padding-right: 13px; }
  .finance-root .ledger .date-row td{ padding: 9px 9px 4px; font-size: 10.5px; }
  .finance-root .ledger .date-row .stats{ font-size: 10px; margin-left: 6px; }
  .finance-root .ledger .month-row td{ padding: 10px 9px 4px; font-size: 11px; }
  .finance-root .ledger .month-row .stats{ font-size: 10px; margin-left: 6px; }
  .finance-root .ledger td.time.with-date{ width: 58px; }
  .finance-root .ledger td.time.with-date b{ font-size: 10px; }
  .finance-root .ledger td.time.with-date span{ font-size: 9px; }
  .finance-root .ledger tbody tr.row td{ padding: 5.5px 9px; }
  .finance-root .ledger td.time{ width: 44px; font-size: 10px; }
  .finance-root .ledger td.desc b{ font-size: 11.5px; }
  .finance-root .ledger td.desc .note{ font-size: 10px; margin-top: 0; }
  .finance-root .cat{ font-size: 11px; }
  .finance-root .tagchip{ font-size: 9.5px; padding: 1.5px 6px; }
  .finance-root .acct-cell{ font-size: 11px; gap: 5px; }
  .finance-root .acct-cell .g{ width: 18px; height: 18px; font-size: 8px; }
  .finance-root .ledger td.amt{ font-size: 11.5px; }
  .finance-root .ledger-foot{ padding: 8px 13px; font-size: 10px; }
  .finance-root .act-btn{ width: 23px; height: 23px; }

  .finance-root .view-head{ margin-bottom: 8px; }
  .finance-root .view-head h2{ font-size: 15px; }
  .finance-root .view-head p{ font-size: 11px; }
  .finance-root .btn{ height: 30px; padding: 0 12px; font-size: 11.5px; }
  .finance-root .btn.sm{ height: 25px; padding: 0 9px; font-size: 10.5px; }
  .finance-root .acct-summary{ gap: 8px; margin-bottom: 9px; }
  .finance-root .as-card{ padding: 10px 12px; border-radius: 13px; }
  .finance-root .as-card span{ font-size: 10.5px; }
  .finance-root .as-card b{ font-size: 19px; margin-top: 4px; }
  .finance-root .group-lbl{ padding: 9px 13px 6px; font-size: 11px; }
  .finance-root .acct-table th{ padding: 7px 9px; font-size: 9.5px; }
  .finance-root .acct-table th:first-child, .finance-root .acct-table td:first-child{ padding-left: 13px; }
  .finance-root .acct-table th:last-child, .finance-root .acct-table td:last-child{ padding-right: 13px; }
  .finance-root .acct-table td{ padding: 6px 9px; }
  .finance-root .acct-name{ font-size: 11.5px; gap: 8px; }
  .finance-root .acct-name .g{ width: 24px; height: 24px; font-size: 10px; }
  .finance-root .acct-name small{ font-size: 10px; }
  .finance-root .acct-table td.amt{ font-size: 11.5px; }
  .finance-root .acct-table td.delta{ font-size: 10.5px; }
  .finance-root .badge{ font-size: 9.5px; padding: 2px 6px; }
  .finance-root .mini-btn{ height: 23px; padding: 0 8px; font-size: 10px; }
  .finance-root .cat-cols{ gap: 10px; }
  .finance-root .cat-list{ padding: 3px 0; }
  .finance-root .cat-item{ padding: 6px 14px; font-size: 11.5px; }
  .finance-root .add-inline{ padding: 8px 14px; }
  .finance-root .add-inline input{ height: 27px; font-size: 11px; }
  .finance-root .tag-grid{ gap: 8px; padding: 10px 14px 14px; }
  .finance-root .tag-card{ padding: 9px 11px; border-radius: 12px; }
  .finance-root .tag-card .counts{ margin-top: 6px; font-size: 10.5px; gap: 12px; }
  .finance-root .tag-card .counts b{ font-size: 11.5px; margin-top: 1px; }
  .finance-root .tag-card .foot{ margin-top: 6px; padding-top: 6px; }
  .finance-root .tag-card .foot button{ font-size: 10.5px; }
  .finance-root .tag-pill{ padding: 2px 8px; font-size: 11.5px; border-radius: 6px; }

  .finance-root .overlay{ padding: 16px; }
  .finance-root .modal{ border-radius: 18px; max-width: 500px; }
  .finance-root .m-head{ padding: 13px 16px 9px; gap: 8px; }
  .finance-root .m-head h3{ font-size: 14.5px; }
  .finance-root .m-head .sub{ font-size: 10px; }
  .finance-root .m-head .close{ width: 26px; height: 26px; font-size: 15px; }
  .finance-root .m-body{ padding: 0 16px 12px; }
  .finance-root .seg{ padding: 2px; margin-bottom: 10px; }
  .finance-root .seg button{ height: 25px; padding: 0 12px; font-size: 11px; }
  .finance-root .q-amount{ padding: 4px 2px 7px; }
  .finance-root .q-amount span{ font-size: 18px; }
  .finance-root .q-amount input{ font-size: 29px; }
  .finance-root .q-grid{ gap: 7px; margin-top: 9px; }
  .finance-root .field{ gap: 3px; }
  .finance-root .field label{ font-size: 10px; }
  .finance-root .field input[type="text"], .finance-root .field input[type="date"], .finance-root .field input[type="number"], .finance-root .field select{
    height: 32px; padding: 0 9px; font-size: 11.5px; border-radius: 8px;
  }
  .finance-root .chip-row{ gap: 4px; }
  .finance-root .cat-chip{ padding: 3px 9px; font-size: 11px; }
  .finance-root .tag-chip-btn{ padding: 3px 8px; font-size: 11px; }
  .finance-root .inline-add{ margin-top: 5px; }
  .finance-root .inline-add input{ height: 26px; font-size: 10.5px; }
  .finance-root .form-hint{ margin-top: 7px; font-size: 9.5px; }
  .finance-root .m-foot{ padding: 9px 16px 13px; gap: 6px; }
  .finance-root .lbi{ padding-top: 12px; }
  .finance-root .lbi-box{ height: 46px; }
  .finance-root .lbi-label{ font-size: 13px; }
  .finance-root .lbi[data-up="true"] .lbi-label{ transform: translateY(-50%) translateY(-25px) scale(.78); }
  .finance-root .lbi .lbi-field, .finance-root .field .lbi .lbi-field{ font-size: 12.5px !important; }
  .finance-root .toast{ padding: 7px 13px; font-size: 11px; }
  .finance-root .swatches{ gap: 6px; }
  .finance-root .swatch{ width: 22px; height: 22px; }

  @media (max-width: 820px) {
    .finance-root .app{ grid-template-columns: 1fr; }
    .finance-root .sidebar{ flex-direction: row; align-items: center; gap: 10px; padding: 10px 14px; }
    .finance-root .brand{ flex-direction: row; padding: 0 8px 0 0; }
    .finance-root .side-dock{ flex-direction: row; padding: 5px 8px; gap: 3px; }
    .finance-root .gdock-item{ width: 34px; height: 34px; }
    .finance-root .gdock-tip{ display: none; }
    .finance-root .main{ padding: 12px 14px 36px; }
    .finance-root .kpi-grid{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .finance-root .overview-grid{ grid-template-columns: 1fr; }
    .finance-root .recent-list{ grid-template-columns: 1fr; }
    .finance-root .topbar{ flex-direction: column; align-items: stretch; }
    .finance-root .top-actions{ justify-content: flex-start; flex-wrap: wrap; }
  }


  /* ══════════════ 预算布局：支出环 + 节奏 / 账户 + 最近流水 ══════════════ */
  .finance-root .overview-grid{ grid-template-columns: minmax(0, .88fr) minmax(0, 1.35fr); align-items: stretch; }
  .finance-root .overview-grid > .card, .finance-root .overview-grid > .stb, .finance-root .overview-grid > .stb-card{ height: 100%; }
  .finance-root .overview-grid .stb{ margin-bottom: 0; }
  .finance-root .bottom-grid .recent-card{ display: flex; flex-direction: column; min-width: 0; }
  .finance-root .bottom-grid .recent-card .recent-list{ flex: 1; align-content: start; }
  .finance-root .spending-body{ grid-template-columns: 184px minmax(0, 1fr); gap: 8px; align-items: center; }
  .finance-root .ring-wrap, .finance-root .ring-svg{ width: 184px; height: 184px; }
  .finance-root .ring-legend{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 6px; align-content: center; }
  .finance-root .ring-row{ grid-template-columns: minmax(0, 1fr) auto 28px; gap: 4px; padding: 3.5px 5px; }
  .finance-root .ring-row .nm, .finance-root .ring-row .amt{ font-size: 10.5px; }
  .finance-root .ring-row .pct{ font-size: 9.5px; }
  .finance-root .fpr-mid{ padding: 0 30px; }
  .finance-root .fpr-mid-label, .finance-root .fpr-mid-unit{ font-size: 9.5px; line-height: 12px; }
  .finance-root .fpr-mid-num{ font-size: 18px; line-height: 22px; margin-top: 1px; }
  .finance-root .fpr-num{ font-size: 14px; }

  .finance-root .stb-tip-row i{ border-radius: 2px; }

  @media (max-width: 1180px) {
    .finance-root .overview-grid{ grid-template-columns: 1fr; }
  }


  /* 标签取消颜色：统一中性胶囊 */
  .finance-root .tagchip{ background: var(--surface-2) !important; color: var(--ink-3) !important; }
  .finance-root .tag-card .top b{ font-weight: 500; }



  /* ══════════════ 年度汇总卡片 + 三列顶栏 ══════════════ */
  .finance-root .overview-grid.top-grid{
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.02fr) minmax(0, 1fr);
    gap: 12px;
  }
  .finance-root .summary-card{ display: flex; flex-direction: column; min-width: 0; padding: 0; overflow: hidden; }
  .finance-root .summary-card .summary-head{
    display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;
    padding: 11px 14px 0;
  }
  .finance-root .summary-card .summary-head h3{ margin: 0; font-size: 13px; font-weight: 500; letter-spacing: -.01em; color: var(--ink); }
  .finance-root .summary-card .summary-sub{ margin: 1px 0 0; font-size: 10.5px; color: var(--ink-5); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .summary-range{ margin-bottom: 0; padding: 2px; flex: none; background: var(--surface-2); }
  .finance-root .summary-range button{ height: 22px; padding: 0 8px; font-size: 10.5px; }
  .finance-root .summary-range .seg-thumb{ top: 2px; bottom: 2px; }
  .finance-root .summary-body{ display: flex; flex-direction: column; gap: 8px; padding: 9px 14px 10px; flex: 1; min-height: 0; }
  .finance-root .summary-meter{ flex: none; }
  .finance-root .summary-meter-top{ display: flex; align-items: baseline; justify-content: space-between; font-size: 10.5px; color: var(--ink-5); }
  .finance-root .summary-meter-top b{ font-size: 12px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; }
  .finance-root .summary-meter-track{ height: 6px; margin-top: 5px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .finance-root .summary-meter-track i{ display: block; height: 100%; width: 0; border-radius: inherit; background: var(--ink); transition: width .55s cubic-bezier(.22, 1, .36, 1); }
  .finance-root .summary-meter-foot{ display: flex; justify-content: space-between; gap: 8px; margin-top: 4px; font-size: 10px; color: var(--ink-5); }
  .finance-root .summary-table-wrap{ max-height: 168px; overflow-y: auto; margin: 0 -3px; border-top: 1px solid var(--line-soft); scrollbar-width: none; -ms-overflow-style: none; }
  .finance-root .summary-table-wrap::-webkit-scrollbar{ display: none; width: 0; height: 0; }
  .finance-root .summary-table{ width: 100%; border-collapse: collapse; font-size: 10.5px; font-variant-numeric: tabular-nums; }
  .finance-root .summary-table th{
    position: sticky; top: 0; z-index: 1; background: #fff;
    padding: 6px 3px 4px; font-weight: 400; font-size: 9.5px; color: var(--ink-5); text-align: left; white-space: nowrap;
  }
  .finance-root .summary-table td{ padding: 5px 3px; border-top: 1px solid var(--line-soft); white-space: nowrap; }
  .finance-root .summary-table .r{ text-align: right; }
  .finance-root .summary-table tbody tr{ cursor: pointer; transition: background .14s ease; }
  .finance-root .summary-table tbody tr:hover{ background: var(--surface); }
  .finance-root .summary-table tbody tr.on{ background: var(--surface-2); }
  .finance-root .summary-table tbody tr.on td.m{ font-weight: 600; color: var(--ink); }
  .finance-root .summary-table tbody tr.isEmpty td{ color: var(--ink-5); }
  .finance-root .summary-table td.m{ color: var(--ink-2); }
  .finance-root .summary-table tfoot td{
    position: sticky; bottom: 0; background: #fff; border-top: 1px solid var(--pane-edge);
    padding: 6px 3px; font-weight: 500;
  }
  .finance-root .summary-table tfoot td:first-child{ color: var(--ink-4); font-weight: 400; }
  .finance-root .summary-table td.neg{ color: var(--neg) !important; }
  .finance-root .summary-table td.pos{ color: var(--pos) !important; }
  .finance-root .overview-grid.bottom-grid{
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.02fr) minmax(0, 1fr);
    gap: 12px;
  }
  .finance-root .bottom-grid .recent-card .recent-list{ grid-template-columns: 1fr; }
  .finance-root .bottom-grid .accounts-card .card-head{ padding: 11px 14px 0; }
  .finance-root .bottom-grid .accounts-card .card-foot{ padding: 8px 14px; }
  @media (max-width: 1180px){
    .finance-root .overview-grid.top-grid,
    .finance-root .overview-grid.bottom-grid{ grid-template-columns: 1fr; }
    .finance-root .summary-table-wrap{ height: auto; max-height: 220px; }
  }
  @media (max-width: 820px){
    .finance-root .summary-card .summary-head{ padding: 10px 14px 0; }
  }


  .finance-root .overview-grid.top-grid .ring-legend{ grid-template-columns: 1fr; gap: 1px; }
  .finance-root .overview-grid.top-grid .ring-row{ padding: 4px 6px; }
  .finance-root .summary-table{ table-layout: fixed; }
  .finance-root .summary-table-wrap{ height: 168px; max-height: 168px; }
  .finance-root .summary-total{ flex: none; margin: 0 -3px; border-top: 1px solid var(--pane-edge); }
  .finance-root .summary-total .summary-table td{ border-top: 0; padding: 6px 3px; font-weight: 500; }
  .finance-root .summary-total .summary-table td:first-child{ color: var(--ink-4); font-weight: 400; }


  /* ══════════════ 年度汇总 / 账户互换 + 顶排高度压缩 20% ══════════════ */
  .finance-root .overview-grid.top-grid{
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.02fr) minmax(0, 1fr);
    gap: 12px;
  }
  @media (min-width: 1181px){
    .finance-root .overview-grid.top-grid{ grid-template-rows: 240px; }
  }
  .finance-root .top-grid > .spending-card,
  .finance-root .top-grid > .stb-card,
  .finance-root .top-grid > .accounts-card{ min-height: 0; height: 100%; overflow: hidden; }
  .finance-root .top-grid .spending-card .card-head{ padding: 9px 14px 0; }
  .finance-root .top-grid .spending-card .card-head h3{ line-height: 17px; }
  .finance-root .top-grid .spending-card .card-sub{ line-height: 14px; margin-top: 0; }
  .finance-root .top-grid .spending-body{ grid-template-columns: 156px minmax(0, 1fr); gap: 8px; padding: 2px 14px 6px; }
  .finance-root .top-grid .ring-wrap, .finance-root .top-grid .ring-svg{ width: 156px; height: 156px; }
  .finance-root .top-grid .ring-legend{ grid-template-columns: 1fr; gap: 0; }
  .finance-root .top-grid .ring-row{ grid-template-columns: minmax(0, 1fr) auto 32px; gap: 4px; padding: 1.5px 5px; }
  .finance-root .top-grid .ring-row .nm, .finance-root .top-grid .ring-row .amt{ font-size: 10px; }
  .finance-root .top-grid .ring-row .pct{ font-size: 9px; }
  .finance-root .top-grid .fpr-mid{ padding: 0 22px; }
  .finance-root .top-grid .fpr-mid-label, .finance-root .top-grid .fpr-mid-unit{ font-size: 8.5px; line-height: 11px; }
  .finance-root .top-grid .fpr-mid-num{ font-size: 14px; line-height: 17px; margin-top: 0; }

  .finance-root .top-grid .stb{ padding: 11px 14px 8px; }
  .finance-root .top-grid .stb-head{ align-items: flex-start; }
  .finance-root .top-grid .stb-plot{ margin-top: 4px; }
  .finance-root .stb-title{
    margin: 0; font-size: 13px; font-weight: 500;
    letter-spacing: -.01em; line-height: 17px; color: var(--ink);
    -webkit-font-smoothing: antialiased;
  }

  .finance-root .top-grid .accounts-card .card-head{ padding: 8px 14px 0; }
  .finance-root .top-grid .accounts-card .card-head h3{ line-height: 16px; }
  .finance-root .top-grid .accounts-card .card-sub{ line-height: 13px; margin-top: 0; }
  .finance-root .top-grid .mini-acct-list{ padding: 1px 4px 2px; justify-content: center; }
  .finance-root .top-grid .ov-account{ padding: 3px 6px; gap: 7px; border-radius: 9px; }
  .finance-root .top-grid .avatar{ width: 24px; height: 24px; font-size: 9.5px; }
  .finance-root .top-grid .ov-acct-main b{ font-size: 11px; line-height: 14px; }
  .finance-root .top-grid .ov-acct-main small{ font-size: 9.5px; line-height: 12px; margin-top: 0; }
  .finance-root .top-grid .status-pill{ font-size: 9px; padding: 0 5px; line-height: 13px; }
  .finance-root .top-grid .ov-acct-bal{ font-size: 11px; line-height: 14px; }
  .finance-root .top-grid .ov-acct-right{ gap: 1px; }
  .finance-root .top-grid .accounts-card .card-foot{ padding: 5px 14px; line-height: 14px; }

  /* ══════════════ 年度汇总翻转（Mobbin / Bencho Holo 风格） ══════════════ */
  .finance-root .summary-card{
    position: relative; perspective: 900px;
    display: flex; flex-direction: column; min-width: 0; padding: 0;
    overflow: visible; background: transparent; border: 0; box-shadow: none;
    border-radius: 22px;
  }
  .finance-root .summary-card:hover{ border-color: transparent; }
  .finance-root .summary-flip{
    position: relative; flex: 1 1 auto; min-height: 0; height: 100%;
    transform-style: preserve-3d; border-radius: 22px;
    transition: transform .62s cubic-bezier(.6, -.22, .3, 1.18);
  }
  .finance-root .summary-flip[data-side="back"]{ transform: rotateY(180deg); }
  .finance-root .summary-lift{
    position: relative; height: 100%; border-radius: 22px;
    transform-style: preserve-3d;
  }
  .finance-root .summary-flip.is-flipping[data-side="back"] .summary-lift{ animation: summaryLiftA .62s ease-in-out both; }
  .finance-root .summary-flip.is-flipping[data-side="front"] .summary-lift{ animation: summaryLiftB .62s ease-in-out both; }
  @keyframes summaryLiftA {
    0%, 100% { transform: translateZ(0) rotateX(0) rotate(0); }
    50% { transform: translateZ(54px) rotateX(9deg) rotate(-4deg); }
  }
  @keyframes summaryLiftB {
    0%, 100% { transform: translateZ(0) rotateX(0) rotate(0); }
    50% { transform: translateZ(54px) rotateX(9deg) rotate(4deg); }
  }
  .finance-root .summary-face{
    backface-visibility: hidden; -webkit-backface-visibility: hidden;
    position: relative; border-radius: 22px; overflow: hidden;
    background: #fff; border: 1px solid var(--pane-edge);
    box-shadow: 0 1px 2px rgba(23, 24, 26, .02);
  }
  .finance-root .summary-face.summary-front{ display: flex; flex-direction: column; height: 100%; }
  .finance-root .summary-face.summary-back{
    position: absolute; inset: 0; transform: rotateY(180deg);
    background: var(--surface);
  }
  .finance-root .summary-shade{
    position: absolute; inset: 0; opacity: 0; pointer-events: none;
    background: #000; border-radius: inherit; z-index: 6;
  }
  .finance-root .summary-flip.is-flipping[data-side="back"] .summary-front .summary-shade{ animation: summaryShadeOutA .62s linear both; }
  .finance-root .summary-flip.is-flipping[data-side="back"] .summary-back .summary-shade{ animation: summaryShadeInA .62s linear both; }
  .finance-root .summary-flip.is-flipping[data-side="front"] .summary-back .summary-shade{ animation: summaryShadeOutB .62s linear both; }
  .finance-root .summary-flip.is-flipping[data-side="front"] .summary-front .summary-shade{ animation: summaryShadeInB .62s linear both; }
  @keyframes summaryShadeOutA { 0%, 15% { opacity: 0; } 55%, 100% { opacity: .5; } }
  @keyframes summaryShadeInA { 0%, 45% { opacity: .5; } 85%, 100% { opacity: 0; } }
  @keyframes summaryShadeOutB { 0%, 15% { opacity: 0; } 55%, 100% { opacity: .5; } }
  @keyframes summaryShadeInB { 0%, 45% { opacity: .5; } 85%, 100% { opacity: 0; } }

  .finance-root .summary-card .summary-head{ padding: 11px 14px 0; align-items: flex-start; }
  .finance-root .summary-title-area{ min-width: 0; cursor: pointer; }
  .finance-root .summary-title-row{ display: flex; align-items: center; gap: 7px; min-width: 0; }
  .finance-root .summary-year-nav{
    display: inline-flex; align-items: center; height: 20px; padding: 0 2px; flex: none;
    border-radius: 999px; background: var(--surface-2); color: var(--ink-4);
    font-size: 10.5px; font-variant-numeric: tabular-nums; line-height: 1;
  }
  .finance-root .summary-year-nav b{ min-width: 27px; text-align: center; font-weight: 500; color: var(--ink-2); }
  .finance-root .summary-year-nav button{
    width: 16px; height: 16px; padding: 0; border: 0; border-radius: 50%; background: none;
    color: var(--ink-4); display: grid; place-items: center; font-size: 12px; line-height: 1;
  }
  .finance-root .summary-year-nav button:hover:not(:disabled){ background: #fff; color: var(--ink); }
  .finance-root .summary-year-nav button:disabled{ opacity: .28; cursor: default; }
  .finance-root .summary-head-actions{ display: flex; align-items: center; gap: 8px; flex: none; }
  .finance-root .summary-flip-btn{
    width: 24px; height: 24px; flex: none; display: grid; place-items: center; padding: 0;
    border: 1px solid var(--pane-edge); border-radius: 50%; background: #fff; color: var(--ink-4);
    transition: background .15s, color .15s, border-color .15s, transform .25s cubic-bezier(.34, 1.56, .64, 1);
  }
  .finance-root .summary-flip-btn:hover{ background: var(--surface); color: var(--ink); border-color: var(--pane-edge-strong); }
  .finance-root .summary-flip-btn:active{ transform: scale(.9); }
  .finance-root .summary-flip-btn svg{ width: 12px; height: 12px; stroke: currentColor; fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .summary-flip.is-flipping .summary-flip-btn svg{ animation: summaryFlipIcon .62s cubic-bezier(.6, -.22, .3, 1.18) both; }
  @keyframes summaryFlipIcon { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .finance-root .summary-flip-btn-back{ background: transparent; }

  /* ══════════════ Balance 背面卡片 ══════════════ */
  .finance-root .bal{
    box-sizing: border-box; position: relative; display: flex; flex-direction: column;
    width: 100%; height: 100%; border-radius: 21px; background: var(--surface);
    font-family: var(--font-ui);
    padding-bottom: var(--grow, 8px); margin-bottom: calc(-1 * var(--grow, 8px)); overflow: hidden;
  }
  .finance-root .bal-goo{
    position: absolute; top: 30px; left: 50%; z-index: 1; pointer-events: none;
    width: 60px; height: 60px; margin: -30px 0 0 -30px; display: grid; place-items: center;
    opacity: var(--p, 0); scale: calc(.82 + var(--p, 0) * .18);
  }
  .finance-root .bal[data-phase="work"] .bal-goo{
    opacity: 1; scale: 1; animation: bal-spin var(--rpm, .9s) linear infinite;
  }
  .finance-root .bal-drop{
    grid-area: 1 / 1; width: 4px; height: 4px; border-radius: 999px;
    background: color-mix(in srgb, var(--ink) 32%, transparent);
    transform: translate(calc(var(--dx, 0) * 1px), calc(var(--dy, 0) * 1px));
  }
  .finance-root .bal-scroll{
    position: relative; z-index: 2; flex: 1 1 auto; min-height: 0;
    transform: translateY(var(--at, 0px)); touch-action: pan-x; background: var(--surface);
  }
  .finance-root .bal-scroll:focus-visible{ outline: none; box-shadow: inset 0 0 0 2px rgba(23, 24, 26, .35); border-radius: 21px; }
  .finance-root .bal-sheet{ height: 100%; padding: 14px 18px 10px; display: flex; flex-direction: column; }
  .finance-root .bal-top{ display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; cursor: pointer; }
  .finance-root .bal-title{ font-size: 12px; font-weight: 500; color: var(--ink-4); letter-spacing: -.01em; }
  .finance-root .bal-sum{
    margin: 0; display: flex; align-items: baseline; color: var(--ink);
    font-size: 30px; font-weight: 500; line-height: 1; letter-spacing: -.03em; font-variant-numeric: tabular-nums;
  }
  .finance-root .bal-cur{ font-size: inherit; font-weight: inherit; margin-right: 2px; }
  .finance-root .bal-dec{ font-size: 20px; font-weight: 500; letter-spacing: -.02em; opacity: .34; }
  .finance-root .bal-move{
    margin: 9px 0 0; display: flex; align-items: baseline; gap: 8px;
    font-size: 12px; font-weight: 400; color: var(--ink-5); font-variant-numeric: tabular-nums;
  }
  .finance-root .bal-move[data-up="true"]{ color: var(--ok); }
  .finance-root .bal-move[data-up="false"]{ color: var(--neg); }
  .finance-root .bal-when{ color: var(--ink-5); font-variant-numeric: tabular-nums; }
  .finance-root .bal-plot{
    --pad-y: 6px; --line: var(--ok); position: relative; display: block;
    flex: 1 1 auto; min-height: 92px; margin: 10px 0 4px; padding: var(--pad-y) 0;
    color: var(--line); cursor: crosshair; touch-action: pan-y;
  }
  .finance-root .bal-plot[data-up="false"]{ --line: var(--neg); }
  .finance-root .bal-line{ width: 100%; height: 100%; display: block; overflow: visible; }
  .finance-root .bal-curve{
    fill: none; stroke: currentColor; stroke-width: 2.1px; stroke-linecap: round; stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .finance-root .bal-guide{
    position: absolute; top: var(--pad-y, 6px); bottom: var(--pad-y, 6px); width: 1px; margin-left: -.5px;
    background: currentColor; opacity: 0; pointer-events: none; transition: opacity .16s;
  }
  .finance-root .bal-plot[data-scrub] .bal-guide{ opacity: .28; }
  .finance-root .bal-tip{
    position: absolute; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 999px;
    background: var(--bg); pointer-events: none; box-shadow: 0 0 0 2px currentColor;
    top: calc(var(--pad-y, 6px) + (100% - 2 * var(--pad-y, 6px)) * var(--tip, 0));
    transition: scale .16s cubic-bezier(.24, 1.34, .38, 1);
  }
  .finance-root .bal-plot[data-scrub] .bal-tip{ scale: 1.18; }
  .finance-root .bal-win{ position: relative; display: flex; gap: 4px; margin: 10px 0 0; flex: none; }
  .finance-root .bal-win-pill{
    position: absolute; top: 0; bottom: 0; left: 0; width: calc((100% - 8px) / 3);
    border-radius: 999px; background: var(--surface-2);
    transform: translateX(calc(var(--win, 0) * (100% + 4px)));
    transition: transform .42s cubic-bezier(.24, 1.34, .38, 1);
  }
  .finance-root .bal-win-btn{
    position: relative; z-index: 1; flex: 1; height: 30px; border: 0; border-radius: 999px;
    background: none; color: var(--ink-5); font-family: var(--font-ui); font-size: 11.5px; font-weight: 500;
    letter-spacing: 0; cursor: pointer;
    transition: color .22s, transform .22s cubic-bezier(.24, 1.34, .38, 1);
  }
  .finance-root .bal-win-btn:hover{ color: var(--ink); }
  .finance-root .bal-win-btn:active{ transform: scale(.96); }
  .finance-root .bal-win-btn[data-on]{ color: var(--ink); }


  /* ══════════════ 年度收支双曲线 + 结余阴影区域 ══════════════ */
  .finance-root .bal-plot{ color: var(--ink); margin: 6px 0 4px; }
  .finance-root .bal-curve{ fill: none; stroke-width: 2.1px; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .finance-root .bal-curve-inc{ stroke: var(--ok); }
  .finance-root .bal-curve-exp{ stroke: var(--neg); }
  .finance-root .bal-area{ stroke: none; }
  .finance-root .bal-area-pos{ fill: color-mix(in srgb, var(--ok) 15%, transparent); }
  .finance-root .bal-area-neg{ fill: color-mix(in srgb, var(--neg) 15%, transparent); }
  .finance-root .bal-legend{ display: flex; align-items: center; gap: 14px; margin-top: 8px; flex: none; font-size: 11px; color: var(--ink-5); font-variant-numeric: tabular-nums; }
  .finance-root .bal-leg{ display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
  .finance-root .bal-leg i{ width: 7px; height: 7px; border-radius: 2px; flex: none; }
  .finance-root .bal-leg.inc i{ background: var(--ok); }
  .finance-root .bal-leg.exp i{ background: var(--neg); }
  .finance-root .bal-leg b{ color: var(--ink); font-weight: 500; }
  .finance-root .bal-tip{ box-shadow: 0 0 0 2px var(--ink); }
  .finance-root .bal-tip-inc{ box-shadow: 0 0 0 2px var(--ok); }
  .finance-root .bal-tip-exp{ box-shadow: 0 0 0 2px var(--neg); }

  .finance-root .stb-empty{
    height: 100%; display: grid; place-items: center; color: var(--ink-5);
    font-size: 11px; letter-spacing: 0;
  }


  /* ══════════════ 隐藏子页面顶栏（账户 / 分类 / 标签） ══════════════ */
  .finance-root .topbar.is-hidden{ display: none; }

  /* ══════════════ 分类图标 / 分类编辑 ══════════════ */
  .finance-root .cat-item{ cursor: pointer; }
  .finance-root .cat-item .cat-ic{
    width: 27px; height: 27px; border-radius: 8px; flex: none;
    display: grid; place-items: center;
    background: color-mix(in srgb, currentColor 11%, transparent);
  }
  .finance-root .cat-item .cat-ic svg{ width: 15px; height: 15px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .cat-item .cat-actions{ display: inline-flex; align-items: center; gap: 2px; opacity: .42; transition: opacity .12s; }
  .finance-root .cat-item:hover .cat-actions{ opacity: 1; }
  .finance-root .cat-item .act-btn{ opacity: 1; }
  .finance-root .cat-icon-grid{ display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; margin-top: 2px; }
  .finance-root .cat-icon-opt{
    height: 36px; padding: 0; border: 1px solid transparent; border-radius: 10px;
    display: grid; place-items: center; background: var(--surface); color: var(--ink-3);
    transition: background .15s, color .15s, border-color .15s, transform .15s;
  }
  .finance-root .cat-icon-opt:hover{ background: var(--surface-2); color: var(--ink); transform: translateY(-1px); }
  .finance-root .cat-icon-opt.on{ background: #fff; color: var(--ink); border-color: var(--ink); box-shadow: 0 0 0 2px rgba(23, 24, 26, .08); }
  .finance-root .cat-icon-opt svg{ width: 17px; height: 17px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .cat-chip{ display: inline-flex; align-items: center; gap: 5px; }
  .finance-root .cat-chip-ic{ display: inline-flex; }
  .finance-root .cat-chip-ic svg{ width: 12px; height: 12px; stroke: currentColor; fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .cat-ic-sm{ display: inline-flex; margin-right: 4px; }
  .finance-root .cat-ic-sm svg{ width: 12px; height: 12px; stroke: currentColor; fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .cat{ display: inline-flex; align-items: center; }

  /* ══════════════ 支出卡片翻转（月度 ↔ 年度） ══════════════ */
  .finance-root .top-grid > .spending-card.flip-card{
    position: relative; perspective: 900px; min-width: 0; min-height: 0;
    height: 100%; padding: 0; display: flex; flex-direction: column;
    background: transparent; border: 0; box-shadow: none; overflow: visible; border-radius: 15px;
  }
  .finance-root .spending-card .spending-flip{
    position: relative; flex: 1 1 auto; min-height: 0; height: 100%;
    transform-style: preserve-3d; border-radius: 15px;
    transition: transform .62s cubic-bezier(.6, -.22, .3, 1.18);
  }
  .finance-root .spending-card .spending-flip[data-side="back"]{ transform: rotateY(180deg); }
  .finance-root .spending-card .spending-lift{
    position: relative; height: 100%; border-radius: 15px; transform-style: preserve-3d;
  }
  .finance-root .spending-card .spending-flip.is-flipping[data-side="back"] .spending-lift{ animation: summaryLiftA .62s ease-in-out both; }
  .finance-root .spending-card .spending-flip.is-flipping[data-side="front"] .spending-lift{ animation: summaryLiftB .62s ease-in-out both; }
  .finance-root .spending-face{
    backface-visibility: hidden; -webkit-backface-visibility: hidden;
    position: relative; height: 100%; display: flex; flex-direction: column;
    border-radius: 15px; overflow: hidden; background: #fff;
    border: 1px solid var(--pane-edge); box-shadow: 0 1px 2px rgba(23, 24, 26, .02);
  }
  .finance-root .spending-face-back{ position: absolute; inset: 0; transform: rotateY(180deg); background: #fff; }
  .finance-root .spending-head-actions{ display: flex; align-items: center; gap: 6px; flex: none; }
  .finance-root .spending-flip.is-flipping[data-side="back"] .spending-face-front .summary-shade{ animation: summaryShadeOutA .62s linear both; }
  .finance-root .spending-flip.is-flipping[data-side="back"] .spending-face-back .summary-shade{ animation: summaryShadeInA .62s linear both; }
  .finance-root .spending-flip.is-flipping[data-side="front"] .spending-face-back .summary-shade{ animation: summaryShadeOutB .62s linear both; }
  .finance-root .spending-flip.is-flipping[data-side="front"] .spending-face-front .summary-shade{ animation: summaryShadeInB .62s linear both; }
  .finance-root .spending-flip.is-flipping .summary-flip-btn svg{ animation: summaryFlipIcon .62s cubic-bezier(.6, -.22, .3, 1.18) both; }
  .finance-root .spending-face .spending-body{ flex: 1; min-height: 0; }

  /* ══════════════ 收支节奏：上下双图（同尺寸，取消翻面） ══════════════ */
  .finance-root .top-grid > .stb-card{
    min-width: 0; min-height: 0; height: 100%; display: flex; flex-direction: column;
  }
  .finance-root .top-grid > .stb-card > .stb{
    flex: 1 1 auto; height: 100%; width: 100%; margin: 0; border-radius: 15px;
    display: flex; flex-direction: column; overflow: hidden;
  }
  .finance-root .stb-duo{ flex: 1; min-height: 0; margin-top: 3px; display: flex; flex-direction: column; }
  .finance-root .stb-mini{
    position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column;
  }
  .finance-root .stb-mini + .stb-mini{
    margin-top: 5px; padding-top: 5px; border-top: 1px solid var(--stb-w6);
  }
  .finance-root .stb-mini-head{
    flex: none; height: 17px; display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
  }
  .finance-root .stb-mini-label{
    font-size: 10.5px; font-weight: 500; color: var(--stb-soft); letter-spacing: .01em; line-height: 15px;
  }
  .finance-root .stb-mini-fig{ display: inline-flex; align-items: baseline; gap: 3px; white-space: nowrap; }
  .finance-root .stb-mini .stb-num{
    font-size: 15px; font-weight: 500; letter-spacing: -.025em; line-height: 17px;
    font-variant-numeric: tabular-nums; color: var(--ink);
  }
  .finance-root .stb-mini-unit{ font-size: 9.5px; color: var(--stb-mute); }
  .finance-root .stb-mini-plot{
    position: relative; flex: 1; min-height: 0; margin-top: 1px; width: 100%;
    cursor: crosshair; touch-action: none;
  }
  .finance-root .stb-mini-plot .stb-base{ top: auto; bottom: 0; }
  .finance-root .stb-mini-plot .stb-tip{ padding: 5px 8px; line-height: 13px; gap: 2px; }
  .finance-root .stb-mini-plot .stb-ring{ transition: opacity 160ms ease; }
  .finance-root .stb-card .stb-axis{ height: 12px; margin-top: 2px; align-items: center; }

  /* ══════════════ 分类 subtab / 分类统计（覆盖通用 .seg 尺寸） ══════════════ */
  .finance-root .cat-subtabs.seg, .finance-root .catstats-seg.seg{ margin-bottom: 0; padding: 3px; position: relative; background: var(--surface); }
  .finance-root .cat-subtabs button{ height: 28px; padding: 0 13px; font-size: 11.5px; }
  .finance-root .catstats-seg button{ height: 26px; padding: 0 12px; font-size: 11px; }
  .finance-root .catstats-seg .seg-thumb{ top: 3px; bottom: 3px; }

  /* ══════════════ 流水动效 ══════════════ */
  .finance-root .ledger tbody tr.row td{ transition: background-color .16s ease; }
  .finance-root #ledger-wrap.ledger-anim .ledger thead th{ animation: fadeIn .28s ease both; }
  .finance-root #ledger-wrap.ledger-anim .ledger tbody tr{ animation: ledgerRowIn .42s cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--i, 0) * 24ms); }
  .finance-root #ledger-wrap.ledger-anim .empty{ animation: riseIn .42s cubic-bezier(.22,1,.36,1) both; }
  @keyframes ledgerRowIn { from{ opacity: 0; transform: translateY(8px); } to{ opacity: 1; transform: none; } }
  .finance-root .active-tag{ animation: chipIn .3s cubic-bezier(.34,1.56,.64,1) both; }
  @keyframes chipIn { from{ opacity: 0; transform: translateY(-3px) scale(.92); } to{ opacity: 1; transform: none; } }
  .finance-root .ledger-toolbar .clear{ animation: fadeIn .2s ease both; }

  /* ══════════════ 分类统计可点击行 & 分类明细子页面 ══════════════ */
  .finance-root .catstat-row{ cursor: pointer; }
  .finance-root .catstat-row:focus-visible{ outline: 2px solid var(--signal); outline-offset: -2px; }
  .finance-root .catstat-main{ grid-template-columns: 22px 24px minmax(0, 1fr) auto auto 46px 12px; }
  .finance-root .catstat-go{
    width: 12px; height: 12px; display: grid; place-items: center; color: var(--ink-5);
    opacity: .38; transition: opacity .16s ease, transform .22s cubic-bezier(.34,1.56,.64,1), color .16s ease;
  }
  .finance-root .catstat-go svg{ width: 11px; height: 11px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .catstat-row:hover .catstat-go{ opacity: .95; color: var(--ink-2); transform: translateX(2px); }
  .finance-root .catstat-row:hover .catstat-ic{ box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 22%, transparent); }

  .finance-root .catdetail{ display: flex; flex-direction: column; gap: 12px; }
  .finance-root .catdetail-top{ display: flex; align-items: center; justify-content: space-between; gap: 10px; animation: catDetailIn .38s cubic-bezier(.22,1,.36,1) both; }
  .finance-root .catdetail-back{
    display: inline-flex; align-items: center; gap: 4px; height: 30px; padding: 0 12px 0 7px;
    border: 1px solid var(--pane-edge); border-radius: 999px; background: #fff; color: var(--ink-3); font-size: 11.5px;
    transition: background .15s ease, border-color .15s ease, color .15s ease, transform .2s cubic-bezier(.34,1.56,.64,1);
  }
  .finance-root .catdetail-back svg{ width: 13px; height: 13px; stroke: currentColor; fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; transition: transform .2s cubic-bezier(.34,1.56,.64,1); }
  .finance-root .catdetail-back:hover{ background: var(--surface); border-color: var(--pane-edge-strong); color: var(--ink); }
  .finance-root .catdetail-back:hover svg{ transform: translateX(-2px); }
  .finance-root .catdetail-back:active{ transform: scale(.96); }
  .finance-root .catdetail-crumb{ display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--ink-5); }
  .finance-root .catdetail-crumb i{ font-style: normal; color: #c6c6c2; }
  .finance-root .catdetail-crumb b{ font-weight: 500; color: var(--ink-2); }
  .finance-root .catdetail-hero{
    position: relative; display: flex; align-items: center; gap: 12px; padding: 14px 16px;
    border: 1px solid var(--pane-edge); border-radius: 18px; background: #fff; overflow: hidden;
    animation: catDetailIn .46s cubic-bezier(.22,1,.36,1) .04s both;
  }
  .finance-root .catdetail-hero::before{ content: ''; position: absolute; left: 0; top: 14px; bottom: 14px; width: 3px; border-radius: 0 3px 3px 0; background: var(--c); }
  .finance-root .catdetail-ic{ width: 38px; height: 38px; border-radius: 12px; flex: none; display: grid; place-items: center; background: color-mix(in srgb, var(--c) 13%, transparent); }
  .finance-root .catdetail-ic svg{ width: 19px; height: 19px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .catdetail-hero-main{ min-width: 0; flex: 1; }
  .finance-root .catdetail-hero-main h3{ margin: 0; font-size: 16px; font-weight: 500; letter-spacing: -.01em; color: var(--ink); }
  .finance-root .catdetail-hero-main p{ margin: 3px 0 0; font-size: 11.5px; color: var(--ink-5); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .finance-root .catdetail-tag{ flex: none; padding: 4px 10px; border-radius: 999px; font-size: 10.5px; font-weight: 500; white-space: nowrap; }
  .finance-root .catdetail .catstat-card{ animation-delay: calc(var(--i) * 50ms + 90ms); }
  .finance-root .catdetail-panel{ padding: 0; overflow: hidden; animation: catDetailIn .5s cubic-bezier(.22,1,.36,1) .14s both; }
  .finance-root .catdetail-list{ overflow-x: auto; }
  .finance-root .catdetail .detail-ledger{ min-width: 460px; }
  .finance-root .catdetail .detail-ledger tr.date-row,
  .finance-root .catdetail .detail-ledger tbody tr.row{ animation: ledgerRowIn .42s cubic-bezier(.22,1,.36,1) both; animation-delay: calc(var(--i, 0) * 22ms + 90ms); }
  .finance-root .catdetail .detail-ledger tbody tr.row td{ cursor: pointer; }
  @keyframes catDetailIn { from{ opacity: 0; transform: translateY(10px) scale(.995); } to{ opacity: 1; transform: none; } }
  @media (max-width: 640px){
    .finance-root .catdetail-tag{ display: none; }
    .finance-root .catdetail-crumb{ display: none; }
  }

  /* ══════════════ 账户历史明细 ══════════════ */
  .finance-root .mini-btn i{
    font-style: normal; margin-left: 4px; padding: 1px 5px; border-radius: 999px;
    background: var(--surface-2); color: var(--ink-4); font-size: 9.5px;
    font-variant-numeric: tabular-nums;
  }
  .finance-root .acct-row-link{ cursor: pointer; }
  .finance-root .acct-table tbody tr.acct-row-link:focus-visible{ outline: 2px solid var(--signal); outline-offset: -2px; }
  .finance-root .acct-row-actions{
    display: inline-flex; align-items: center; gap: 5px;
    opacity: 0; visibility: hidden; transform: translateX(3px);
    transition: opacity .16s ease, transform .22s cubic-bezier(.34,1.56,.64,1), visibility .16s ease;
  }
  .finance-root .acct-table tbody tr:hover .acct-row-actions,
  .finance-root .acct-table tbody tr:focus-within .acct-row-actions{ opacity: 1; visibility: visible; transform: none; }
  .finance-root .acct-edit-foot-left{ margin-right: auto; display: flex; align-items: center; gap: 6px; }
  .finance-root .acct-edit-docs-btn{ display: inline-flex; align-items: center; gap: 5px; }
  .finance-root .acct-edit-docs-btn i{
    font-style: normal; min-width: 16px; height: 16px; padding: 0 5px;
    display: inline-flex; align-items: center; justify-content: center;
    border-radius: 999px; background: var(--surface-2); color: var(--ink-4);
    font-size: 10px; font-weight: 500; font-variant-numeric: tabular-nums;
  }
  .finance-root .acct-edit-delete-btn{ color: #b8431c; border-color: rgba(184, 67, 28, .22); background: #fff; }
  .finance-root .acct-edit-delete-btn:hover{ background: #fdf1ee; border-color: rgba(184, 67, 28, .34); color: #a33a16; }
  .finance-root .acct-docs-modal{ max-width: 620px; }
  .finance-root .acct-docs-body{ padding: 0 22px 14px; display: flex; flex-direction: column; gap: 12px; }
  .finance-root .acct-docs-drop{
    position: relative; display: flex; align-items: center; gap: 11px; padding: 12px 13px;
    border: 1px dashed var(--pane-edge-strong); border-radius: 14px; background: var(--surface);
    cursor: pointer; outline: none;
    transition: border-color .18s ease, background .18s ease, box-shadow .2s ease, transform .22s cubic-bezier(.34,1.56,.64,1);
  }
  .finance-root .acct-docs-drop:hover{ border-color: var(--ink-3); background: #fff; }
  .finance-root .acct-docs-drop:focus-visible{ border-color: var(--ink); box-shadow: 0 0 0 3px rgba(23,24,26,.06); }
  .finance-root .acct-docs-drop.drag{
    border-style: solid; border-color: var(--ink); background: #fff;
    transform: scale(1.006); box-shadow: 0 0 0 3px rgba(23,24,26,.055);
  }
  .finance-root .acct-docs-drop.is-busy{ opacity: .62; pointer-events: none; }
  .finance-root .acct-docs-drop-ic{
    width: 36px; height: 36px; flex: none; display: grid; place-items: center;
    border-radius: 11px; background: #fff; border: 1px solid var(--pane-edge); color: var(--ink-3);
    transition: transform .28s cubic-bezier(.34,1.56,.64,1), background .18s ease, color .18s ease, border-color .18s ease;
  }
  .finance-root .acct-docs-drop-ic svg{ width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .acct-docs-drop:hover .acct-docs-drop-ic{ color: var(--ink); }
  .finance-root .acct-docs-drop.drag .acct-docs-drop-ic{
    background: var(--ink); border-color: var(--ink); color: #fff; transform: translateY(-2px);
  }
  .finance-root .acct-docs-drop-copy{ min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .finance-root .acct-docs-drop-copy b{ font-size: 12px; font-weight: 500; color: var(--ink); }
  .finance-root .acct-docs-drop-copy small{ font-size: 10px; color: var(--ink-5); line-height: 1.35; }
  .finance-root .acct-docs-busy{ margin-left: auto; flex: none; color: var(--ink-3); font-size: 10.5px; animation: acctDocsBusyPulse 1.1s ease-in-out infinite; }
  @keyframes acctDocsBusyPulse{ 0%, 100%{ opacity: .45; } 50%{ opacity: 1; } }
  .finance-root .acct-docs-list{ display: flex; flex-direction: column; gap: 6px; max-height: 340px; overflow-y: auto; padding-right: 2px; scrollbar-width: thin; }
  .finance-root .acct-doc-item{
    display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 8px 9px 8px 10px;
    border: 1px solid var(--pane-edge); border-radius: 13px; background: #fff;
    transition: background .14s ease, border-color .14s ease;
    animation: acctDocIn .32s cubic-bezier(.22,1,.36,1) both;
  }
  .finance-root .acct-doc-item:hover{ background: var(--surface); border-color: var(--pane-edge-strong); }
  @keyframes acctDocIn{ from{ opacity: 0; transform: translateY(5px); } to{ opacity: 1; transform: none; } }
  .finance-root .acct-doc-ic{
    width: 34px; height: 34px; flex: none; display: grid; place-items: center;
    border-radius: 10px; background: var(--surface); color: var(--ink-4);
    transition: background .14s ease, color .14s ease;
  }
  .finance-root .acct-doc-item:hover .acct-doc-ic{ background: #fff; color: var(--ink-3); box-shadow: 0 0 0 1px var(--pane-edge); }
  .finance-root .acct-doc-ic svg{ width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .acct-doc-main{ flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .finance-root .acct-doc-name{
    display: block; max-width: 100%; padding: 0; border: 0; background: none; color: var(--ink);
    font: inherit; font-size: 12px; font-weight: 500; text-align: left;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer;
  }
  .finance-root .acct-doc-name:hover{ text-decoration: underline; text-underline-offset: 2px; }
  .finance-root .acct-doc-meta{ display: flex; align-items: center; gap: 5px; min-width: 0; color: var(--ink-5); font-size: 10px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .finance-root .acct-doc-meta i{ width: 2px; height: 2px; border-radius: 50%; background: #cfcdc8; flex: none; }
  .finance-root .acct-doc-note{ overflow: hidden; text-overflow: ellipsis; }
  .finance-root .acct-doc-acts{ display: inline-flex; align-items: center; gap: 2px; flex: none; opacity: .7; transition: opacity .15s ease; }
  .finance-root .acct-doc-item:hover .acct-doc-acts,
  .finance-root .acct-doc-item:focus-within .acct-doc-acts{ opacity: 1; }
  .finance-root .acct-doc-act{
    width: 26px; height: 26px; display: grid; place-items: center; padding: 0; border: 0;
    border-radius: 8px; background: transparent; color: var(--ink-4); cursor: pointer;
    transition: background .15s ease, color .15s ease, box-shadow .15s ease, transform .2s cubic-bezier(.34,1.56,.64,1);
  }
  .finance-root .acct-doc-act svg{ width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .finance-root .acct-doc-act:hover{ background: #fff; color: var(--ink); box-shadow: 0 0 0 1px var(--pane-edge); }
  .finance-root .acct-doc-act:active{ transform: scale(.88); }
  .finance-root .acct-doc-act.danger:hover{ background: #fdf1ee; color: #b8431c; box-shadow: 0 0 0 1px #f3d6cc; }
  .finance-root .acct-doc-rename{ display: flex; align-items: center; gap: 5px; min-width: 0; }
  .finance-root .acct-doc-rename-input{
    flex: 1; min-width: 0; height: 28px; padding: 0 8px; border: 1px solid var(--pane-edge-strong);
    border-radius: 8px; background: #fff; color: var(--ink); font: inherit; font-size: 11.5px;
    outline: none; box-shadow: 0 0 0 3px rgba(23,24,26,.06);
  }
  .finance-root .acct-doc-rename .mini-btn{ height: 25px; padding: 0 8px; font-size: 10px; flex: none; }
  .finance-root .acct-docs-empty{
    padding: 22px 12px; border: 1px dashed var(--pane-edge); border-radius: 13px; background: #fff;
    display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center;
    color: var(--ink-5); font-size: 10.5px;
  }
  .finance-root .acct-docs-empty b{ font-size: 11.5px; font-weight: 500; color: var(--ink-3); }
  .finance-root .acct-docs-foot{ padding: 10px 22px 14px; }
  .finance-root .acct-docs-foot .left{ font-family: inherit; font-size: 10.5px; color: var(--ink-5); }
  @media (max-width: 640px){
    .finance-root .acct-docs-body{ padding: 0 16px 12px; }
    .finance-root .acct-docs-foot{ padding: 9px 16px 12px; }
    .finance-root .acct-docs-drop{ align-items: flex-start; }
    .finance-root .acct-docs-busy{ display: none; }
  }

</style>
