<template>
  <div class="work-flip-scene" :class="{ flipped }" :style="sceneStyle">
    <div class="work-flip-inner">
      <section ref="frontRef" class="bm-card work-clock-card work-card-front">
    <div class="work-clock-main">
      <div class="work-clock-left">
        <div class="work-clock-head">
          <h3>今日打卡</h3>
          <span class="work-status" :class="statusClass">{{ statusText }}</span>
          <button type="button" class="work-settings-button work-flip-button" :aria-label="flipped ? '显示打卡' : '隐藏打卡'" :title="flipped ? '显示打卡' : '隐藏打卡'" @click="toggleFlip"><i class="fas fa-rotate" aria-hidden="true"></i></button>
          <button type="button" class="work-settings-button" aria-label="工时设置" title="工时设置" @click="$emit('open-settings')"><i class="fas fa-gear" aria-hidden="true"></i></button>
          <button type="button" class="work-link" @click="$emit('open-records')">查看本月</button>
        </div>
        <div class="work-clock-hero">
          <div class="work-clock-time">{{ clockLabel }}</div>
          <div class="work-clock-actions">
            <WorkPressButton v-if="!hasCheckIn" label="上班" @complete="handleCheckIn" />
            <template v-else-if="!hasCheckOut">
              <button
                type="button"
                class="work-action work-action-icon"
                :class="{ 'is-paused': isPaused }"
                :title="isPaused ? '恢复计时' : '暂停计时'"
                :aria-label="isPaused ? '恢复计时' : '暂停计时'"
                @click="togglePause"
              ><i class="fas" :class="isPaused ? 'fa-play' : 'fa-pause'" aria-hidden="true"></i></button>
              <WorkPressButton label="下班" @complete="handleCheckOut" />
            </template>
            <button v-else type="button" class="work-action work-action-secondary" @click="$emit('open-records')">修改今日</button>
          </div>
        </div>
        <div class="work-clock-date">{{ dateLabel }}</div>

        <div class="work-clock-facts">
          <div><span>上班</span><strong>{{ inLabel }}</strong></div>
          <div><span>下班</span><strong>{{ outLabel }}</strong></div>
          <div><span>工时</span><strong>{{ durationLabel }}</strong></div>
        </div>
        <div class="work-clock-standard">
          标准 {{ store.settings.work_start }}–{{ store.settings.work_end }} · {{ workdayLabel }}
        </div>

        <div v-if="todayHabits.length" class="work-habits">
          <div class="work-habits-head">
            <strong>今日习惯</strong>
            <span>{{ checkedHabitCount }}/{{ todayHabits.length }}</span>
            <router-link to="/habits" class="work-habits-all">全部</router-link>
            <button
              type="button"
              class="work-habits-toggle"
              :aria-label="habitsCollapsed ? '展开今日习惯' : '收起今日习惯'"
              :title="habitsCollapsed ? '展开今日习惯' : '收起今日习惯'"
              @click="toggleHabits"
            >
              <i class="fas" :class="habitsCollapsed ? 'fa-chevron-down' : 'fa-chevron-up'" aria-hidden="true"></i>
            </button>
          </div>
          <div v-if="!habitsCollapsed" class="work-habit-grid">
            <button
              v-for="habit in visibleHabits"
              :key="habit.id"
              type="button"
              class="work-habit habit-glyph-host"
              :class="{ 'is-done': isHabitChecked(habit.id) }"
              :title="`${habit.name} · ${isHabitChecked(habit.id) ? '今日已打卡' : '今日未打卡'}`"
              @click="toggleHabit(habit)"
            >
              <span class="work-habit-icon" :style="{ background: habit.color || '#4f66a8' }"><HabitGlyph :icon="habit.icon || 'fas fa-circle'" :size="10" /></span>
              <span class="work-habit-name">{{ habit.name }}</span>
              <span class="work-habit-chart" :title="habitChartTitle(habit)" :aria-label="habitChartTitle(habit)">
                <i
                  v-for="day in habitChart(habit)"
                  :key="day.date"
                  :style="{ height: `${day.height}px`, background: habit.color || '#4f66a8', opacity: day.level ? 0.35 + day.level * 0.16 : 0.12 }"
                />
              </span>
              <i class="fas work-habit-check" :class="isHabitChecked(habit.id) ? 'fa-check-circle' : 'fa-circle'" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div v-if="store.error" class="work-clock-error">{{ store.error }}</div>
      </div>

      <div class="work-clock-right">
        <div class="work-trend-head">
          <div class="work-trend-title">
            <strong>{{ trendMode === 'time' ? '近 30 天打卡时间' : '近 30 天实际工时' }}</strong>
            <span v-if="trendMode === 'hours'">日均 {{ averageLabel }}</span>
            <template v-else>
              <span>{{ timeAverageLabel }}</span>
              <span class="work-time-legend"><i class="in"></i>上班 <i class="out"></i>下班 <i class="rest"></i>休息 <i class="void"></i>未打卡</span>
              <span class="work-time-legend"><i class="dash"></i>5 日均线</span>
            </template>
          </div>
          <div ref="trendSwitchRef" class="work-trend-switch">
            <span class="work-trend-thumb" :style="trendThumbStyle" aria-hidden="true"></span>
            <button type="button" :class="{ on: trendMode === 'time' }" @click="trendMode = 'time'">时间</button>
            <button type="button" :class="{ on: trendMode === 'hours' }" @click="trendMode = 'hours'">工时</button>
          </div>
        </div>
        <Transition name="work-chart" mode="out-in">
          <WorkTimeTrend v-if="trendMode === 'time'" key="time" :trend="store.trend" :settings="store.settings" :now="now" />
          <WorkHoursTrend v-else key="hours" :trend="store.trend" />
        </Transition>
      </div>
    </div>

    <div class="work-clock-bottom">
      <div class="work-clock-stats">
        <span><strong>{{ store.summary.days }}</strong> 出勤</span>
        <span><strong>{{ totalLabel }}</strong> 总工时</span>
        <span><strong>{{ averageLabel }}</strong> 日均</span>
        <span><strong>{{ overtimeLabel }}</strong> 加班</span>
        <span><strong>{{ lateEarlyLabel }}</strong> 迟到 / 早退</span>
        <span><strong>{{ leisureLabel }}</strong> 娱乐</span>
      </div>
      <div class="work-clock-extra">
        <button v-if="weather" type="button" class="work-weather work-weather-button" title="切换天气城市" @click="openWeatherCity"><i :class="weather.icon" aria-hidden="true"></i>{{ weatherLocation?.name }} {{ weather.temperature }}° {{ weather.description }}</button>
        <span v-if="almanacSummary" class="work-almanac" :title="almanacSummary">{{ almanacSummary }}</span>
      </div>
    </div>
      </section>

      <section class="bm-card work-clock-card work-card-back">
        <div class="work-back-actions">
          <button type="button" class="work-settings-button" :aria-label="flipped ? '显示打卡' : '隐藏打卡'" :title="flipped ? '显示打卡' : '隐藏打卡'" @click="toggleFlip"><i class="fas fa-rotate" aria-hidden="true"></i></button>
          <button type="button" class="work-settings-button" aria-label="工时设置" title="工时设置" @click="$emit('open-settings')"><i class="fas fa-gear" aria-hidden="true"></i></button>
        </div>
        <div class="work-back-cols" :class="{ 'no-habits': !todayHabits.length }">
          <div class="work-back-date">
            <div class="work-back-day">{{ dayNumber }}</div>
            <div class="work-back-meta"><b>{{ monthWeekLabel }}</b><span v-if="lunarLabel">农历 {{ lunarLabel }}</span></div>
            <div v-if="almanacRecommends.length || almanacAvoids.length" class="work-back-almanac">
              <span v-if="almanacRecommends.length" class="yi"><b>宜</b> {{ almanacRecommends.join(' · ') }}</span>
              <span v-if="almanacAvoids.length" class="ji"><b>忌</b> {{ almanacAvoids.join(' · ') }}</span>
            </div>
          </div>

          <div v-if="weather" class="work-back-weather" role="button" tabindex="0" title="切换天气城市" @click="openWeatherCity" @keydown.enter.prevent="openWeatherCity">
            <div class="work-back-wx-main">
              <i :class="weather.icon" aria-hidden="true"></i>
              <span class="work-back-wx-temp">{{ weather.temperature }}°</span>
              <span class="work-back-wx-cond">{{ weather.description }}</span>
            </div>
            <div class="work-back-wx-facts">
              <span v-if="weatherLocation?.name">{{ weatherLocation.name }}</span>
              <span v-if="weather.high != null">最高 {{ weather.high }}°</span>
              <span v-if="weather.low != null">最低 {{ weather.low }}°</span>
              <span v-if="weather.humidity != null">湿度 {{ weather.humidity }}%</span>
            </div>
          </div>
          <div v-else class="work-back-weather work-back-weather-empty" role="button" tabindex="0" title="设置天气城市" @click="openWeatherCity" @keydown.enter.prevent="openWeatherCity">
            <span class="work-back-wx-cond">天气暂无</span>
          </div>

          <div v-if="todayHabits.length" class="work-back-habits">
            <div class="work-back-habits-head"><strong>今日习惯</strong><span>{{ checkedHabitCount }} / {{ todayHabits.length }}</span></div>
            <div class="work-back-habit-grid">
              <button
                v-for="habit in visibleHabits"
                :key="habit.id"
                type="button"
                class="work-back-habit habit-glyph-host"
                :class="{ 'is-done': isHabitChecked(habit.id) }"
                :title="`${habit.name} · ${isHabitChecked(habit.id) ? '今日已打卡' : '今日未打卡'}`"
                @click="toggleHabit(habit)"
              >
                <HabitGlyph :icon="habit.icon || 'fas fa-circle'" :size="13" :style="{ color: habit.color || '#4f66a8' }" />
                <span>{{ habit.name }}</span>
                <i class="fas fa-check work-back-habit-check" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="weatherCityOpen" class="weather-city-overlay" @click.self="closeWeatherCity">
      <div class="weather-city-modal" role="dialog" aria-modal="true" aria-label="天气城市">
        <header class="weather-city-head">
          <h3>天气城市</h3>
          <button type="button" class="weather-city-close" aria-label="关闭" @click="closeWeatherCity"><i class="fas fa-times" aria-hidden="true"></i></button>
        </header>
        <div class="weather-city-list">
          <button
            v-for="location in weatherLocations"
            :key="location.id"
            type="button"
            class="weather-city-row"
            :class="{ active: location.id === activeWeatherId }"
            @click="selectWeatherCity(location.id)"
          >
            <span>{{ location.name }}</span>
            <i v-if="location.id === activeWeatherId" class="fas fa-check" aria-hidden="true"></i>
          </button>
        </div>
        <form class="weather-city-search" @submit.prevent="searchCity">
          <input v-model="cityQuery" type="text" placeholder="搜索城市，例如 上海" aria-label="搜索天气城市">
          <button type="submit" :disabled="citySearching">{{ citySearching ? '搜索中…' : '搜索' }}</button>
        </form>
        <div v-if="cityResults.length" class="weather-city-results">
          <button v-for="city in cityResults" :key="city.id" type="button" @click="addWeatherCity(city)">{{ city.displayName }}</button>
        </div>
        <p v-if="cityError" class="weather-city-error">{{ cityError }}</p>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useSlidingThumb } from '@composables/useSlidingThumb'
import { addDays, format, parseISO } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { useWorkAttendanceStore } from '@stores/work-attendance-store'
import { useCalendarProSettings } from '@stores/calendar-pro-settings'
import { useHabitStore } from '@stores/habit-store'
import { useWorkCardStore } from '@stores/work-card-store'
import { elapsedWorkSeconds, formatWorkClock, formatWorkHours } from '@utils/work-attendance.js'
import WorkHoursTrend from './WorkHoursTrend.vue'
import WorkPressButton from './WorkPressButton.vue'
import WorkTimeTrend from './WorkTimeTrend.vue'
import HabitGlyph from '@components/HabitGlyph.vue'
import { getCalendarProDay } from '@utils/calendar-pro.js'
import { fetchWeather, fetchWeatherForecast, searchWeatherCities } from '../../services/calendar-weather.js'

defineEmits(['open-records', 'open-settings'])
const store = useWorkAttendanceStore()
const calendarSettings = useCalendarProSettings()
const habitStore = useHabitStore()
const cardStore = useWorkCardStore()
const flipped = computed(() => cardStore.flipped)
const frontRef = ref(null)
const frontHeight = ref(0)
let resizeObserver = null
const now = ref(new Date())
const TREND_MODE_KEY = 'bongmaster:work-trend-mode'
const readTrendMode = () => {
  try {
    return localStorage.getItem(TREND_MODE_KEY) === 'hours' ? 'hours' : 'time'
  } catch {
    return 'time'
  }
}
const trendMode = ref(readTrendMode())
const trendSwitchRef = ref(null)
const trendIndex = computed(() => (trendMode.value === 'hours' ? 1 : 0))
const { thumbStyle: trendThumbStyle } = useSlidingThumb(trendSwitchRef, trendIndex)
watch(trendMode, value => {
  try { localStorage.setItem(TREND_MODE_KEY, value) } catch { /* 本地偏好失败不影响页面 */ }
})
const weather = ref(null)
let timer = null
let weatherRequest = 0
const weatherLocation = computed(() => calendarSettings.settings.weatherLocation || calendarSettings.visibleWeatherLocations?.[0] || null)
const weatherLocations = computed(() => calendarSettings.settings.weatherLocations || [])
const activeWeatherId = computed(() => calendarSettings.settings.weatherLocationId || weatherLocations.value[0]?.id || '')
const weatherCityOpen = ref(false)
const cityQuery = ref('')
const cityResults = ref([])
const citySearching = ref(false)
const cityError = ref('')
const todayHabits = computed(() => habitStore.activeHabits)
const visibleHabits = computed(() => todayHabits.value.slice(0, 6))
const HABITS_COLLAPSED_KEY = 'bongmaster:work:habits-collapsed'
const habitsCollapsed = ref(false)
try { habitsCollapsed.value = localStorage.getItem(HABITS_COLLAPSED_KEY) === '1' } catch { /* 本地偏好失败不影响页面 */ }
const toggleHabits = () => {
  habitsCollapsed.value = !habitsCollapsed.value
  try { localStorage.setItem(HABITS_COLLAPSED_KEY, habitsCollapsed.value ? '1' : '0') } catch { /* 本地偏好失败不影响页面 */ }
}
const checkedHabitCount = computed(() => todayHabits.value.filter(habit => isHabitChecked(habit.id)).length)
const isHabitChecked = habitId => habitStore.checkins.some(item => item.habit_id === habitId && item.checkin_date === store.today)

const HABIT_CHART_DAYS = 21
const habitChartStart = computed(() => format(addDays(parseISO(store.today), -(HABIT_CHART_DAYS - 1)), 'yyyy-MM-dd'))
const habitCheckinMap = computed(() => {
  const map = new Map()
  for (const item of habitStore.checkins) {
    if (item.checkin_date >= habitChartStart.value && item.checkin_date <= store.today) {
      map.set(`${item.habit_id}:${item.checkin_date}`, Number(item.level) || 1)
    }
  }
  return map
})
const habitChart = habit => {
  const today = parseISO(store.today)
  const days = []
  for (let i = HABIT_CHART_DAYS - 1; i >= 0; i -= 1) {
    const date = format(addDays(today, -i), 'yyyy-MM-dd')
    const level = habitCheckinMap.value.get(`${habit.id}:${date}`) || 0
    days.push({ date, level, height: level ? 3 + level * 2 : 2 })
  }
  return days
}
const habitChartTitle = habit => {
  const count = habitChart(habit).filter(day => day.level).length
  return `近 ${HABIT_CHART_DAYS} 天打卡 ${count} 天`
}
const leisureSeconds = ref(0)
const leisureLabel = computed(() => {
  const seconds = leisureSeconds.value
  const hours = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  if (!hours && !mins) return '0分'
  return hours ? `${hours}h${mins ? String(mins).padStart(2, '0') : ''}` : `${mins}分`
})
const readLeisure = () => {
  try {
    const raw = localStorage.getItem(`bongmaster:entertainment-usage:${store.today}`)
    const value = Number(raw)
    leisureSeconds.value = Number.isFinite(value) && value > 0 ? Math.min(value, 86400) : 0
  } catch {
    leisureSeconds.value = 0
  }
}
const todayDay = computed(() => {
  try {
    return getCalendarProDay(store.today, store.today, store.today, store.today, calendarSettings.settings.region)
  } catch {
    return null
  }
})
const almanacRecommends = computed(() => (todayDay.value?.almanac?.recommends || []).slice(0, 3))
const almanacAvoids = computed(() => (todayDay.value?.almanac?.avoids || []).slice(0, 3))
const almanacSummary = computed(() => {
  const parts = []
  if (almanacRecommends.value.length) parts.push(`宜 ${almanacRecommends.value.join(' · ')}`)
  if (almanacAvoids.value.length) parts.push(`忌 ${almanacAvoids.value.join(' · ')}`)
  return parts.join('　')
})
const lunarLabel = computed(() => todayDay.value?.lunarText || '')
const dayNumber = computed(() => format(now.value, 'd'))
const monthWeekLabel = computed(() => `${format(now.value, 'M月')} · ${format(now.value, 'EEEE', { locale: zhCN })}`)
const openWeatherCity = () => {
  weatherCityOpen.value = true
  cityError.value = ''
  cityResults.value = []
  cityQuery.value = ''
  nextTick(() => {
    document.querySelector('.weather-city-search input')?.focus()
  })
}
const closeWeatherCity = () => {
  weatherCityOpen.value = false
  citySearching.value = false
}
const selectWeatherCity = id => {
  calendarSettings.selectWeatherLocation(id)
  closeWeatherCity()
}
const searchCity = async () => {
  const query = cityQuery.value.trim()
  if (!query || citySearching.value) return
  citySearching.value = true
  cityError.value = ''
  cityResults.value = []
  try {
    cityResults.value = await searchWeatherCities(query)
    if (!cityResults.value.length) cityError.value = '没有找到这个城市'
  } catch (err) {
    cityError.value = err.message || '搜索失败'
  } finally {
    citySearching.value = false
  }
}
const addWeatherCity = city => {
  const location = calendarSettings.addWeatherLocation(city)
  if (!location) {
    cityError.value = '这个城市无效'
    return
  }
  closeWeatherCity()
}

const loadWeather = async () => {
  const location = weatherLocation.value
  if (!location) { weather.value = null; return }
  const request = ++weatherRequest
  try {
    const forecast = await fetchWeatherForecast(location)
    if (request !== weatherRequest) return
    const todayForecast = (forecast.days || []).find(item => item.date === store.today) || forecast.days?.[0] || null
    const current = forecast.current || {}
    weather.value = {
      ...current,
      temperature: current.temperature ?? todayForecast?.high ?? null,
      description: current.description || todayForecast?.description || '',
      icon: current.icon || todayForecast?.icon || 'fas fa-cloud',
      high: todayForecast?.high ?? null,
      low: todayForecast?.low ?? null,
      humidity: current.humidity ?? null
    }
  } catch {
    try {
      const result = await fetchWeather(location, store.today)
      if (request === weatherRequest) weather.value = result
    } catch {
      if (request === weatherRequest) weather.value = null
    }
  }
}

let heightFrame = 0
const syncFrontHeight = () => {
  if (flipped.value) return
  const height = frontRef.value?.offsetHeight || 0
  if (!height) return
  const next = Math.ceil(height)
  if (Math.abs(next - frontHeight.value) >= 1) frontHeight.value = next
}
const scheduleFrontHeight = () => {
  if (heightFrame) return
  heightFrame = window.requestAnimationFrame(() => {
    heightFrame = 0
    syncFrontHeight()
  })
}

const sceneStyle = computed(() => {
  if (flipped.value) return { height: '204px' }
  return frontHeight.value ? { height: `${frontHeight.value}px` } : {}
})

const toggleFlip = () => {
  if (!flipped.value) syncFrontHeight()
  cardStore.setFlipped(!flipped.value)
  if (!flipped.value) {
    nextTick(scheduleFrontHeight)
    window.setTimeout(scheduleFrontHeight, 520)
  }
}

const clockLabel = computed(() => format(now.value, 'HH:mm:ss'))
const dateLabel = computed(() => format(now.value, 'M月d日 EEEE', { locale: zhCN }))
const hasCheckIn = computed(() => Boolean(store.activeRecord?.check_in_at))
const hasCheckOut = computed(() => Boolean(store.activeRecord?.check_out_at))
const isPaused = computed(() => Boolean(store.activeAttendance?.isPaused))
const isYesterdayOpen = computed(() => Boolean(store.openRecord && store.openRecord.work_date !== store.today))
const statusText = computed(() => !hasCheckIn.value ? '未打卡' : hasCheckOut.value ? '已完成' : isPaused.value ? '已暂停' : isYesterdayOpen.value ? '昨日未下班' : '已上班')
const statusClass = computed(() => !hasCheckIn.value ? 'is-empty' : hasCheckOut.value ? 'is-done' : 'is-working')
const inLabel = computed(() => store.activeAttendance?.checkInTime || '--')
const outLabel = computed(() => store.activeAttendance?.checkOutTime || '--')
const durationLabel = computed(() => {
  if (!hasCheckIn.value) return '--'
  return formatWorkClock(elapsedWorkSeconds(store.activeAttendance, now.value))
})
const workdayLabel = computed(() => {
  const days = String(store.settings.workdays || '1,2,3,4,5').split(',').map(Number)
  if (days.join(',') === '1,2,3,4,5') return '周一至周五'
  const names = { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '日' }
  return days.map(day => `周${names[day] || ''}`).join('、')
})
const averageLabel = computed(() => formatWorkHours(store.summary.averageMinutes))
const parseClockMinutes = value => {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})/)
  if (!match) return null
  const minutes = Number(match[1]) * 60 + Number(match[2])
  return Number.isFinite(minutes) ? minutes : null
}
const averageClock = key => {
  const values = (store.trend.items || [])
    .map(item => parseClockMinutes(item[key]))
    .filter(value => value !== null)
  if (!values.length) return '--:--'
  const minutes = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}
const timeAverageLabel = computed(() => (
  `平均 ${averageClock('checkInTime')} / ${averageClock('checkOutTime')}`
))
const totalLabel = computed(() => formatWorkHours(store.summary.totalMinutes))
const overtimeLabel = computed(() => formatWorkHours(store.summary.overtimeMinutes))
const lateEarlyLabel = computed(() => `${store.summary.lateCount} / ${store.summary.earlyCount}`)

const handleCheckIn = async () => {
  await store.checkIn()
}
const handleCheckOut = async () => {
  await store.checkOut()
}
const togglePause = async () => {
  if (isPaused.value) await store.resume()
  else await store.pause()
}
const loadHabits = async () => {
  await habitStore.fetchHabits()
  await habitStore.fetchCheckins(habitChartStart.value, store.today)
}
const toggleHabit = async habit => {
  await habitStore.toggleCheckin(habit.id, store.today, 1)
}

watch([weatherLocation, () => store.today], () => { loadWeather() })
watch(() => store.today, () => { habitStore.fetchCheckins(habitChartStart.value, store.today); readLeisure() })
onMounted(() => {
  store.loadDashboard()
  loadHabits()
  loadWeather()
  readLeisure()
  nextTick(scheduleFrontHeight)
  if (typeof ResizeObserver !== 'undefined' && frontRef.value) {
    resizeObserver = new ResizeObserver(scheduleFrontHeight)
    resizeObserver.observe(frontRef.value)
  }
  window.addEventListener('resize', scheduleFrontHeight)
  window.addEventListener('focus', readLeisure)
  timer = window.setInterval(() => {
    now.value = new Date()
    if (format(now.value, 'yyyy-MM-dd') !== store.today) store.loadDashboard()
  }, 1000)
})
onUnmounted(() => {
  if (timer) window.clearInterval(timer)
  if (resizeObserver) resizeObserver.disconnect()
  window.removeEventListener('resize', scheduleFrontHeight)
  window.removeEventListener('focus', readLeisure)
})
</script>

<style scoped>

.work-flip-scene {
  position: relative;
  width: 100%;
  perspective: 1600px;
  overflow: hidden;
  border-radius: 12px;
  transition: height 480ms cubic-bezier(.2, .8, .2, 1);
}
.work-flip-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 480ms cubic-bezier(.2, .8, .2, 1);
}
.work-flip-scene.flipped .work-flip-inner { transform: rotateX(180deg); }
.work-card-front,
.work-card-back {
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}
.work-card-front { position: relative; height: auto; }
.work-card-back.work-clock-card.work-clock-card:hover { transform: rotateX(180deg); }
.work-card-back {
  position: absolute;
  inset: 0;
  display: block;
  padding: 16px 20px;
  transform: rotateX(180deg);
  overflow: hidden;
}
.work-flip-button { transition: transform 220ms ease, background 140ms ease, color 140ms ease; }
.work-flip-button:hover { transform: rotate(180deg); }
.work-back-actions {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 3;
  display: flex;
  gap: 5px;
}
.work-back-cols {
  height: 100%;
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr) 380px;
  align-items: center;
  gap: 24px;
}
.work-back-cols.no-habits { grid-template-columns: 236px minmax(0, 1fr); }
.work-back-date { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.work-back-day {
  font-family: var(--bm-font-display);
  font-size: 50px;
  line-height: .9;
  letter-spacing: -.04em;
  color: var(--bm-text-primary, #2d2822);
}
.work-back-meta { display: flex; flex-direction: column; gap: 2px; color: #9a9389; font-size: 11px; }
.work-back-meta b { color: #2d2822; font-size: 12px; font-weight: 500; }
.work-back-almanac {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid #f1ede6;
  color: #9a9389;
  font-size: 10px;
  line-height: 1.45;
}
.work-back-almanac b { font-weight: 500; }
.work-back-almanac .yi { color: #5b7f6a; }
.work-back-almanac .ji { color: #a06a53; }
.work-back-weather {
  min-width: 0;
  padding-left: 24px;
  border-left: 1px solid #f1ede6;
}
.work-back-cols.no-habits .work-back-weather {
  justify-self: center;
  width: 100%;
  max-width: 560px;
}
.work-back-wx-main { display: flex; align-items: center; gap: 10px; }
.work-back-wx-main > i { color: #d99a4e; font-size: 30px; }
.work-back-wx-temp { font-size: 42px; line-height: 1; font-weight: 300; letter-spacing: -.04em; }
.work-back-wx-cond { margin-top: 4px; color: #9a9389; font-size: 12px; }
.work-back-weather-empty { color: #a9a29a; }
.work-back-wx-facts { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 9px; color: #9a9389; font-size: 10.5px; }
.work-back-habits {
  min-width: 0;
  padding-left: 24px;
  border-left: 1px solid #f1ede6;
}
.work-back-habits-head { display: flex; align-items: baseline; gap: 8px; }
.work-back-habits-head strong { font-size: 11.5px; font-weight: 600; }
.work-back-habits-head span { color: #9a9389; font-size: 10px; }
.work-back-habit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  margin-top: 9px;
}
.work-back-habit {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 34px;
  padding: 0 9px;
  border: 1px solid #efede6;
  border-radius: 8px;
  background: #fcfbf8;
  color: #6f6a62;
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
  text-align: left;
}
.work-back-habit:hover { border-color: #e4e7ef; background: #f6f7fb; }
.work-back-habit > i:first-child { width: 12px; text-align: center; font-size: 10px; flex: none; }
.work-back-habit span { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.work-back-habit-check { color: #d5cfc4; font-size: 10px; flex: none; }
.work-back-habit.is-done { color: #4f6a52; background: #f1f6f0; border-color: #dce8dd; }
.work-back-habit.is-done .work-back-habit-check { color: #7a9a7d; }

.work-weather-button {
  border: 0;
  padding: 0;
  background: none;
  font: inherit;
  color: inherit;
  cursor: pointer;
}
.work-weather-button:hover { color: #2d2822; text-decoration: underline; text-underline-offset: 2px; }
.work-back-weather { cursor: pointer; border-radius: 8px; transition: background 140ms ease; }
.work-back-weather:hover { background: rgba(45, 40, 34, 0.025); }
.weather-city-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(37, 34, 29, 0.28);
  backdrop-filter: blur(3px);
}
.weather-city-modal {
  width: min(380px, 100%);
  max-height: min(70vh, 520px);
  overflow: auto;
  padding: 18px 20px;
  border: 1px solid #e8e2d8;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 24px 70px rgba(25, 22, 17, 0.22);
  color: #2d2822;
}
.weather-city-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.weather-city-head h3 { margin: 0; font-size: 16px; font-weight: 600; }
.weather-city-close { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 6px; background: transparent; color: #9a9389; cursor: pointer; }
.weather-city-close:hover { background: #f2eee8; color: #2d2822; }
.weather-city-list { display: flex; flex-direction: column; gap: 3px; }
.weather-city-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 34px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: #5d5a53;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}
.weather-city-row:hover { background: #f7f4ee; }
.weather-city-row.active { background: rgba(46, 170, 220, 0.08); border-color: rgba(46, 170, 220, 0.18); color: #2d2822; }
.weather-city-row i { color: #2eaadc; font-size: 11px; }
.weather-city-search { display: flex; gap: 8px; margin-top: 12px; }
.weather-city-search input { flex: 1; min-width: 0; height: 34px; padding: 0 10px; border: 1px solid #e8e2d8; border-radius: 8px; background: #fff; color: #2d2822; font: inherit; font-size: 12px; }
.weather-city-search input:focus { outline: 2px solid rgba(46, 170, 220, 0.35); outline-offset: 0; border-color: #2eaadc; }
.weather-city-search button { height: 34px; padding: 0 12px; border: 1px solid #2eaadc; border-radius: 8px; background: #2eaadc; color: #fff; font: inherit; font-size: 12px; cursor: pointer; }
.weather-city-search button:disabled { opacity: .55; cursor: default; }
.weather-city-results { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; }
.weather-city-results button { padding: 8px 10px; border: 0; border-radius: 7px; background: #f7f4ee; color: #2d2822; font: inherit; font-size: 11.5px; text-align: left; cursor: pointer; }
.weather-city-results button:hover { background: #f0ece4; }
.weather-city-error { margin: 8px 0 0; color: #a06a53; font-size: 11px; }

@media (max-width: 900px) {
  .work-back-cols { grid-template-columns: 200px minmax(0, 1fr) 300px; gap: 14px; }
  .work-back-cols.no-habits { grid-template-columns: 200px minmax(0, 1fr); }
  .work-back-weather, .work-back-habits { padding-left: 14px; }
}

.work-clock-card { padding: 16px 18px; display: grid; gap: 12px; border-color: #e8e2d8; border-radius: 12px; background: #fff; box-shadow: 0 1px 2px rgb(0 0 0 / 0.03); font-family: var(--bm-font-ui); }
.work-clock-card.work-clock-card:hover { transform: none; border-color: #e8e2d8; box-shadow: 0 1px 2px rgb(0 0 0 / 0.03); }
.work-clock-card.work-clock-card:hover::before { opacity: 0; transform: translateX(-18%); }
.work-clock-main { display: grid; grid-template-columns: minmax(260px, 0.85fr) minmax(340px, 1.15fr); gap: 18px; }
.work-clock-left { min-width: 0; padding-right: 18px; border-right: 1px solid #e8e2d8; display: flex; flex-direction: column; }
.work-clock-head { display: flex; align-items: center; gap: 9px; min-height: 24px; }
.work-clock-head h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  transform-origin: left bottom;
  transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1), color 180ms ease;
}

.work-clock-head h3:hover {
  transform: rotate(-2deg) scale(1.03);
  color: color-mix(in srgb, #2d2822 78%, #4f66a8);
}

@media (prefers-reduced-motion: reduce) {
  .work-clock-head h3 { transition: color 180ms ease; }
  .work-clock-head h3:hover { transform: none; }
}
.work-status { padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; }
.work-status.is-empty { background: #f2eee8; color: #6f6a62; }
.work-status.is-working { background: #f6efe4; color: #9a6f3f; }
.work-status.is-done { background: #eef4ee; color: #5c7d5f; }
.work-link { margin-left: auto; padding: 0; border: 0; background: transparent; color: #4f66a8; font-size: 11px; cursor: pointer; }
.work-settings-button { width: 22px; height: 22px; flex: 0 0 22px; display: grid; place-items: center; padding: 0; border: 1px solid #e8e2d8; border-radius: 50%; background: #f7f4ee; color: #9a9389; font-size: 10px; cursor: pointer; }
.work-settings-button:hover { background: #f1ede6; color: #2d2822; }
.work-clock-hero { display: flex; align-items: center; gap: 12px; margin-top: 8px; }
.work-clock-time { font-size: 34px; font-weight: 600; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; line-height: 1.1; }
.work-clock-date { margin-top: 2px; color: #9a9389; font-size: 12px; }
.work-clock-facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 12px; }
.work-clock-facts div { min-width: 0; padding: 6px 8px; border-radius: 8px; background: #f7f4ee; display: grid; gap: 1px; }
.work-clock-facts span { color: #9a9389; font-size: 10px; }
.work-clock-facts strong { color: #2d2822; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.work-clock-standard { margin-top: 5px; color: #a9a29a; font-size: 11px; }
.work-clock-actions { display: flex; align-items: center; gap: 8px; margin-left: auto; padding-top: 2px; flex-wrap: wrap; justify-content: flex-end; }
.work-action { min-height: 34px; padding: 0 16px; border-radius: 8px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.work-action-icon { width: 34px; min-width: 34px; padding: 0; display: grid; place-items: center; border: 1px solid #e8e2d8; border-radius: 50%; background: #f4f1ea; color: #2d2822; font-size: 12px; }
.work-action-icon:hover { background: #ece7df; }
.work-action-icon.is-paused { border-color: #7a9a7d; background: #eef4ee; color: #5c7d5f; }
.work-action-secondary { border: 1px solid #e8e2d8; background: #f4f1ea; color: #2d2822; }
.work-action-secondary:hover { background: #ece7df; }

.work-clock-error { margin: 8px 0 0; color: var(--bm-accent-red); font-size: 11px; }
.work-clock-right { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.work-trend-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.work-trend-title { display: flex; align-items: baseline; gap: 8px; min-width: 0; overflow: hidden; }
.work-trend-head strong { font-size: 12px; white-space: nowrap; }
.work-trend-head span { color: #9a9389; font-size: 10px; white-space: nowrap; }
.work-time-legend { display: inline-flex; align-items: center; gap: 3px; }
.work-time-legend i { width: 5px; height: 5px; border-radius: 50%; display: block; }
.work-time-legend i.in { background: #4364c9; }
.work-time-legend i.out { background: #c97b5a; }
.work-time-legend i.dash { width: 10px; height: 0; border-top: 1.5px dashed #7c8bab; border-radius: 0; background: none; }
.work-time-legend i.rest { width: 2px; height: 7px; border-radius: 1px; background: #b6a68f; }
.work-time-legend i.void { width: 6px; height: 7px; border-radius: 1.5px; background: #f0ebe1; border: 1px solid #e0d8ca; }
.work-trend-switch { position: relative; margin-left: auto; display: flex; flex: 0 0 auto; padding: 2px; border-radius: 6px; background: #f4f1ea; }
.work-trend-thumb { position: absolute; left: 0; top: 0; border-radius: 4px; background: #fff; box-shadow: 0 1px 2px rgb(0 0 0 / 0.08); transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), width 180ms cubic-bezier(0.22, 1, 0.36, 1); pointer-events: none; }
.work-trend-switch button { position: relative; z-index: 1; padding: 2px 7px; border: 0; border-radius: 4px; background: transparent; color: #9a9389; font: inherit; font-size: 10px; line-height: 1.4; cursor: pointer; transition: color 120ms ease; }
.work-trend-switch button:hover { color: #2d2822; }
.work-trend-switch button.on { background: transparent; color: #2d2822; font-weight: 600; box-shadow: none; }
.work-chart-enter-active,
.work-chart-leave-active { transition: opacity 120ms ease, transform 120ms ease; }
.work-chart-enter-from { opacity: 0; transform: translateY(3px); }
.work-chart-leave-to { opacity: 0; }
.work-habits { min-width: 0; margin-top: 10px; padding-top: 8px; border-top: 1px solid #f1ede6; }
.work-habits-head { display: flex; align-items: baseline; gap: 6px; }
.work-habits-head strong { font-size: 11.5px; font-weight: 600; }
.work-habits-head span { color: #9a9389; font-size: 10px; }
.work-habits-all { margin-left: auto; color: #4f66a8; font-size: 10px; text-decoration: none; }
.work-habits-toggle { width: 16px; height: 16px; flex: 0 0 16px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 4px; background: transparent; color: #b3aca2; font-size: 9px; cursor: pointer; }
.work-habits-toggle:hover { background: #f1ede6; color: #6f6a62; }
.work-habit-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; padding-top: 5px; }
.work-habit { display: flex; align-items: center; gap: 5px; min-width: 0; min-height: 25px; padding: 2px 5px; border: 1px solid #f1ede6; border-radius: 6px; background: #fbf8f2; color: #2d2822; font: inherit; font-size: 10.5px; text-align: left; cursor: pointer; }
.work-habit:hover { border-color: #e4e7ef; background: #f6f7fb; }
.work-habit.is-done { background: #eef4ee; border-color: #dce8dd; }
.work-habit-icon { filter: saturate(.78); width: 15px; height: 15px; flex: 0 0 15px; display: grid; place-items: center; border-radius: 5px; color: #fff; font-size: 8px; }
.work-habit-name { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.work-habit-chart { flex: 0 0 auto; display: flex; align-items: flex-end; gap: 1px; height: 11px; }
.work-habit-chart i { display: block; width: 2px; border-radius: 1px; }
.work-habit-check { flex: 0 0 auto; color: #c5bfb5; font-size: 11px; }
.work-habit.is-done .work-habit-check { color: #7a9a7d; }
.work-clock-bottom { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding-top: 9px; border-top: 1px solid #e8e2d8; }
.work-clock-stats { display: flex; flex-wrap: wrap; gap: 6px 14px; }
.work-clock-stats span { color: #9a9389; font-size: 10.5px; }
.work-clock-stats strong { color: #2d2822; font-size: 12.5px; font-weight: 600; font-variant-numeric: tabular-nums; margin-right: 1px; }
.work-clock-extra { margin-left: auto; display: flex; align-items: center; gap: 14px; min-width: 0; max-width: 100%; color: #9a9389; font-size: 10.5px; }
.work-weather { flex: 0 0 auto; color: #6f6a62; white-space: nowrap; }
.work-weather i { margin-right: 4px; color: #4f66a8; }
.work-almanac { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 900px) {
  .work-clock-main { grid-template-columns: 1fr; }
  .work-clock-left { padding-right: 0; padding-bottom: 12px; border-right: 0; border-bottom: 1px solid var(--bm-border-subtle); }
}
</style>
