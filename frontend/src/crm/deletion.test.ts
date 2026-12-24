import { expect, test } from 'vitest'
import { consequences } from './deletion'

test('a delete message gives the counts', () => {
  expect(consequences({ kind: 'organizations', contacts: 4, deals: 2 })).toBe(
    'Their 4 contacts and 2 deals will be kept, with no organization.',
  )
  expect(consequences({ kind: 'organizations', contacts: 1, deals: 0 })).toBe(
    'Its 1 contact will be kept, with no organization.',
  )
  expect(consequences({ kind: 'organizations', contacts: 0, deals: 0 })).toBe(
    'It has no contacts or deals.',
  )
  expect(
    consequences({ kind: 'contacts', deals: 1, activities_kept: 2, activities_deleted: 1 }),
  ).toBe(
    '1 deal will be kept, with no main contact. 2 activities also linked to a deal will be kept. 1 activity will be deleted.',
  )
  expect(consequences({ kind: 'deals', activities_kept: 0, activities_deleted: 3 })).toContain(
    '3 activities will be deleted. Its stage history will be deleted',
  )
})
