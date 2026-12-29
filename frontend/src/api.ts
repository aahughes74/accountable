import { accessToken, endSession } from './lib/auth'

/** An answer that reports a problem. `fields` has a message for each input the backend refused. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(`The server answered with error ${status}`)
  }
}

/** Sends a request to the backend and returns its JSON answer. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await accessToken()
  const signed = token
    ? { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token}` } }
    : init
  const response = await fetch(`/api${path}`, signed)
  if (response.status === 401 && token) await endSession(token)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new ApiError(response.status, body?.errors)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export const send = <T>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown) =>
  request<T>(path, {
    method,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
