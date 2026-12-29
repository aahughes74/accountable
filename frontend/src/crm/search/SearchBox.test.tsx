import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { address, draw, fail, fakeApi, organization, tidy, type } from '../app.test-helpers'
import { contact, deal } from '../testDeals'
import SearchBox from './SearchBox'

afterEach(tidy)

const lists = {
  'GET /organizations': [
    organization({ id: 1, name: 'Northwind Foods' }),
    organization({ id: 2, name: 'Harbor' }),
  ],
  'GET /contacts': [contact({ id: 3, name: 'Nora North', organization_name: 'Harbor' })],
  'GET /deals': [deal({ id: 4, name: 'Northern route', organization_name: 'Northwind Foods' })],
}

const box = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Search all records' })
const results = () => screen.queryAllByRole('option').map((option) => option.textContent)
const key = (name: string) => fireEvent.keyDown(box(), { key: name })

async function search(text: string) {
  fireEvent.focus(box())
  type('Search all records', text)
  await waitFor(() => expect(results().length).toBeGreaterThan(0))
}

test('results are grouped, with a contact’s or deal’s organization', async () => {
  fakeApi({ ...lists })
  draw(<SearchBox />)

  await search(' NORTH ')

  expect(results()).toEqual([
    'Northwind Foods',
    'Nora NorthHarbor',
    'Northern routeNorthwind Foods',
  ])
  for (const heading of ['Organizations', 'Contacts', 'Deals'])
    expect(screen.getByText(heading)).toBeTruthy()
})

test('a group with no matches is left out, and nothing is loaded before typing', async () => {
  const api = fakeApi({ ...lists })
  draw(<SearchBox />)
  fireEvent.focus(box())
  expect(api.calls).toEqual([])
  expect(screen.queryByRole('listbox')).toBeNull()

  await search('harbor')

  expect(results()).toEqual(['Harbor'])
  expect(screen.queryByText('Contacts')).toBeNull()
  expect(screen.queryByText('Deals')).toBeNull()
})

test('each group shows five, and says how many more there are', async () => {
  const many = Array.from({ length: 8 }, (_, id) => organization({ id, name: `North ${id}` }))
  fakeApi({ ...lists, 'GET /organizations': many })
  draw(<SearchBox />)

  await search('north ')

  const group = screen.getByRole('group', { name: 'Organizations' })
  expect(within(group).getAllByRole('option')).toHaveLength(5)
  expect(screen.getByText('3 more. Type more to narrow the list.')).toBeTruthy()
})

test('clicking a result opens its page, closes the list and empties the box', async () => {
  fakeApi({ ...lists })
  draw(<SearchBox />)
  await search('nora')

  fireEvent.click(screen.getByRole('option', { name: /Nora North/ }))

  expect(address()).toBe('/contacts/3')
  expect(box().value).toBe('')
  expect(results()).toEqual([])
})

test('the arrow keys move through the results, and Enter chooses', async () => {
  fakeApi({ ...lists })
  draw(<SearchBox />)
  await search('north')

  key('ArrowDown')
  key('ArrowDown')
  key('Enter')

  expect(address()).toBe('/deals/4')
})

test('Escape closes the list, and typing opens it again', async () => {
  fakeApi({ ...lists })
  draw(<SearchBox />)
  await search('north')

  key('Escape')
  expect(results()).toEqual([])
  expect(box().value).toBe('north')

  await search('northw')
  expect(results()).toEqual(['Northwind Foods'])
})

test('leaving the box closes the list', async () => {
  fakeApi({ ...lists })
  draw(<SearchBox />)
  await search('north')

  fireEvent.blur(box())

  expect(results()).toEqual([])
})

test('with no matches it says so', async () => {
  fakeApi({ ...lists })
  draw(<SearchBox />)

  type('Search all records', 'zzz')

  expect(await screen.findByText('No records match your search')).toBeTruthy()
})

test('while records are loading it says so', () => {
  fakeApi({ ...lists, 'GET /deals': () => new Promise(() => {}) })
  draw(<SearchBox />)

  type('Search all records', 'north')

  expect(screen.getByText('Loading records').getAttribute('role')).toBe('status')
})

test('records that cannot be loaded can be asked for again', async () => {
  const api = fakeApi({ ...lists, 'GET /contacts': fail(500) })
  draw(<SearchBox />)
  type('Search all records', 'nora')
  expect((await screen.findByRole('alert')).textContent).toContain(
    'The records could not be loaded',
  )

  api.routes['GET /contacts'] = lists['GET /contacts']
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('option', { name: /Nora North/ })).toBeTruthy()
})
