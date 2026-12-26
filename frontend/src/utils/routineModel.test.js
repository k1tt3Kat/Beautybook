import test from 'node:test'
import assert from 'node:assert/strict'
import { buildComposition, hasVolume, isCompositionChanged, moveItem, toDraft } from './routineModel.js'

const products = [
  { id: 12, name: 'Крем', initialVolume: '30', remainingVolume: '10', volumeUnit: 'ml' },
  { id: 13, name: 'Маска', initialVolume: '5', remainingVolume: '3', volumeUnit: 'pcs' },
  { id: 14, name: 'Тоник', initialVolume: null, remainingVolume: null, volumeUnit: null },
]

const routine = {
  id: 1,
  routineType: 'morning',
  items: [
    { itemId: 13, position: 2, usageAmount: '1' },
    { itemId: 12, position: 1, usageAmount: '1.250' },
  ],
}

test('Состав сортируется по сохранённой позиции', () => {
  assert.deepEqual(toDraft(routine), [
    { itemId: 12, usageAmount: '1.250' },
    { itemId: 13, usageAmount: '1' },
  ])
})

test('Перестановка создаёт уникальные последовательные позиции', () => {
  const draft = toDraft(routine)
  const moved = moveItem(draft, 1, -1)
  assert.deepEqual(buildComposition(moved, products), {
    items: [
      { itemId: 13, position: 1, usageAmount: '1' },
      { itemId: 12, position: 2, usageAmount: '1.250' },
    ],
  })
  assert.equal(draft[0].itemId, 12)
  assert.equal(moveItem(draft, 0, -1), draft)
})

test('Удаление из состава формирует новый массив без пропусков позиций', () => {
  assert.deepEqual(buildComposition(toDraft(routine).slice(1), products), {
    items: [{ itemId: 13, position: 1, usageAmount: '1' }],
  })
  assert.deepEqual(buildComposition([], products), { items: [] })
})

test('Разрешена десятичная запятая, отправляется строка с точкой', () => {
  assert.deepEqual(buildComposition([{ itemId: 12, usageAmount: '0,125' }], products), {
    items: [{ itemId: 12, position: 1, usageAmount: '0.125' }],
  })
})

test('Запрещены дубликаты и средства не из коллекции', () => {
  assert.throws(() => buildComposition([
    { itemId: 12, usageAmount: '1' }, { itemId: 12, usageAmount: '2' },
  ], products))
  assert.throws(() => buildComposition([{ itemId: 999, usageAmount: '1' }], products))
})

test('Средства без объёма нельзя добавить; нулевой остаток не равен неизвестному', () => {
  assert.equal(hasVolume(products[2]), false)
  assert.equal(hasVolume({ ...products[0], remainingVolume: '0' }), true)
  assert.throws(() => buildComposition([{ itemId: 14, usageAmount: '1' }], products))
})

test('Некорректный расход отклоняется без округления', () => {
  for (const usageAmount of ['', '0', '-1', '0.0001', '1e2', '1000000000', 'NaN']) {
    assert.throws(() => buildComposition([{ itemId: 12, usageAmount }], products))
  }
})

test('Для штучных средств расход целый', () => {
  assert.throws(() => buildComposition([{ itemId: 13, usageAmount: '0.5' }], products))
  assert.doesNotThrow(() => buildComposition([{ itemId: 13, usageAmount: '1.000' }], products))
})

test('Несохранённые изменения определяются по порядку и расходу', () => {
  const draft = toDraft(routine)
  assert.equal(isCompositionChanged(draft, routine), false)
  assert.equal(isCompositionChanged(moveItem(draft, 1, -1), routine), true)
  assert.equal(isCompositionChanged([{ ...draft[0], usageAmount: '2' }, draft[1]], routine), true)
})
