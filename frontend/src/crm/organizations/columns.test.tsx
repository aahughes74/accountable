import { expect, test } from 'vitest'
import type { Organization } from '../types'
import { organizationColumns } from './columns'

const website = organizationColumns.find((column) => column.id === 'website')!
const at = (address: string | null) => ({ website: address }) as Organization

test('websites sort and search by what the table shows, without http or https', () => {
  expect(website.sortValue(at('https://AAA.example.com'))).toBe('aaa.example.com')
  expect(website.sortValue(at('http://zzz.example.com'))).toBe('zzz.example.com')
  expect(website.sortValue(at(null))).toBeUndefined()
  expect(website.searchText!(at('https://aaa.example.com'))).toBe('aaa.example.com')
})
