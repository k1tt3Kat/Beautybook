import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    getEffectiveExpirationDate,
    getExpiryMeta,
} from './expiryStatus.js';
const item = {
    expirationDate: '2028-12-31',
    openedAt: '2026-01-31',
    paoMonths:6,
};

test('Оба новых поля отсутствуют', () => {
    assert.equal(getEffectiveExpirationDate({
        expirationDate: '2028-12-31',
    }), '2028-12-31');
});

test('Указана только дата вскрытия', () => {
  assert.equal(getEffectiveExpirationDate({
    ...item, paoMonths: null,
  }), '2028-12-31');
});
test('Указан только срок после вскрытия', () => {
  assert.equal(getEffectiveExpirationDate({
    ...item, openedAt: null,
  }), '2028-12-31');
});

test('Срок после вскрытия наступает раньше общего срока', () => {
  assert.equal(
    getEffectiveExpirationDate(item),
    '2026-07-31'
  );
});

test('Общий срок годности наступает раньше', () => {
  assert.equal(getEffectiveExpirationDate({
    ...item, expirationDate: '2026-05-01',
  }), '2026-05-01');
});

test('Оба срока годности совпадают', () => {
  assert.equal(getEffectiveExpirationDate({
    ...item, expirationDate: '2026-07-31',
  }), '2026-07-31');
});

test('Прибавление месяца в невисокосном году', () => {
  assert.equal(getEffectiveExpirationDate({
    ...item, paoMonths: 1,
  }), '2026-02-28');
});

test('Прибавление месяца в високосном году', () => {
  assert.equal(getEffectiveExpirationDate({
    ...item,
    openedAt: '2028-01-31',
    paoMonths: 1,
  }), '2028-02-29');
});

test('Максимальное значение PAO типа INTEGER', () => {
  assert.equal(getEffectiveExpirationDate({
    ...item, paoMonths: 2147483647,
  }), '2028-12-31');
});

test('Некорректная календарная дата', () => {
  assert.equal(getEffectiveExpirationDate({
    ...item, expirationDate: '2026-02-31',
  }), null);
});

const today = new Date('2026-12-07T12:00:00Z');

test('Средство просрочено на один день', () => {
  assert.equal(getExpiryMeta({
    expirationDate: '2026-12-06',
  }, today).code, 'expired');
});

test('Срок годности истекает сегодня', () => {
  assert.equal(getExpiryMeta({
    expirationDate: '2026-12-07',
  }, today).code, 'expiring_soon');
});

test('До окончания срока осталось 30 дней', () => {
  assert.equal(getExpiryMeta({
    expirationDate: '2027-01-06',
  }, today).code, 'expiring_soon');
});

test('До окончания срока остался 31 день', () => {
  assert.equal(getExpiryMeta({
    expirationDate: '2027-01-07',
  }, today).code, 'valid');
});

test('Средство просрочено после вскрытия', () => {
  assert.equal(
    getExpiryMeta(item, today).code,
    'expired'
  );
});

test('Старый статус не переопределяет новый расчёт', () => {
  assert.equal(getExpiryMeta({
    ...item, expiryStatus: 'valid',
  }, today).code, 'expired');
});

test('Текущая дата определяется по UTC', () => {
  assert.equal(getExpiryMeta({
    expirationDate: '2026-12-06',
  }, new Date('2026-12-07T01:00:00+05:00')).code,
  'expiring_soon');
});
