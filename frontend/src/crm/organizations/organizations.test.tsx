import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import {
  address,
  fail,
  fakeApi,
  openApp,
  organization,
  press,
  tidy,
  type,
  valueOf,
} from '../app.test-helpers'
import { contact, deal } from '../testDeals'

afterEach(tidy)

const acme = organization({
  id: 1,
  name: 'Acme',
  website: 'https://acme.example.com',
  industry: 'Retail',
  notes: 'Pays on time',
  contact_count: 3,
  open_deal_count: 1,
  open_value: 5000,
})
const bolt = organization({ id: 2, name: 'bolt', contact_count: 1, open_value: 90 })

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

test('the list shows each organization and sorts by any column', async () => {
  fakeApi({ 'GET /organizations': [bolt, acme] })
  openApp('/organizations')

  await screen.findByRole('table')
  expect(names()).toEqual(['Acme', 'bolt'])
  const link = screen.getByRole('link', { name: 'acme.example.com' })
  expect(link.getAttribute('href')).toBe('https://acme.example.com')
  expect(screen.getByText('US$5,000')).toBeTruthy()

  const table = within(screen.getByRole('table'))
  for (const [column, first] of [
    ['Industry', 'Acme'],
    ['Website', 'Acme'],
    ['Contacts', 'bolt'],
    ['Open deals', 'bolt'],
    ['Open value', 'bolt'],
  ]) {
    fireEvent.click(table.getByRole('button', { name: column }))
    expect(names()[0]).toBe(first)
  }
})

test('the list can be retried after it fails to load', async () => {
  const api = fakeApi({ 'GET /organizations': fail(500) })
  openApp('/organizations')

  expect(await screen.findByText(/The organizations could not be loaded/)).toBeTruthy()
  api.routes['GET /organizations'] = [acme]
  press('Try again')

  expect(await screen.findByRole('link', { name: 'Acme' })).toBeTruthy()
})

test('adding an organization checks the fields and sends them trimmed', async () => {
  const api = fakeApi({ 'GET /organizations': [], 'POST /organizations': acme })
  openApp('/organizations')

  fireEvent.click((await screen.findAllByRole('button', { name: 'Add organization' }))[0])
  const dialog = within(screen.getByRole('dialog'))
  type('Website', 'not an address')
  fireEvent.click(dialog.getByRole('button', { name: 'Add organization' }))
  expect(await screen.findByText('This is required')).toBeTruthy()
  expect(screen.getByText('Enter a web address, such as example.com')).toBeTruthy()
  expect(api.bodies('POST /organizations')).toEqual([])

  type('Name', '  Acme  ')
  type('Website', 'acme.example.com')
  type('Industry', 'Retail')
  type('Notes', ' Note ')
  fireEvent.click(dialog.getByRole('button', { name: 'Add organization' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('POST /organizations')).toEqual([
    { name: 'Acme', website: 'acme.example.com', industry: 'Retail', notes: 'Note' },
  ])
})

test('an edit starts from the record and sends only what changed', async () => {
  const api = fakeApi({ 'GET /organizations': [acme], 'PATCH /organizations/1': acme })
  openApp('/organizations')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Acme' }))
  expect(valueOf('Name')).toBe('Acme')
  expect(valueOf('Notes')).toBe('Pays on time')
  type('Industry', 'Energy')
  press('Save changes')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('PATCH /organizations/1')).toEqual([{ industry: 'Energy' }])
})

test('an organization with empty fields opens with empty inputs', async () => {
  fakeApi({ 'GET /organizations': [bolt] })
  openApp('/organizations')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit bolt' }))

  expect([valueOf('Website'), valueOf('Industry'), valueOf('Notes')]).toEqual(['', '', ''])
})

test('deleting from the list says what is kept', async () => {
  const api = fakeApi({
    'GET /organizations': [acme],
    'GET /organizations/1/delete-preview': { contacts: 2, deals: 1 },
    'DELETE /organizations/1': null,
  })
  openApp('/organizations')

  fireEvent.click(await screen.findByRole('button', { name: 'Delete Acme' }))
  expect(await screen.findByText(/Their 2 contacts and 1 deal will be kept/)).toBeTruthy()
  api.routes['GET /organizations'] = []
  press('Delete organization')

  expect(await screen.findByText(/No organizations yet/)).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(api.calls.some((call) => call.route === 'DELETE /organizations/1')).toBe(true)
})

const page = () => ({
  'GET /organizations/1': acme,
  'GET /organizations': [acme],
  'GET /contacts': [
    contact({ id: 5, name: 'Ann', organization_id: 1, status: 'customer' }),
    contact({ id: 6, name: 'Zed', organization_id: 2 }),
  ],
  'GET /deals': [
    deal({ id: 7, name: 'Big order', organization_id: 1, late: true }),
    deal({ id: 8, name: 'Other order', organization_id: 2 }),
  ],
})

test("an organization's page shows its details and only its own contacts and deals", async () => {
  fakeApi(page())
  openApp('/organizations/1')

  expect(await screen.findByRole('heading', { name: 'Acme' })).toBeTruthy()
  expect(screen.getByText('Pays on time')).toBeTruthy()
  expect(screen.getByText('Added by Sam Jones')).toBeTruthy()
  expect(screen.getByText('Last changed by Sam Jones')).toBeTruthy()
  expect(await screen.findByRole('link', { name: 'Ann' })).toBeTruthy()
  expect(await screen.findByRole('link', { name: 'Big order' })).toBeTruthy()
  expect(screen.getByText('Late')).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Zed' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Other order' })).toBeNull()
})

test('an organization with nothing linked or filled in says so', async () => {
  fakeApi({ 'GET /organizations/2': bolt, 'GET /contacts': [], 'GET /deals': [] })
  openApp('/organizations/2')

  expect(await screen.findByText('No contacts at this organization.')).toBeTruthy()
  expect(screen.getByText('No deals with this organization.')).toBeTruthy()
  expect(screen.getAllByText('None')).toHaveLength(2)
})

test('a linked list that fails can be retried', async () => {
  const api = fakeApi({ ...page(), 'GET /contacts': fail(500) })
  openApp('/organizations/1')

  expect(await screen.findByText(/The contacts could not be loaded/)).toBeTruthy()
  api.routes['GET /contacts'] = page()['GET /contacts']
  press('Try again')

  expect(await screen.findByRole('link', { name: 'Ann' })).toBeTruthy()
})

test('a record page offers editing and, after deleting, goes back to the list', async () => {
  fakeApi({
    ...page(),
    'GET /organizations/1/delete-preview': { contacts: 0, deals: 0 },
    'DELETE /organizations/1': null,
  })
  openApp('/organizations/1')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit organization' }))
  expect(valueOf('Name')).toBe('Acme')
  press('Cancel')

  press('Delete organization')
  expect(await screen.findByText('It has no contacts or deals.')).toBeTruthy()
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete organization' }),
  )

  await waitFor(() => expect(address()).toBe('/organizations'))
})

test.each([404, 422])('a record page answered with %i says it does not exist', async (status) => {
  fakeApi({ 'GET /organizations/1': fail(status) })
  openApp('/organizations/1')

  expect(await screen.findByText(/This organization does not exist/)).toBeTruthy()
  expect(screen.getByRole('link', { name: 'All organizations' })).toBeTruthy()
})

test('a record page that fails for another reason can be retried', async () => {
  const api = fakeApi({ ...page(), 'GET /organizations/1': fail(500) })
  openApp('/organizations/1')

  expect(await screen.findByText(/The organization could not be loaded/)).toBeTruthy()
  api.routes['GET /organizations/1'] = acme
  press('Try again')

  expect(await screen.findByRole('heading', { name: 'Acme' })).toBeTruthy()
})
