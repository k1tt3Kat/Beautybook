const STATUS_MAP = {
  valid: {
    code: 'valid',
    label: 'В норме',
    hint: 'Срок годности в порядке',
  },
  expiring_soon: {
    code: 'expiring_soon',
    label: 'Скоро истекает',
    hint: 'Срок годности истечет в течение 30 дней',
  },
  expired: {
    code: 'expired',
    label: 'Просрочено',
    hint: 'Пора выбросить или заменить',
  },
};

function parseDate(value) {
  if (typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(value + 'T00:00:00Z');

  if (Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return date;
}

export function getEffectiveExpirationDate(item) {
  const expiration = parseDate(item?.expirationDate);

  if (!expiration) {
    return null;
  }

  const opened = parseDate(item.openedAt);
  const pao = item.paoMonths;

  if (!opened || !Number.isInteger(pao) ||
      pao <= 0 || pao > 2147483647) {
    return item.expirationDate;
  }

  const monthsDifference =
    (expiration.getUTCFullYear() -
      opened.getUTCFullYear()) * 12 +
    expiration.getUTCMonth() -
    opened.getUTCMonth();

  if (pao > monthsDifference) {
    return item.expirationDate;
  }

  const target = new Date(opened);
  const originalDay = opened.getUTCDate();

  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + pao);

  const lastDay = new Date(target);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);

  target.setUTCDate(
    Math.min(originalDay, lastDay.getUTCDate())
  );

  if (target < expiration) {
    return target.toISOString().slice(0, 10);
  }

  return item.expirationDate;
}

export function getExpiryMeta(item, now = new Date()) {
  const effectiveDate = getEffectiveExpirationDate(item);

  if (!effectiveDate) {
    return STATUS_MAP.valid;
  }

  const targetUtc = parseDate(effectiveDate).getTime();

  const todayUtc = parseDate(
    now.toISOString().slice(0, 10)
  ).getTime();

  const daysLeft = Math.round(
    (targetUtc - todayUtc) / 86400000
  );

  if (daysLeft < 0) return STATUS_MAP.expired;
  if (daysLeft <= 30) return STATUS_MAP.expiring_soon;

  return STATUS_MAP.valid;
}