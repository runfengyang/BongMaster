const DAY_MS = 86400000

export function formatTokens(value) {
  const number = Number(value) || 0
  if (!number) return '0'
  if (number >= 1e6) return `${(number / 1e6).toFixed(number >= 1e7 ? 0 : 1)}M`
  if (number >= 1e3) return `${Math.round(number / 1e3)}K`
  return String(number)
}

function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function tokenSeries(usage, window = 14) {
  if (!usage) return null
  const byDay = new Map((usage.days || []).map(row => [row.day, Number(row.tokens) || 0]))
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const series = []
  for (let index = window - 1; index >= 0; index -= 1) {
    series.push(byDay.get(dayKey(new Date(today.getTime() - index * DAY_MS))) || 0)
  }
  return {
    series,
    today: series[series.length - 1],
    total: series.reduce((sum, value) => sum + value, 0),
    activeDays: series.filter(Boolean).length
  }
}
