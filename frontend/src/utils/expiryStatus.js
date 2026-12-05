const STATUS_MAP = {
  valid: {
    code: 'valid',
    label: 'Действует',
    hint: 'Срок годности в порядке',
  },
  expiring_soon: {
    code: 'expiring_soon',
    label: 'Истекает ≤ 30 дн.',
    hint: 'Использовать в первую очередь',
  },
  expired: {
    code: 'expired',
    label: 'Просрочено',
    hint: 'Пора выбросить или заменить',
  },
};

export function getExpiryMeta(item) {
  if (item?.expiryStatus && STATUS_MAP[item.expiryStatus]) {
    return STATUS_MAP[item.expiryStatus];
  }

  if (!item?.expirationDate) {
    return STATUS_MAP.valid;
  }

  const [y, m, d] = String(item.expirationDate).slice(0, 10).split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((target - today) / 86400000);

  if (daysLeft < 0) return STATUS_MAP.expired;
  if (daysLeft <= 30) return STATUS_MAP.expiring_soon;
  return STATUS_MAP.valid;
}
