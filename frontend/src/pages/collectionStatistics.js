const DAY_MS = 24 * 60 * 60 * 1000

const categories = [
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

function parseExpirationDate(value) {
  if (typeof value !== 'string') {
    return NaN
  }

  const date = new Date(`${value}T00:00:00Z`)
  const timestamp = date.getTime()

  if (Number.isNaN(timestamp) || date.toISOString().slice(0, 10) !== value) {
    return NaN
  }

  return timestamp
}

// В items передаётся коллекция текущего пользователя.
export function getCollectionStatistics(items, today = new Date()) {
  const year = today.getUTCFullYear()
  const month = today.getUTCMonth()

  // Сравниваем календарные даты по UTC.
  const todayTimestamp = Date.UTC(year, month, today.getUTCDate())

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

    const expiration = parseExpirationDate(item.expirationDate)

    if (Number.isNaN(expiration)) {
      unknownExpiration += 1
      continue
    }

    const daysLeft = (expiration - todayTimestamp) / DAY_MS

    if (daysLeft < 0) {
      expired += 1
      continue
    }

    if (daysLeft <= 30) {
      expiringSoon += 1
    } else {
      active += 1
    }

    const expirationMonth = monthsByKey.get(item.expirationDate.slice(0, 7))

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
