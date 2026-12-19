import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

const PENDING = ['待凭证', '待提交']
const IN_FLIGHT = [...PENDING, '审批中']

const monthStartKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}

const toNumber = value => {
  const num = Number(value)
  return Number.isFinite(num) ? num : 0
}

export const useExpenseStore = defineStore('expense', () => {
  const items = ref([])
  const fundCatalog = ref([])
  const tagCatalog = ref([])
  const activeStatus = ref('all')
  const activeFund = ref('all')
  const loading = ref(false)
  const error = ref('')

  const load = async () => {
    if (!window.electronAPI?.listExpenses) return
    loading.value = true
    error.value = ''
    try {
      const [expenses, funds, tags] = await Promise.all([
        window.electronAPI.listExpenses(),
        window.electronAPI.listExpenseFunds(),
        window.electronAPI.listExpenseTags()
      ])
      items.value = expenses
      fundCatalog.value = funds
      tagCatalog.value = tags
    } catch (err) {
      error.value = err.message || '读取报销台账失败'
    } finally {
      loading.value = false
    }
  }

  // MCP Server 运行在独立进程，外部写库后由主进程 data_version 监听发出 finance:changed
  let externalReloadTimer = 0
  const scheduleExternalReload = () => {
    clearTimeout(externalReloadTimer)
    externalReloadTimer = setTimeout(() => { load() }, 120)
  }
  if (typeof window !== 'undefined' && window.electronAPI?.onFinanceChanged) {
    window.electronAPI.onFinanceChanged(scheduleExternalReload)
  }

  const create = async data => {
    const saved = await window.electronAPI.createExpense(data)
    await load()
    return saved
  }

  const update = async (id, data) => {
    const saved = await window.electronAPI.updateExpense(id, data)
    await load()
    return saved
  }

  const remove = async id => {
    await window.electronAPI.deleteExpense(id)
    await load()
  }

  const restore = async id => {
    await window.electronAPI.restoreExpense(id)
    await load()
  }

  const addReceipt = async (expenseId, file) => {
    const saved = await window.electronAPI.addExpenseReceiptFile(expenseId, file)
    await load()
    return saved
  }

  const removeReceipt = async id => {
    await window.electronAPI.deleteExpenseReceipt(id)
    await load()
  }

  const renameReceipt = async (id, name) => {
    await window.electronAPI.renameExpenseReceipt(id, name)
    await load()
  }

  const createFund = async data => {
    const saved = await window.electronAPI.createExpenseFund(data)
    await load()
    return saved
  }

  const updateFund = async (id, data) => {
    const saved = await window.electronAPI.updateExpenseFund(id, data)
    await load()
    return saved
  }

  const removeFund = async id => {
    await window.electronAPI.deleteExpenseFund(id)
    await load()
  }

  const createTag = async data => {
    const saved = await window.electronAPI.createExpenseTag(data)
    await load()
    return saved
  }

  const updateTag = async (id, data) => {
    const saved = await window.electronAPI.updateExpenseTag(id, data)
    await load()
    return saved
  }

  const removeTag = async id => {
    await window.electronAPI.deleteExpenseTag(id)
    await load()
  }

  const funds = computed(() => {
    const map = new Map(fundCatalog.value.map(fund => [fund.id, {
      id: fund.id,
      name: fund.name,
      note: fund.note || '',
      budget: toNumber(fund.budget),
      start_date: fund.start_date || '',
      end_date: fund.end_date || '',
      is_archived: Boolean(fund.is_archived),
      count: 0,
      pending: 0,
      paid: 0,
      used: 0,
      total: 0
    }]))
    const unfiled = { id: null, name: '未指定', note: '', budget: 0, start_date: '', end_date: '', count: 0, pending: 0, paid: 0, used: 0, total: 0 }
    for (const item of items.value) {
      const target = item.fund_id ? map.get(item.fund_id) : unfiled
      if (!target) continue
      const amount = toNumber(item.amount)
      target.count += 1
      target.total += amount
      if (IN_FLIGHT.includes(item.status)) { target.pending += amount; target.used += amount }
      if (item.status === '已到账') { target.paid += amount; target.used += amount }
    }
    const list = [...map.values()]
    if (unfiled.count) list.push(unfiled)
    return list
  })

  const todayKey = () => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  }

  const isClosedFund = fund => Boolean(fund?.is_archived) || Boolean(fund?.end_date && fund.end_date < todayKey())

  const activeFunds = computed(() => funds.value.filter(fund => fund.id !== null && !isClosedFund(fund)))
  const closedFunds = computed(() => funds.value.filter(fund => fund.id !== null && isClosedFund(fund)))

  const summary = computed(() => {
    const monthStart = monthStartKey()
    const result = {
      pending: 0, pendingCount: 0,
      reviewing: 0, reviewingCount: 0,
      paidThisMonth: 0, paidCount: 0,
      returned: 0, returnedCount: 0,
      missingReceipt: 0, total: 0, count: items.value.length
    }
    for (const item of items.value) {
      const amount = toNumber(item.amount)
      result.total += amount
      if (PENDING.includes(item.status)) {
        result.pending += amount
        result.pendingCount += 1
      } else if (item.status === '审批中') {
        result.reviewing += amount
        result.reviewingCount += 1
      } else if (item.status === '已到账') {
        if (!item.reimbursed_on || item.reimbursed_on >= monthStart) {
          result.paidThisMonth += amount
          result.paidCount += 1
        }
      } else if (item.status === '已退回') {
        result.returned += amount
        result.returnedCount += 1
      }
      if (!item.receipts?.length && item.status !== '已到账') result.missingReceipt += 1
    }
    result.inFlight = result.pending + result.reviewing
    return result
  })

  const tagStats = computed(() => {
    const map = new Map(tagCatalog.value.map(tag => [tag.id, {
      id: tag.id,
      name: tag.name,
      count: 0,
      total: 0,
      pending: 0,
      paid: 0,
      returned: 0
    }]))
    const untagged = { id: null, name: '未打标签', count: 0, total: 0, pending: 0, paid: 0, returned: 0 }
    for (const item of items.value) {
      const amount = toNumber(item.amount)
      const targets = item.tags?.length ? item.tags.map(tag => map.get(tag.id)).filter(Boolean) : [untagged]
      for (const target of targets) {
        target.count += 1
        target.total += amount
        if (IN_FLIGHT.includes(item.status)) target.pending += amount
        if (item.status === '已到账') target.paid += amount
        if (item.status === '已退回') target.returned += amount
      }
    }
    const list = [...map.values()]
    if (untagged.count) list.push(untagged)
    return list.sort((a, b) => b.total - a.total)
  })

  return {
    items, fundCatalog, tagCatalog, loading, error, funds, activeFunds, closedFunds, isClosedFund, summary, tagStats,
    activeStatus, activeFund,
    load, create, update, remove, restore,
    addReceipt, removeReceipt, renameReceipt,
    createFund, updateFund, removeFund,
    createTag, updateTag, removeTag
  }
})
