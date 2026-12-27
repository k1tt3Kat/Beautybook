import { getEffectiveExpirationDate, getExpiryMeta } from '../utils/expiryStatus.js'

const defaultCategories = [
  { id: 1, name: 'Уход за лицом' },
  { id: 2, name: 'Макияж для лица' },
  { id: 3, name: 'Глаза и брови' },
  { id: 4, name: 'Губы' },
  { id: 5, name: 'Уход за телом' },
  { id: 6, name: 'Уход за волосами' },
  { id: 7, name: 'Солнцезащита' },
  { id: 8, name: 'Ароматы' },
]

const monthFormat = new Intl.DateTimeFormat('ru-RU', {
  month: 'short',
  timeZone: 'UTC',
})

// В items передаётся коллекция текущего пользователя.
export function getCollectionStatistics(items, today = new Date(), categories = defaultCategories) {
  const year = today.getUTCFullYear()
  const month = today.getUTCMonth()

  const categoryCounts = categories.map((category) => ({
    ...category,
    count: 0,
  }))
  const categoriesById = new Map(
    categoryCounts.map((category) => [category.id, category]),
  )

  const monthCounts = Array.from({ length: 12 }, (_, offset) => {
    const date = new Date(Date.UTC(year, month + offset, 1))

    return {
      key: date.toISOString().slice(0, 7),
      label: monthFormat.format(date),
      count: 0,
    }
  })
  const monthsByKey = new Map(monthCounts.map((entry) => [entry.key, entry]))

  let active = 0
  let expiringSoon = 0
  let expired = 0
  let unknownExpiration = 0

  for (const item of items) {
    const category = categoriesById.get(Number(item.categoryId))

    if (category) {
      category.count += 1
    }

    const effectiveDate = getEffectiveExpirationDate(item)

    if (!effectiveDate) {
      unknownExpiration += 1
      continue
    }

    const { code } = getExpiryMeta(item, today)

    if (code === 'expired') {
      expired += 1
      continue
    }

    if (code === 'expiring_soon') {
      expiringSoon += 1
    } else {
      active += 1
    }

    const expirationMonth = monthsByKey.get(effectiveDate.slice(0, 7))

    if (expirationMonth) {
      expirationMonth.count += 1
    }
  }

  const total = items.length
  const expiredPercent = total === 0
    ? 0
    : Math.round((expired / total) * 10000) / 100

  return {
    total,
    active,
    expiringSoon,
    expired,
    unknownExpiration,
    expiredPercent,
    categoryCounts,
    monthCounts,
  }
}
