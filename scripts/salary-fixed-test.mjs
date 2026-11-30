import assert from 'node:assert/strict'
import { calculateFixedSalarySnapshot } from '../src/utils/salary-calculator.js'

const salary = { amount: 12000, currency: 'CNY' }
const settings = { work_start: '09:00', work_end: '18:00', workdays: '1,2,3,4,5' }

const noon = new Date(2026, 10, 17, 12, 0, 0) // Tuesday
const day = calculateFixedSalarySnapshot(salary, settings, noon)
assert.equal(day.isWorkday, true)
assert.equal(day.status, 'fixed')
assert.equal(day.monthlyDays, 21)
assert.ok(Math.abs(day.dailySalary - 12000 / 21) < 1e-9)
assert.ok(Math.abs(day.earned - (12000 / 21) / 9 * 3) < 1e-9)
assert.ok(day.monthlyEarned > day.earned)

const weekend = calculateFixedSalarySnapshot(salary, settings, new Date(2026, 10, 21, 12, 0, 0))
assert.equal(weekend.isWorkday, false)
assert.equal(weekend.earned, 0)

const beforeWork = calculateFixedSalarySnapshot(salary, settings, new Date(2026, 10, 17, 8, 0, 0))
assert.equal(beforeWork.earned, 0)

console.log('fixed salary ok')
