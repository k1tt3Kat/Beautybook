const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { Client } = require('pg');

const baseUrl = 'http://localhost:3000';
const unknown = { initialVolume: null, remainingVolume: null, volumeUnit: null };
const volume = (remaining, initial = 50, unit = 'ml') => ({ initialVolume: initial, remainingVolume: remaining, volumeUnit: unit });

test('Учёт объёма BeautyBook R3', async t => {
  assert.equal(process.env.ALLOW_R3_TESTS, 'true');
  assert.equal(new URL(process.env.DATABASE_URL).hostname, 'ep-quiet-shape-bgv8ltdw.c-9.eu-central-1.aws.neon.tech');
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const accounts = [];
  const sessions = [];
  async function request(path, method = 'GET', body, cookie = sessions[0], status = 200) {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${baseUrl}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(45000) });
    const text = await response.text();
    if (status !== null) assert.equal(response.status, status, `${method} ${path}: ${text}`);
    return { status: response.status, data: text ? JSON.parse(text) : null, cookie: response.headers.get('set-cookie') };
  }
  async function account() {
    const email = `r3-inventory-${randomUUID()}@example.com`;
    const password = 'BeautyBookTest123!';
    accounts.push(email);
    await request('/auth/register', 'POST', { username: 'R3 Inventory Test', email, password }, '', 201);
    const login = await request('/auth/login', 'POST', { email, password }, '', 200);
    assert.ok(login.cookie?.startsWith('beautybook_session='));
    sessions.push(login.cookie.split(';')[0]);
  }
  function check(item, expected) {
    for (const key of ['initialVolume', 'remainingVolume']) {
      if (expected[key] === null) assert.equal(item[key], null);
      else { assert.notEqual(item[key], null); assert.equal(Number(item[key]), expected[key]); }
    }
    assert.equal(item.volumeUnit, expected.volumeUnit);
  }
  try {
    await account();
    await account();
    const { data: categories } = await request('/categories');
    assert.ok(categories.length);
    const item = { name: 'R3 Inventory Test', brand: 'Test', categoryId: categories[0].id, expirationDate: new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10) };
    let id, unknownId;
    const get = async () => (await request(`/items/${id}`)).data;
    const put = (fields, status = 200, cookie = sessions[0]) => request(`/items/${id}`, 'PUT', { ...item, ...fields }, cookie, status);
    const change = (next, expected, status = 200) => put({ ...next, expectedVolume: expected }, status);
    await t.test('01 Создание без объёма', async () => {
      const { data } = await request('/items', 'POST', item, sessions[0], 201);
      unknownId = data.id; check(data, unknown);
    });
    await t.test('02 Создание с объёмом', async () => {
      const { data } = await request('/items', 'POST', { ...item, ...volume(24) }, sessions[0], 201);
      id = data.id; check(data, volume(24));
    });
    await t.test('03 Изменение остатка', async () => check((await change(volume(20), volume(24))).data, volume(20)));
    await t.test('04 Повторное получение', async () => check(await get(), volume(20)));
    await t.test('05 Изменение названия', async () => {
      const { data } = await put({ name: 'R3 Renamed' });
      assert.equal(data.name, 'R3 Renamed'); check(data, volume(20));
    });
    const invalid = [
      ['06 Отрицательный остаток', volume(-5)],
      ['07 Превышение объёма', volume(60)],
      ['08 Нулевой начальный объём', volume(0, 0)],
      ['09 Частичное заполнение', { initialVolume: 50, remainingVolume: null, volumeUnit: 'ml' }],
      ['10 Недопустимая единица', volume(20, 50, 'kg')],
      ['11 Дробное количество штук', volume(5.5, 10, 'pcs')],
      ['12 Избыточная точность', volume(12.1234)],
    ];
    for (const [name, fields] of invalid) await t.test(name, async () => {
      await change(fields, volume(20), 400); check(await get(), volume(20));
    });
    await t.test('13 Отсутствие expectedVolume', async () => { await put(volume(15), 400); check(await get(), volume(20)); });
    await t.test('14 Устаревший expectedVolume', async () => { await change(volume(15), volume(24), 409); check(await get(), volume(20)); });
    await t.test('15 Нулевой остаток', async () => check((await change(volume(0), volume(20))).data, volume(0)));
    await t.test('16 Очистка объёма', async () => check((await change(unknown, volume(0))).data, unknown));
    await t.test('17 Заполнение неизвестного объёма', async () => {
      const { data } = await request(`/items/${unknownId}`, 'PUT', { ...item, ...volume(75, 100, 'g'), expectedVolume: unknown });
      check(data, volume(75, 100, 'g'));
      check((await change(volume(20), unknown)).data, volume(20));
    });
    await t.test('18 Изменение чужого средства', async () => { await put({ ...volume(10), expectedVolume: volume(20) }, 404, sessions[1]); check(await get(), volume(20)); });
    await t.test('19 Запрос без авторизации', async () => { await put({ ...volume(10), expectedVolume: volume(20) }, 401, ''); check(await get(), volume(20)); });
    await t.test('20 Конкурентное изменение остатка', async () => {
      const results = await Promise.all([change(volume(15), volume(20), null), change(volume(18), volume(20), null)]);
      assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
      const winner = results[0].status === 200 ? 15 : 18;
      check(await get(), volume(winner));
    });
  } finally {
    try {
      await db.query('BEGIN');
      await db.query('DELETE FROM app_session WHERE user_id IN (SELECT user_id FROM app_user WHERE email = ANY($1::text[]))', [accounts]);
      await db.query('DELETE FROM cosmetic_item WHERE user_id IN (SELECT user_id FROM app_user WHERE email = ANY($1::text[]))', [accounts]);
      await db.query('DELETE FROM app_user WHERE email = ANY($1::text[])', [accounts]);
      await db.query('COMMIT');
      console.log('Тестовые аккаунты, средства и сессии удалены.');
    } catch (error) { await db.query('ROLLBACK'); throw error; }
    finally { await db.end(); }
  }
});
