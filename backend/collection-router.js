const express = require('express');
const {
  getEffectiveExpirationDate,
  getExpiryMeta,
} = require('../frontend/src/utils/expiryStatus.js');
const { updateCosmeticItem } = require('./inventory-service');

const { positiveId, readVolumeAmount } = require('./item-input');

// Проверка даты из формы
function parseCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 ||
    date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return date;
}

// Проверка полей, которые пришли из формы
function readItem(body) {
  const {
    name,
    brand,
    categoryId,
    expirationDate,
    openedAt,
    paoMonths,
    imageUrl,
    initialVolume,
    remainingVolume,
    volumeUnit,
  } = body ?? {};

  if (typeof name !== 'string' || !name.trim() || name.trim().length > 255) return;
  if (brand != null && (typeof brand !== 'string' || brand.trim().length > 100)) return;
  if (!Number.isInteger(categoryId) || !positiveId(categoryId)) return;

  const date = parseCalendarDate(expirationDate);
  if (!date) return;

  const openedDate = openedAt == null ? null : parseCalendarDate(openedAt);
  const todayUtc = new Date().toISOString().slice(0, 10);
  if (openedAt != null && (!openedDate || openedAt > todayUtc)) return;

  if (paoMonths != null && (!Number.isInteger(paoMonths) || !positiveId(paoMonths))) return;

  const data = {
    name: name.trim(),
    brand: brand?.trim() || null,
    categoryId,
    expirationDate: date,
    openedAt: openedDate,
    paoMonths: paoMonths ?? null,
  };

  // Проверка и сохранение ссылки на фотографию
  if (imageUrl !== undefined) {
    if (imageUrl !== null && typeof imageUrl !== 'string') return;

    const photo = imageUrl?.trim() || null;

    if (photo !== null) {
      try {
        const url = new URL(photo);
        if (url.protocol !== 'https:') return;
      } catch {
        return;
      }
    }

    data.imageUrl = photo;
  }

  if ([initialVolume, remainingVolume, volumeUnit].some(value => value !== undefined)) {
    if (initialVolume === null && remainingVolume === null && volumeUnit === null) {
      Object.assign(data, { initialVolume: null, remainingVolume: null, volumeUnit: null });
    } else {
      const initial = readVolumeAmount(initialVolume);
      const remaining = readVolumeAmount(remainingVolume);
      if (!initial || initial.isZero() || !remaining || remaining.gt(initial) ||
          !['ml', 'g', 'pcs'].includes(volumeUnit)) return;
      if (volumeUnit === 'pcs' && (!initial.isInteger() || !remaining.isInteger())) return;
      Object.assign(data, { initialVolume: initial, remainingVolume: remaining, volumeUnit });
    }
  }

  return data;
}

// Фактический срок и статус перед отправкой ответа
function itemResponse(item) {
  const { userId, expirationDate, openedAt, ...fields } = item;

  const response = {
    ...fields,
    expirationDate: expirationDate.toISOString().slice(0, 10),
    openedAt: openedAt ? openedAt.toISOString().slice(0, 10) : null,
  };

  return {
    ...response,
    effectiveExpirationDate: getEffectiveExpirationDate(response),
    expiryStatus: getExpiryMeta(response).code,
  };
}

module.exports = function collectionRouter(prisma, requireSession) {
  const router = express.Router();
  // Доступ к коллекции и категориям после входа
  router.use(['/categories', '/items'], requireSession);

  // Список категорий
  router.get('/categories', async (req, res) => {
    res.json(await prisma.category.findMany({ orderBy: { name: 'asc' } }));
  });

  // Список своих средств, поиск и фильтр
  router.get('/items', async (req, res) => {
    const { categoryId, search } = req.query;
    const where = { userId: req.user.id };

    if (categoryId !== undefined) {
      where.categoryId = typeof categoryId === 'string' && positiveId(categoryId);
      if (!where.categoryId) return res.status(400).json({ message: 'Некорректная категория.' });
    }

    if (search !== undefined) {
      if (typeof search !== 'string' || search.length > 255) {
        return res.status(400).json({ message: 'Некорректная строка поиска.' });
      }
      if (search.trim()) {
        const contains = search.trim().replace(/[\\%_]/g, '\\$&');
        where.OR = ['name', 'brand'].map(field => ({ [field]: { contains, mode: 'insensitive' } }));
      }
    }

    const items = await prisma.cosmeticItem.findMany({ where, orderBy: { id: 'desc' } });
    res.json(items.map(itemResponse));
  });

  // Проверка номера средства из адреса
  router.param('id', (req, res, next, value) => {
    req.itemId = positiveId(value);
    if (!req.itemId) return res.status(400).json({ message: 'Некорректный номер средства.' });
    next();
  });

  // Показ одного средства из своей коллекции
  router.get('/items/:id', async (req, res) => {
    const item = await prisma.cosmeticItem.findUnique({ where: { id: req.itemId, userId: req.user.id } });
    if (!item) return res.status(404).json({ message: 'Средство не найдено.' });
    res.json(itemResponse(item));
  });

  // Добавление средства в свою коллекцию
  router.post('/items', async (req, res) => {
    const data = readItem(req.body);
    if (!data) return res.status(400).json({ message: 'Проверь название, бренд, категорию, даты и объём.' });
    const item = await prisma.cosmeticItem.create({ data: { ...data, userId: req.user.id } });
    res.status(201).json(itemResponse(item));
  });

  // Редактирование средства с защитой от потери остатка
  router.put('/items/:id', async (req, res) => {
    const data = readItem(req.body);

    if (!data) {
      return res.status(400).json({
        message: 'Проверь название, бренд, категорию, даты и объём.',
      });
    }

    const result = await updateCosmeticItem(
      prisma,
      req.itemId,
      req.user.id,
      data,
      req.body?.expectedVolume
    );

    if (result.status !== 200) {
      return res.status(result.status).json({
        message: result.message,
      });
    }

    res.json(itemResponse(result.item));
  });

  // Удаление своего средства
  router.delete('/items/:id', async (req, res) => {
    try {
      const { itemId } = req;
      const userId = req.user.id;
      const count = await prisma.$transaction(async tx => {
        // Удаление средства меняет состав рутин через ON DELETE CASCADE.
        const routines = await tx.$queryRaw`
          SELECT r.routine_id AS id
          FROM routine r JOIN routine_item ri USING (routine_id, user_id)
          WHERE ri.item_id = ${itemId} AND ri.user_id = ${userId}
          ORDER BY r.routine_id
          FOR UPDATE OF r
        `;
        const rows = await tx.$queryRaw`
          SELECT item_id FROM cosmetic_item
          WHERE item_id = ${itemId} AND user_id = ${userId}
          FOR UPDATE
        `;
        if (!rows.length) return 0;

        const addedToRoutine = await tx.routineItem.findFirst({
          where: { itemId, userId, routineId: { notIn: routines.map(({ id }) => id) } },
          select: { routineId: true },
        });
        if (addedToRoutine) return null;

        const result = await tx.cosmeticItem.deleteMany({ where: { id: itemId, userId } });
        return result.count;
      });
      if (count === null) {
        return res.status(409).json({ message: 'Состав рутины изменился. Повтори удаление.' });
      }
      if (!count) return res.status(404).json({ message: 'Средство не найдено.' });
      res.status(204).end();
    } catch (error) {
      if (error.code === 'P2003') {
        return res.status(409).json({ message: 'Нельзя удалить средство с историей использования.' });
      }
      throw error;
    }
  });

  return router;
};
