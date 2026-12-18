<template>
  <div class="project-workspace-page pw-root">
    <header class="pw-top">
      <div class="pw-heading">
        <div class="pw-crumb"><span>工作台</span><i>/</i><span>项目</span></div>
        <div class="pw-heading-row">
          <h1>项目</h1>
          <span class="pw-date-pill">{{ projects.length }} 个项目 · {{ doingCount }} 个进行中</span>
        </div>
      </div>
      <div class="pw-top-actions">
        <div
          ref="searchBoxRef"
          class="pw-seek"
          :data-open="searchOpen ? 'true' : 'false'"
          :data-press="searchPress ? 'true' : 'false'"
          :style="{ '--w': searchW.toFixed(2) + 'px', '--say': searchSay }"
        >
          <div class="pw-seek-skin">
            <svg class="pw-seek-lens" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.6" cy="7.6" r="5.4"/><path d="M11.6 11.6 15.4 15.4"/></svg>
            <input
              ref="searchInputRef"
              v-model="searchQuery"
              class="pw-seek-field"
              type="text"
              placeholder="搜索项目…"
              aria-label="搜索项目"
              :tabindex="searchOpen ? 0 : -1"
              autocomplete="off"
              @focus="openSearch"
              @blur="onSearchBlur"
              @keydown.esc.prevent.stop="onSearchEsc"
            >
            <button v-if="!searchOpen" class="pw-seek-hit" type="button" aria-label="打开搜索" @click="openSearch"></button>
            <button v-else-if="searchQuery" class="pw-seek-clear" type="button" aria-label="清除搜索" @mousedown.prevent @click="searchQuery = ''">
              <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </div>
        </div>
        <button type="button" class="pw-btn primary" @click="openCreateModal">
          <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
          新建项目
        </button>
      </div>
    </header>

    <div class="pw-kpi-grid">
      <div class="pw-kpi">
        <div class="pw-kpi-head"><span>全部项目</span><span class="pw-kpi-badge">{{ projectStats.archived ? `+${projectStats.archived} 已结题` : '项目库' }}</span></div>
        <div class="pw-kpi-value"><RollingText :text="String(projectStats.total)"/></div>
        <div class="pw-kpi-hint">当前活跃项目数量</div>
      </div>
      <div class="pw-kpi">
        <div class="pw-kpi-head"><span>进行中</span><span class="pw-kpi-badge">{{ projectStats.doingPct }}% 占比</span></div>
        <div class="pw-kpi-value"><RollingText :text="String(projectStats.doing)"/></div>
        <div class="pw-kpi-hint">正在推进的项目</div>
      </div>
      <div class="pw-kpi">
        <div class="pw-kpi-head"><span>已完成任务</span><span class="pw-kpi-badge">{{ projectStats.taskPct }}% 完成率</span></div>
        <div class="pw-kpi-value"><RollingText :text="String(projectStats.doneTasks)"/></div>
        <div class="pw-kpi-hint">共 {{ projectStats.totalTasks }} 项项目任务</div>
      </div>
      <div class="pw-kpi" :class="{ danger: projectStats.overdue > 0 }">
        <div class="pw-kpi-head"><span>逾期任务</span><span class="pw-kpi-badge">{{ projectStats.overdue ? '需关注' : '无逾期' }}</span></div>
        <div class="pw-kpi-value"><RollingText :text="String(projectStats.overdue)"/></div>
        <div class="pw-kpi-hint">{{ projectStats.overdue ? '建议优先处理逾期任务' : '所有项目均按期推进' }}</div>
      </div>
    </div>

    <div class="pw-main-grid">
      <aside class="pw-wall">
        <section class="pw-card flush pw-wall-card">
          <div class="pw-wall-head">
            <div class="pw-wall-title-row">
              <h3>项目列表 <span class="pw-count-badge">{{ shelfProjects.length }}</span></h3>
              <span class="pw-wall-sub">{{ projectStats.doing }} 个进行中</span>
            </div>
          </div>
          <div class="pw-wall-filters">
            <div ref="shelfFilterRef" class="pw-filter-chips pw-shelf-chips">
              <span class="pw-chip-thumb" :style="shelfFilterThumbStyle" aria-hidden="true"></span>
              <button
                v-for="f in PROJECT_FILTERS"
                :key="f.key"
                type="button"
                class="pw-chip"
                :class="{ on: projectFilter === f.key }"
                @click="projectFilter = f.key"
              >{{ f.label }}</button>
            </div>
          </div>
          <div class="pw-wall-scroll">
            <div class="pw-wall-grid">
            <button
              v-for="(item, index) in shelfProjects"
              :key="item.id"
              type="button"
              class="pw-proj-card"
              :class="{ active: item.id === selectedId, archived: item.is_archived }"
              :style="{ '--i': Math.min(12, index) }"
              :title="item.name"
              @click="selectProject(item.id)"
              @contextmenu.prevent="openProjectMenu($event, item)"
            >
              <div class="pw-proj-top">
                <span class="pw-pill" :class="statusClass(item.status)">{{ item.status }}</span>
                <span v-if="item.priority === '高'" class="pw-pill high">高</span>
                <span class="pw-proj-updated">{{ relativeDate(item.updated_at) }}</span>
              </div>
              <div class="pw-proj-name">{{ item.name }}</div>
              <div class="pw-proj-desc">{{ item.description || '暂无描述' }}</div>
              <div class="pw-proj-progress">
                <div class="pw-proj-progress-head">
                  <span>{{ item.completed_task_count || 0 }}/{{ item.task_count || 0 }} 任务</span>
                  <b class="num">{{ item.task_count ? Math.round(((item.completed_task_count || 0) / item.task_count) * 100) : 0 }}%</b>
                </div>
                <span class="pw-proj-bar"><i :style="{ width: (item.task_count ? Math.min(100, ((item.completed_task_count || 0) / item.task_count) * 100) : 0) + '%' }"></i></span>
              </div>
              <div class="pw-proj-foot">
                <span v-if="item.overdue_task_count > 0" class="pw-proj-overdue">{{ item.overdue_task_count }} 项逾期</span>
                <span v-else class="pw-proj-ok">{{ item.status === '已完成' ? '已完成' : '无逾期' }}</span>
                <span class="pw-proj-open">打开 →</span>
              </div>
            </button>
            <button type="button" class="pw-proj-add" @click="openCreateModal">
              <span class="plus"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>
              <b>新建项目</b>
              <small>创建一张新的项目卡片</small>
            </button>
            </div>
            <div v-if="!shelfProjects.length" class="pw-shelf-empty">
              <b>没有匹配的项目</b>
              <span>清除搜索或切换筛选条件。</span>
            </div>
          </div>
        </section>
      </aside>

      <div class="pw-detail-col">
    <section v-if="project" :key="'project-detail-' + project.id" class="pw-detail">
      <header class="pw-hero">
        <div class="pw-hero-main">
          <div class="pw-hero-title-row">
            <h2 class="pw-title">{{ project.name }}</h2>
            <span class="pw-pill" :class="statusClass(project.status)">{{ project.status }}</span>
            <span v-if="project.priority === '高'" class="pw-pill high">高优先级</span>
          </div>
          <div class="pw-detail-meta">
            <span>{{ projectRange }}</span>
            <i>·</i>
            <span>{{ taskStats.total }} 项任务</span>
            <template v-if="project.updated_at">
              <i>·</i>
              <span>更新于 {{ relativeDate(project.updated_at) }}</span>
            </template>
          </div>
        </div>
        <div class="pw-hero-side">
          <div class="pw-head-actions">
            <button type="button" class="pw-btn sm" @click="openEditModal">
              <svg viewBox="0 0 24 24"><path d="M4 20h4l10.5-10.5a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>
              编辑
            </button>
            <button type="button" class="pw-btn sm danger" @click="deleteProject()">
              <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>
              删除
            </button>
          </div>
          <div class="pw-hero-progress">
            <div class="pw-hero-progress-head"><span>完成率</span><b class="num">{{ donePercent }}%</b></div>
            <span class="pw-hero-progress-bar"><i :style="{ width: donePercent + '%' }"></i></span>
            <div class="pw-hero-progress-foot">
              <span>{{ taskStats.done }}/{{ taskStats.total }} 任务</span>
              <span v-if="taskStats.overdue > 0" class="warn">{{ taskStats.overdue }} 项逾期</span>
              <span v-else>无逾期</span>
            </div>
          </div>
        </div>
      </header>

      <nav ref="tabsRef" class="pw-tabs" aria-label="项目详情">
        <span class="pw-tabs-thumb" :style="tabsThumbStyle" aria-hidden="true"></span>
        <button
          v-for="tab in TABS"
          :key="tab.id"
          type="button"
          class="pw-tab"
          :class="{ active: activeTab === tab.id }"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
          <span v-if="tab.id === 'tasks' && taskStats.total" class="pw-tab-count">{{ taskStats.total }}</span>
          <span v-if="tab.id === 'notes' && relatedNotes.length" class="pw-tab-count">{{ relatedNotes.length }}</span>
          <span v-if="tab.id === 'files' && documents.length" class="pw-tab-count">{{ documents.length }}</span>
        </button>
      </nav>

      <div class="pw-content">
        <div class="pw-content-inner">
              <template v-if="activeTab === 'overview'">
                <div class="pw-overview-top">
                  <section class="pw-card">
                    <div class="pw-card-head">
                      <div>
                        <h3>任务进度</h3>
                        <p>按状态 · 共 {{ taskStats.total }} 项任务</p>
                      </div>
                      <button type="button" class="pw-text-btn" @click="goTaskFilter('all')">全部任务 →</button>
                    </div>
                    <div class="pw-ring-body">
                      <div class="pw-ring-wrap" @mouseleave="clearRing">
                        <svg :key="'task-ring-' + project.id" class="pw-ring-svg" viewBox="0 0 160 160" role="img" aria-label="任务状态分布">
                          <circle v-if="!taskStats.total" cx="80" cy="80" r="47" fill="none" stroke="var(--surface-2)" stroke-width="18"/>
                          <path
                            v-for="(seg, idx) in ringArcs"
                            :key="seg.key"
                            class="pw-ring-arc"
                            :class="{ hot: overviewHover === seg.key, dim: overviewHover && overviewHover !== seg.key }"
                            :d="seg.path"
                            fill="none"
                            :stroke="seg.color"
                            stroke-width="18"
                            stroke-linecap="round"
                            pathLength="1"
                            :style="{ '--i': idx }"
                            @mouseenter="focusRing(seg.key)"
                            @click="goTaskFilter(seg.key)"
                          />
                        </svg>
                        <div class="pw-ring-center">
                          <span class="lbl">{{ ringCenter.label }}</span>
                          <div class="val"><RollingText :text="ringCenter.value"/></div>
                          <span class="sub">{{ ringCenter.sub }}</span>
                        </div>
                      </div>
                      <div class="pw-ring-side">
                        <div class="pw-ring-legend" @mouseleave="clearRing">
                          <button
                            v-for="seg in ringLegend"
                            :key="seg.key"
                            type="button"
                            class="pw-ring-row"
                            :class="{ hot: overviewHover === seg.key }"
                            @mouseenter="focusRing(seg.key)"
                            @focus="focusRing(seg.key)"
                            @click="goTaskFilter(seg.key)"
                          >
                            <span class="dot" :style="{ background: seg.color }"></span>
                            <span class="nm">{{ seg.label }}</span>
                            <span class="amt num">{{ seg.count }} 项</span>
                            <span class="pc num">{{ seg.pc.toFixed(1) }}%</span>
                          </button>
                        </div>
                        <div class="pw-ring-foot">
                          <div><span>完成率</span><b>{{ donePercent }}%</b></div>
                          <div><span>逾期</span><b :class="{ warn: taskStats.overdue > 0 }">{{ taskStats.overdue }} 项</b></div>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section class="pw-card">
                    <div class="pw-card-head">
                      <div>
                        <h3>项目信息</h3>
                        <p>{{ projectRange }}</p>
                      </div>
                    </div>
                    <div class="pw-info-rows">
                      <div><span>状态</span><b><span class="pw-pill" :class="statusClass(project.status)">{{ project.status }}</span></b></div>
                      <div><span>优先级</span><b>{{ project.priority }}</b></div>
                      <div><span>开始日期</span><b>{{ project.start_date ? formatDate(project.start_date) : '未设置' }}</b></div>
                      <div><span>截止日期</span><b>{{ project.due_date ? formatDate(project.due_date) : (project.is_ongoing ? '至今' : '未设置') }}</b></div>
                      <div><span>创建时间</span><b>{{ formatDate(project.created_at) || '—' }}</b></div>
                      <div><span>最近更新</span><b>{{ relativeDate(project.updated_at) || '—' }}</b></div>
                      <div><span>关联内容</span><b>{{ relatedNotes.length }} 条便签 · {{ documents.length }} 个附件</b></div>
                    </div>
                  </section>
                </div>

                <section class="pw-card pw-section">
                  <header class="pw-section-head">
                    <h3>项目简介</h3>
                    <button v-if="descriptionLong" type="button" class="pw-text-btn" @click="descExpanded = !descExpanded">
                      {{ descExpanded ? '收起' : '展开' }}
                    </button>
                  </header>
                  <div ref="descRef" class="pw-section-body pw-text" :class="{ clamp: !descExpanded }">
                    {{ project.description || '暂无描述' }}
                  </div>
                </section>

                <section class="pw-card pw-section">
                  <header class="pw-section-head">
                    <h3>项目概况</h3>
                    <div v-if="editingOverview" class="pw-section-actions">
                      <button type="button" class="pw-btn sm" @click="cancelOverviewEdit">取消</button>
                      <button type="button" class="pw-btn sm primary" @click="saveOverview">保存</button>
                    </div>
                    <button v-else type="button" class="pw-text-btn" @click="startOverviewEdit">编辑</button>
                  </header>
                  <div class="pw-section-body">
                    <div v-if="editingOverview" class="pw-editor-wrap">
                      <ProjectMarkdownEditor v-model="overviewDraft" placeholder="用 Markdown 记录项目概况..." />
                    </div>
                    <div v-else-if="project.overview" class="pw-markdown" v-html="overviewHtml"></div>
                    <p v-else class="pw-empty-text">暂无内容</p>
                  </div>
                </section>

                <section class="pw-card pw-section">
                  <header class="pw-section-head">
                    <h3>项目进展</h3>
                    <div v-if="editingProgress" class="pw-section-actions">
                      <button type="button" class="pw-btn sm" @click="cancelProgressEdit">取消</button>
                      <button type="button" class="pw-btn sm primary" @click="saveProgress">保存</button>
                    </div>
                    <button v-else type="button" class="pw-text-btn" @click="startProgressEdit">编辑</button>
                  </header>
                  <div class="pw-section-body">
                    <div v-if="editingProgress" class="pw-editor-wrap">
                      <ProjectMarkdownEditor v-model="progressDraft" placeholder="用 Markdown 记录项目进展..." />
                    </div>
                    <div v-else-if="project.progress" class="pw-markdown" v-html="progressHtml"></div>
                    <p v-else class="pw-empty-text">暂无内容</p>
                  </div>
                </section>
              </template>

              <template v-else-if="activeTab === 'tasks'">
                <section class="pw-card flush">
                  <div class="pw-card-head padded">
                    <div>
                      <h3>任务 <span class="pw-count-badge">{{ taskStats.total }}</span></h3>
                      <p>按状态排序 · 点击任务可编辑</p>
                    </div>
                    <div class="pw-head-actions">
                      <div ref="taskFilterRef" class="pw-filter-chips">
                        <span class="pw-chip-thumb" :style="taskFilterThumbStyle" aria-hidden="true"></span>
                        <button
                          v-for="f in TASK_FILTERS"
                          :key="f.key"
                          type="button"
                          class="pw-chip"
                          :class="{ on: taskFilter === f.key }"
                          @click="taskFilter = f.key"
                        >{{ f.label }}</button>
                      </div>
                      <button type="button" class="pw-btn sm primary" @click="openTaskModal()">
                        <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
                        添加
                      </button>
                    </div>
                  </div>
                  <template v-if="filteredTasks.length">
                    <div class="pw-task-list">
                      <div v-for="task in filteredTasks" :key="task.id" class="pw-task-row" @click="openTaskModal(task)">
                        <button
                          type="button"
                          class="pw-task-check"
                          :class="{ done: task.status === '已完成' }"
                          :aria-label="task.status === '已完成' ? '标记为待办' : '标记为完成'"
                          @click.stop="toggleTask(task)"
                        >
                          <svg v-if="task.status === '已完成'" viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"/></svg>
                        </button>
                        <span class="pw-task-name" :class="{ done: task.status === '已完成' }">{{ task.name }}</span>
                        <span v-if="task.status === '进行中'" class="pw-tag doing">进行中</span>
                        <span v-if="task.status === '待办'" class="pw-tag">待办</span>
                        <span v-if="task.priority === '高'" class="pw-tag high">高</span>
                        <span v-if="task.due_date" class="pw-task-due" :class="dueClass(task)">{{ formatShortDate(task.due_date) }}</span>
                        <span v-if="task.assignee" class="pw-avatar" :title="task.assignee">{{ task.assignee.slice(-1) }}</span>
                      </div>
                    </div>
                    <button type="button" class="pw-add-row" @click="openTaskModal()">
                      <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
                      添加任务
                    </button>
                  </template>
                  <div v-else class="pw-empty small-empty">
                    <b>{{ project.tasks?.length ? '该状态下暂无任务' : '暂无任务' }}</b>
                    <span>{{ project.tasks?.length ? '切换筛选条件查看其他任务。' : '为项目添加第一项任务，开始推进进度。' }}</span>
                    <button v-if="!project.tasks?.length" type="button" class="pw-btn sm primary" @click="openTaskModal()">＋ 添加任务</button>
                  </div>
                </section>
              </template>

              <template v-else-if="activeTab === 'notes'">
                <section class="pw-card flush">
                  <div class="pw-card-head padded">
                    <div>
                      <h3>相关便签 <span class="pw-count-badge">{{ relatedNotes.length }}</span></h3>
                      <p>关联到当前项目的便签</p>
                    </div>
                    <button type="button" class="pw-btn sm" @click="createProjectNote">
                      <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
                      新建关联便签
                    </button>
                  </div>
                  <div v-if="relatedNotes.length" class="pw-list">
                    <button
                      v-for="note in relatedNotes"
                      :key="note.id"
                      type="button"
                      class="pw-note-row"
                      :class="{ 'is-archived': note.is_archived }"
                      @click="openNote(note)"
                    >
                      <span class="pw-note-title-wrap">
                        <span class="pw-note-icon"><svg viewBox="0 0 24 24"><path d="M6 4h9l3 3v13H6z"/><path d="M9 10h6M9 14h4"/></svg></span>
                        <span class="pw-note-title">{{ note.title || '无标题' }}</span>
                        <span v-if="note.is_archived" class="pw-tag">已归档</span>
                      </span>
                      <span class="pw-note-preview">{{ renderNotePreview(note.content) }}</span>
                      <span class="pw-note-date">{{ formatDate(note.updated_at) }}</span>
                    </button>
                  </div>
                  <div v-else class="pw-empty small-empty">
                    <b>暂无关联便签</b>
                    <span>新建或关联一条便签，记录项目相关资料。</span>
                    <button type="button" class="pw-btn sm primary" @click="createProjectNote">＋ 新建关联便签</button>
                  </div>
                </section>
              </template>

              <template v-else-if="activeTab === 'files'">
                <section class="pw-card flush">
                  <div class="pw-card-head padded">
                    <div>
                      <h3>项目附件 <span class="pw-count-badge">{{ documents.length }}</span></h3>
                      <p>项目相关的文档与附件</p>
                    </div>
                    <button type="button" class="pw-btn sm" @click="triggerFileUpload">
                      <svg viewBox="0 0 24 24"><path d="M12 16V5M7 10l5-5 5 5M5 19h14"/></svg>
                      上传
                    </button>
                  </div>
                  <div v-if="documents.length" class="pw-list">
                    <div v-for="doc in documents" :key="doc.id" class="pw-file-row">
                      <span class="pw-file-icon"><svg viewBox="0 0 24 24"><path d="M6 4h8l4 4v12H6z"/><path d="M14 4v4h4"/></svg></span>
                      <span class="pw-file-name">{{ doc.original_filename }}</span>
                      <span class="pw-file-size">{{ formatSize(doc.file_size) }}</span>
                      <button type="button" class="pw-icon-btn" title="下载" aria-label="下载" @click="downloadDocument(doc.id)">
                        <svg viewBox="0 0 24 24"><path d="M12 5v11M7 12l5 5 5-5M5 20h14"/></svg>
                      </button>
                      <button type="button" class="pw-icon-btn danger" title="删除" aria-label="删除" @click="deleteDocument(doc.id)">
                        <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>
                      </button>
                    </div>
                  </div>
                  <div v-else class="pw-empty small-empty">
                    <b>暂无附件</b>
                    <span>上传文件作为项目附件保存到本地。</span>
                    <button type="button" class="pw-btn sm primary" @click="triggerFileUpload">＋ 上传附件</button>
                  </div>
                </section>
              </template>
        </div>
      </div>
    </section>

    <section v-else class="pw-card pw-detail-empty">
      <div class="pw-empty-state">
        <span class="pw-empty-icon big"><svg viewBox="0 0 24 24"><path d="M3.5 7.5a2 2 0 0 1 2-2h3.8l1.4 1.8h7.3a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/></svg></span>
        <b>{{ projectStore.projects.length ? '选择一张项目卡片查看详情' : '还没有项目' }}</b>
        <span>{{ projectStore.projects.length ? '从左侧项目卡片墙中挑选一个，或新建项目开始。' : '创建第一个项目，记录概况、任务、便签与附件。' }}</span>
        <button v-if="!projectStore.projects.length" type="button" class="pw-btn primary" @click="openCreateModal">创建第一个项目</button>
      </div>
    </section>
      </div>
    </div>

    <ProjectContextMenu
      :show="projectMenu.show"
      :x="projectMenu.x"
      :y="projectMenu.y"
      :item="projectMenu.item"
      @close="projectMenu.show = false"
      @action="handleProjectMenu"
    />

    <div v-if="showProjectModal" class="pw-modal-backdrop" @click.self="showProjectModal = false">
      <div class="pw-modal" role="dialog" aria-modal="true" aria-labelledby="pw-project-modal-title">
        <div class="pw-modal-head">
          <div>
            <h3 id="pw-project-modal-title">{{ editingProject ? '编辑项目' : '新建项目' }}</h3>
            <p>{{ editingProject ? '修改项目基础信息与时间线' : '创建项目后可继续添加任务、便签与附件' }}</p>
          </div>
          <button type="button" class="pw-modal-close" aria-label="关闭" @click="showProjectModal = false">×</button>
        </div>
        <div class="pw-modal-body">
          <div class="pw-form-grid">
            <div class="pw-field full">
              <label>项目名称</label>
              <input v-model="projectForm.name" type="text" placeholder="例如：资产配置研究">
            </div>
            <div class="pw-field full">
              <label>项目描述</label>
              <textarea v-model="projectForm.description" rows="3" placeholder="简要说明项目目标与范围"></textarea>
            </div>
            <div class="pw-field">
              <label>状态</label>
              <select v-model="projectForm.status">
                <option value="未开始">未开始</option>
                <option value="进行中">进行中</option>
                <option value="已完成">已完成</option>
                <option value="已暂停">已暂停</option>
                <option value="已中止">已中止</option>
              </select>
            </div>
            <div class="pw-field">
              <label>优先级</label>
              <select v-model="projectForm.priority">
                <option value="高">高</option>
                <option value="中">中</option>
                <option value="低">低</option>
              </select>
            </div>
            <div class="pw-field">
              <label>开始日期</label>
              <input v-model="projectForm.start_date" type="date">
            </div>
            <div class="pw-field">
              <label>截止日期</label>
              <div class="pw-inline-field">
                <input v-model="projectForm.due_date" type="date" :disabled="isOngoing">
                <label class="pw-check-label"><input v-model="isOngoing" type="checkbox"> 至今</label>
              </div>
            </div>
          </div>
        </div>
        <div class="pw-modal-foot">
          <div class="note">项目删除后可通过撤销提示恢复。</div>
          <div class="actions">
            <button type="button" class="pw-btn" @click="showProjectModal = false">取消</button>
            <button type="button" class="pw-btn primary" @click="saveProject">保存</button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="showTaskModal" class="pw-modal-backdrop" @click.self="showTaskModal = false">
      <div class="pw-modal" role="dialog" aria-modal="true" aria-labelledby="pw-task-modal-title">
        <div class="pw-modal-head">
          <div>
            <h3 id="pw-task-modal-title">{{ editingTask ? '编辑任务' : '新建任务' }}</h3>
            <p>{{ project?.name }}</p>
          </div>
          <button type="button" class="pw-modal-close" aria-label="关闭" @click="showTaskModal = false">×</button>
        </div>
        <div class="pw-modal-body">
          <div class="pw-form-grid">
            <div class="pw-field full">
              <label>任务名称</label>
              <input v-model="taskForm.name" type="text" placeholder="需要完成的事项">
            </div>
            <div class="pw-field">
              <label>状态</label>
              <select v-model="taskForm.status">
                <option value="待办">待办</option>
                <option value="进行中">进行中</option>
                <option value="已完成">已完成</option>
              </select>
            </div>
            <div class="pw-field">
              <label>优先级</label>
              <select v-model="taskForm.priority">
                <option value="高">高</option>
                <option value="中">中</option>
                <option value="低">低</option>
              </select>
            </div>
            <div class="pw-field">
              <label>负责人</label>
              <input v-model="taskForm.assignee" type="text" placeholder="可选">
            </div>
            <div class="pw-field">
              <label>截止日期</label>
              <input v-model="taskForm.due_date" type="date">
            </div>
          </div>
        </div>
        <div class="pw-modal-foot">
          <div class="note">
            <button v-if="editingTask" type="button" class="pw-btn sm danger" @click="deleteTask">删除任务</button>
          </div>
          <div class="actions">
            <button type="button" class="pw-btn" @click="showTaskModal = false">取消</button>
            <button type="button" class="pw-btn primary" @click="saveTask">保存</button>
          </div>
        </div>
      </div>
    </div>

    <input ref="fileInput" type="file" class="pw-hidden-input" @change="handleFileUpload">

    <Teleport to="body">
      <Transition name="pw-toast">
        <div v-if="toastMsg" class="pw-toast">{{ toastMsg }}</div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onActivated, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
defineOptions({ name: 'ProjectWorkspaceView' })
import { useRoute, useRouter } from 'vue-router'
import { format, parseISO } from 'date-fns'
import { useProjectStore } from '@stores/project-store'
import { useTaskStore } from '@stores/task-store'
import { useNotepadStore } from '@stores/notepad-store'
import { useUndoStore } from '@stores/undo-store'
import { useSlidingThumb } from '@composables/useSlidingThumb'
import ProjectContextMenu from '@components/project/ProjectContextMenu.vue'
import RollingText from '@components/expense/RollingText.vue'
import { extractPreview, renderMarkdown } from '@utils/markdown.js'
import ProjectMarkdownEditor from '@components/project/ProjectMarkdownEditor.vue'
import { animateTune } from '@utils/expense-motion'

const route = useRoute()
const router = useRouter()
const projectStore = useProjectStore()
const taskStore = useTaskStore()
const notepadStore = useNotepadStore()
const undoStore = useUndoStore()

const STATUS_ORDER = ['进行中', '未开始', '已完成', '已暂停', '已中止']
const TABS = [
  { id: 'overview', label: '概览' },
  { id: 'tasks', label: '任务' },
  { id: 'notes', label: '便签' },
  { id: 'files', label: '文件' }
]
const LAST_PROJECT_KEY = 'bongmaster:projects:last-id'
const ACTIVE_TAB_KEY = 'bongmaster:projects:active-tab'

const readLastProjectId = () => {
  try {
    const id = Number(localStorage.getItem(LAST_PROJECT_KEY))
    return Number.isInteger(id) && id > 0 ? id : null
  } catch {
    return null
  }
}

const readProjectTabs = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(ACTIVE_TAB_KEY) || '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {}
  }
}

const projectTabs = readProjectTabs()

const searchQuery = ref('')
const activeTab = ref('overview')
const descExpanded = ref(true)
const descRef = ref(null)
const descriptionLines = ref(0)
const taskFilter = ref('all')
const TASK_FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'doing', label: '进行中' },
  { key: 'todo', label: '待办' },
  { key: 'done', label: '已完成' }
]
const overviewHover = ref(null)
const tabsRef = ref(null)
const activeTabIndex = computed(() => Math.max(0, TABS.findIndex(tab => tab.id === activeTab.value)))
const { thumbStyle: tabsThumbStyle } = useSlidingThumb(tabsRef, activeTabIndex)
const taskFilterRef = ref(null)
const taskFilterIndex = computed(() => Math.max(0, TASK_FILTERS.findIndex(item => item.key === taskFilter.value)))
const { thumbStyle: taskFilterThumbStyle } = useSlidingThumb(taskFilterRef, taskFilterIndex)
const projectFilter = ref('all')
const PROJECT_FILTERS = [
  { key: 'all', label: '全部' },
  { key: '进行中', label: '进行中' },
  { key: '未开始', label: '未开始' },
  { key: '已完成', label: '已完成' },
  { key: '已暂停', label: '已暂停' },
  { key: '已结题', label: '已结题' }
]
const shelfFilterRef = ref(null)
const shelfFilterIndex = computed(() => Math.max(0, PROJECT_FILTERS.findIndex(item => item.key === projectFilter.value)))
const { thumbStyle: shelfFilterThumbStyle } = useSlidingThumb(shelfFilterRef, shelfFilterIndex)

/* Toast */
const toastMsg = ref('')
let toastTimer = 0
const showToast = msg => {
  toastMsg.value = msg
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { toastMsg.value = '' }, 2200)
}

/* Seek 展开搜索 */
const searchBoxRef = ref(null)
const searchInputRef = ref(null)
const searchOpen = ref(false)
const searchPress = ref(false)
const searchW = ref(34)
const SEARCH_SHUT = 34
const SEARCH_WIDE = 214
let searchPressTimer = 0
let searchBlurTimer = 0
let searchCancel = null
const searchSay = computed(() => {
  const p = Math.min(1, Math.max(0, (searchW.value - SEARCH_SHUT) / (SEARCH_WIDE - SEARCH_SHUT)))
  return Math.min(1, Math.max(0, (p - 0.5) / 0.5)).toFixed(3)
})
const openSearch = () => {
  if (searchOpen.value) return
  searchPress.value = true
  clearTimeout(searchPressTimer)
  searchPressTimer = window.setTimeout(() => {
    searchPress.value = false
    searchOpen.value = true
    searchW.value = SEARCH_SHUT
    if (searchCancel) searchCancel()
    searchCancel = animateTune(SEARCH_SHUT, SEARCH_WIDE, 20, v => { searchW.value = v })
    nextTick(() => searchInputRef.value?.focus())
  }, 70)
}
const closeSearch = (clear = false) => {
  clearTimeout(searchPressTimer)
  searchPress.value = false
  if (!searchOpen.value) return
  searchOpen.value = false
  if (clear) searchQuery.value = ''
  searchInputRef.value?.blur()
  if (searchCancel) searchCancel()
  searchCancel = animateTune(searchW.value, SEARCH_SHUT, 20, v => { searchW.value = v })
}
const onSearchBlur = () => {
  clearTimeout(searchBlurTimer)
  searchBlurTimer = window.setTimeout(() => {
    if (!searchBoxRef.value?.contains(document.activeElement) && !searchQuery.value.trim()) closeSearch(false)
  }, 120)
}
const onSearchEsc = () => {
  if (searchQuery.value) {
    searchQuery.value = ''
    searchInputRef.value?.focus()
  } else {
    closeSearch(false)
  }
}

const project = ref(null)
const editingOverview = ref(false)
const editingProgress = ref(false)
const overviewDraft = ref('')
const progressDraft = ref('')

const showProjectModal = ref(false)
const editingProject = ref(null)
const isOngoing = ref(false)
const projectForm = ref({
  name: '',
  description: '',
  status: '未开始',
  priority: '中',
  start_date: '',
  due_date: ''
})

const showTaskModal = ref(false)
const editingTask = ref(null)
const taskForm = ref({
  name: '',
  status: '待办',
  priority: '中',
  assignee: '',
  due_date: '',
  project_id: null
})

const fileInput = ref(null)

const selectedId = computed(() => {
  const id = Number(route.params.id)
  return Number.isInteger(id) && id > 0 ? id : null
})

const projects = computed(() => projectStore.projects)
const doingCount = computed(() => projects.value.filter(item => item.status === '进行中' && !item.is_archived).length)
const projectStats = computed(() => {
  const live = projects.value.filter(item => !item.is_archived)
  const doing = live.filter(item => item.status === '进行中').length
  const doneProjects = live.filter(item => item.status === '已完成').length
  const totalTasks = live.reduce((sum, item) => sum + (Number(item.task_count) || 0), 0)
  const doneTasks = live.reduce((sum, item) => sum + (Number(item.completed_task_count) || 0), 0)
  const overdue = live.reduce((sum, item) => sum + (Number(item.overdue_task_count) || 0), 0)
  return {
    total: live.length,
    archived: projects.value.filter(item => item.is_archived).length,
    doing,
    doneProjects,
    doingPct: live.length ? Math.round((doing / live.length) * 100) : 0,
    totalTasks,
    doneTasks,
    taskPct: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0,
    overdue
  }
})
const shelfProjects = computed(() => {
  const list = filteredProjects.value
  if (projectFilter.value === 'all') return list
  if (projectFilter.value === '已结题') return list.filter(item => item.is_archived)
  return list.filter(item => !item.is_archived && item.status === projectFilter.value)
})

const filteredProjects = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  if (!query) return projects.value
  return projects.value.filter(item => (
    String(item.name || '').toLowerCase().includes(query)
    || String(item.description || '').toLowerCase().includes(query)
  ))
})

const statusClass = status => ({
  进行中: 'doing',
  未开始: 'todo',
  已完成: 'done',
  已暂停: 'paused',
  已中止: 'stopped'
}[status] || 'todo')

const taskStats = computed(() => {
  const tasks = project.value?.tasks || []
  const today = format(new Date(), 'yyyy-MM-dd')
  const done = tasks.filter(task => task.status === '已完成').length
  const doing = tasks.filter(task => task.status === '进行中').length
  return {
    total: tasks.length,
    doing,
    done,
    todo: Math.max(0, tasks.length - done - doing),
    overdue: tasks.filter(task => (
      task.status !== '已完成' && task.due_date && task.due_date < today
    )).length
  }
})

const donePercent = computed(() => {
  const { total, done } = taskStats.value
  return total ? Math.round((done / total) * 100) : 0
})

/* 任务完成度弧环（Bencho Arc ring） */
const ringLegend = computed(() => {
  const { total, done, doing, todo } = taskStats.value
  return [
    { key: 'done', label: '已完成', count: done, color: '#15803d' },
    { key: 'doing', label: '进行中', count: doing, color: '#17181a' },
    { key: 'todo', label: '待办', count: todo, color: '#cfcec8' }
  ].map(seg => ({ ...seg, pc: total > 0 ? seg.count / total * 100 : 0 }))
})
/* 与财务页支出环一致：无底轨、大间隙、悬停重排弧段（选中放大、其余收窄变浅） */
const RING_R = 47
const RING_GAP = 22 / RING_R
const RING_REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const ringEntries = computed(() => ringLegend.value.filter(seg => seg.count > 0))
const ringBaseSweeps = computed(() => {
  const entries = ringEntries.value
  const n = entries.length
  if (!n) return []
  const total = taskStats.value.total || entries.reduce((sum, item) => sum + item.count, 0) || 1
  const S = Math.PI * 2 - n * RING_GAP
  const raw = entries.map(seg => Math.max(0.015, (seg.count / total) * S))
  const sum = raw.reduce((a, b) => a + b, 0) || 1
  return raw.map(v => v * S / sum)
})
const ringArcs = ref([])
const ringSweeps = ref([])
let ringRaf = 0
const buildRingArcs = sweeps => {
  const entries = ringEntries.value
  if (!entries.length || sweeps.length !== entries.length) {
    ringArcs.value = []
    return
  }
  const cx = 80, cy = 80
  let cursor = -Math.PI / 2
  ringArcs.value = entries.map((seg, idx) => {
    const sweep = Math.max(0.001, sweeps[idx])
    const a0 = cursor + RING_GAP / 2
    const a1 = a0 + sweep
    const x0 = cx + RING_R * Math.cos(a0), y0 = cy + RING_R * Math.sin(a0)
    const x1 = cx + RING_R * Math.cos(a1), y1 = cy + RING_R * Math.sin(a1)
    const large = sweep > Math.PI ? 1 : 0
    cursor += sweep + RING_GAP
    return {
      ...seg,
      path: `M${x0.toFixed(2)} ${y0.toFixed(2)} A${RING_R} ${RING_R} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
    }
  })
}
const ringTargetSweeps = (hoverKey, factor = 1.3) => {
  const entries = ringEntries.value
  const base = ringBaseSweeps.value
  const n = entries.length
  if (!n) return []
  const idx = entries.findIndex(seg => seg.key === hoverKey)
  if (idx < 0) return base.slice()
  const S = Math.PI * 2 - n * RING_GAP
  const baseHot = base[idx]
  const hot = Math.min(S * 0.92, baseHot * factor)
  const rest = Math.max(0.001, S - hot)
  const otherSum = (base.reduce((a, b) => a + b, 0) - baseHot) || 1
  let sweeps = base.map((value, i) => i === idx ? hot : Math.max(0.012, value / otherSum * rest))
  const sum = sweeps.reduce((a, b) => a + b, 0) || 1
  sweeps = sweeps.map(v => v * S / sum)
  return sweeps
}
const animateRingSweeps = (hoverKey, duration = 320) => {
  cancelAnimationFrame(ringRaf)
  const target = ringTargetSweeps(hoverKey)
  if (!ringSweeps.value.length || ringSweeps.value.length !== target.length) {
    ringSweeps.value = target.slice()
    buildRingArcs(ringSweeps.value)
    return
  }
  if (RING_REDUCE || duration <= 0) {
    ringSweeps.value = target.slice()
    buildRingArcs(ringSweeps.value)
    return
  }
  const from = ringSweeps.value.slice()
  const overshoot = hoverKey ? ringTargetSweeps(hoverKey, 1.34) : null
  const startTs = performance.now()
  const smooth = u => u * u * (3 - 2 * u)
  const TP = 0.42
  const step = now => {
    const t = Math.min(1, (now - startTs) / duration)
    let sweeps
    if (overshoot) {
      if (t <= TP) {
        const e = smooth(t / TP)
        sweeps = from.map((v, i) => v + (overshoot[i] - v) * e)
      } else {
        const e = smooth((t - TP) / (1 - TP))
        sweeps = overshoot.map((v, i) => v + (target[i] - v) * e)
      }
    } else {
      const e = smooth(t)
      sweeps = from.map((v, i) => v + (target[i] - v) * e)
    }
    ringSweeps.value = sweeps
    buildRingArcs(sweeps)
    if (t < 1) ringRaf = requestAnimationFrame(step)
    else {
      ringSweeps.value = target.slice()
      buildRingArcs(target)
      ringRaf = 0
    }
  }
  ringRaf = requestAnimationFrame(step)
}
const focusRing = key => {
  if (overviewHover.value === key) return
  overviewHover.value = key
  animateRingSweeps(key)
}
const clearRing = () => {
  if (overviewHover.value === null) return
  overviewHover.value = null
  animateRingSweeps(null)
}
watch(
  () => [project.value?.id || 0, ...ringBaseSweeps.value.map(v => v.toFixed(5))].join('|'),
  () => {
    cancelAnimationFrame(ringRaf)
    ringRaf = 0
    overviewHover.value = null
    ringSweeps.value = ringBaseSweeps.value.slice()
    buildRingArcs(ringSweeps.value)
  },
  { immediate: true }
)
const ringCenter = computed(() => {
  const seg = overviewHover.value ? ringLegend.value.find(item => item.key === overviewHover.value) : null
  if (seg) {
    return { label: seg.label, value: `${seg.count} 项`, sub: `${seg.pc.toFixed(1)}% · 点击筛选任务` }
  }
  return { label: '完成率', value: `${donePercent.value}%`, sub: `${taskStats.value.done} / ${taskStats.value.total} 已完成` }
})
const goTaskFilter = key => {
  overviewHover.value = null
  taskFilter.value = key === 'done' ? 'done' : key === 'doing' ? 'doing' : key === 'todo' ? 'todo' : 'all'
  activeTab.value = 'tasks'
}

const sortedTasks = computed(() => {
  const order = { 进行中: 0, 待办: 1, 已完成: 2 }
  return [...(project.value?.tasks || [])].sort((a, b) => {
    const statusDelta = (order[a.status] ?? 1) - (order[b.status] ?? 1)
    if (statusDelta) return statusDelta
    if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date)
    if (a.due_date) return -1
    if (b.due_date) return 1
    return 0
  })
})
const filteredTasks = computed(() => {
  if (taskFilter.value === 'all') return sortedTasks.value
  const map = { doing: '进行中', todo: '待办', done: '已完成' }
  return sortedTasks.value.filter(task => task.status === map[taskFilter.value])
})

const relatedNotes = computed(() => project.value?.notes || [])
const documents = computed(() => project.value?.documents || [])

const descriptionLong = computed(() => descriptionLines.value > 3)

const measureDescription = () => {
  const el = descRef.value
  if (!el) {
    descriptionLines.value = 0
    return
  }
  const style = getComputedStyle(el)
  const lineHeight = parseFloat(style.lineHeight) || 20
  const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
  const contentHeight = Math.max(0, el.scrollHeight - padding)
  descriptionLines.value = Math.max(1, Math.round(contentHeight / lineHeight))
}
const overviewHtml = computed(() => renderMarkdown(String(project.value?.overview || '')))
const progressHtml = computed(() => renderMarkdown(String(project.value?.progress || '')))

const projectRange = computed(() => {
  if (!project.value) return ''
  const start = project.value.start_date ? formatDate(project.value.start_date) : ''
  const ongoing = project.value.is_ongoing || !project.value.due_date
  const due = project.value.due_date ? formatDate(project.value.due_date) : ''
  if (!start && !due) return ongoing ? '至今' : '未设置时间线'
  if (!start) return ongoing ? '至今' : due
  if (ongoing) return `${start} → 至今`
  return due ? `${start} → ${due}` : start
})

const formatDate = value => {
  if (!value) return ''
  try {
    return format(parseISO(String(value).replace(' ', 'T')), 'yyyy-MM-dd')
  } catch {
    return String(value)
  }
}

const formatShortDate = value => {
  if (!value) return ''
  try {
    return format(parseISO(value), 'MM-dd')
  } catch {
    return value
  }
}

const relativeDate = value => {
  if (!value) return ''
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return formatDate(value)
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const days = Math.round((start - target) / 86400000)
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 7) return `${days} 天前`
  return format(date, 'yyyy-MM-dd')
}

const dueClass = task => {
  if (!task.due_date || task.status === '已完成') return ''
  const today = format(new Date(), 'yyyy-MM-dd')
  if (task.due_date < today) return 'overdue'
  if (task.due_date === today) return 'today'
  return 'future'
}

const renderNotePreview = content => extractPreview(content || '', 80) || '无内容'
const formatSize = bytes => {
  const value = Number(bytes || 0)
  if (!value) return ''
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

const selectProject = id => {
  if (id === selectedId.value) return
  router.replace({ name: 'Projects', params: { id } })
}

const loadProject = async id => {
  if (!id) {
    project.value = null
    return
  }
  const loaded = await projectStore.fetchProjectById(id)
  project.value = loaded || null
}

const ensureSelection = async () => {
  if (!projects.value.length) {
    project.value = null
    return
  }
  if (selectedId.value && projects.value.some(item => item.id === selectedId.value)) return
  const lastId = readLastProjectId()
  const lastProject = lastId ? projects.value.find(item => item.id === lastId) : null
  const first = lastProject
    || projects.value.find(item => item.status === '进行中')
    || projects.value[0]
  if (first) await router.replace({ name: 'Projects', params: { id: first.id } })
}

const openCreateModal = () => {
  editingProject.value = null
  projectForm.value = {
    name: '',
    description: '',
    status: '未开始',
    priority: '中',
    start_date: '',
    due_date: ''
  }
  isOngoing.value = false
  showProjectModal.value = true
}

const openEditModal = (target = project.value) => {
  if (!target) return
  editingProject.value = target
  projectForm.value = {
    name: target.name || '',
    description: target.description || '',
    status: target.status || '未开始',
    priority: target.priority || '中',
    start_date: target.start_date || '',
    due_date: target.due_date || '',
    overview: target.overview || '',
    progress: target.progress || ''
  }
  isOngoing.value = Boolean(target.is_ongoing || !target.due_date)
  showProjectModal.value = true
}

const saveProject = async () => {
  if (!projectForm.value.name.trim()) {
    showToast('请输入项目名称')
    return
  }
  const payload = { ...projectForm.value, is_ongoing: isOngoing.value }
  if (isOngoing.value) payload.due_date = ''
  if (editingProject.value) {
    const updated = await projectStore.updateProject(editingProject.value.id, payload)
    if (!updated) return
    showProjectModal.value = false
    await loadProject(updated.id)
    await projectStore.fetchProjects()
    showToast('项目已保存')
    return
  }
  const created = await projectStore.createProject(payload)
  if (!created) return
  showProjectModal.value = false
  searchQuery.value = ''
  projectFilter.value = 'all'
  await projectStore.fetchProjects()
  await router.replace({ name: 'Projects', params: { id: created.id } })
  showToast('已创建新项目')
}

const projectMenu = reactive({ show: false, x: 0, y: 0, item: null })

const openProjectMenu = (event, item) => {
  projectMenu.show = true
  projectMenu.x = event.clientX
  projectMenu.y = event.clientY
  projectMenu.item = item
}

const handleProjectMenu = async (action, item, payload) => {
  if (!item) return
  if (action === 'open') {
    await selectProject(item.id)
  } else if (action === 'edit') {
    openEditModal(item)
  } else if (action === 'status') {
    await projectStore.updateProject(item.id, { status: payload.status })
    await projectStore.fetchProjects()
    if (project.value?.id === item.id) await loadProject(item.id)
  } else if (action === 'delete') {
    await deleteProject(item)
  }
}

const deleteProject = async (target = project.value) => {
  if (!target) return
  if (!confirm(`确定要删除项目「${target.name || '未命名'}」吗？所有相关任务和附件也会被删除。`)) return
  const projectId = target.id
  const snapshot = await window.electronAPI.getProjectById(projectId)
  if (!snapshot) return
  const undoSnapshot = {
    id: projectId,
    name: snapshot.name,
    taskIds: (snapshot.tasks || []).map(item => item.id),
    documentIds: (snapshot.documents || []).map(item => item.id),
    noteIds: (snapshot.notes || []).map(item => item.id)
  }
  const deleted = await projectStore.deleteProject(projectId)
  if (!deleted) return
  await projectStore.fetchProjects()
  const next = projects.value.find(item => item.status === '进行中' && !item.is_archived) || projects.value.find(item => !item.is_archived)
  if (next) await router.replace({ name: 'Projects', params: { id: next.id } })
  else await router.replace({ name: 'Projects' })
  undoStore.showUndo({
    message: `已删除项目「${undoSnapshot.name || '未命名'}」`,
    undo: () => projectStore.restoreProject(undoSnapshot)
  })
}

const openTaskModal = (task = null) => {
  if (task && task.id) {
    editingTask.value = task
    taskForm.value = { ...task }
  } else {
    editingTask.value = null
    taskForm.value = {
      name: '',
      status: '待办',
      priority: '中',
      assignee: '',
      due_date: '',
      project_id: project.value?.id || null
    }
  }
  showTaskModal.value = true
}

const saveTask = async () => {
  if (!taskForm.value.name.trim()) {
    showToast('请输入任务名称')
    return
  }
  const payload = {
    ...taskForm.value,
    project_id: project.value?.id ?? taskForm.value.project_id
  }
  if (!payload.project_id) return
  if (editingTask.value) await taskStore.updateTask(editingTask.value.id, payload)
  else await taskStore.createTask(payload)
  showTaskModal.value = false
  await loadProject(project.value.id)
  await projectStore.fetchProjects()
  showToast(editingTask.value ? '任务已保存' : '已添加任务')
}

const deleteTask = async () => {
  if (!editingTask.value) return
  if (!confirm('确定要删除这个任务吗？')) return
  const task = { ...editingTask.value }
  const deleted = await taskStore.deleteTask(task.id)
  showTaskModal.value = false
  await loadProject(project.value.id)
  await projectStore.fetchProjects()
  if (!deleted) return
  undoStore.showUndo({
    message: `已删除任务「${task.name || '未命名'}」`,
    undo: async () => {
      await taskStore.restoreTask(task)
      if (route.name === 'Projects' && selectedId.value) await loadProject(selectedId.value)
      await projectStore.fetchProjects()
    }
  })
}

const toggleTask = async task => {
  const nextStatus = task.status === '已完成' ? '待办' : '已完成'
  await taskStore.updateTask(task.id, { ...task, status: nextStatus })
  await loadProject(project.value.id)
  await projectStore.fetchProjects()
  showToast(nextStatus === '已完成' ? `已完成「${task.name}」` : `已恢复「${task.name}」`)
}

const htmlToMarkdown = html => {
  const source = String(html || '')
  if (!source || !/<[a-z][\s\S]*>/i.test(source)) return source

  const doc = new DOMParser().parseFromString(source, 'text/html')
  const render = node => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.nodeValue.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ')
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return ''
    const tag = node.tagName.toLowerCase()
    const children = [...node.childNodes].map(render).join('')
    switch (tag) {
      case 'h1': return `# ${children.trim()}\n\n`
      case 'h2': return `## ${children.trim()}\n\n`
      case 'h3': return `### ${children.trim()}\n\n`
      case 'h4': return `#### ${children.trim()}\n\n`
      case 'h5': return `##### ${children.trim()}\n\n`
      case 'h6': return `###### ${children.trim()}\n\n`
      case 'p':
      case 'div': return `${children.trim()}\n\n`
      case 'br': return '\n'
      case 'strong':
      case 'b': return `**${children.trim()}**`
      case 'em':
      case 'i': return `*${children.trim()}*`
      case 's':
      case 'strike':
      case 'del': return `~~${children.trim()}~~`
      case 'u': return `<ins>${children.trim()}</ins>`
      case 'a': return `[${children.trim()}](${node.getAttribute('href') || ''})`
      case 'img': return `![${node.getAttribute('alt') || ''}](${node.getAttribute('src') || ''})`
      case 'code': return `\`${children}\``
      case 'pre': return `\`\`\`\n${node.textContent.trim()}\n\`\`\`\n\n`
      case 'blockquote': return `${children.trim().split('\n').filter(Boolean).map(line => `> ${line}`).join('\n')}\n\n`
      case 'ul': return `${[...node.children].map(li => `- ${[...li.childNodes].map(render).join('').trim()}`).join('\n')}\n\n`
      case 'ol': return `${[...node.children].map((li, index) => `${index + 1}. ${[...li.childNodes].map(render).join('').trim()}`).join('\n')}\n\n`
      case 'li': return children
      case 'mark': return `<mark>${children}</mark>`
      case 'script':
      case 'style': return ''
      default: return children
    }
  }

  return [...doc.body.childNodes].map(render).join('').replace(/\n{3,}/g, '\n\n').trim()
}

const toMarkdown = value => {
  const source = String(value || '')
  return /<[a-z][\s\S]*>/i.test(source) ? htmlToMarkdown(source) : source
}

const startOverviewEdit = () => {
  overviewDraft.value = toMarkdown(project.value?.overview || '')
  editingOverview.value = true
}

const cancelOverviewEdit = () => {
  editingOverview.value = false
  overviewDraft.value = ''
}

const saveOverview = async () => {
  const updated = await projectStore.updateProject(project.value.id, {
    overview: overviewDraft.value
  })
  if (updated) {
    project.value = updated
    showToast('项目概况已保存')
  }
  editingOverview.value = false
  overviewDraft.value = ''
}

const startProgressEdit = () => {
  progressDraft.value = toMarkdown(project.value?.progress || '')
  editingProgress.value = true
}

const cancelProgressEdit = () => {
  editingProgress.value = false
  progressDraft.value = ''
}

const saveProgress = async () => {
  const updated = await projectStore.updateProject(project.value.id, {
    progress: progressDraft.value
  })
  if (updated) {
    project.value = updated
    showToast('项目进展已保存')
  }
  editingProgress.value = false
  progressDraft.value = ''
}

const openNote = note => {
  router.push({ name: 'Notepad', query: { noteId: note.id } })
}

const createProjectNote = async () => {
  if (!project.value) return
  const note = await notepadStore.createNote({
    title: '',
    content: '',
    project_ids: [project.value.id]
  })
  if (note) {
    await loadProject(project.value.id)
    openNote(note)
  }
}

const triggerFileUpload = () => fileInput.value?.click()

const handleFileUpload = async event => {
  const file = event.target.files?.[0]
  if (!file || !project.value) return
  const arrayBuffer = await file.arrayBuffer()
  await window.electronAPI.uploadDocument(project.value.id, {
    name: file.name,
    size: file.size,
    type: file.type,
    data: Array.from(new Uint8Array(arrayBuffer))
  })
  await loadProject(project.value.id)
  event.target.value = ''
}

const downloadDocument = async documentId => {
  const doc = await window.electronAPI.downloadDocument(documentId)
  if (!doc) return
  const blob = new Blob([new Uint8Array(doc.data)], { type: doc.mime_type || 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = doc.original_filename
  a.click()
  URL.revokeObjectURL(url)
}

const deleteDocument = async documentId => {
  if (!confirm('确定要删除这个附件吗？')) return
  await window.electronAPI.deleteDocument(documentId)
  await loadProject(project.value.id)
}

watch(selectedId, async id => {
  if (route.name !== 'Projects') return
  if (!id) {
    await ensureSelection()
    return
  }
  try {
    localStorage.setItem(LAST_PROJECT_KEY, String(id))
  } catch {}
  // 从其它页面切回同一个项目时保留当前标签、筛选与展开状态
  if (project.value?.id === id) return
  descExpanded.value = true
  editingOverview.value = false
  editingProgress.value = false
  taskFilter.value = 'all'
  overviewHover.value = null
  activeTab.value = TABS.some(tab => tab.id === projectTabs[id]) ? projectTabs[id] : 'overview'
  await loadProject(id)
}, { immediate: true })

onActivated(async () => {
  if (route.name !== 'Projects') return
  if (!selectedId.value) await ensureSelection()
  await nextTick()
  measureDescription()
})

watch(() => project.value?.id, async () => {
  await nextTick()
  measureDescription()
})

watch(activeTab, async tab => {
  const id = selectedId.value
  if (id) {
    projectTabs[id] = tab
    try {
      localStorage.setItem(ACTIVE_TAB_KEY, JSON.stringify(projectTabs))
    } catch {}
  }
  if (tab === 'overview') {
    await nextTick()
    measureDescription()
    return
  }
  if (editingOverview.value) cancelOverviewEdit()
  if (editingProgress.value) cancelProgressEdit()
})

onMounted(async () => {
  window.addEventListener('resize', measureDescription)
  await projectStore.fetchProjects()
  await ensureSelection()
  await nextTick()
  measureDescription()
})

onUnmounted(() => {
  window.removeEventListener('resize', measureDescription)
  clearTimeout(searchPressTimer)
  clearTimeout(searchBlurTimer)
  clearTimeout(toastTimer)
  cancelAnimationFrame(ringRaf)
  if (searchCancel) searchCancel()
})
</script>

<style scoped>
@font-face { font-family: 'Inter'; src: url('../assets/inter-latin.woff2') format('woff2'); font-weight: 300 700; font-style: normal; font-display: swap; }

.pw-root {
  --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif;
  --bg: #ffffff;
  --surface: #f7f7f6;
  --surface-2: #f1f1f0;
  --surface-3: #ecebe7;
  --ink: #17181a;
  --ink-2: #3c3b37;
  --ink-3: #5c5b56;
  --ink-4: #6f6e68;
  --ink-5: #85847e;
  --edge: rgba(23, 24, 26, 0.08);
  --edge-strong: rgba(23, 24, 26, 0.14);
  --line-soft: rgba(23, 24, 26, 0.055);
  --ok: #15803d;
  --ember: #b8431c;
  --gold: #8a6a25;
  --info: #3f4fc4;
  --signal: #2231dd;
  width: 100%;
  min-height: calc(100vh - var(--bm-navbar-height, 56px));
  padding: 20px 32px 64px;
  background: #fff;
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: 13px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
}
.pw-root *, .pw-root *::before, .pw-root *::after { box-sizing: border-box; }
.pw-root button, .pw-root input, .pw-root select, .pw-root textarea { font: inherit; color: inherit; }
.pw-root button { cursor: pointer; }
.pw-root .num { font-variant-numeric: tabular-nums; }
.pw-root :focus-visible { outline: 2px solid var(--signal); outline-offset: 2px; }
.pw-root ::selection { background: #d9ecff; color: var(--ink); }
/* 屏蔽全局主题对标题的衬线字体 / 文字颜色覆盖 */
.pw-root h1, .pw-root h2, .pw-root h3, .pw-root h4, .pw-root h5, .pw-root h6 {
  font-family: var(--font-ui);
  color: var(--ink);
  font-weight: 500;
  line-height: 1.3;
  margin: 0;
}
.pw-root p { margin: 0; }
.pw-root > .pw-top,
.pw-root > .pw-kpi-grid,
.pw-root > .pw-main-grid,
.pw-root > .pw-detail-empty { width: 100%; max-width: 1360px; margin-left: auto; margin-right: auto; }

/* ═══════════ 顶栏 ═══════════ */
.pw-top { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.pw-heading { min-width: 0; }
.pw-crumb { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--ink-5); margin-bottom: 3px; }
.pw-crumb i { font-style: normal; color: #c6c6c2; }
.pw-heading-row { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.pw-heading-row h1 { margin: 0; font-size: 20px; font-weight: 500; letter-spacing: -0.02em; line-height: 1.2; }
.pw-date-pill { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 999px; background: var(--surface); color: var(--ink-4); font-size: 10.5px; white-space: nowrap; }
.pw-top-actions { display: flex; align-items: center; gap: 7px; flex: none; }

.pw-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  height: 30px; padding: 0 12px; border: 1px solid var(--edge); border-radius: 999px;
  background: #fff; color: var(--ink-2); font-size: 11.5px; font-weight: 500; white-space: nowrap;
  transition: background .15s, border-color .15s, color .15s, transform .2s cubic-bezier(.34, 1.56, .64, 1);
}
.pw-btn:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.pw-btn:active { transform: scale(.95); }
.pw-btn.primary { background: var(--ink); border-color: var(--ink); color: #fff; }
.pw-btn.primary:hover { background: #2e2f33; border-color: #2e2f33; }
.pw-btn.sm { height: 25px; padding: 0 9px; font-size: 10.5px; }
.pw-btn.danger { color: var(--ember); }
.pw-btn.danger:hover { background: #fbeee8; border-color: rgba(184, 67, 28, .25); color: var(--ember); }
.pw-btn svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.pw-text-btn { border: 0; background: none; padding: 0; color: var(--ink-4); font-size: 11px; font-weight: 500; white-space: nowrap; transition: color .15s; }
.pw-text-btn:hover { color: var(--ink); }

/* Seek */
.pw-seek { position: relative; height: 34px; width: var(--w, 34px); flex: none; }
.pw-seek-skin {
  position: relative; width: 100%; height: 34px; border-radius: 999px; background: var(--surface);
  overflow: hidden; isolation: isolate; scale: 1;
  transition: scale 200ms cubic-bezier(.22, 1, .36, 1), background 200ms ease, box-shadow 200ms ease;
}
.pw-seek[data-open="true"] .pw-seek-skin { background: #fff; box-shadow: inset 0 0 0 1px var(--edge-strong), 0 0 0 3px rgba(23, 24, 26, .05); cursor: text; }
.pw-seek:not([data-open="true"]) .pw-seek-skin:hover { background: var(--surface-2); }
.pw-seek[data-press="true"] .pw-seek-skin { scale: .93; transition: scale 150ms cubic-bezier(.22, 1, .36, 1); }
.pw-seek-lens { position: absolute; left: 11px; top: 50%; width: 15px; height: 15px; margin-top: -7.5px; fill: none; stroke: var(--ink-3); stroke-width: 1.55; stroke-linecap: round; pointer-events: none; transition: stroke .2s ease; }
.pw-seek-skin:hover .pw-seek-lens { stroke: var(--ink); }
.pw-seek[data-open="true"] .pw-seek-lens { stroke: var(--ink-4); }
.pw-seek-field {
  position: absolute; left: 32px; right: 28px; top: 0; height: 100%; padding: 0; border: 0; background: none;
  font-size: 12px; color: var(--ink); outline: none; opacity: var(--say, 0);
  transform: translateX(calc((1 - var(--say, 0)) * -6px)); pointer-events: none;
}
.pw-seek[data-open="true"] .pw-seek-field { pointer-events: auto; }
.pw-seek-field::placeholder { color: var(--ink-5); }
.pw-seek-hit { position: absolute; inset: 0; border: 0; padding: 0; background: none; cursor: pointer; }
.pw-seek-clear { position: absolute; right: 8px; top: 50%; width: 19px; height: 19px; margin-top: -9.5px; padding: 0; border: 0; border-radius: 50%; background: var(--surface-2); color: var(--ink-4); display: grid; place-items: center; }
.pw-seek-clear:hover { background: var(--surface-3); color: var(--ink); }
.pw-seek-clear svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }

/* ═══════════ KPI 条 ═══════════ */
.pw-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; margin-bottom: 9px; }
.pw-kpi { background: var(--surface); border-radius: 13px; padding: 10px 12px 9px; min-width: 0; transition: background .2s ease; }
.pw-kpi:hover { background: var(--surface-2); }
.pw-kpi-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; color: var(--ink-4); font-size: 11px; }
.pw-kpi-badge { padding: 1px 6px; border-radius: 999px; background: #e5e5e3; color: var(--ink-3); font-size: 9.5px; font-weight: 500; white-space: nowrap; }
.pw-kpi-value { margin-top: 5px; font-size: 21px; font-weight: 500; letter-spacing: -0.03em; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; }
.pw-kpi.danger .pw-kpi-value { color: var(--ember); }
.pw-kpi-hint { margin-top: 4px; font-size: 10px; color: var(--ink-5); line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* ═══════════ 通用卡片 ═══════════ */
.pw-card {
  background: #fff; border: 1px solid var(--edge); border-radius: 15px;
  box-shadow: 0 1px 2px rgba(23, 24, 26, .02); min-width: 0;
  transition: border-color .22s ease;
}
.pw-card:hover { border-color: var(--edge-strong); }
.pw-card.flush { overflow: hidden; }
.pw-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 11px 14px 0; }
.pw-card-head.padded { padding-bottom: 8px; }
.pw-card-head h3 { margin: 0; font-size: 13px; font-weight: 500; letter-spacing: -0.01em; line-height: 1.3; }
.pw-card-head p { margin: 1px 0 0; font-size: 10.5px; color: var(--ink-5); }
.pw-count-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 17px; height: 15px; padding: 0 5px; margin-left: 2px; border-radius: 999px; background: var(--surface); color: var(--ink-4); font-size: 9px; font-weight: 500; vertical-align: 1px; }
.pw-head-actions { display: flex; align-items: center; gap: 6px; flex: none; flex-wrap: wrap; justify-content: flex-end; }

/* ═══════════ 左侧双列项目卡片墙 + 右侧详情 ═══════════ */
.pw-main-grid { display: grid; grid-template-columns: 424px minmax(0, 1fr); gap: 12px; align-items: start; }
.pw-wall { position: sticky; top: 70px; min-width: 0; }
.pw-wall-card { display: flex; flex-direction: column; max-height: calc(100vh - 92px); overflow: hidden; }
.pw-wall-head { padding: 11px 12px 0; flex: none; }
.pw-wall-title-row { display: flex; align-items: baseline; gap: 6px; }
.pw-wall-title-row h3 { margin: 0; font-size: 13px; font-weight: 500; letter-spacing: -0.01em; }
.pw-wall-sub { margin-left: auto; font-size: 10px; color: var(--ink-5); white-space: nowrap; }
.pw-wall-filters { flex: none; padding: 7px 12px 8px; overflow-x: auto; scrollbar-width: none; }
.pw-wall-filters::-webkit-scrollbar { display: none; }
.pw-shelf-chips { max-width: none; flex-wrap: nowrap; }
.pw-wall-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 0 12px 12px; scrollbar-width: thin; }
.pw-wall-scroll::-webkit-scrollbar { width: 5px; }
.pw-wall-scroll::-webkit-scrollbar-thumb { background: rgba(23, 24, 26, .12); border-radius: 999px; }
.pw-wall-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }

.pw-proj-card {
  width: 100%; min-width: 0; padding: 9px 10px 8px;
  border: 1px solid var(--edge); border-radius: 13px; background: #fff; color: var(--ink);
  text-align: left;
  transition: transform .24s cubic-bezier(.22, 1, .36, 1), border-color .15s ease, box-shadow .22s ease, background .15s ease;
  animation: pwCardIn .42s cubic-bezier(.22, 1, .36, 1) both;
  animation-delay: calc(var(--i, 0) * 26ms);
}
@keyframes pwCardIn { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: none; } }
.pw-proj-card:hover { transform: translateY(-2px); border-color: var(--edge-strong); box-shadow: 0 6px 18px rgba(23, 24, 26, .06); }
.pw-proj-card:active { transform: scale(.985); }
.pw-proj-card.active { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink), 0 6px 18px rgba(23, 24, 26, .07); }
.pw-proj-card.archived { opacity: .66; }
.pw-proj-card.archived.active { opacity: 1; }
.pw-proj-top { display: flex; align-items: center; gap: 4px; min-width: 0; }
.pw-proj-updated { margin-left: auto; color: var(--ink-5); font-size: 8.5px; white-space: nowrap; }
.pw-proj-name { margin-top: 5px; font-size: 11.5px; font-weight: 500; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pw-proj-desc {
  margin-top: 2px; min-height: 27px; font-size: 9.5px; line-height: 1.42; color: var(--ink-5);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.pw-proj-progress { margin-top: 7px; }
.pw-proj-progress-head { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; color: var(--ink-5); font-size: 9px; }
.pw-proj-progress-head b { font-weight: 500; color: var(--ink-2); font-size: 9px; }
.pw-proj-bar { display: block; height: 3px; margin-top: 4px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
.pw-proj-bar i { display: block; height: 100%; border-radius: inherit; background: var(--ink); transition: width .65s cubic-bezier(.22, 1, .36, 1); }
.pw-proj-card.archived .pw-proj-bar i { background: var(--ink-4); }
.pw-proj-foot { display: flex; align-items: center; justify-content: space-between; gap: 5px; margin-top: 7px; padding-top: 6px; border-top: 1px solid var(--line-soft); font-size: 9px; }
.pw-proj-overdue { color: var(--ember); font-weight: 500; white-space: nowrap; }
.pw-proj-ok { color: var(--ink-5); white-space: nowrap; }
.pw-proj-open { color: var(--ink-4); opacity: .65; white-space: nowrap; transition: opacity .15s ease, color .15s ease, transform .2s ease; }
.pw-proj-card:hover .pw-proj-open, .pw-proj-card.active .pw-proj-open { opacity: 1; color: var(--ink); transform: translateX(2px); }
.pw-proj-add {
  grid-column: 1 / -1; width: 100%; min-height: 42px; padding: 0 12px;
  display: flex; flex-direction: row; align-items: center; justify-content: center; gap: 7px;
  border: 1px dashed var(--edge-strong); border-radius: 12px; background: transparent; color: var(--ink-4);
  transition: background .15s ease, border-color .15s ease, color .15s ease, transform .2s cubic-bezier(.34, 1.56, .64, 1);
}
.pw-proj-add:hover { background: var(--surface); border-color: var(--ink-4); color: var(--ink); transform: translateY(-1px); }
.pw-proj-add:active { transform: scale(.97); }
.pw-proj-add .plus { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--surface-2); color: var(--ink-3); flex: none; }
.pw-proj-add .plus svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.pw-proj-add b { font-size: 10.5px; font-weight: 500; }
.pw-proj-add small { font-size: 9px; color: var(--ink-5); }
.pw-shelf-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 28px 10px; color: var(--ink-5); font-size: 10.5px; text-align: center; }
.pw-shelf-empty b { color: var(--ink-2); font-weight: 500; font-size: 11.5px; }

/* ═══════════ 状态标签 ═══════════ */
.pw-pill { display: inline-flex; align-items: center; gap: 4px; padding: 1.5px 6px; border-radius: 5px; font-size: 9.5px; font-weight: 500; white-space: nowrap; background: var(--surface); color: var(--ink-4); flex: none; }
.pw-pill.doing, .pw-pill.info { background: #eef1ff; color: var(--info); }
.pw-pill.todo { background: var(--surface); color: var(--ink-4); }
.pw-pill.done { background: #e9f5ee; color: var(--ok); }
.pw-pill.paused { background: #f8f1e2; color: var(--gold); }
.pw-pill.stopped { background: var(--surface-2); color: var(--ink-5); }
.pw-pill.high { background: #fbeee8; color: var(--ember); }

/* ═══════════ 项目详情 ═══════════ */
.pw-detail-col { min-width: 0; }
.pw-detail { animation: pwDetailIn .34s cubic-bezier(.22, 1, .36, 1) both; }
@keyframes pwDetailIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
.pw-hero {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 18px;
  padding: 14px 16px; margin-bottom: 9px; border-radius: 15px; background: var(--surface);
}
.pw-hero-main { min-width: 0; flex: 1; }
.pw-hero-title-row { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }
.pw-title { margin: 0; min-width: 0; font-family: var(--font-ui); font-size: 22px; font-weight: 500; letter-spacing: -.03em; line-height: 1.25; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.pw-detail-meta { display: flex; align-items: center; gap: 5px; margin-top: 5px; color: var(--ink-5); font-size: 10.5px; flex-wrap: wrap; }
.pw-detail-meta i { font-style: normal; color: #c6c6c2; }
.pw-detail-meta .warn { color: var(--ember); }
.pw-hero-side { display: flex; flex-direction: column; align-items: flex-end; gap: 9px; flex: none; }
.pw-hero-progress { width: 172px; }
.pw-hero-progress-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 9.5px; color: var(--ink-5); }
.pw-hero-progress-head b { font-size: 12px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; }
.pw-hero-progress-bar { display: block; height: 3px; margin-top: 5px; border-radius: 999px; background: #e7e7e4; overflow: hidden; }
.pw-hero-progress-bar i { display: block; height: 100%; border-radius: inherit; background: var(--ink); transition: width .65s cubic-bezier(.22, 1, .36, 1); }
.pw-hero-progress-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 5px; font-size: 9.5px; color: var(--ink-5); font-variant-numeric: tabular-nums; }
.pw-hero-progress-foot .warn { color: var(--ember); }

/* Tabs（滑动胶囊） */
.pw-tabs {
  position: relative; display: inline-flex; align-self: flex-start; gap: 2px;
  margin: 0 0 9px 2px; padding: 2px; border-radius: 999px; background: var(--surface);
}
.pw-tabs-thumb {
  position: absolute; left: 0; top: 0; z-index: 0; border-radius: 999px; background: #fff;
  box-shadow: 0 1px 2px rgba(23, 24, 26, .08); pointer-events: none;
  transition: transform .32s cubic-bezier(.22, 1, .36, 1), width .32s cubic-bezier(.22, 1, .36, 1), height .32s cubic-bezier(.22, 1, .36, 1), opacity .18s ease;
}
.pw-tab { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 10px; border: 0; border-radius: 999px; background: none; color: var(--ink-4); font-size: 11px; font-weight: 500; white-space: nowrap; transition: color .15s ease; }
.pw-tab:hover { color: var(--ink); }
.pw-tab.active { color: var(--ink); }
.pw-tab-count { padding: 0 4px; border-radius: 999px; background: rgba(23, 24, 26, .06); color: var(--ink-4); font-size: 9px; line-height: 14px; font-variant-numeric: tabular-nums; }

.pw-content-inner { padding: 0 0 24px; }

/* 概览 */
.pw-overview-top { display: grid; grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr); gap: 9px; margin-bottom: 9px; align-items: stretch; }
.pw-overview-top > .pw-card { padding-bottom: 4px; }
.pw-ring-body { display: grid; grid-template-columns: 164px minmax(0, 1fr); align-items: center; gap: 8px 18px; padding: 4px 14px 8px 8px; }
.pw-ring-wrap { position: relative; width: 164px; height: 164px; margin: 0 auto; }
.pw-ring-svg { display: block; width: 100%; height: 100%; overflow: visible; }
.pw-ring-arc { cursor: pointer; stroke-dasharray: 1; stroke-dashoffset: 1; animation: pwRingDraw .72s cubic-bezier(.22, 1, .36, 1) calc(var(--i, 0) * 90ms + .1s) both; transition: stroke-width .42s cubic-bezier(.24, 1.6, .38, 1), stroke .22s ease; }
.pw-ring-arc.hot { stroke-width: 20px; }
.pw-ring-arc.dim { stroke: #efeeec; stroke-width: 16px; }
@keyframes pwRingDraw { to { stroke-dashoffset: 0; } }
.pw-ring-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; padding: 0 30px; }
.pw-ring-center .lbl { font-size: 9px; line-height: 11px; color: var(--ink-5); }
.pw-ring-center .val { display: flex; align-items: baseline; margin-top: 2px; font-size: 19px; font-weight: 500; letter-spacing: -.04em; line-height: 22px; color: var(--ink); white-space: nowrap; }
.pw-ring-center .sub { margin-top: 1px; font-size: 8.5px; line-height: 11px; color: var(--ink-5); max-width: 102px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pw-ring-side { min-width: 0; }
.pw-ring-legend { display: flex; flex-direction: column; gap: 1px; }
.pw-ring-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; column-gap: 6px; padding: 4px 6px; border: 0; border-radius: 7px; background: none; text-align: left; transition: background .15s ease; }
.pw-ring-row:hover, .pw-ring-row.hot { background: var(--surface); }
.pw-ring-row .dot { width: 6px; height: 6px; border-radius: 50%; display: block; }
.pw-ring-row .nm { font-size: 10.5px; color: var(--ink-2); white-space: nowrap; }
.pw-ring-row .amt { font-size: 10.5px; font-weight: 500; color: var(--ink); white-space: nowrap; }
.pw-ring-row .pc { width: 36px; font-size: 9px; color: var(--ink-4); text-align: right; white-space: nowrap; }
.pw-ring-foot { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 7px; padding-top: 7px; border-top: 1px solid var(--line-soft); }
.pw-ring-foot span { display: block; font-size: 9px; color: var(--ink-5); }
.pw-ring-foot b { display: block; margin-top: 1px; font-size: 11.5px; font-weight: 500; font-variant-numeric: tabular-nums; }
.pw-ring-foot b.warn { color: var(--ember); }

.pw-info-rows { padding: 5px 14px 10px; }
.pw-info-rows > div { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 0; border-top: 1px solid var(--line-soft); font-size: 10px; }
.pw-info-rows > div:first-child { border-top: 0; }
.pw-info-rows span { color: var(--ink-5); }
.pw-info-rows b { font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.pw-section { margin-bottom: 9px; padding-bottom: 4px; }
.pw-section-head { display: flex; align-items: center; gap: 8px; padding: 11px 14px 0; }
.pw-section-head h3 { margin: 0; font-size: 13px; font-weight: 500; letter-spacing: -0.01em; }
.pw-section-head .pw-text-btn, .pw-section-actions { margin-left: auto; }
.pw-section-actions { display: flex; align-items: center; gap: 5px; }
.pw-section-body { padding: 7px 14px 10px; }
.pw-text { color: var(--ink-2); font-size: 12px; line-height: 1.65; white-space: pre-wrap; }
.pw-text.clamp { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.pw-empty-text { margin: 0; color: var(--ink-5); font-size: 11px; }

.pw-markdown { color: var(--ink-2); font-size: 12px; line-height: 1.7; }
.pw-markdown :deep(h1), .pw-markdown :deep(h2), .pw-markdown :deep(h3), .pw-markdown :deep(h4) {
  margin: 13px 0 5px; font-family: var(--font-ui); color: var(--ink); font-weight: 500; line-height: 1.35;
}
.pw-markdown :deep(h1) { font-size: 17px; }
.pw-markdown :deep(h2) { font-size: 14.5px; }
.pw-markdown :deep(h3) { font-size: 13px; }
.pw-markdown :deep(h4) { font-size: 12px; }
.pw-markdown :deep(h1:first-child), .pw-markdown :deep(h2:first-child), .pw-markdown :deep(h3:first-child) { margin-top: 2px; }
.pw-markdown :deep(p) { margin: 0 0 7px; }
.pw-markdown :deep(ul), .pw-markdown :deep(ol) { margin: 4px 0 9px; padding-left: 19px; }
.pw-markdown :deep(li) { margin: 2px 0; }
.pw-markdown :deep(blockquote) { margin: 7px 0; padding: 3px 10px; border-left: 2px solid var(--edge-strong); color: var(--ink-4); }
.pw-markdown :deep(a) { color: var(--info); }
.pw-markdown :deep(code) { padding: 1px 4px; border-radius: 4px; background: var(--surface); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }
.pw-markdown :deep(pre) { margin: 7px 0; padding: 9px 11px; overflow: auto; border-radius: 8px; background: var(--surface); }
.pw-markdown :deep(pre code) { padding: 0; background: transparent; }
.pw-markdown :deep(table) { width: 100%; margin: 7px 0; border-collapse: collapse; }
.pw-markdown :deep(th), .pw-markdown :deep(td) { padding: 4px 8px; border: 1px solid var(--edge); text-align: left; }
.pw-markdown :deep(img) { max-width: 100%; border-radius: 6px; }
.pw-markdown :deep(hr) { margin: 11px 0; border: 0; border-top: 1px solid var(--line-soft); }

.pw-editor-wrap :deep(.pm-toolbar) { border-color: var(--edge); border-radius: 9px; background: var(--surface); gap: 1px; padding: 3px; }
.pw-editor-wrap :deep(.pm-btn) { border-radius: 6px; color: var(--ink-3); font-size: 10.5px; }
.pw-editor-wrap :deep(.pm-btn:hover) { background: #fff; color: var(--ink); }
.pw-editor-wrap :deep(.pm-textarea) { border-color: var(--edge); border-radius: 10px; background: #fff; color: var(--ink); font-size: 12px; line-height: 1.65; padding: 10px 11px; }
.pw-editor-wrap :deep(.pm-textarea:focus) { border-color: var(--ink); box-shadow: 0 0 0 3px rgba(23, 24, 26, .05); }
.pw-editor-wrap :deep(.pm-sep) { background: var(--edge); }

/* 任务 / 便签 / 文件 */
.pw-filter-chips { position: relative; display: inline-flex; gap: 2px; padding: 2px; border-radius: 999px; background: var(--surface); }
.pw-chip-thumb { position: absolute; left: 0; top: 0; z-index: 0; border-radius: 999px; background: #fff; box-shadow: 0 1px 2px rgba(23, 24, 26, .08); pointer-events: none; transition: transform .32s cubic-bezier(.22, 1, .36, 1), width .32s cubic-bezier(.22, 1, .36, 1), height .32s cubic-bezier(.22, 1, .36, 1); }
.pw-chip { position: relative; z-index: 1; height: 21px; padding: 0 8px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-4); font-size: 10px; font-weight: 500; white-space: nowrap; transition: color .15s ease; }
.pw-chip:hover { color: var(--ink); }
.pw-chip.on { color: var(--ink); }
.pw-task-list { padding: 0 0 2px; }
.pw-task-row { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 4px 14px; border-top: 1px solid var(--line-soft); cursor: pointer; transition: background .14s ease; }
.pw-task-row:hover { background: #fafafa; }
.pw-task-check { display: grid; place-items: center; flex: none; width: 16px; height: 16px; padding: 0; border: 1.4px solid var(--edge-strong); border-radius: 50%; background: #fff; color: #fff; transition: background .2s ease, border-color .2s ease, transform .24s cubic-bezier(.34, 1.56, .64, 1); }
.pw-task-check:hover { border-color: var(--ink-4); }
.pw-task-check:active { transform: scale(.86); }
.pw-task-check.done { border-color: var(--ok); background: var(--ok); }
.pw-task-check svg { width: 9px; height: 9px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.pw-task-name { flex: 1; min-width: 0; overflow: hidden; font-size: 11.5px; color: var(--ink); text-overflow: ellipsis; white-space: nowrap; }
.pw-task-name.done { color: var(--ink-5); text-decoration: line-through; text-decoration-color: rgba(23, 24, 26, .25); }
.pw-tag { display: inline-flex; align-items: center; padding: 1.5px 6px; border-radius: 5px; background: var(--surface); color: var(--ink-4); font-size: 9px; font-weight: 500; white-space: nowrap; }
.pw-tag.doing { background: #eef1ff; color: var(--info); }
.pw-tag.high { background: #fbeee8; color: var(--ember); }
.pw-task-due { flex: none; font-size: 9.5px; color: var(--ink-5); font-variant-numeric: tabular-nums; white-space: nowrap; }
.pw-task-due.overdue { color: var(--ember); font-weight: 500; }
.pw-task-due.today { color: var(--gold); font-weight: 500; }
.pw-avatar { display: grid; place-items: center; flex: none; width: 20px; height: 20px; border-radius: 50%; background: var(--surface-2); color: var(--ink-3); font-size: 9px; font-weight: 500; }
.pw-add-row { display: flex; align-items: center; gap: 6px; width: 100%; min-height: 32px; padding: 5px 14px; border: 0; border-top: 1px solid var(--line-soft); background: transparent; color: var(--ink-5); font-size: 10.5px; text-align: left; transition: background .14s ease, color .14s ease; }
.pw-add-row:hover { background: #fafafa; color: var(--ink); }
.pw-add-row svg { width: 11px; height: 11px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }

.pw-list { padding: 0; }
.pw-note-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; width: 100%; padding: 7px 14px 8px; border: 0; border-top: 1px solid var(--line-soft); background: transparent; color: inherit; text-align: left; transition: background .14s ease; }
.pw-note-row:first-child { border-top: 0; }
.pw-note-row:hover { background: #fafafa; }
.pw-note-row.is-archived { opacity: .68; }
.pw-note-title-wrap { display: flex; align-items: center; gap: 6px; min-width: 0; }
.pw-note-icon { display: grid; place-items: center; flex: none; width: 23px; height: 23px; border-radius: 7px; background: var(--surface); color: var(--ink-3); }
.pw-note-icon svg, .pw-file-icon svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.65; stroke-linecap: round; stroke-linejoin: round; }
.pw-note-title { min-width: 0; overflow: hidden; font-size: 11.5px; font-weight: 500; color: var(--ink); text-overflow: ellipsis; white-space: nowrap; }
.pw-note-preview { grid-column: 1 / -1; overflow: hidden; margin-left: 29px; color: var(--ink-5); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.pw-note-date { color: var(--ink-5); font-size: 9.5px; white-space: nowrap; align-self: center; }

.pw-file-row { display: flex; align-items: center; gap: 8px; min-height: 37px; padding: 5px 14px; border-top: 1px solid var(--line-soft); font-size: 11.5px; transition: background .14s ease; }
.pw-file-row:first-child { border-top: 0; }
.pw-file-row:hover { background: #fafafa; }
.pw-file-icon { display: grid; place-items: center; flex: none; width: 24px; height: 24px; border-radius: 7px; background: var(--surface); color: var(--ink-3); }
.pw-file-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink); }
.pw-file-size { color: var(--ink-5); font-size: 9.5px; white-space: nowrap; }
.pw-icon-btn { display: grid; place-items: center; flex: none; width: 23px; height: 23px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: var(--ink-4); transition: background .15s ease, color .15s ease, transform .2s cubic-bezier(.34, 1.56, .64, 1); }
.pw-icon-btn:hover { background: var(--surface-2); color: var(--ink); }
.pw-icon-btn:active { transform: scale(.88); }
.pw-icon-btn.danger:hover { background: #fbeee8; color: var(--ember); }
.pw-icon-btn svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }

.pw-empty { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 22px 14px; color: var(--ink-5); font-size: 11px; text-align: center; }
.pw-empty b { color: var(--ink-2); font-weight: 500; font-size: 11.5px; }
.pw-empty .pw-btn { margin-top: 6px; }
.pw-empty.small-empty { padding: 18px 14px 20px; }

.pw-detail-empty { padding: 28px 20px; }
.pw-empty-state { display: flex; flex-direction: column; align-items: center; gap: 5px; color: var(--ink-5); font-size: 11px; text-align: center; padding: 24px; }
.pw-empty-state b { color: var(--ink-2); font-size: 12px; font-weight: 500; }
.pw-empty-icon { display: grid; place-items: center; width: 42px; height: 42px; margin-bottom: 4px; border-radius: 13px; background: var(--surface); color: var(--ink-4); }
.pw-empty-icon.big { width: 54px; height: 54px; border-radius: 16px; }
.pw-empty-icon svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.pw-empty-icon.big svg { width: 25px; height: 25px; }
.pw-empty-state .pw-btn { margin-top: 7px; }

/* ═══════════ 弹窗 ═══════════ */
.pw-modal-backdrop { position: fixed; inset: 0; z-index: 100; background: rgba(23, 24, 26, .32); backdrop-filter: blur(3px); display: flex; align-items: center; justify-content: center; padding: 24px; animation: pwFadeIn .18s ease both; }
@keyframes pwFadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes pwModalIn { from { opacity: 0; transform: translateY(10px) scale(.97); } to { opacity: 1; transform: none; } }
.pw-modal { width: min(560px, 100%); max-height: calc(100vh - 48px); background: #fff; border-radius: 22px; box-shadow: 0 24px 80px rgba(23, 24, 26, .24); display: flex; flex-direction: column; animation: pwModalIn .3s cubic-bezier(.34, 1.45, .64, 1) both; color: var(--ink); font-family: var(--font-ui); font-size: 13px; }
.pw-modal-head { padding: 18px 22px 12px; display: flex; align-items: flex-start; gap: 12px; }
.pw-modal-head h3 { margin: 0; font-size: 16px; font-weight: 500; letter-spacing: -0.015em; font-family: var(--font-ui); color: var(--ink); }
.pw-modal-head p { margin: 4px 0 0; font-size: 11px; color: var(--ink-5); }
.pw-modal-close { margin-left: auto; width: 28px; height: 28px; border: 0; border-radius: 50%; background: var(--surface); color: var(--ink-4); display: grid; place-items: center; font-size: 15px; line-height: 1; transition: background .15s, color .15s, transform .2s cubic-bezier(.34, 1.56, .64, 1); }
.pw-modal-close:hover { background: var(--surface-2); color: var(--ink); }
.pw-modal-close:active { transform: scale(.88); }
.pw-modal-body { padding: 4px 22px 14px; overflow-y: auto; }
.pw-modal-foot { padding: 12px 22px 16px; border-top: 1px solid var(--line-soft); display: flex; align-items: center; gap: 12px; }
.pw-modal-foot .note { flex: 1; min-width: 0; font-size: 10px; color: var(--ink-5); }
.pw-modal-foot .actions { display: flex; gap: 6px; flex: none; }
.pw-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
.pw-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.pw-field.full { grid-column: 1 / -1; }
.pw-field label { font-size: 10.5px; color: var(--ink-4); }
.pw-field input[type="text"], .pw-field input[type="date"], .pw-field select, .pw-field textarea {
  width: 100%; min-height: 34px; padding: 0 10px; border: 1px solid var(--edge); border-radius: 10px;
  background: #fff; font-size: 12px; color: var(--ink); outline: 0; min-width: 0;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.pw-field textarea { padding: 8px 10px; resize: vertical; line-height: 1.5; }
.pw-field input:focus, .pw-field select:focus, .pw-field textarea:focus { border-color: var(--ink); box-shadow: 0 0 0 3px rgba(23, 24, 26, .05); }
.pw-field input::placeholder, .pw-field textarea::placeholder { color: #a6a59f; }
.pw-inline-field { display: flex; align-items: center; gap: 8px; }
.pw-inline-field input { flex: 1; }
.pw-check-label { display: inline-flex; align-items: center; gap: 4px; color: var(--ink-4); font-size: 10.5px; white-space: nowrap; }
.pw-hidden-input { display: none; }

.pw-toast {
  position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); z-index: 1500;
  padding: 8px 15px; border-radius: 999px; background: #17181a; color: #fff;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif;
  font-size: 11.5px; font-weight: 500; box-shadow: 0 10px 30px rgba(23, 24, 26, .24);
  white-space: nowrap; pointer-events: none;
}
.pw-toast-enter-active, .pw-toast-leave-active { transition: opacity .2s ease, transform .28s cubic-bezier(.34, 1.56, .64, 1); }
.pw-toast-enter-from, .pw-toast-leave-to { opacity: 0; transform: translate(-50%, 10px) scale(.94); }

@media (max-width: 1180px) {
  .pw-main-grid { grid-template-columns: 352px minmax(0, 1fr); gap: 10px; }
  .pw-overview-top { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 960px) {
  .pw-main-grid { grid-template-columns: minmax(0, 1fr); }
  .pw-wall { position: static; }
  .pw-wall-card { max-height: none; }
  .pw-wall-scroll { max-height: 360px; }
  .pw-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .pw-root { padding: 14px 14px 60px; }
  .pw-top { align-items: flex-start; }
  .pw-hero { flex-direction: column; }
  .pw-hero-side { align-items: flex-start; width: 100%; flex-direction: row; justify-content: space-between; flex-wrap: wrap; }
  .pw-hero-progress { width: 100%; max-width: 240px; }
  .pw-seek { display: none; }
  .pw-wall-grid { grid-template-columns: minmax(0, 1fr); }
  .pw-proj-add { grid-column: auto; }
}
@media (prefers-reduced-motion: reduce) {
  .pw-root *, .pw-root *::before, .pw-root *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; }
}
</style>
