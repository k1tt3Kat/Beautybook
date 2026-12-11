import test from 'node:test'
import assert from 'node:assert/strict'
import { getCollectionStatistics } from './collectionStatistics.js'

const today = new Date('2026-12-01T00:30:00Z')

test('Пустая коллекция даёт нулевые показатели', () => {
  const stats = getCollectionStatistics([], today)

  assert.equal(stats.total, 0)
  assert.equal(stats.expired, 0)
  assert.equal(stats.expiringSoon, 0)
  assert.equal(stats.expiredPercent, 0)
  assert.equal(stats.categoryCounts.length, 8)
})

test('Границы срока годности по UTC: −1, 0, 30 и 31 день', () => {
  const cases = [
    { daysLeft: -1, expirationDate: '2026-11-30', status: 'expired' },
    { daysLeft: 0, expirationDate: '2026-12-01', status: 'expiringSoon' },
    { daysLeft: 30, expirationDate: '2026-12-31', status: 'expiringSoon' },
    { daysLeft: 31, expirationDate: '2027-01-01', status: 'active' },
  ]

  for (const { daysLeft, expirationDate, status } of cases) {
    const stats = getCollectionStatistics([{ categoryId: 1, expirationDate }], today)
    const actual = [stats.expired, stats.expiringSoon, stats.active]
    const expected = ['expired', 'expiringSoon', 'active'].map((key) => Number(key === status))

    assert.deepEqual(actual, expected, `Дней до окончания: ${daysLeft}`)
  }

  const items = cases.map(({ expirationDate }) => ({ categoryId: 1, expirationDate }))
  const stats = getCollectionStatistics(items, today)

  assert.equal(stats.total, 4)
  assert.equal(stats.expiredPercent, 25)
})

test('Средства группируются по категориям и месяцам', () => {
  const items = [
    { categoryId: 1, expirationDate: '2026-12-15' },
    { categoryId: 1, expirationDate: '2027-01-15' },
    { categoryId: 8, expirationDate: '2027-01-20' },
  ]
  const stats = getCollectionStatistics(items, today)

  assert.deepEqual(stats.categoryCounts.map(({ count }) => count), [2, 0, 0, 0, 0, 0, 0, 1])
  assert.equal(stats.monthCounts.length, 12)
  assert.equal(stats.monthCounts[0].key, '2026-12')
  assert.equal(stats.monthCounts.find(({ key }) => key === '2026-12').count, 1)
  assert.equal(stats.monthCounts.find(({ key }) => key === '2027-01').count, 2)
})

test('Срок после вскрытия меняет статус, месяц и долю просроченных', () => {
  const items = [
    { categoryId: 1, expirationDate: '2027-05-01', openedAt: '2026-10-30', paoMonths: 1 },
    { categoryId: 1, expirationDate: '2027-05-01', openedAt: '2026-11-30', paoMonths: 1 },
    { categoryId: 8, expirationDate: '2027-05-01', openedAt: null, paoMonths: 1 },
    { categoryId: 8, expirationDate: '2026-12-15', openedAt: '2026-11-30', paoMonths: 2 },
  ]
  const stats = getCollectionStatistics(items, today)

  assert.equal(stats.total, 4)
  assert.equal(stats.expired, 1)
  assert.equal(stats.expiringSoon, 2)
  assert.equal(stats.active, 1)
  assert.equal(stats.expiredPercent, 25)
  assert.equal(stats.monthCounts.find(({ key }) => key === '2026-12').count, 2)
  assert.equal(stats.monthCounts.find(({ key }) => key === '2027-05').count, 1)
})
