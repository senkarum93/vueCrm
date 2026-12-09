export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export async function api<T = void>(
  path: string,
  method: HttpMethod = 'GET',
  body?: unknown,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    })
  } catch {
    throw new ApiError(
      0,
      'Не удалось связаться с сервером. Проверь подключение и повтори действие.',
    )
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    const error = new ApiError(response.status, data.message ?? 'Не удалось выполнить запрос')
    // Session probes and failed login are handled by their callers. Emitting here
    // during the router's session guard would recursively restart navigation.
    if (response.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event('session:expired'))
    }
    throw error
  }
  return response.status === 204 ? (undefined as T) : response.json()
}
