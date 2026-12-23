const express = require('express');
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { createHash, randomBytes, scrypt, timingSafeEqual} = require('node:crypto');
const { promisify } = require('node:util');
const path = require('node:path');

const scryptAsync = promisify(scrypt);

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

// Тестовый эндпоинт /health
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Backend is running' });
});

// Вход(проверка пароля и создание сессии)
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};

  if (
    typeof email !== 'string' || !email.trim() ||
    typeof password !== 'string' || !password.trim() ||
    password.length > 128
  ) {
    return res.status(400).json({ message: 'Укажи email и пароль.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    if (user) {
      const [salt, savedHash] = user.passwordHash.split(':');
      const hash = await scryptAsync(password, salt, 64);

      if (timingSafeEqual(hash, Buffer.from(savedHash, 'hex'))) {
        const token = randomBytes(32).toString('hex');
const tokenHash = createHash('sha256').update(token).digest('hex');
const sessionDuration = 7 * 24 * 60 * 60 * 1000;

// Хранение ключа сессии
await prisma.session.create({
  data: {
    tokenHash,
    userId: user.id,
    expiresAt: new Date(Date.now() + sessionDuration),
  },
});

res.cookie('beautybook_session', token, {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: sessionDuration,
  path: '/',
});
        return res.json({
          id: user.id,
          username: user.username,
          email: user.email,
        });
      }
    }

    return res.status(401).json({ message: 'Неверный email или пароль.' });
  } catch (error) {
    console.error('Ошибка входа:', error.code ?? error.name);
    return res.status(500).json({ message: 'Не удалось выполнить вход.' });
  }
});

// Проверка сессии по куки
async function requireSession(req, res, next) {
  const cookie = req.get('Cookie') ?? '';
  const token = cookie.match(/(?:^|;\s*)beautybook_session=([a-f0-9]{64})(?=;|$)/)?.[1];
  if (!token) return res.status(401).json({ message: 'Сначала войди в аккаунт.' });

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, username: true, email: true } } },
  });
  if (!session || session.expiresAt <= new Date()) {
    return res.status(401).json({ message: 'Сначала войди в аккаунт.' });
  }

  req.user = session.user;
  next();
}

// Показ профиля после входа
app.get('/api/auth/me', requireSession, (req, res) => {
  res.json(req.user);
});

// Выход из аккаунта, удаление кэша
app.post('/api/auth/logout', async (req, res) => {
  const cookie = req.get('Cookie') ?? '';
  const token = cookie.match(/(?:^|;\s*)beautybook_session=([a-f0-9]{64})(?=;|$)/)?.[1];

  try {
    if (token) {
      const tokenHash = createHash('sha256').update(token).digest('hex');
      await prisma.session.deleteMany({ where: { tokenHash } });
    }

    res.clearCookie('beautybook_session', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });

    return res.status(204).end();
  } catch (error) {
    console.error('Ошибка выхода:', error.code ?? error.name);
    return res.status(500).json({ message: 'Не удалось выйти из аккаунта.' });
  }
});
// Регистрация
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password } = req.body ?? {};

  if (
    typeof username !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({ message: 'Укажи имя, email и пароль.' });
  }

  const cleanUsername = username.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanUsername || cleanUsername.length > 100) {
    return res.status(400).json({ message: 'Имя должно содержать от 1 до 100 символов.' });
  }

  if (cleanEmail.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ message: 'Проверь адрес электронной почты.' });
  }

  if (!password.trim() || password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: 'Пароль должен содержать от 8 до 128 символов.' });
  }

  try {
    const salt = randomBytes(16).toString('hex');
    const hash = await scryptAsync(password, salt, 64);

    const user = await prisma.user.create({
      data: {
        username: cleanUsername,
        email: cleanEmail,
        passwordHash: `${salt}:${hash.toString('hex')}`,
      },
      select: { id: true, username: true, email: true },
    });

    return res.status(201).json(user);
  } catch (error) {
    // выброс ошибки при повторении эмайла
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Этот email уже зарегистрирован.' });
    }

    // просто выброс ошибки при неудачной регистрации
    console.error('Ошибка регистрации:', error.code ?? error.name);
    return res.status(500).json({ message: 'Не удалось создать пользователя.' });
  }
});
// Подключение запросов для коллекции и категорий
app.use('/api', require('./collection-router')(prisma, requireSession));
app.use('/api', require('./routine-router')(prisma, requireSession));
app.use('/api', require('./analytics-router')(prisma, requireSession));

if (process.env.NODE_ENV === 'production') {
  const frontendDist = path.resolve(__dirname, '../frontend/dist');
  app.use(express.static(frontendDist));
  app.get('/{*path}', (req, res, next) => {
    if (/^\/(api|assets)(\/|$)/i.test(req.path) || path.extname(req.path) || !req.accepts('html')) {
      return next();
    }
    return res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Ошибка, если такого адреса нет
app.use((req, res) => res.status(404).json({ message: 'Маршрут не найден.' }));

// Обработка ошибок в запросах
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Некорректный JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Запрос слишком большой.' });
  }
  // Ошибка, если выбранной категории нет в базе
  if (error.code === 'P2003') {
    return res.status(400).json({ message: 'Категория не найдена.' });
  }
  // Ошибка, если средство не найдено у этого пользователя
  if (error.code === 'P2025') {
    return res.status(404).json({ message: 'Средство не найдено.' });
  }
  console.error('Ошибка запроса:', error.code ?? error.name);
  return res.status(500).json({ message: 'Не удалось обработать запрос.' });
});

app.listen(port, () => {
  console.log('Server running on port ' + port);
});

