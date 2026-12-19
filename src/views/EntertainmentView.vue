<template>
  <div class="fade-in entertainment-view ent-page">
    <div class="ent-remote" role="toolbar" aria-label="娱乐控制条">
      <div ref="siteSwitcherRef" class="ent-seg site-switcher" aria-label="娱乐平台">
        <span class="ent-seg-thumb" :style="siteGliderStyle"></span>
        <button
          v-for="site in visibleSites"
          :key="site.id"
          :ref="el => setSiteTabRef(el, site.id)"
          type="button"
          class="ent-seg-btn tab-btn"
          :class="{ on: currentSite === site.id }"
          :aria-pressed="currentSite === site.id ? 'true' : 'false'"
          :title="site.name"
          @click="switchSite(site.id)"
        >
          <img v-if="site.iconUrl" :src="site.iconUrl" class="site-ic-img" alt="">
          <span v-else class="site-ic" :style="{ color: site.color || '#64748b' }" aria-hidden="true">
            <svg viewBox="0 0 24 24"><g v-html="siteIconMarkup(site)"></g></svg>
          </span>
          <span>{{ site.name }}</span>
        </button>
      </div>

      <div class="ent-navgrp" aria-label="浏览控制">
        <button class="ent-ctl" type="button" :disabled="!canGoBack" title="后退" aria-label="后退" @click="goBack">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>
        </button>
        <button class="ent-ctl" type="button" :disabled="!canGoForward" title="前进" aria-label="前进" @click="goForward">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
        </button>
        <button class="ent-ctl" type="button" title="刷新" aria-label="刷新" @click="reload">
          <svg :class="{ 'is-spinning': isLoading }" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/></svg>
        </button>
        <button class="ent-ctl" type="button" title="主页" aria-label="主页" @click="goHome">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20H4v-9.5Z"/><path d="M9.5 20v-6h5v6"/></svg>
        </button>
      </div>

      <div class="ent-anchor usage-wrap">
        <button
          type="button"
          class="ent-usage-pill"
          :class="{ active: usageOpen }"
          title="今日休闲时间（前台且窗口有焦点时累计）"
          aria-haspopup="dialog"
          :aria-expanded="usageOpen"
          @click.stop="toggleUsagePanel"
        >
          <svg class="up-ring" :class="{ over: usageRingOver }" viewBox="0 0 18 18" aria-hidden="true">
            <circle class="up-ring-track" cx="9" cy="9" r="7"></circle>
            <circle
              class="up-ring-fill"
              cx="9"
              cy="9"
              r="7"
              :stroke-dasharray="USAGE_RING_CIRCUMFERENCE.toFixed(2)"
              :stroke-dashoffset="usageRingOffset.toFixed(2)"
            ></circle>
          </svg>
          <span class="usage-label">今日休闲</span>
          <strong>{{ formatDuration(todayUsageSeconds) }}</strong>
        </button>

        <Transition name="ent-pop">
          <div v-if="usageOpen" class="ent-pop ent-usage-panel" role="dialog" aria-label="今日休闲统计" @click.stop>
            <div class="ent-pop-card up-card">
              <div class="up-head">
                <div>
                  <div class="up-eyebrow">今日休闲</div>
                  <div class="up-value">{{ formatDuration(todayUsageSeconds) }}</div>
                </div>
                <span class="up-badge" :class="{ over: usageRingOver }">{{ dailyLimitMinutes > 0 ? `${usageLimitPercent}%` : '—' }}</span>
              </div>

              <div v-if="dailyLimitMinutes > 0" class="up-meter">
                <span :class="{ over: usageLimitPercent >= 100 }" :style="{ width: `${usageLimitPercent}%` }"></span>
              </div>

              <div class="up-limit">
                <span class="up-limit-label">每日上限</span>
                <div ref="limitSegRef" class="ent-seg sm" :class="{ ready: limitSegReady }" role="group" aria-label="每日娱乐上限">
                  <span class="ent-seg-thumb" :style="limitGliderStyle"></span>
                  <button
                    v-for="opt in [0, 30, 45, 60, 90, 120]"
                    :key="opt"
                    :ref="el => setLimitTabRef(el, opt)"
                    type="button"
                    class="ent-seg-btn"
                    :class="{ on: dailyLimitMinutes === opt }"
                    @click="dailyLimitMinutes = opt"
                  >{{ opt === 0 ? '不限' : opt }}</button>
                </div>
              </div>

              <div class="up-sec">
                <div class="up-sec-head">
                  <span>分平台</span>
                  <span v-if="siteUsageRows.length">{{ siteUsageTotal }} 已记录</span>
                </div>
                <div v-if="siteUsageRows.length" class="up-sites">
                  <div v-for="(row, idx) in siteUsageRows" :key="row.id" class="up-site" :style="{ '--i': idx }">
                    <img v-if="row.iconUrl" :src="row.iconUrl" class="site-ic-img" alt="">
                    <span v-else class="site-ic" :style="{ color: row.color }" aria-hidden="true">
                      <svg viewBox="0 0 24 24"><g v-html="siteIconMarkup(row)"></g></svg>
                    </span>
                    <span class="up-site-name">{{ row.name }}</span>
                    <span class="up-site-bar"><span :style="{ width: `${Math.max(8, Math.round((row.seconds / siteUsageMax) * 100))}%` }"></span></span>
                    <span class="up-site-time">{{ formatDuration(row.seconds) }}</span>
                  </div>
                </div>
                <p v-else class="up-empty">今天还没有记录</p>
              </div>

              <div class="up-sec">
                <div class="up-sec-head">
                  <span>近 7 天</span>
                  <small>共 {{ weekUsageTotal }}</small>
                </div>
                <div class="up-week">
                  <div
                    v-for="(day, idx) in weekUsage"
                    :key="day.key"
                    class="wk-col"
                    :class="{ today: day.isToday }"
                    :style="{ '--i': idx, '--h': `${day.percent}%` }"
                  >
                    <div class="wk-track">
                      <span class="wk-tip">{{ day.isToday ? '今天 · ' : `周${day.label} · ` }}{{ formatDuration(day.seconds) }}</span>
                      <div class="wk-bar"></div>
                    </div>
                    <span class="wk-day">{{ day.label }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Transition>
      </div>

      <div class="ent-anchor site-settings-wrap">
        <button
          type="button"
          class="ent-gear"
          :class="{ active: settingsOpen }"
          title="管理显示的平台"
          aria-label="管理显示的平台"
          aria-haspopup="dialog"
          :aria-expanded="settingsOpen"
          @click.stop="toggleSettings"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><g v-html="SITE_ICON_MARKUP.sliders"></g></svg>
        </button>

        <Transition name="ent-pop">
          <div v-if="settingsOpen" class="ent-pop ent-settings" role="dialog" aria-label="显示的平台" @click.stop>
            <div class="ent-pop-card st-card">
              <div class="st-head">
                <span>显示平台</span>
                <button v-if="hiddenIds.length" type="button" class="st-link" @click="showAllSites">全部显示</button>
              </div>
              <div>
                <div
                  v-for="site in builtinSites"
                  :key="site.id"
                  class="st-row"
                  :class="{ off: hiddenIds.includes(site.id), disabled: isLastVisible(site) }"
                >
                  <span class="site-ic" :style="{ color: site.color }" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><g v-html="siteIconMarkup(site)"></g></svg>
                  </span>
                  <span class="st-row-name">{{ site.name }}</span>
                  <button
                    type="button"
                    class="liq"
                    role="switch"
                    :aria-checked="!hiddenIds.includes(site.id)"
                    :aria-label="site.name"
                    :disabled="isLastVisible(site)"
                    @click="toggleSite(site.id)"
                  ><i></i></button>
                </div>
              </div>

              <div class="st-div"></div>
              <div class="st-head">
                <span>自定义主页</span>
                <button v-if="!customForm.open" type="button" class="st-link" @click="startAddCustomSite">＋ 添加</button>
              </div>
              <div>
                <div
                  v-for="site in customSites"
                  :key="site.id"
                  class="st-row custom"
                  :class="{ off: hiddenIds.includes(site.id), disabled: isLastVisible(site) }"
                >
                  <img v-if="site.iconUrl" :src="site.iconUrl" class="site-ic-img" alt="">
                  <span v-else class="site-ic" :style="{ color: site.color || '#64748b' }" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><g v-html="siteIconMarkup(site)"></g></svg>
                  </span>
                  <span class="st-row-copy">
                    <span class="st-row-name">{{ site.name }}</span>
                    <small class="st-row-host">{{ siteHost(site.url) }}</small>
                  </span>
                  <span class="st-acts">
                    <button type="button" class="st-act" title="编辑" :aria-label="`编辑 ${site.name}`" @click="startEditCustomSite(site)">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><g v-html="SITE_ICON_MARKUP.pen"></g></svg>
                    </button>
                    <button type="button" class="st-act danger" title="删除" :aria-label="`删除 ${site.name}`" @click="removeCustomSite(site)">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><g v-html="SITE_ICON_MARKUP.trash"></g></svg>
                    </button>
                  </span>
                  <button
                    type="button"
                    class="liq"
                    role="switch"
                    :aria-checked="!hiddenIds.includes(site.id)"
                    :aria-label="site.name"
                    :disabled="isLastVisible(site)"
                    @click="toggleSite(site.id)"
                  ><i></i></button>
                </div>
              </div>
              <p v-if="!customSites.length && !customForm.open" class="st-empty">还没有自定义主页</p>
              <form v-if="customForm.open" class="st-form" @submit.prevent="saveCustomSite">
                <input v-model="customForm.name" type="text" placeholder="名称（可选）" :disabled="customForm.saving" autocomplete="off">
                <input
                  ref="customUrlInput"
                  v-model="customForm.url"
                  type="text"
                  placeholder="https://example.com"
                  required
                  :disabled="customForm.saving"
                  autocomplete="off"
                >
                <p v-if="customForm.error" class="st-form-err">{{ customForm.error }}</p>
                <div class="st-form-acts">
                  <button type="button" class="ent-btn sm" :disabled="customForm.saving" @click="cancelCustomSite">取消</button>
                  <button type="submit" class="ent-btn sm primary" :disabled="customForm.saving">
                    {{ customForm.saving ? '读取图标…' : '保存' }}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <Transition name="ent-notice">
      <div v-if="limitNoticeVisible" class="ent-notice" role="status">
        <span class="notice-ic" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M5 9h10v6.5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9Z"/><path d="M15 10.5h1.6a2.2 2.2 0 0 1 0 4.4H15"/><path d="M8 6.2c.5-.7.5-1.4 0-2.2M11.5 6.2c.5-.7.5-1.4 0-2.2"/></svg>
        </span>
        <span class="notice-text">今天娱乐已经 {{ formatDuration(todayUsageSeconds) }}，起来活动一下吧。</span>
        <button type="button" class="ent-btn sm" @click="snoozeLimitNotice">再玩 15 分钟</button>
        <button type="button" class="ent-btn sm primary" @click="dismissLimitNotice">知道了</button>
      </div>
    </Transition>

    <!-- Webview Container -->
    <div class="webview-container">
      <webview
        v-for="site in mountedSites"
        :key="site.id"
        :ref="(el) => setWebviewRef(el, site.id)"
        :src="site.url"
        class="entertainment-webview"
        :class="{ active: currentSite === site.id }"
        :partition="`persist:${site.id}`"
        webpreferences="contextIsolation=true,nodeIntegration=false,nodeIntegrationInSubFrames=false,sandbox=true,webSecurity=true,allowRunningInsecureContent=false"
      ></webview>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted, reactive, watch } from 'vue'
import { useRoute } from 'vue-router'
import { formatDuration, pickWebviewsToKeep, shouldCountUsage, usageBarPercent } from '@utils/entertainment'

const builtinSites = [
  {
    id: 'xiaohongshu',
    name: '小红书',
    url: 'https://www.xiaohongshu.com',
    icon: 'fas fa-book-open',
    color: '#ff2442'
  },
  {
    id: 'bilibili',
    name: 'Bilibili',
    url: 'https://www.bilibili.com',
    icon: 'fas fa-tv',
    color: '#00a1d6'
  },
  {
    id: 'youtube',
    name: 'Youtube',
    url: 'https://www.youtube.com',
    icon: 'fab fa-youtube',
    color: '#ff0000'
  },
  {
    id: 'instagram',
    name: 'Instagram',
    url: 'https://www.instagram.com',
    icon: 'fab fa-instagram',
    color: '#e1306c'
  },
  {
    id: 'x',
    name: 'X',
    url: 'https://x.com',
    icon: 'fab fa-x-twitter',
    color: '#111827'
  },
  {
    id: 'douyin',
    name: '抖音',
    url: 'https://www.douyin.com/jingxuan',
    icon: 'fab fa-tiktok',
    color: '#fe2c55'
  }
]

const SITE_ICON_MARKUP = {
  xiaohongshu: '<path d="M12 6.5C10.2 5 7.9 4.4 4 4.6v12.5c3.9-.2 6.2.4 8 1.9 1.8-1.5 4.1-2.1 8-1.9V4.6c-3.9-.2-6.2.4-8 1.9Z"/><path d="M12 6.5V19"/>',
  bilibili: '<rect x="3.5" y="6.5" width="17" height="12" rx="2.6"/><path d="M8.5 3.8 12 7l3.5-3.2"/><path d="M9 11.5v2.5M15 11.5v2.5"/>',
  youtube: '<rect x="3" y="6" width="18" height="12.5" rx="3.2"/><path d="m10.2 9.6 4.6 2.65-4.6 2.65Z"/>',
  instagram: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r=".9" fill="currentColor" stroke="none"/>',
  x: '<path d="M5 5l14 14M19 5 5 19"/>',
  douyin: '<path d="M14 4v10.2a3.6 3.6 0 1 1-3-3.55"/><path d="M14 4c.5 2.6 2.2 4.2 4.8 4.4"/>',
  globe: '<circle cx="12" cy="12" r="8.2"/><path d="M3.8 12h16.4M12 3.8c2.4 2.4 3.6 5.2 3.6 8.2s-1.2 5.8-3.6 8.2c-2.4-2.4-3.6-5.2-3.6-8.2S9.6 6.2 12 3.8Z"/>',
  pen: '<path d="m4.5 15.5 9.8-9.8 3 3-9.8 9.8L4 20Z"/><path d="m12.8 7.2 3 3"/>',
  trash: '<path d="M5 7h14M10 7V4.8h4V7M7 7l.8 12.2h8.4L17 7"/><path d="M10 10.5v5M14 10.5v5"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
}
const siteIconMarkup = site => SITE_ICON_MARKUP[site?.id] || SITE_ICON_MARKUP.globe
const siteHost = url => {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return String(url || '') }
}

const HIDDEN_SITES_KEY = 'bongmaster:entertainment:hidden-sites'
const CUSTOM_SITES_KEY = 'bongmaster:entertainment:custom-sites'
const SITE_USAGE_KEY = 'bongmaster:entertainment-usage-sites'
const DAILY_LIMIT_KEY = 'bongmaster:entertainment:daily-limit'
const LIMIT_DISMISSED_KEY = 'bongmaster:entertainment:limit-dismissed'
const MAX_WARM_WEBVIEWS = 3
const IDLE_DESTROY_MS = 10 * 60 * 1000
const IDLE_AWAY_SECONDS = 300
const LIMIT_SNOOZE_MS = 15 * 60 * 1000

const normalizeHomeUrl = value => {
  const text = String(value || '').trim()
  if (!text) return ''
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(withScheme)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

const readCustomSites = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_SITES_KEY) || '[]')
    if (!Array.isArray(parsed)) return []
    const seen = new Set()
    return parsed.map(item => {
      const url = normalizeHomeUrl(item?.url)
      const id = typeof item?.id === 'string' ? item.id : ''
      if (!url || !id || seen.has(id)) return null
      seen.add(id)
      return {
        id,
        name: String(item.name || '').trim() || new URL(url).hostname,
        url,
        icon: 'fas fa-globe',
        iconUrl: typeof item.iconUrl === 'string' && item.iconUrl.startsWith('data:image/') ? item.iconUrl : '',
        color: '#64748b',
        custom: true
      }
    }).filter(Boolean)
  } catch {
    return []
  }
}

const customSites = ref(readCustomSites())
const sites = computed(() => [...builtinSites, ...customSites.value])

const readHiddenSites = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(HIDDEN_SITES_KEY) || '[]')
    if (!Array.isArray(parsed)) return []
    const known = new Set(sites.value.map(site => site.id))
    const hidden = parsed.filter(id => known.has(id))
    return hidden.length >= known.size ? [] : hidden
  } catch {
    return []
  }
}

const hiddenIds = ref(readHiddenSites())
const visibleSites = computed(() => sites.value.filter(site => !hiddenIds.value.includes(site.id)))
const settingsOpen = ref(false)
const currentSite = ref(visibleSites.value[0]?.id || 'xiaohongshu')
const webviewRefs = ref({})
const siteSwitcherRef = ref(null)
const siteTabRefs = ref({})
const siteGliderStyle = ref({})
const canGoBack = ref(false)
const canGoForward = ref(false)
const currentUrl = ref(visibleSites.value[0]?.url || '')
const isLoading = ref(false)
const todayUsageSeconds = ref(0)
const siteUsage = ref({})
const mountedSiteIds = ref([])
const recentSiteIds = ref([])
const siteLastActive = ref({})
const windowFocused = ref(true)
const systemIdleSeconds = ref(0)
const usageOpen = ref(false)
const dailyLimitMinutes = ref(45)
const limitNoticeVisible = ref(false)
const limitDismissedDate = ref('')
let limitSnoozeUntil = 0

const route = useRoute()

const activeSite = computed(() => sites.value.find(s => s.id === currentSite.value))
const isEntertainmentActive = computed(() => route.path === '/entertainment')
const mountedSites = computed(() => visibleSites.value.filter(site => mountedSiteIds.value.includes(site.id)))
const usageLimitPercent = computed(() => usageBarPercent(todayUsageSeconds.value, dailyLimitMinutes.value))
const siteUsageRows = computed(() => Object.entries(siteUsage.value)
  .map(([id, seconds]) => {
    const site = sites.value.find(item => item.id === id)
    return {
      id,
      name: site?.name || '已移除的主页',
      icon: site?.icon || 'fas fa-globe',
      iconUrl: site?.iconUrl || '',
      color: site?.color || 'var(--bm-text-muted)',
      seconds: Number(seconds) || 0
    }
  })
  .filter(row => row.seconds > 0)
  .sort((a, b) => b.seconds - a.seconds))
const weekUsage = computed(() => {
  // 依赖今天的秒数，保证计时变化时重新计算。
  const todaySeconds = todayUsageSeconds.value
  const days = []
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date()
    date.setDate(date.getDate() - offset)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    let seconds = 0
    if (offset === 0) seconds = todaySeconds
    else {
      try { seconds = Number(localStorage.getItem(`bongmaster:entertainment-usage:${key}`) || 0) || 0 } catch {}
    }
    days.push({
      key,
      label: '日一二三四五六'[date.getDay()],
      seconds,
      isToday: offset === 0
    })
  }
  const max = Math.max(60, ...days.map(day => day.seconds))
  return days.map(day => ({ ...day, percent: Math.max(day.seconds > 0 ? 6 : 0, Math.round((day.seconds / max) * 100)) }))
})
const USAGE_RING_CIRCUMFERENCE = 2 * Math.PI * 7
const usageRingOffset = computed(() => USAGE_RING_CIRCUMFERENCE * (1 - usageLimitPercent.value / 100))
const usageRingOver = computed(() => dailyLimitMinutes.value > 0 && usageLimitPercent.value >= 100)
const siteUsageMax = computed(() => Math.max(1, ...siteUsageRows.value.map(row => row.seconds)))
const siteUsageTotal = computed(() => formatDuration(siteUsageRows.value.reduce((sum, row) => sum + row.seconds, 0)))
const weekUsageTotal = computed(() => formatDuration(weekUsage.value.reduce((sum, day) => sum + day.seconds, 0)))

const toggleUsagePanel = () => {
  usageOpen.value = !usageOpen.value
  if (usageOpen.value) {
    settingsOpen.value = false
    limitSegReady.value = false
    scheduleSiteGliderUpdate()
    nextTick(() => {
      window.requestAnimationFrame(() => {
        updateLimitGlider()
        window.requestAnimationFrame(() => { limitSegReady.value = true })
      })
    })
  }
}

const toggleSettings = () => {
  settingsOpen.value = !settingsOpen.value
  if (settingsOpen.value) usageOpen.value = false
}

let usageTicker = null
let idleTicker = null
let sweepTicker = null

const setWebviewRef = (el, siteId) => {
  if (el) webviewRefs.value[siteId] = el
  else delete webviewRefs.value[siteId]
}

const setSiteTabRef = (el, siteId) => {
  if (el) siteTabRefs.value[siteId] = el
  else delete siteTabRefs.value[siteId]
}

const limitSegRef = ref(null)
const limitTabRefs = ref({})
const limitGliderStyle = ref({})
const limitSegReady = ref(false)
const setLimitTabRef = (el, value) => {
  if (el) limitTabRefs.value[value] = el
  else delete limitTabRefs.value[value]
}

const updateSiteGlider = () => {
  const switcher = siteSwitcherRef.value
  const activeTab = siteTabRefs.value[currentSite.value]
  if (!switcher || !activeTab) return

  const switcherRect = switcher.getBoundingClientRect()
  const activeRect = activeTab.getBoundingClientRect()
  siteGliderStyle.value = {
    width: `${activeRect.width}px`,
    transform: `translateX(${activeRect.left - switcherRect.left}px)`
  }
}

const updateLimitGlider = () => {
  const track = limitSegRef.value
  const activeTab = limitTabRefs.value[dailyLimitMinutes.value]
  if (!track || !activeTab) return
  const trackRect = track.getBoundingClientRect()
  const activeRect = activeTab.getBoundingClientRect()
  if (!trackRect.width || !activeRect.width) return
  limitGliderStyle.value = {
    width: `${activeRect.width}px`,
    transform: `translateX(${activeRect.left - trackRect.left}px)`
  }
}

const scheduleSiteGliderUpdate = () => {
  nextTick(() => {
    window.requestAnimationFrame(() => {
      updateSiteGlider()
      updateLimitGlider()
    })
  })
}

const getActiveWebview = () => webviewRefs.value[currentSite.value]

const applyWebviewMute = () => {
  Object.entries(webviewRefs.value).forEach(([siteId, webview]) => {
    try {
      webview?.setAudioMuted?.(siteId !== currentSite.value)
    } catch {}
  })
}

const trimMountedSites = () => {
  const keep = pickWebviewsToKeep({
    mounted: mountedSiteIds.value,
    recent: recentSiteIds.value,
    current: currentSite.value,
    max: MAX_WARM_WEBVIEWS
  })
  if (keep.length !== mountedSiteIds.value.length) {
    mountedSiteIds.value = keep
    recentSiteIds.value = recentSiteIds.value.filter(id => keep.includes(id))
  }
}

const ensureSiteMounted = (siteId) => {
  if (!visibleSites.value.some(site => site.id === siteId)) return
  if (!mountedSiteIds.value.includes(siteId)) {
    mountedSiteIds.value = [...mountedSiteIds.value, siteId]
  }
  recentSiteIds.value = [siteId, ...recentSiteIds.value.filter(id => id !== siteId)]
  siteLastActive.value = { ...siteLastActive.value, [siteId]: Date.now() }
  trimMountedSites()
  nextTick(() => {
    bindAllMounted()
    applyWebviewMute()
  })
}

const removeMountedSite = (siteId) => {
  mountedSiteIds.value = mountedSiteIds.value.filter(id => id !== siteId)
  recentSiteIds.value = recentSiteIds.value.filter(id => id !== siteId)
}

const sweepIdleWebviews = () => {
  const now = Date.now()
  const idleIds = mountedSiteIds.value.filter(id => (
    id !== currentSite.value
    && now - Number(siteLastActive.value[id] || 0) > IDLE_DESTROY_MS
  ))
  if (!idleIds.length) return
  mountedSiteIds.value = mountedSiteIds.value.filter(id => !idleIds.includes(id))
  recentSiteIds.value = recentSiteIds.value.filter(id => !idleIds.includes(id))
}

const switchSite = (siteId) => {
  if (!visibleSites.value.some(site => site.id === siteId)) return
  currentSite.value = siteId
  ensureSiteMounted(siteId)
  scheduleSiteGliderUpdate()
  const site = sites.value.find(s => s.id === siteId)
  if (site) currentUrl.value = site.url
  const webview = webviewRefs.value[siteId]
  const webviewUrl = webview?.getURL?.()
  if (webviewUrl && webviewUrl !== 'about:blank') currentUrl.value = webviewUrl
  applyWebviewMute()
  setTimeout(updateNavigationState, 100)
}

const isLastVisible = site => (
  visibleSites.value.length <= 1 && !hiddenIds.value.includes(site.id)
)

const toggleSite = (siteId) => {
  if (!sites.value.some(site => site.id === siteId)) return
  const next = new Set(hiddenIds.value)
  if (next.has(siteId)) {
    next.delete(siteId)
  } else {
    if (visibleSites.value.length <= 1) return
    next.add(siteId)
  }
  hiddenIds.value = [...next]
  try {
    localStorage.setItem(HIDDEN_SITES_KEY, JSON.stringify(hiddenIds.value))
  } catch {}
  if (next.has(siteId)) removeMountedSite(siteId)
  if (!visibleSites.value.some(site => site.id === currentSite.value)) {
    const fallback = visibleSites.value[0]
    if (fallback) switchSite(fallback.id)
  }
  scheduleSiteGliderUpdate()
}

const showAllSites = () => {
  hiddenIds.value = []
  try {
    localStorage.removeItem(HIDDEN_SITES_KEY)
  } catch {}
  scheduleSiteGliderUpdate()
}

const customForm = reactive({ open: false, id: null, name: '', url: '', saving: false, error: '' })
const customUrlInput = ref(null)

const persistCustomSites = () => {
  try {
    localStorage.setItem(CUSTOM_SITES_KEY, JSON.stringify(
      customSites.value.map(({ id, name, url, iconUrl }) => ({ id, name, url, iconUrl }))
    ))
    return true
  } catch {
    return false
  }
}

const focusCustomUrl = () => {
  nextTick(() => customUrlInput.value?.focus())
}

const startAddCustomSite = () => {
  Object.assign(customForm, { open: true, id: null, name: '', url: '', saving: false, error: '' })
  focusCustomUrl()
}

const startEditCustomSite = site => {
  Object.assign(customForm, { open: true, id: site.id, name: site.name, url: site.url, saving: false, error: '' })
  focusCustomUrl()
}

const cancelCustomSite = () => {
  Object.assign(customForm, { open: false, id: null, name: '', url: '', saving: false, error: '' })
}

const saveCustomSite = async () => {
  if (customForm.saving) return
  const url = normalizeHomeUrl(customForm.url)
  if (!url) {
    customForm.error = '请输入有效的 http/https 地址'
    return
  }
  customForm.saving = true
  customForm.error = ''
  try {
    const existing = customForm.id
      ? customSites.value.find(site => site.id === customForm.id)
      : null
    let iconUrl = existing && existing.url === url ? existing.iconUrl : ''
    if (!iconUrl) {
      try {
        const result = await window.electronAPI.fetchFavicon(url)
        if (result?.success && result.iconUrl) iconUrl = result.iconUrl
      } catch {}
    }
    const name = customForm.name.trim() || new URL(url).hostname
    if (existing) {
      existing.name = name
      existing.url = url
      existing.iconUrl = iconUrl
      customSites.value = [...customSites.value]
    } else {
      customSites.value = [...customSites.value, {
        id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        url,
        icon: 'fas fa-globe',
        iconUrl,
        color: '#64748b',
        custom: true
      }]
    }
    if (!persistCustomSites()) {
      customForm.error = '保存失败：本地存储空间不足'
      return
    }
    const savedId = existing?.id || customSites.value.at(-1).id
    cancelCustomSite()
    await nextTick()
    if (currentSite.value === savedId || !existing) switchSite(savedId)
    scheduleSiteGliderUpdate()
  } catch (err) {
    customForm.error = err.message || '保存失败'
  } finally {
    customForm.saving = false
  }
}

const removeCustomSite = site => {
  if (!window.confirm(`删除自定义主页“${site.name}”？`)) return
  customSites.value = customSites.value.filter(item => item.id !== site.id)
  persistCustomSites()
  if (hiddenIds.value.includes(site.id)) {
    hiddenIds.value = hiddenIds.value.filter(id => id !== site.id)
    try {
      localStorage.setItem(HIDDEN_SITES_KEY, JSON.stringify(hiddenIds.value))
    } catch {}
  }
  removeMountedSite(site.id)
  if (customForm.id === site.id) cancelCustomSite()
  if (currentSite.value === site.id) {
    const fallback = visibleSites.value[0]
    if (fallback) switchSite(fallback.id)
  }
  scheduleSiteGliderUpdate()
}

const onGlobalPointerDown = event => {
  if (settingsOpen.value && !event.target?.closest?.('.site-settings-wrap')) settingsOpen.value = false
  if (usageOpen.value && !event.target?.closest?.('.usage-wrap')) usageOpen.value = false
}

const onSettingsKeydown = event => {
  if (event.key !== 'Escape') return
  settingsOpen.value = false
  usageOpen.value = false
}

const goBack = () => {
  const webview = getActiveWebview()
  if (webview) webview.goBack()
}

const goForward = () => {
  const webview = getActiveWebview()
  if (webview) webview.goForward()
}

const reload = () => {
  const webview = getActiveWebview()
  if (webview) webview.reload()
}

const goHome = () => {
  const webview = getActiveWebview()
  const site = activeSite.value
  if (webview && site) {
    webview.loadURL(site.url)
    currentUrl.value = site.url
  }
}

const updateNavigationState = () => {
  const webview = getActiveWebview()
  if (webview) {
    try {
      canGoBack.value = webview.canGoBack()
      canGoForward.value = webview.canGoForward()
      isLoading.value = Boolean(webview.isLoading?.())
    } catch {}
  }
}

const updateCurrentUrl = (url) => {
  if (url && url !== 'about:blank') {
    currentUrl.value = url
  }
  updateNavigationState()
}

const shouldOpenInsideWebview = (url) => {
  if (!url || url === 'about:blank') return false
  try {
    const parsed = new URL(url)
    return ['http:', 'https:'].includes(parsed.protocol)
  } catch {
    return false
  }
}

const openInsideWebview = (webview, url) => {
  if (!webview || !shouldOpenInsideWebview(url)) return
  webview.loadURL(url)
  updateCurrentUrl(url)
}

const injectPopupInterceptor = (webview) => {
  if (!webview) return

  webview.executeJavaScript(`
    (() => {
      if (window.__bongMasterPopupInterceptorInstalled) return;
      window.__bongMasterPopupInterceptorInstalled = true;

      const shouldHandle = (url) => {
        if (!url) return false;
        try {
          const parsed = new URL(url, window.location.href);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      };

      const navigateHere = (url) => {
        if (!shouldHandle(url)) return null;
        window.location.href = new URL(url, window.location.href).href;
        return null;
      };

      const originalOpen = window.open;
      window.open = function(url, target, features) {
        if (url && shouldHandle(url)) {
          return navigateHere(url);
        }
        return originalOpen.call(window, url, target, features);
      };

      document.addEventListener('click', (event) => {
        const link = event.target?.closest?.('a[href]');
        if (!link) return;
        const target = link.getAttribute('target');
        const href = link.href;
        if (target && target !== '_self' && shouldHandle(href)) {
          event.preventDefault();
          event.stopPropagation();
          navigateHere(href);
        }
      }, true);

      document.addEventListener('auxclick', (event) => {
        const link = event.target?.closest?.('a[href]');
        if (!link || event.button !== 1 || !shouldHandle(link.href)) return;
        event.preventDefault();
        event.stopPropagation();
        navigateHere(link.href);
      }, true);
    })();
  `).catch(() => {})
}

const bindWebviewEvents = (siteId) => {
  const webview = webviewRefs.value[siteId]
  if (!webview || webview._eventsBound) return
  webview.addEventListener('dom-ready', () => {
    injectPopupInterceptor(webview)
    applyWebviewMute()
  })
  webview.addEventListener('did-navigate', (e) => {
    if (currentSite.value === siteId) updateCurrentUrl(e.url)
  })
  webview.addEventListener('did-navigate-in-page', (e) => {
    if (currentSite.value === siteId) updateCurrentUrl(e.url)
  })
  webview.addEventListener('did-start-loading', () => {
    if (currentSite.value === siteId) isLoading.value = true
  })
  webview.addEventListener('did-stop-loading', () => {
    if (currentSite.value === siteId) {
      isLoading.value = false
      updateNavigationState()
    }
  })
  webview.addEventListener('did-finish-load', () => {
    injectPopupInterceptor(webview)
    if (currentSite.value === siteId) updateNavigationState()
    applyWebviewMute()
  })
  webview.addEventListener('new-window', (e) => {
    e.preventDefault()
    openInsideWebview(webview, e.url)
  })
  webview.addEventListener('will-navigate', (e) => {
    if (!shouldOpenInsideWebview(e.url)) {
      e.preventDefault()
      return
    }
    if (currentSite.value === siteId) updateCurrentUrl(e.url)
  })
  webview._eventsBound = true
}

const bindAllMounted = () => {
  mountedSiteIds.value.forEach(siteId => bindWebviewEvents(siteId))
  applyWebviewMute()
}

const getDateKey = () => {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const getUsageStorageKey = () => `bongmaster:entertainment-usage:${getDateKey()}`
const getSiteUsageStorageKey = () => `${SITE_USAGE_KEY}:${getDateKey()}`
const getLimitDismissedKey = () => `${LIMIT_DISMISSED_KEY}:${getDateKey()}`

let usageDateKey = ''

const readDailyLimit = () => {
  try {
    const raw = localStorage.getItem(DAILY_LIMIT_KEY)
    if (raw === null || raw === '') return 45
    const value = Number(raw)
    if ([0, 30, 45, 60, 90, 120].includes(value)) return value
  } catch {}
  return 45
}

const loadSiteUsage = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(getSiteUsageStorageKey()) || '{}')
    if (!parsed || typeof parsed !== 'object') return {}
    return Object.fromEntries(Object.entries(parsed)
      .map(([id, seconds]) => [id, Math.max(0, Math.min(86400, Number(seconds) || 0))])
      .filter(([, seconds]) => seconds > 0))
  } catch {
    return {}
  }
}

const saveSiteUsage = () => {
  if (usageDateKey !== getDateKey()) return
  try {
    localStorage.setItem(getSiteUsageStorageKey(), JSON.stringify(siteUsage.value))
  } catch {}
}

const loadTodayUsage = () => {
  usageDateKey = getDateKey()
  dailyLimitMinutes.value = readDailyLimit()
  try {
    const parsed = Number(localStorage.getItem(getUsageStorageKey()) || 0)
    todayUsageSeconds.value = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 86400) : 0
  } catch {
    todayUsageSeconds.value = 0
  }
  siteUsage.value = loadSiteUsage()
  try {
    limitDismissedDate.value = localStorage.getItem(getLimitDismissedKey()) || ''
  } catch {
    limitDismissedDate.value = ''
  }
}

const saveTodayUsage = () => {
  if (usageDateKey !== getDateKey()) return
  try {
    localStorage.setItem(getUsageStorageKey(), String(todayUsageSeconds.value))
  } catch {}
  saveSiteUsage()
}

const maybeShowLimitNotice = () => {
  const limit = Number(dailyLimitMinutes.value) || 0
  if (limit <= 0 || todayUsageSeconds.value < limit * 60) {
    limitNoticeVisible.value = false
    return
  }
  if (limitDismissedDate.value === getDateKey()) return
  if (Date.now() < limitSnoozeUntil) return
  limitNoticeVisible.value = true
}

const dismissLimitNotice = () => {
  limitNoticeVisible.value = false
  limitDismissedDate.value = getDateKey()
  try {
    localStorage.setItem(getLimitDismissedKey(), getDateKey())
  } catch {}
}

const snoozeLimitNotice = () => {
  limitNoticeVisible.value = false
  limitSnoozeUntil = Date.now() + LIMIT_SNOOZE_MS
}

const onWindowFocus = () => {
  windowFocused.value = true
}

const onWindowBlur = () => {
  windowFocused.value = false
  saveTodayUsage()
}

const refreshSystemIdle = async () => {
  try {
    const value = await window.electronAPI?.getSystemIdleSeconds?.()
    systemIdleSeconds.value = Number.isFinite(value) ? Math.max(0, value) : 0
  } catch {
    systemIdleSeconds.value = 0
  }
}

const activeWebviewAudible = () => {
  try {
    return Boolean(getActiveWebview()?.isCurrentlyAudible?.())
  } catch {
    return false
  }
}

const tickUsage = () => {
  const dateKey = getDateKey()
  if (dateKey !== usageDateKey) {
    usageDateKey = dateKey
    todayUsageSeconds.value = 0
    siteUsage.value = {}
    limitDismissedDate.value = ''
    limitNoticeVisible.value = false
  }
  const shouldCount = shouldCountUsage({
    pageActive: isEntertainmentActive.value,
    hidden: document.hidden,
    focused: windowFocused.value,
    idleSeconds: systemIdleSeconds.value,
    audible: activeWebviewAudible(),
    idleAwaySeconds: IDLE_AWAY_SECONDS
  })
  if (!shouldCount) return
  todayUsageSeconds.value += 1
  const siteId = currentSite.value
  if (siteId) {
    siteUsage.value = { ...siteUsage.value, [siteId]: (siteUsage.value[siteId] || 0) + 1 }
  }
  if (todayUsageSeconds.value % 5 === 0) saveTodayUsage()
  maybeShowLimitNotice()
}

watch(dailyLimitMinutes, value => {
  try {
    localStorage.setItem(DAILY_LIMIT_KEY, String(value))
  } catch {}
  if (Number(value) <= 0) limitNoticeVisible.value = false
  else maybeShowLimitNotice()
  nextTick(() => window.requestAnimationFrame(updateLimitGlider))
})

const handleVisibilityChange = () => {
  if (document.hidden) saveTodayUsage()
}

watch(visibleSites, list => {
  const ids = new Set(list.map(site => site.id))
  mountedSiteIds.value = mountedSiteIds.value.filter(id => ids.has(id))
  recentSiteIds.value = recentSiteIds.value.filter(id => ids.has(id))
  if (!ids.has(currentSite.value) && list.length) switchSite(list[0].id)
  scheduleSiteGliderUpdate()
  nextTick(bindAllMounted)
})

watch(mountedSiteIds, () => {
  nextTick(() => {
    bindAllMounted()
    applyWebviewMute()
  })
}, { flush: 'post' })

onMounted(() => {
  scheduleSiteGliderUpdate()
  windowFocused.value = document.hasFocus()
  loadTodayUsage()
  maybeShowLimitNotice()
  ensureSiteMounted(currentSite.value)
  refreshSystemIdle()
  window.addEventListener('resize', scheduleSiteGliderUpdate)
  window.addEventListener('focus', onWindowFocus)
  window.addEventListener('blur', onWindowBlur)
  document.addEventListener('pointerdown', onGlobalPointerDown)
  document.addEventListener('keydown', onSettingsKeydown)
  usageTicker = window.setInterval(tickUsage, 1000)
  idleTicker = window.setInterval(refreshSystemIdle, 5000)
  sweepTicker = window.setInterval(sweepIdleWebviews, 60000)
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onUnmounted(() => {
  window.removeEventListener('resize', scheduleSiteGliderUpdate)
  window.removeEventListener('focus', onWindowFocus)
  window.removeEventListener('blur', onWindowBlur)
  document.removeEventListener('pointerdown', onGlobalPointerDown)
  document.removeEventListener('keydown', onSettingsKeydown)
  if (usageTicker) window.clearInterval(usageTicker)
  if (idleTicker) window.clearInterval(idleTicker)
  if (sweepTicker) window.clearInterval(sweepTicker)
  saveTodayUsage()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  Object.values(webviewRefs.value).forEach(webview => {
    if (webview) webview._eventsBound = false
  })
})
</script>

<style scoped>
@font-face {
  font-family: 'Inter';
  src: url('../assets/inter-latin.woff2') format('woff2');
  font-weight: 300 700;
  font-style: normal;
  font-display: swap;
}

.entertainment-view {
  position: relative;
  height: calc(100vh - var(--bm-navbar-height));
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 0;
  overflow: hidden;
  background: #fff;
}

.ent-page {
  --font-ui: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif;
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
  --ember-soft: #fbeee8;
  --gold: #8a6a25;
  --signal: #2231dd;
  --r-card: 15px;
  --r-pill: 999px;
  --ease-settle: cubic-bezier(.22, 1, .36, 1);
  --ease-spring: cubic-bezier(.34, 1.56, .64, 1);
  background: #fff;
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: 13px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
}
.entertainment-view *,
.entertainment-view *::before,
.entertainment-view *::after { box-sizing: border-box; }
.entertainment-view button,
.entertainment-view input,
.entertainment-view select { font: inherit; color: inherit; }
.entertainment-view button { cursor: pointer; }
.entertainment-view [hidden] { display: none !important; }
.entertainment-view :focus-visible { outline: 2px solid var(--signal); outline-offset: 2px; }
.entertainment-view ::selection { background: rgba(34, 49, 221, 0.12); }

/* ── 工具条：白底居中，一条灰线与内容分隔 ── */
.ent-remote {
  position: relative;
  z-index: 10;
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 9px 16px;
  background: #fff;
  border-bottom: 1px solid var(--edge);
}

/* 平台切换：胶囊轨道 + 白色滑动 thumb */
.ent-seg {
  position: relative;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--r-pill);
  background: var(--surface);
  flex: none;
  max-width: 58vw;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.ent-seg::-webkit-scrollbar { display: none; }
.ent-seg-thumb {
  position: absolute;
  top: 2px; bottom: 2px; left: 0;
  z-index: 0;
  border-radius: var(--r-pill);
  background: #fff;
  box-shadow: 0 1px 2px rgba(23, 24, 26, 0.10), 0 0 0 1px rgba(23, 24, 26, 0.04);
  pointer-events: none;
  transition: transform .32s var(--ease-settle), width .32s var(--ease-settle);
}
.ent-seg-btn {
  position: relative;
  z-index: 1;
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--r-pill);
  background: none;
  color: var(--ink-3);
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  transition: color .15s;
}
.ent-seg-btn:hover { color: var(--ink); }
.ent-seg-btn.on { color: var(--ink); }
.ent-seg-btn:active { transform: scale(.96); }

/* 站点图标 */
.site-ic { display: inline-flex; width: 14px; height: 14px; flex: none; }
.site-ic svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.site-ic-img { width: 14px; height: 14px; flex: none; border-radius: 3px; object-fit: contain; }

.ent-seg-btn .site-ic,
.ent-seg-btn .site-ic-img {
  width: 14px; height: 14px;
  filter: grayscale(1);
  opacity: 0.5;
  transition: filter .22s ease, opacity .22s ease, transform .3s var(--ease-spring);
}
.ent-seg-btn:hover .site-ic,
.ent-seg-btn:hover .site-ic-img { opacity: 0.72; }
.ent-seg-btn.on .site-ic,
.ent-seg-btn.on .site-ic-img { filter: none; opacity: 1; transform: scale(1.12); }

.ent-seg.sm { max-width: none; overflow: visible; }
.ent-seg.sm .ent-seg-thumb { transition: none; }
.ent-seg.sm.ready .ent-seg-thumb { transition: transform .32s var(--ease-settle), width .32s var(--ease-settle); }
.ent-seg.sm .ent-seg-btn { height: 22px; padding: 0 7px; font-size: 10px; }

/* 浏览控制 */
.ent-navgrp {
  flex: none;
  display: flex;
  align-items: center;
  gap: 1px;
  padding: 2px;
  border-radius: var(--r-pill);
  background: var(--surface);
}
.ent-ctl {
  width: 26px; height: 26px;
  display: grid; place-items: center;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-3);
  transition: background .15s, color .15s, box-shadow .15s, transform .2s var(--ease-spring);
}
.ent-ctl:hover:not(:disabled) { background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(23, 24, 26, 0.08); }
.ent-ctl:active:not(:disabled) { transform: scale(.9); }
.ent-ctl:disabled { opacity: 0.3; cursor: default; }
.ent-ctl svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.ent-ctl svg.is-spinning { animation: entSpin .75s linear infinite; }

.ent-anchor { position: relative; flex: none; display: flex; }

/* 今日休闲 pill + mini 进度环 */
.ent-usage-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px 0 8px;
  border: 1px solid var(--edge);
  border-radius: var(--r-pill);
  background: #fff;
  color: var(--ink-2);
  transition: background .15s, border-color .15s, transform .2s var(--ease-spring);
}
.ent-usage-pill:hover { background: var(--surface); border-color: var(--edge-strong); }
.ent-usage-pill:active { transform: scale(.96); }
.ent-usage-pill.active { background: var(--surface); border-color: var(--edge-strong); }
.up-ring { width: 17px; height: 17px; flex: none; transform: rotate(-90deg); }
.up-ring circle { fill: none; stroke-width: 2.6; }
.up-ring .up-ring-track { stroke: var(--surface-3); }
.up-ring .up-ring-fill { stroke: var(--ink); stroke-linecap: round; transition: stroke-dashoffset .45s var(--ease-settle), stroke .2s; }
.up-ring.over .up-ring-fill { stroke: var(--ember); }
.ent-usage-pill .usage-label { font-size: 10.5px; color: var(--ink-4); }
.ent-usage-pill strong { font-size: 11.5px; font-weight: 500; color: var(--ink); font-variant-numeric: tabular-nums; }

.ent-gear {
  width: 32px; height: 32px;
  display: grid; place-items: center;
  border: 1px solid var(--edge);
  border-radius: 50%;
  background: #fff;
  color: var(--ink-3);
  transition: background .15s, color .15s, border-color .15s, transform .24s var(--ease-spring);
}
.ent-gear:hover { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.ent-gear:active { transform: rotate(-14deg) scale(.94); }
.ent-gear.active { background: var(--ink); border-color: var(--ink); color: #fff; }
.ent-gear svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

/* 弹层 */
.ent-pop {
  position: absolute;
  top: calc(100% + 9px);
  right: 0;
  z-index: 60;
  transform-origin: top right;
}
.ent-pop-enter-active, .ent-pop-leave-active { transition: opacity .18s ease, transform .24s var(--ease-settle); }
.ent-pop-enter-from, .ent-pop-leave-to { opacity: 0; transform: translateY(6px) scale(.96); }
.ent-pop-card {
  background: #fff;
  border: 1px solid var(--edge);
  border-radius: var(--r-card);
  box-shadow: 0 16px 38px -14px rgba(23, 24, 26, 0.24), 0 2px 6px rgba(23, 24, 26, 0.05);
}
.ent-usage-panel { width: 312px; }
.up-card { padding: 12px 13px 11px; }

.up-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 0 1px; }
.up-eyebrow { display: flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--ink-4); }
.up-value { margin-top: 3px; font-size: 21px; font-weight: 500; letter-spacing: -0.03em; line-height: 1.1; color: var(--ink); font-variant-numeric: tabular-nums; }
.up-badge {
  display: inline-flex; align-items: center;
  height: 20px; padding: 0 8px;
  border-radius: var(--r-pill);
  background: var(--surface-2);
  color: var(--ink-3);
  font-size: 10px; font-weight: 500;
  font-variant-numeric: tabular-nums;
  transition: background .2s, color .2s;
}
.up-badge.over { background: var(--ember-soft); color: var(--ember); }

.up-meter { margin-top: 9px; height: 5px; border-radius: var(--r-pill); background: var(--surface-2); overflow: hidden; }
.up-meter span { display: block; height: 100%; border-radius: var(--r-pill); background: var(--ink); transition: width .45s var(--ease-settle), background .2s; }
.up-meter span.over { background: var(--ember); }

.up-limit { margin-top: 11px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.up-limit-label { font-size: 10.5px; color: var(--ink-3); padding-left: 2px; }

.up-sec { margin-top: 11px; padding-top: 10px; border-top: 1px solid var(--line-soft); }
.up-sec-head { display: flex; align-items: baseline; justify-content: space-between; padding: 0 3px 6px; font-size: 10.5px; color: var(--ink-4); }
.up-sec-head small { font-size: 9.5px; color: var(--ink-5); font-variant-numeric: tabular-nums; }

.up-sites { display: flex; flex-direction: column; gap: 1px; }
.up-site {
  display: grid;
  grid-template-columns: 14px 58px minmax(0, 1fr) 32px;
  align-items: center;
  gap: 7px;
  height: 25px;
  padding: 0 4px;
  border-radius: 8px;
  transition: background .15s;
  animation: entRowIn .34s var(--ease-settle) both;
  animation-delay: calc(var(--i) * 26ms + 40ms);
}
.up-site:hover { background: var(--surface); }
.up-site .site-ic { width: 13px; height: 13px; filter: saturate(.85); }
.up-site .site-ic-img { width: 13px; height: 13px; }
.up-site-name { font-size: 11.5px; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.up-site-bar { height: 3px; border-radius: var(--r-pill); background: var(--surface-2); overflow: hidden; }
.up-site-bar span { display: block; height: 100%; border-radius: var(--r-pill); background: color-mix(in srgb, var(--ink) 50%, transparent); transform-origin: left center; animation: entBarGrow .55s var(--ease-settle) both; animation-delay: calc(var(--i) * 36ms + 100ms); }
.up-site:first-child .up-site-bar span { background: var(--ink); }
.up-site-time { text-align: right; font-size: 10.5px; color: var(--ink-3); font-variant-numeric: tabular-nums; }
.up-empty { margin: 0; padding: 0 4px 2px; color: var(--ink-5); font-size: 11px; }

.up-week { display: flex; align-items: flex-end; gap: 5px; padding: 8px 2px 0; }
.wk-col { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 5px; }
.wk-track { position: relative; width: 100%; height: 44px; display: flex; align-items: flex-end; border-radius: 7px; transition: background .15s; }
.wk-col:hover .wk-track { background: var(--surface); }
.wk-bar {
  width: 100%; max-width: 18px; margin: 0 auto;
  height: var(--h, 0%);
  border-radius: 5px 5px 2px 2px;
  background: #e5e5e3;
  transform-origin: bottom center;
  animation: entWkGrow .55s var(--ease-settle) both;
  animation-delay: calc(var(--i) * 32ms + 70ms);
  transition: background .15s;
}
.wk-col.today .wk-bar { background: var(--ink); }
.wk-col:hover .wk-bar { background: #d4d3cf; }
.wk-col.today:hover .wk-bar { background: var(--ink); }
.wk-tip {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 4px);
  transform: translate(-50%, 3px) scale(.92);
  padding: 2px 6px;
  border-radius: var(--r-pill);
  background: var(--ink);
  color: #fff;
  font-size: 9.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity .15s ease, transform .22s var(--ease-spring);
  z-index: 2;
}
.wk-col:hover .wk-tip { opacity: 1; transform: translate(-50%, 0) scale(1); }
.wk-day { font-size: 9.5px; color: var(--ink-5); line-height: 1; }
.wk-col.today .wk-day { color: var(--ink); font-weight: 500; }

/* 平台管理弹层 */
.ent-settings { width: 276px; }
.st-card { padding: 8px 7px 7px; }
.st-head { display: flex; align-items: center; justify-content: space-between; padding: 2px 6px 5px; color: var(--ink-5); font-size: 10px; letter-spacing: .02em; }
.st-link { padding: 2px 4px; margin: -2px -4px; border: 0; border-radius: 6px; background: none; color: var(--ink-4); font-size: 10px; font-weight: 500; transition: color .15s; }
.st-link:hover { color: var(--ink); }
.st-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 29px;
  padding: 0 6px;
  border-radius: 9px;
  color: var(--ink-2);
  font-size: 11.5px;
  transition: background .15s;
  animation: entRowIn .28s var(--ease-settle) both;
}
.st-row:hover { background: var(--surface); }
.st-row .site-ic { width: 14px; height: 14px; filter: saturate(.9); transition: filter .2s, opacity .2s; }
.st-row .site-ic-img { width: 14px; height: 14px; transition: filter .2s, opacity .2s; }
.st-row-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.st-row.off .site-ic,
.st-row.off .site-ic-img { filter: grayscale(1); opacity: .45; }
.st-row.off .st-row-name { color: var(--ink-5); }
.st-row.disabled { opacity: .5; }
.st-row.disabled:hover { background: none; }
.st-row-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0; line-height: 1.25; }
.st-row-copy .st-row-name { flex: none; }
.st-row-host { font-size: 9.5px; color: var(--ink-5); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.st-row.custom { padding-right: 2px; }
.st-acts { display: flex; align-items: center; gap: 1px; opacity: 0; transform: translateX(2px); transition: opacity .15s, transform .2s var(--ease-spring); }
.st-row:hover .st-acts, .st-row:focus-within .st-acts { opacity: 1; transform: none; }
.st-act { width: 21px; height: 21px; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; color: var(--ink-4); transition: background .15s, color .15s, transform .18s var(--ease-spring); }
.st-act svg { width: 11px; height: 11px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.st-act:hover { background: var(--surface-2); color: var(--ink); }
.st-act:active { transform: scale(.88); }
.st-act.danger:hover { color: var(--ember); background: var(--ember-soft); }
.st-div { height: 1px; margin: 6px 4px; background: var(--line-soft); }
.st-empty { margin: 2px 6px 4px; color: var(--ink-5); font-size: 11px; }

.st-form {
  display: grid;
  gap: 6px;
  margin: 4px 3px 2px;
  padding: 8px;
  border-radius: 12px;
  background: var(--surface);
  animation: entRowIn .25s var(--ease-settle) both;
}
.st-form input {
  width: 100%; height: 30px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: #fff;
  color: var(--ink);
  font-size: 11px;
  outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.st-form input::placeholder { color: var(--ink-5); }
.st-form input:focus { border-color: var(--ink); box-shadow: 0 0 0 3px rgba(23, 24, 26, 0.07); }
.st-form input:disabled { opacity: .6; }
.st-form-err { margin: 0 1px; color: var(--ember); font-size: 10px; line-height: 1.35; }
.st-form-acts { display: flex; justify-content: flex-end; gap: 5px; padding-top: 1px; }

.ent-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  height: 25px; padding: 0 10px;
  border: 1px solid var(--edge);
  border-radius: var(--r-pill);
  background: #fff;
  color: var(--ink-2);
  font-size: 10.5px; font-weight: 500;
  white-space: nowrap;
  transition: background .15s, border-color .15s, color .15s, transform .2s var(--ease-spring);
}
.ent-btn:hover:not(:disabled) { background: var(--surface); border-color: var(--edge-strong); color: var(--ink); }
.ent-btn:active:not(:disabled) { transform: scale(.94); }
.ent-btn:disabled { opacity: .55; cursor: default; }
.ent-btn.primary { background: var(--ink); border-color: var(--ink); color: #fff; }
.ent-btn.primary:hover:not(:disabled) { background: #2e2f33; border-color: #2e2f33; color: #fff; }
.ent-btn.sm { height: 24px; padding: 0 9px; font-size: 10px; }

/* liquid toggle */
.liq {
  position: relative;
  width: 26px; height: 15px;
  flex: none;
  border: 0;
  border-radius: var(--r-pill);
  background: var(--surface-3);
  padding: 0;
  transition: background .22s var(--ease-settle), transform .18s var(--ease-spring);
}
.liq i {
  position: absolute;
  top: 2px; left: 2px;
  width: 11px; height: 11px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(23, 24, 26, 0.22);
  transition: transform .26s var(--ease-spring), width .16s ease;
}
.liq[aria-checked="true"] { background: var(--ink); }
.liq[aria-checked="true"] i { transform: translateX(11px); }
.liq:active:not(:disabled) { transform: scale(.94); }
.liq:active:not(:disabled) i { width: 13px; }
.liq:active[aria-checked="true"]:not(:disabled) i { transform: translateX(9px); }
.liq:disabled { cursor: not-allowed; }

/* 超限提示：Bencho toast 胶囊 */
.ent-notice {
  position: absolute;
  left: 50%;
  bottom: 18px;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 7px 6px 9px;
  background: #fff;
  border: 1px solid var(--edge);
  border-radius: 999px;
  box-shadow: 0 16px 36px -14px rgba(23, 24, 26, 0.26), 0 2px 6px rgba(23, 24, 26, 0.05);
  color: var(--ink-2);
  font-size: 11.5px;
  white-space: nowrap;
  transform: translate(-50%, 0);
}
.ent-notice-enter-active, .ent-notice-leave-active { transition: opacity .2s ease, transform .3s var(--ease-spring); }
.ent-notice-enter-from, .ent-notice-leave-to { opacity: 0; transform: translate(-50%, 10px) scale(.96); }
.notice-ic {
  width: 24px; height: 24px;
  flex: none;
  display: grid; place-items: center;
  border-radius: 50%;
  background: var(--ember-soft);
  color: var(--ember);
}
.notice-ic svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.notice-text { padding-right: 1px; }

/* webview：通栏内容区，灰线下方直接铺满 */
.webview-container {
  flex: 1;
  min-height: 0;
  position: relative;
  background: #fff;
  overflow: hidden;
}
.entertainment-webview {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  visibility: hidden;
  opacity: 0;
  transition: opacity .25s ease, visibility .25s ease;
}
.entertainment-webview.active {
  visibility: visible;
  opacity: 1;
}

@keyframes entRowIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
@keyframes entBarGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes entWkGrow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
@keyframes entSpin { to { transform: rotate(360deg); } }

@media (max-width: 1120px) {
  .ent-seg { max-width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .entertainment-view *,
  .entertainment-view *::before,
  .entertainment-view *::after {
    animation-duration: .001ms !important;
    animation-delay: 0ms !important;
    transition-duration: .001ms !important;
  }
}
</style>
