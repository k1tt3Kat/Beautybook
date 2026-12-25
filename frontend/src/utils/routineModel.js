export const ROUTINE_TYPES = [
  { type: 'morning', label: 'Утренний уход' },
  { type: 'evening', label: 'Вечерний уход' },
]

export const UNIT_LABELS = {
  ml: 'мл',
  g: 'г',
  pcs: 'шт.',
}

export function hasVolume(item) {
  return item?.initialVolume != null &&
    item.remainingVolume != null &&
    Object.hasOwn(UNIT_LABELS, item.volumeUnit)
}

export function toDraft(routine) {
  return [...routine.items]
    .sort((a, b) => a.position - b.position)
    .map(item => ({ itemId: item.itemId, usageAmount: String(item.usageAmount) }))
}

export function moveItem(items, index, direction) {
  const target = index + direction
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items
  }

  const next = [...items]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export function buildComposition(draft, products) {
  const byId = new Map(products.map(item => [item.id, item]))
  const ids = new Set()

  const items = draft.map((entry, index) => {
    const product = byId.get(entry.itemId)
    if (!product || ids.has(entry.itemId)) {
      throw new Error('В составе есть недоступное или повторяющееся средство.')
    }
    ids.add(entry.itemId)

    if (!hasVolume(product)) {
      throw new Error(`Укажи объём средства «${product.name}» в коллекции.`)
    }

    const usageAmount = String(entry.usageAmount).trim().replace(',', '.')
    if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(usageAmount) || Number(usageAmount) <= 0) {
      throw new Error(`Укажи положительный расход для «${product.name}» (до трёх знаков после запятой).`)
    }
    if (product.volumeUnit === 'pcs' && !Number.isInteger(Number(usageAmount))) {
      throw new Error(`Расход средства «${product.name}» должен быть целым.`)
    }

    return { itemId: entry.itemId, position: index + 1, usageAmount }
  })

  return { items }
}

export function isCompositionChanged(draft, routine) {
  const saved = toDraft(routine)
  return draft.length !== saved.length ||
    draft.some((entry, index) => {
      const current = saved[index]
      return entry.itemId !== current.itemId ||
        entry.usageAmount !== current.usageAmount
    })
}
