export const VOLUME_UNITS = {
  ml: 'мл',
  g: 'г',
  pcs: 'шт.'
};

const VOLUME_PATTERN = /^\d{1,9}(?:\.\d{1,3})?$/;

export function validateVolume(initialVolume, remainingVolume, volumeUnit) {
  const initial = String(initialVolume ?? '').trim().replace(',', '.');
  const remaining = String(remainingVolume ?? '').trim().replace(',', '.');

  if (!initial && !remaining && !volumeUnit) {
    return null;
  }

  if (!initial || !remaining || !volumeUnit) {
    return 'Заполните все поля объёма или оставьте их пустыми.';
  }

  if (!Object.hasOwn(VOLUME_UNITS, volumeUnit)) {
    return 'Выберите корректную единицу измерения.';
  }

  if (!VOLUME_PATTERN.test(initial) || Number(initial) <= 0) {
    return 'Начальный объём должен быть положительным числом с точностью до 3 знаков после запятой.';
  }

  if (!VOLUME_PATTERN.test(remaining)) {
    return 'Остаток должен быть неотрицательным числом с точностью до 3 знаков после запятой.';
  }

  if (Number(remaining) > Number(initial)) {
    return 'Остаток не может превышать начальный объём.';
  }

  if (
    volumeUnit === 'pcs' &&
    (!Number.isInteger(Number(initial)) ||
      !Number.isInteger(Number(remaining)))
  ) {
    return 'Для штучных средств укажите целые числа.';
  }

  return null;
}

export function getVolumeMeta(item) {
  if (
    item.initialVolume == null ||
    item.remainingVolume == null ||
    item.volumeUnit == null
  ) {
    return null;
  }

  const initial = Number(item.initialVolume);
  const remaining = Number(item.remainingVolume);

  if (
    !Number.isFinite(initial) ||
    !Number.isFinite(remaining) ||
    initial <= 0 ||
    remaining < 0 ||
    remaining > initial ||
    !Object.hasOwn(VOLUME_UNITS, item.volumeUnit)
  ) {
    return null;
  }

  const percentage = remaining / initial * 100;

  return {
    initial,
    remaining,
    unit: VOLUME_UNITS[item.volumeUnit],
    percentage,
    isEmpty: remaining === 0,
    isLow: remaining > 0 && percentage <= 10
  };
}

export function formatVolume(value) {
  return new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: 3
  }).format(value);
}