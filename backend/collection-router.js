const express = require('express');

// Проверка номера категории или средства
function positiveId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) return undefined;
  const id = Number(value);
  return id <= 2147483647 ? id : undefined;
}

// Проверка полей, которые пришли из формы
function readItem(body) {
  const { name, brand, categoryId, expirationDate } = body ?? {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 255) return;
  if (brand != null && (typeof brand !== 'string' || brand.trim().length > 100)) return;
  if (!Number.isInteger(categoryId) || !positiveId(categoryId)) return;
  if (typeof expirationDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(expirationDate)) return;

  const date = new Date(expirationDate);
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 ||
      date.toISOString().slice(0, 10) !== expirationDate) return;

  return { name: name.trim(), brand: brand?.trim() || null, categoryId, expirationDate: date };
}

// Подсчёт срока годности перед отправкой ответа
function itemResponse(item) {
  const { userId, expirationDate, ...fields } = item;
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const daysLeft = (expirationDate.getTime() - today) / 86400000;
  let expiryStatus = 'valid';
  if (daysLeft < 0) expiryStatus = 'expired';
  else if (daysLeft <= 30) expiryStatus = 'expiring_soon';

  return { ...fields, expirationDate: expirationDate.toISOString().slice(0, 10), expiryStatus };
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

  // Редактирование своего средства
  router.put('/items/:id', async (req, res) => {
    const data = readItem(req.body);
    if (!data) return res.status(400).json({ message: 'Проверь название, бренд, категорию и дату.' });
    const item = await prisma.cosmeticItem.update({ where: { id: req.itemId, userId: req.user.id }, data });
    res.json(itemResponse(item));
  });

  // Удаление своего средства
  router.delete('/items/:id', async (req, res) => {
    const { count } = await prisma.cosmeticItem.deleteMany({ where: { id: req.itemId, userId: req.user.id } });
    if (!count) return res.status(404).json({ message: 'Средство не найдено.' });
    res.status(204).end();
  });

  return router;
};
