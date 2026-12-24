import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { fail, fakeApi, tidy } from '../app.test-helpers'
import { deal } from '../testDeals'
import { applyMove, dealsKey, moveQueue } from './moves'
import { useDeals, useMoveDeal } from './queries'

afterEach(tidy)

const wrap = (client: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }

function setUp() {
  const client = new QueryClient()
  client.setQueryData(dealsKey, [deal({ id: 1 }), deal({ id: 2, position: 1 })])
  const onFail = vi.fn()
  const onSaved = vi.fn()
  const { result } = renderHook(() => useMoveDeal(onFail, onSaved), { wrapper: wrap(client) })
  return { client, move: result.current, onFail, onSaved }
}

test('a move is posted to the backend and reported once saved', async () => {
  const api = fakeApi({ 'POST /deals/2/move': deal({ id: 2 }) })
  const { client, move, onFail, onSaved } = setUp()

  move({ id: 2, stage: 'qualified', beforeId: null })
  await moveQueue(client).idle()

  expect(api.bodies('POST /deals/2/move')).toEqual([{ stage: 'qualified', before_id: null }])
  expect(onSaved).toHaveBeenCalledWith({ id: 2, stage: 'qualified', beforeId: null })
  expect(onFail).not.toHaveBeenCalled()
})

test('a move the backend refuses is reported as failed', async () => {
  fakeApi({ 'POST /deals/2/move': fail(500) })
  const { client, move, onFail, onSaved } = setUp()

  move({ id: 2, stage: 'won', beforeId: null })
  await moveQueue(client).idle()

  expect(onFail).toHaveBeenCalledOnce()
  expect(onSaved).not.toHaveBeenCalled()
})

test('deals are fetched only after the moves under way are saved', async () => {
  const api = fakeApi({ 'GET /deals': [] })
  const client = new QueryClient()
  let finish = () => {}
  const sending = () => new Promise<void>((done) => (finish = done))
  moveQueue(client).add({ id: 1, stage: 'won', beforeId: null }, sending, vi.fn())

  const { result } = renderHook(() => useDeals(), { wrapper: wrap(client) })
  await new Promise((done) => setTimeout(done, 20))
  expect(api.calls).toEqual([])
  finish()

  await waitFor(() => expect(result.current.isSuccess).toBe(true))
})

test('moving a card that is gone changes nothing', () => {
  const deals = [deal({ id: 1 })]

  expect(applyMove(deals, { id: 9, stage: 'won', beforeId: null })).toBe(deals)
})

test('reopening an overdue card marks it late, and ties are ordered by id', () => {
  const deals = [
    deal({ id: 2, stage: 'won', close_date: '2020-01-01' }),
    deal({ id: 4, stage: 'new' }),
    deal({ id: 3, stage: 'new' }),
  ]

  const after = applyMove(deals, { id: 2, stage: 'new', beforeId: null }, '2026-03-15')

  expect(after.map((card) => [card.id, card.position])).toEqual([
    [2, 2],
    [4, 1],
    [3, 0],
  ])
  expect(after[0].late).toBe(true)
})
