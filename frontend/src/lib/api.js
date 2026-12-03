export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Request gagal (${status})`)
    this.status = status
    // field errors from the API, e.g. { email: 'Email sudah terdaftar' }
    this.errors = body?.errors ?? {}
  }
}

// api('/auth/login', { method: 'POST', body: { email, password } })
export async function api(path, { body, headers, ...options } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'include',
      ...options,
      headers: body !== undefined ? { 'Content-Type': 'application/json', ...headers } : headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, { error: 'Tidak dapat terhubung ke server' })
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}
