import { expect, test } from 'vitest'
import { dueText, localDate, shortDate, whenText } from './dates'
import { money, shortMoney } from './money'

test('money shows its currency, in full or shortened', () => {
  expect(money(48500)).toBe('US$48,500')
  expect(money(0)).toBe('US$0')
  expect(shortMoney(48500)).toBe('US$48.5K')
  expect(shortMoney(2_000_000)).toBe('US$2M')
  expect(shortMoney(1_654_000)).toBe('US$1.65M')
})

test('a calendar date keeps its day', () => {
  expect(shortDate('2026-01-01')).toBe('Jan 1')
  expect(shortDate('2026-12-31')).toBe('Dec 31')
})

test('today is the local date, late in the evening and at the end of a year', () => {
  expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  expect(localDate(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01')
})

test('overdue wording counts the days', () => {
  expect(dueText('2026-03-14', '2026-03-15')).toBe('1 day overdue')
  expect(dueText('2025-12-30', '2026-01-01')).toBe('2 days overdue')
  expect(dueText('2026-03-15', '2026-03-15')).toBe('Today')
  expect(dueText('2026-03-16', '2026-03-15')).toBe('Mar 16')
})

test('recent activity says today and yesterday, and gives the year when it differs', () => {
  const now = new Date(2026, 0, 1, 9, 0)
  const at = (year: number, month: number, day: number) =>
    new Date(year, month, day, 16, 5).toISOString()

  expect(whenText(at(2026, 0, 1), now)).toBe('Today, 16:05')
  expect(whenText(at(2025, 11, 31), now)).toBe('Yesterday, 16:05')
  expect(whenText(at(2025, 11, 20), now)).toBe('Dec 20, 2025, 16:05')
})
