import { expect, test } from 'vitest'
import { localDate, shortDate } from './dates'
import { money, shortMoney } from './money'

test('money shows its currency, in full or shortened', () => {
  expect(money(48500)).toBe('US$48,500')
  expect(money(0)).toBe('US$0')
  expect(shortMoney(48500)).toBe('US$48.5K')
  expect(shortMoney(2_000_000)).toBe('US$2M')
})

test('a calendar date keeps its day', () => {
  expect(shortDate('2026-01-01')).toBe('Jan 1')
  expect(shortDate('2026-12-31')).toBe('Dec 31')
})

test('today is the local date, late in the evening and at the end of a year', () => {
  expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  expect(localDate(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01')
})
