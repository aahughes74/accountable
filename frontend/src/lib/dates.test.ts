import { expect, test } from 'vitest'
import {
  addDays,
  dateTime,
  dueText,
  localDate,
  localDateTime,
  longDate,
  monthName,
  whenText,
} from './dates'
import { money, shortMoney } from './money'

test('a long date gives the year', () => {
  expect(longDate('2026-02-06')).toBe('Feb 6, 2026')
})

test('adding days crosses months, years and leap days', () => {
  expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
  expect(addDays('2026-12-31', 30)).toBe('2027-01-30')
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
})

test('a moment is shown and edited in local time', () => {
  const moment = new Date(2026, 1, 6, 4, 5)

  expect(localDateTime(moment)).toBe('2026-02-06T04:05')
  expect(dateTime(moment.toISOString())).toBe('Feb 6, 2026, 04:05')
})

test('a month is named from year and month', () => {
  expect(monthName('2026-01')).toBe('Jan')
  expect(monthName('2026-12')).toBe('Dec')
})

test('without a given day, wording is worked out from today', () => {
  expect(dueText(localDate())).toBe('Today')
  expect(whenText(new Date().toISOString())).toMatch(/^Today, \d\d:\d\d$/)
})

test('an earlier day of the same year is given without the year', () => {
  const at = new Date(2026, 4, 3, 15, 12).toISOString()

  expect(whenText(at, new Date(2026, 11, 1))).toBe('May 3, 15:12')
})

test('short money changes from thousands to millions at a million', () => {
  expect(shortMoney(999)).toBe('US$999')
  expect(shortMoney(1_000_000)).toBe('US$1M')
  expect(money(1_000_000_000_000)).toBe('US$1,000,000,000,000')
})
