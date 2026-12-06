export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers)

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response

  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers,
      credentials: 'include'
    })
  } catch {
    throw new ApiError(
      'Не удалось подключиться к серверу. Попробуйте позже.',
      0
    )
  }

  if (response.status === 204) {
    return null
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiError(
      data?.message || 'Произошла ошибка запроса.',
      response.status
    )
  }

  if (data === null) {
    throw new ApiError(
      'Сервер вернул некорректный ответ.',
      response.status
    )
  }

  return data
}