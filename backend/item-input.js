const { Prisma } = require('@prisma/client');

function positiveId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) return undefined;
  const id = Number(value);
  return id <= 2147483647 ? id : undefined;
}

// Ограничиваем точность до записи в PostgreSQL, чтобы избежать округления.
function readVolumeAmount(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const text = String(value);
  if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(text)) return null;
  return new Prisma.Decimal(text);
}

module.exports = { positiveId, readVolumeAmount };

