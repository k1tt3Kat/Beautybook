import test from 'node:test'
import assert from 'node:assert/strict'
import { getCollectionStatistics } from './collectionStatistics.js'

const today = new Date(2026, 11, 4)

test('Пустая коллекция даёт нулевые показатели', () => {
  const stats = getCollectionStatistics([], today)

  assert.equal(stats.total, 0)
  assert.equal(stats.expired, 0)
  assert.equal(stats.expiringSoon, 0)
  assert.equal(stats.expiredPercent, 0)
  assert.equal(stats.categoryCounts.length, 8)
})

test('Сроки сегодня и через 30 дней считаются истекающими', () => {
  const items = [
    { category_id: 1, expiration_date: '2026-12-03' },
    { category_id: 1, expiration_date: '2026-12-04' },
    { category_id: 3, expiration_date: '2027-01-03' },
    { category_id: 6, expiration_date: '2027-01-04' },
  ]
  const stats = getCollectionStatistics(items, today)

  assert.equal(stats.total, 4)
  assert.equal(stats.expired, 1)
  assert.equal(stats.expiringSoon, 2)
  assert.equal(stats.active, 1)
  assert.equal(stats.expiredPercent, 25)
})

test('Средства группируются по категориям и месяцам', () => {
  const items = [
    { category_id: 1, expiration_date: '2026-12-15' },
    { category_id: 1, expiration_date: '2027-01-15' },
    { category_id: 8, expiration_date: '2027-01-20' },
  ]
  const stats = getCollectionStatistics(items, today)

  assert.deepEqual(stats.categoryCounts.map(({ count }) => count), [2, 0, 0, 0, 0, 0, 0, 1])
  assert.equal(stats.monthCounts.length, 12)
  assert.equal(stats.monthCounts.find(({ key }) => key === '2026-12').count, 1)
  assert.equal(stats.monthCounts.find(({ key }) => key === '2027-01').count, 2)
})
