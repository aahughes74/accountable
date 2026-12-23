import { expect, test } from 'vitest'
import { applyMove } from '../deals/moves'
import { deal } from '../testDeals'
import { boardTotals } from './totals'

const deals = [
  deal({ id: 1, stage: 'new', value: 1005, probability: 10 }),
  deal({ id: 2, stage: 'new', value: 1005, probability: 10, position: 1 }),
  deal({ id: 3, stage: 'proposal', value: 4000, probability: 50 }),
  deal({ id: 4, stage: 'won', value: 90000, probability: 100 }),
]

test('totals by column, and for open deals only at the top', () => {
  const { columns, open, largest } = boardTotals(deals)

  expect(columns.map((column) => [column.count, column.value, column.expected])).toEqual([
    [2, 2010, 201],
    [0, 0, 0],
    [1, 4000, 2000],
    [0, 0, 0],
    [1, 90000, 90000],
    [0, 0, 0],
  ])
  expect(open).toEqual({ count: 3, value: 6010, expected: 2201 })
  expect(largest).toBe(4000)
})

test('totals follow a move', () => {
  const { columns, open } = boardTotals(applyMove(deals, { id: 3, stage: 'won', beforeId: null }))

  expect(open.value).toBe(2010)
  expect(columns[4]).toMatchObject({ count: 2, value: 94000, expected: 94000 })
})
