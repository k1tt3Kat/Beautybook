const express = require('express');
const { positiveId, readVolumeAmount } = require('./item-input');

const routineTypes = new Set(['morning', 'evening']);
const routineDetails = { items: { orderBy: { position: 'asc' } } };
const historyDetails = {
  routine: { select: { routineType: true } },
  usage: {
    orderBy: { itemId: 'asc' },
    include: { item: { select: { name: true } } },
  },
};

function routineResponse({ id, routineType, items }) {
  return {
    id,
    routineType,
    items: items.map(({ itemId, position, usageAmount }) => ({ itemId, position, usageAmount })),
  };
}

function historyResponse({ id, routineId, executionDate, executedAt, routine, usage }) {
  return {
    id,
    routineId,
    routineType: routine.routineType,
    executionDate: executionDate.toISOString().slice(0, 10),
    executedAt,
    items: usage.map(({ itemId, item, usedAmount, volumeUnit }) => ({
      itemId, name: item.name, usedAmount, volumeUnit,
    })),
  };
}

function readComposition(body) {
  if (!Array.isArray(body?.items)) return null;
  const items = [];
  const itemIds = new Set();
  const positions = new Set();
  for (const entry of body.items) {
    const { itemId, position, usageAmount } = entry ?? {};
    const amount = readVolumeAmount(usageAmount);
    if (!Number.isInteger(itemId) || !positiveId(itemId) || itemIds.has(itemId) ||
        !Number.isInteger(position) || !positiveId(position) || positions.has(position) ||
        amount === null || amount.isZero()) return null;

    items.push({ itemId, position, usageAmount: amount });
    itemIds.add(itemId);
    positions.add(position);
  }
  return items;
}

async function lockRoutine(tx, id, userId) {
  const rows = await tx.$queryRaw`
    SELECT routine_id FROM routine
    WHERE routine_id = ${id} AND user_id = ${userId}
    FOR UPDATE
  `;
  return rows.length > 0;
}

function postgresError(error) {
  const cause = error.meta?.driverAdapterError?.cause;
  return {
    code: cause?.originalCode ?? error.meta?.code,
    message: cause?.originalMessage ?? error.meta?.message,
  };
}

const executionFailures = [
  ['Рутина не найдена', 404],
  ['Рутина не содержит средств', 409],
  ['Рутина уже выполнена сегодня', 409],
  ['Не указан объём средства:', 409],
  ['Средство просрочено:', 409],
  ['Некорректное количество расхода', 409],
  ['Штучный расход должен быть целым', 409],
  ['Недостаточный остаток средства:', 409],
];

module.exports = function routineRouter(prisma, requireSession) {
  const router = express.Router();
  router.use(['/routines', '/usage-history'], requireSession);

  router.param('routineId', (req, res, next, value) => {
    req.routineId = positiveId(value);
    if (!req.routineId) return res.status(400).json({ message: 'Некорректный номер рутины.' });
    next();
  });

  router.get('/routines', async (req, res) => {
    const routines = await prisma.routine.findMany({
      where: { userId: req.user.id },
      orderBy: { routineType: 'desc' },
      include: routineDetails,
    });
    res.json(routines.map(routineResponse));
  });

  router.post('/routines', async (req, res) => {
    const routineType = req.body?.routineType;
    if (!routineTypes.has(routineType)) return res.status(400).json({ message: 'Выбери утреннюю или вечернюю рутину.' });

    const routine = await prisma.routine.create({
      data: { userId: req.user.id, routineType },
      include: routineDetails,
    });
    res.status(201).json(routineResponse(routine));
  });

  router.get('/routines/:routineId', async (req, res) => {
    const routine = await prisma.routine.findUnique({
      where: { id: req.routineId, userId: req.user.id },
      include: routineDetails,
    });
    if (!routine) return res.status(404).json({ message: 'Рутина не найдена.' });
    res.json(routineResponse(routine));
  });

  router.put('/routines/:routineId/items', async (req, res) => {
    const items = readComposition(req.body);
    if (!items) return res.status(400).json({ message: 'Проверь средства, порядок и количество расхода.' });
    const routineId = req.routineId;
    const userId = req.user.id;

    const result = await prisma.$transaction(async tx => {
      if (!(await lockRoutine(tx, routineId, userId))) return { status: 404, message: 'Рутина не найдена.' };

      if (items.length) {
        const ids = items.map(({ itemId }) => itemId);
        const ownedItems = await tx.$queryRaw`
          SELECT item_id AS "itemId", volume_unit AS "volumeUnit"
          FROM cosmetic_item
          WHERE user_id = ${userId} AND item_id = ANY(${ids}::int[])
          ORDER BY item_id
          FOR UPDATE
        `;
        if (ownedItems.length !== items.length) return { status: 404, message: 'Средство не найдено.' };
        const units = new Map(ownedItems.map(({ itemId, volumeUnit }) => [itemId, volumeUnit]));
        if (items.some(item => !units.get(item.itemId))) {
          return { status: 409, message: 'Сначала укажи объём каждого средства.' };
        }
        if (items.some(item => units.get(item.itemId) === 'pcs' && !item.usageAmount.isInteger())) {
          return { status: 400, message: 'Штучный расход должен быть целым.' };
        }
      }

      await tx.routineItem.deleteMany({ where: { routineId, userId } });
      if (items.length) {
        await tx.routineItem.createMany({ data: items.map(item => ({ ...item, routineId, userId })) });
      }
      return { routine: await tx.routine.findUnique({ where: { id: routineId, userId }, include: routineDetails }) };
    });

    if (result.message) return res.status(result.status).json({ message: result.message });
    res.json(routineResponse(result.routine));
  });

  router.delete('/routines/:routineId', async (req, res) => {
    const { count } = await prisma.routine.deleteMany({ where: { id: req.routineId, userId: req.user.id } });
    if (!count) return res.status(404).json({ message: 'Рутина не найдена.' });
    res.status(204).end();
  });

  router.post('/routines/:routineId/execute', async (req, res) => {
    const userId = req.user.id;
    try {
      const result = await prisma.$transaction(async tx => {
        const [{ id }] = await tx.$queryRaw`SELECT execute_routine(${userId}::int, ${req.routineId}::int) AS id`;
        return tx.routineExecution.findUniqueOrThrow({ where: { id, userId }, include: historyDetails });
      });
      res.status(201).json(historyResponse(result));
    } catch (error) {
      const { code, message } = postgresError(error);
      if (error.code === 'P2010' && code === 'P0001') {
        const failure = executionFailures.find(([prefix]) => message?.startsWith(prefix));
        if (failure) return res.status(failure[1]).json({ message });
      }
      throw error;
    }
  });

  router.get('/usage-history', async (req, res) => {
    const executions = await prisma.routineExecution.findMany({
      where: { userId: req.user.id },
      orderBy: [{ executedAt: 'desc' }, { id: 'desc' }],
      include: historyDetails,
    });
    res.json(executions.map(historyResponse));
  });

  router.use((error, req, res, next) => {
    const { code } = postgresError(error);
    if (error.code === 'P2002' || (error.code === 'P2010' && code === '23505')) {
      return res.status(409).json({ message: 'Запись с такими данными уже существует.' });
    }
    if (error.code === 'P2003' || (error.code === 'P2010' && code === '23503')) {
      return res.status(409).json({ message: 'Операцию блокируют связанные записи или история использования.' });
    }
    if (error.code === 'P2004' || (error.code === 'P2010' && ['23514', '22003'].includes(code))) {
      return res.status(400).json({ message: 'Данные нарушают ограничения базы.' });
    }
    next(error);
  });

  return router;
};

