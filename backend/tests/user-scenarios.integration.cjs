
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { test } = require('node:test')

const baseUrl = process.env.BEAUTYBOOK_TEST_URL ?? 'http://localhost:3000'

test('Пользовательские сценарии через API BeautyBook V2', async (t) => {
  const account = {
    username: 'Автотест BeautyBook',
    email: `test-${randomUUID()}@example.com`,
    password: 'BeautyBookTest123!',
  }
  let session = ''
  const itemIds = new Set()

  async function request(path, { method = 'GET', body, status = 200 } = {}) {
    const headers = {}
    if (session) headers.Cookie = session
    if (body !== undefined) headers['Content-Type'] = 'application/json'

    const response = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })

    assert.equal(response.status, status, `${method} ${path}`)
    return response
  }

  async function login() {
    const response = await request('/auth/login', {
      method: 'POST',
      body: { email: account.email, password: account.password },
    })
    const cookie = response.headers.get('set-cookie')
    assert.ok(cookie?.startsWith('beautybook_session='))
    session = cookie.split(';')[0]
  }

  try {
    await t.test('Регистрация, вход, повторная регистрация и выход', async () => {
      await request('/auth/register', { method: 'POST', body: account, status: 201 })
      await request('/auth/register', { method: 'POST', body: account, status: 409 })
      await login()
      await request('/auth/me')
      await request('/auth/logout', { method: 'POST', status: 204 })
      await request('/auth/me', { status: 401 })
      session = ''
      await login()
    })

    const categories = await (await request('/categories')).json()
    assert.ok(categories.length >= 2, 'Для проверки нужны две категории из справочника')
    const [first, second] = categories
    const expirationDate = new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10)
    const cream = {
      name: 'Тестовый крем',
      brand: 'Тестовая марка',
      categoryId: first.id,
      expirationDate,
    }

    async function create(item) {
      const response = await request('/items', { method: 'POST', body: item, status: 201 })
      const saved = await response.json()
      itemIds.add(saved.id)
      return saved.id
    }

    let creamId
    let balmId
    await t.test('Добавление и редактирование сохраняются при повторном запросе', async () => {
      creamId = await create(cream)
      balmId = await create({ ...cream, name: 'Тестовый бальзам', categoryId: second.id })
      await request(`/items/${creamId}`, {
        method: 'PUT',
        body: { ...cream, name: 'Обновлённый крем' },
      })
      const item = await (await request(`/items/${creamId}`)).json()
      assert.equal(item.name, 'Обновлённый крем')
    })

    await t.test('Поиск и фильтрация работают вместе', async () => {
      const params = new URLSearchParams({ categoryId: String(first.id), search: 'тестовая марка' })
      const items = await (await request(`/items?${params}`)).json()
      assert.deepEqual(items.map(({ id }) => id), [creamId])
      assert.ok(!items.some(({ id }) => id === balmId))
    })

    await t.test('Добавление, замена и удаление ссылки на фото сохраняются', async () => {
      for (const imageUrl of ['https://example.com/cream.png', 'https://example.com/cream-new.png', null]) {
        await request(`/items/${creamId}`, { method: 'PUT', body: { ...cream, imageUrl } })
        const item = await (await request(`/items/${creamId}`)).json()
        assert.equal(item.imageUrl, imageUrl)
      }
    })

    await t.test('Удалённое средство отсутствует после нового запроса', async () => {
      await request(`/items/${balmId}`, { method: 'DELETE', status: 204 })
      itemIds.delete(balmId)
      await request(`/items/${balmId}`, { status: 404 })
      const items = await (await request('/items')).json()
      assert.ok(!items.some(({ id }) => id === balmId))
    })
  } finally {
    for (const id of itemIds) {
      await request(`/items/${id}`, { method: 'DELETE', status: 204 })
    }
    if (session) await request('/auth/logout', { method: 'POST', status: 204 })
  }
})





