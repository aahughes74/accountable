import { expect, test } from 'vitest'
import { match } from './match'

const records = (...names: string[]) => names.map((name, id) => ({ id, name }))
const names = (found: ReturnType<typeof match>) => found.shown.map((record) => record.name)

test('a name matches when it contains the text, in any case', () => {
  const all = records('Northwind Foods', 'Great NORTH Rail', 'Harbor')

  expect(names(match(all, 'north'))).toEqual(['Northwind Foods', 'Great NORTH Rail'])
  expect(names(match(all, 'FOODS'))).toEqual(['Northwind Foods'])
})

test('spaces at either end are ignored, and an empty box finds nothing', () => {
  const all = records('Northwind Foods')

  expect(names(match(all, '  wind '))).toEqual(['Northwind Foods'])
  expect(match(all, '   ')).toEqual({ shown: [], more: 0 })
})

test('names that start with the text come first, then name order', () => {
  const all = records('Big Ant', 'antler', 'Ant Hill', 'A Plant')

  expect(names(match(all, 'ant'))).toEqual(['Ant Hill', 'antler', 'A Plant', 'Big Ant'])
})

test('five are shown, with a count of the rest', () => {
  const found = match(records('a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'), 'a')

  expect(names(found)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5'])
  expect(found.more).toBe(3)
})
