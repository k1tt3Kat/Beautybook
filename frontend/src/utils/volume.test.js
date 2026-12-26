import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validateVolume,
  getVolumeMeta,
  formatVolume
} from './volume.js';

const validCases = [
  ['Полный объём', '50', '50', 'ml'],
  ['Частичный остаток', '50', '35', 'ml'],
  ['Нулевой остаток', '50', '0', 'ml'],
  ['Дробный объём', '50.125', '12.375', 'ml'],
  ['Десятичная запятая', '50,5', '25,5', 'ml'],
  ['Объём в граммах', '30.5', '10.25', 'g'],
  ['Штучное средство', '10', '3', 'pcs'],
  ['Нулевой остаток в штуках', '10', '0', 'pcs'],
  ['Минимальный объём', '0.001', '0.001', 'ml'],
  ['Максимальный объём', '999999999.999', '999999999.999', 'ml'],
  ['Неизвестный объём', '', '', ''],
  ['Отсутствующие значения', null, null, null]
];

for (const [name, initial, remaining, unit] of validCases) {
  test(`Валидация: ${name}`, () => {
    assert.equal(
      validateVolume(initial, remaining, unit),
      null
    );
  });
}

const invalidCases = [
  ['Отрицательный начальный объём', '-50', '10', 'ml'],
  ['Нулевой начальный объём', '0', '0', 'ml'],
  ['Отрицательный остаток', '50', '-1', 'ml'],
  ['Остаток больше начального объёма', '50', '51', 'ml'],
  ['Некорректная единица', '50', '10', 'kg'],
  ['Единица в верхнем регистре', '50', '10', 'ML'],
  ['Дробное количество штук', '10.5', '3', 'pcs'],
  ['Дробный остаток в штуках', '10', '3.5', 'pcs'],
  ['Превышение точности', '50.0001', '10', 'ml'],
  ['Превышение точности остатка', '50', '10.0001', 'ml'],
  ['Превышение максимума', '1000000000', '10', 'ml'],
  ['Текст вместо числа', 'abc', '10', 'ml'],
  ['Экспоненциальная запись', '1e2', '10', 'ml'],
  ['Только начальный объём', '50', '', ''],
  ['Только остаток', '', '10', ''],
  ['Только единица', '', '', 'ml'],
  ['Без начального объёма', '', '10', 'ml'],
  ['Без остатка', '50', '', 'ml'],
  ['Без единицы', '50', '10', '']
];

for (const [name, initial, remaining, unit] of invalidCases) {
  test(`Валидация: ${name}`, () => {
    assert.equal(
      typeof validateVolume(initial, remaining, unit),
      'string'
    );
  });
}

test('Расчёт остатка: 70%', () => {
  const result = getVolumeMeta({
    initialVolume: '50',
    remainingVolume: '35',
    volumeUnit: 'ml'
  });

  assert.deepEqual(result, {
    initial: 50,
    remaining: 35,
    unit: 'мл',
    percentage: 70,
    isEmpty: false,
    isLow: false
  });
});

test('Расчёт остатка: 100%', () => {
  const result = getVolumeMeta({
    initialVolume: 50,
    remainingVolume: 50,
    volumeUnit: 'ml'
  });

  assert.equal(result.percentage, 100);
  assert.equal(result.isLow, false);
});

test('Средство заканчивается', () => {
  const result = getVolumeMeta({
    initialVolume: 50,
    remainingVolume: 5,
    volumeUnit: 'ml'
  });

  assert.equal(result.percentage, 10);
  assert.equal(result.isLow, true);
  assert.equal(result.isEmpty, false);
});

test('Средство закончилось', () => {
  const result = getVolumeMeta({
    initialVolume: 50,
    remainingVolume: 0,
    volumeUnit: 'ml'
  });

  assert.equal(result.percentage, 0);
  assert.equal(result.isEmpty, true);
  assert.equal(result.isLow, false);
});

test('Неизвестный объём', () => {
  assert.equal(getVolumeMeta({
    initialVolume: null,
    remainingVolume: null,
    volumeUnit: null
  }), null);
});

test('Старое средство без полей объёма', () => {
  assert.equal(getVolumeMeta({}), null);
});

test('Некорректный остаток', () => {
  assert.equal(getVolumeMeta({
    initialVolume: 50,
    remainingVolume: 60,
    volumeUnit: 'ml'
  }), null);
});

test('Форматирование целого числа', () => {
  assert.equal(formatVolume(50), '50');
});

test('Форматирование дробного числа', () => {
  assert.equal(formatVolume(12.375), '12,375');
});
