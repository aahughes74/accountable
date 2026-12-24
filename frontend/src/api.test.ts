import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, request, send } from './api'

afterEach(() => vi.unstubAllGlobals())

function answer(response: Response) {
  const fetch = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const failure = async (promise: Promise<unknown>) => {
  const error: unknown = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

test('asks under /api and returns the JSON answer', async () => {
  const fetch = answer(new Response('[{"id":1}]'))

  expect(await request('/deals')).toEqual([{ id: 1 }])
  expect(fetch).toHaveBeenCalledWith('/api/deals', undefined)
})

test('an answer with no content is undefined', async () => {
  answer(new Response(null, { status: 204 }))

  expect(await send('DELETE', '/deals/1')).toBeUndefined()
})

test('a refusal carries its status and the message for each field', async () => {
  answer(new Response('{"errors":{"name":"Enter a name"}}', { status: 422 }))

  const error = await failure(request('/deals'))

  expect(error.status).toBe(422)
  expect(error.fields).toEqual({ name: 'Enter a name' })
  expect(error.message).toBe('The server answered with error 422')
})

test('a refusal that is not JSON has no field messages', async () => {
  answer(new Response('Bad gateway', { status: 502 }))

  const error = await failure(request('/deals'))

  expect(error.status).toBe(502)
  expect(error.fields).toEqual({})
})

test('a body is sent as JSON, and nothing is sent without one', async () => {
  const fetch = answer(new Response('{}'))
  await send('PATCH', '/deals/1', { value: 0 })
  expect(fetch).toHaveBeenLastCalledWith('/api/deals/1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: '{"value":0}',
  })

  fetch.mockResolvedValue(new Response('{}'))
  await send('POST', '/deals/1/copy')
  expect(fetch).toHaveBeenLastCalledWith('/api/deals/1/copy', { method: 'POST' })
})
