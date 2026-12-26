const { readVolumeAmount } = require('./item-input');

function readExpectedVolume(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const {
    initialVolume,
    remainingVolume,
    volumeUnit,
  } = value;

  if (
    initialVolume === null &&
    remainingVolume === null &&
    volumeUnit === null
  ) {
    return {
      initialVolume: null,
      remainingVolume: null,
      volumeUnit: null,
    };
  }

  const initial = readVolumeAmount(initialVolume);
  const remaining = readVolumeAmount(remainingVolume);

  if (
    !initial ||
    initial.isZero() ||
    !remaining ||
    remaining.gt(initial) ||
    !['ml', 'g', 'pcs'].includes(volumeUnit)
  ) {
    return null;
  }

  if (
    volumeUnit === 'pcs' &&
    (!initial.isInteger() || !remaining.isInteger())
  ) {
    return null;
  }

  return {
    initialVolume: initial,
    remainingVolume: remaining,
    volumeUnit,
  };
}

function equalAmount(current, expected) {
  if (current === null || expected === null) {
    return current === expected;
  }

  return current.equals(expected);
}

function equalVolume(current, expected) {
  return (
    equalAmount(current.initialVolume, expected.initialVolume) &&
    equalAmount(current.remainingVolume, expected.remainingVolume) &&
    current.volumeUnit === expected.volumeUnit
  );
}

async function updateCosmeticItem(
  prisma,
  itemId,
  userId,
  data,
  expectedVolume
) {
  const changesVolume = [
    'initialVolume',
    'remainingVolume',
    'volumeUnit',
  ].some(field => Object.hasOwn(data, field));

  const expected = changesVolume
    ? readExpectedVolume(expectedVolume)
    : null;

  if (changesVolume && !expected) {
    return {
      status: 400,
      message: 'Не указано корректное исходное состояние объёма.',
    };
  }

  return prisma.$transaction(async tx => {
    // Блокируем средство до проверки и изменения остатка.
    const rows = await tx.$queryRaw`
      SELECT
        item_id AS "id",
        initial_volume AS "initialVolume",
        remaining_volume AS "remainingVolume",
        volume_unit AS "volumeUnit"
      FROM cosmetic_item
      WHERE item_id = ${itemId}
        AND user_id = ${userId}
      FOR UPDATE
    `;

    if (!rows.length) {
      return {
        status: 404,
        message: 'Средство не найдено.',
      };
    }

    const current = rows[0];

    if (changesVolume) {
      if (!equalVolume(current, expected)) {
        return {
          status: 409,
          message: 'Объём средства уже изменился. Обновите коллекцию и повторите редактирование.',
        };
      }

      if (current.volumeUnit !== data.volumeUnit) {
        const routineItem = await tx.routineItem.findFirst({
          where: {
            itemId,
            userId,
          },
          select: {
            routineId: true,
          },
        });

        if (routineItem) {
          return {
            status: 409,
            message: 'Нельзя изменить единицу измерения или удалить объём средства, пока оно входит в рутину.',
          };
        }
      }
    }

    const item = await tx.cosmeticItem.update({
      where: {
        id: itemId,
        userId,
      },
      data,
    });

    return {
      status: 200,
      item,
    };
  }, {
    isolationLevel: 'ReadCommitted',
    maxWait: 10000,
    timeout: 30000,
  });
}

module.exports = {
  readExpectedVolume,
  equalVolume,
  updateCosmeticItem,
};
