import { expect, test } from 'vitest'
import { contact, deal } from '../testDeals'
import {
  afterStageChange,
  contactGroups,
  dealBody,
  dealValues,
  reopens,
  type DealValues,
} from './form'

const TODAY = '2026-03-15'
const choose = (
  values: DealValues,
  stage: DealValues['stage'],
  saved?: ReturnType<typeof deal>,
) => ({
  ...values,
  stage,
  ...afterStageChange(values, stage, saved, TODAY),
})

test('a new deal starts 30 days ahead at its stage', () => {
  expect(dealValues(undefined, 'proposal', TODAY)).toMatchObject({
    probability: '50',
    close_date: '2026-04-14',
  })
  expect(dealValues(undefined, 'won', TODAY)).toMatchObject({
    probability: '100',
    close_date: TODAY,
  })
})

test('choosing a stage updates probability and close date, and going back restores them', () => {
  const saved = deal({ id: 1, stage: 'proposal', probability: 65, close_date: '2026-05-01' })
  const start = dealValues(saved, 'new', TODAY)

  const won = choose(start, 'won', saved)
  expect(won).toMatchObject({ probability: '100', close_date: TODAY })
  expect(choose(won, 'lost', saved)).toMatchObject({ probability: '0', close_date: TODAY })
  expect(choose(won, 'new', saved)).toMatchObject({ probability: '10', close_date: '2026-05-01' })
  expect(choose(won, 'proposal', saved)).toEqual(start)
})

test('reopening keeps the saved close date', () => {
  const saved = deal({ id: 1, stage: 'won', probability: 100, close_date: '2026-02-01' })

  expect(choose(dealValues(saved, 'new', TODAY), 'qualified', saved)).toMatchObject({
    probability: '25',
    close_date: '2026-02-01',
  })
  expect(reopens('won', 'qualified')).toBe(true)
  expect(reopens('new', 'qualified')).toBe(false)
  expect(reopens('won', 'lost')).toBe(false)
})

test('an edit sends what changed, and a new stage sends both figures', () => {
  const saved = deal({
    id: 1,
    stage: 'won',
    probability: 100,
    value: 500,
    close_date: '2026-02-01',
  })
  const start = dealValues(saved, 'new', TODAY)

  expect(dealBody(start, saved)).toEqual({})
  expect(dealBody({ ...start, value: '900' }, saved)).toEqual({ value: 900 })
  expect(dealBody(choose(start, 'lost', saved), saved)).toEqual({
    stage: 'lost',
    probability: 0,
    close_date: TODAY,
  })
  // Reopened on the same date as before, which is still sent so that what is shown is saved
  expect(dealBody(choose(start, 'new', saved), saved)).toEqual({
    stage: 'new',
    probability: 10,
    close_date: '2026-02-01',
  })
})

test("the chosen organization's contacts come first, and the rest can still be picked", () => {
  const people = [
    contact({ id: 1, organization_id: 8 }),
    contact({ id: 2, organization_id: 9 }),
    contact({ id: 3 }),
  ]

  expect(contactGroups(people, 9).map((group) => group.options.map((o) => o.value))).toEqual([
    [2],
    [1, 3],
  ])
  expect(contactGroups(people, null)[0].options).toHaveLength(3)
})
