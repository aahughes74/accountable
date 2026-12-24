import { QueryClient } from '@tanstack/react-query'
import { expect, test, vi } from 'vitest'
import { deal } from '../testDeals'
import type { Deal } from '../types'
import { applyMove, dealsKey, inColumn, moveQueue } from './moves'

const TODAY = '2026-03-15'
const board = () => [
  deal({ id: 1, stage: 'new', position: 0 }),
  deal({ id: 2, stage: 'new', position: 1 }),
  deal({ id: 3, stage: 'new', position: 2 }),
  deal({
    id: 4,
    stage: 'proposal',
    position: 0,
    probability: 65,
    close_date: '2026-03-01',
    late: true,
  }),
]
const ids = (deals: Deal[], stage: Deal['stage']) => inColumn(deals, stage).map((card) => card.id)

test('a move within a column changes only the order', () => {
  const after = applyMove(board(), { id: 3, stage: 'new', beforeId: 1 }, TODAY)

  expect(ids(after, 'new')).toEqual([3, 1, 2])
  expect(inColumn(after, 'new').map((card) => card.position)).toEqual([0, 1, 2])
  expect(after[2]).toEqual({ ...board()[2], position: 0 })
})

test('a move to another column renumbers both and takes the new probability', () => {
  const after = applyMove(board(), { id: 1, stage: 'proposal', beforeId: null }, TODAY)

  expect(ids(after, 'new')).toEqual([2, 3])
  expect(ids(after, 'proposal')).toEqual([4, 1])
  expect(inColumn(after, 'new').map((card) => card.position)).toEqual([0, 1])
  expect(after[0]).toMatchObject({ stage: 'proposal', probability: 50, position: 1 })
})

test('winning sets the close date to today, and a closed deal is never late', () => {
  const after = applyMove(board(), { id: 4, stage: 'won', beforeId: null }, TODAY)

  expect(after[3]).toMatchObject({ stage: 'won', probability: 100, close_date: TODAY, late: false })
})

function setUp() {
  const client = new QueryClient()
  client.setQueryData(dealsKey, board())
  const shown = () => client.getQueryData<Deal[]>(dealsKey)!
  return { queue: moveQueue(client), shown }
}

test('moves show at once and are sent one at a time, in order', async () => {
  const { queue, shown } = setUp()
  const sent: number[] = []
  const answers: (() => void)[] = []
  const send = vi.fn((move: { id: number }) => {
    sent.push(move.id)
    return new Promise<void>((done) => answers.push(done))
  })

  queue.add({ id: 1, stage: 'qualified', beforeId: null }, send, vi.fn())
  queue.add({ id: 2, stage: 'qualified', beforeId: 1 }, send, vi.fn())

  expect(ids(shown(), 'qualified')).toEqual([2, 1])
  await vi.waitFor(() => expect(sent).toEqual([1]))
  answers[0]()
  await vi.waitFor(() => expect(sent).toEqual([1, 2]))
  answers[1]()
  await queue.idle()
  expect(ids(shown(), 'qualified')).toEqual([2, 1])
})

test('a failed move goes back, and the moves around it stay', async () => {
  const { queue, shown } = setUp()
  const onFail = vi.fn()
  const send = vi.fn(async (move: { id: number }) => {
    if (move.id === 2) throw new Error('no')
  })

  for (const id of [1, 2, 3]) queue.add({ id, stage: 'won', beforeId: null }, send, onFail)
  await queue.idle()

  expect(ids(shown(), 'won')).toEqual([1, 3])
  expect(ids(shown(), 'new')).toEqual([2])
  expect(onFail).toHaveBeenCalledOnce()
})
