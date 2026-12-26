const express = require('express');
const {
  getEffectiveExpirationDate,
  getExpiryMeta,
} = require('../frontend/src/utils/expiryStatus.js');
const { updateCosmeticItem } = require('./inventory-service');

// Проверка номера категории или средства
function positiveId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) return undefined;
  const id = Number(value);
  return id <= 2147483647 ? id : undefined;
}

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
    if (!data) return res.status(400).json({ message: 'Проверь название, бренд, категорию и дату.' });
    const item = await prisma.cosmeticItem.create({ data: { ...data, userId: req.user.id } });
    res.status(201).json(itemResponse(item));
  });

  // Редактирование средства с защитой от потери остатка
  router.put('/items/:id', async (req, res) => {
    const data = readItem(req.body);

    if (!data) {
      return res.status(400).json({
        message: 'Проверь название, бренд, категорию и дату.',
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
    const { count } = await prisma.cosmeticItem.deleteMany({ where: { id: req.itemId, userId: req.user.id } });
    if (!count) return res.status(404).json({ message: 'Средство не найдено.' });
    res.status(204).end();
  });

  return router;
};
