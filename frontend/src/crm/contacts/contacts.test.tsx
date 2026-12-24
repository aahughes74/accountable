import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import {
  fail,
  fakeApi,
  openApp,
  organization,
  pick,
  press,
  tidy,
  type,
  valueOf,
} from '../app.test-helpers'
import { contact, deal } from '../testDeals'

afterEach(tidy)

const ann = contact({
  id: 1,
  name: 'Ann',
  email: 'ann@example.com',
  phone: '555-0100',
  job_title: 'Buyer',
  organization_id: 3,
  organization_name: 'Acme',
  status: 'customer',
})
const bob = contact({ id: 2, name: 'Bob' })
const acme = organization({ id: 3, name: 'Acme' })

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

test('the list sorts by any column and filters by status', async () => {
  fakeApi({ 'GET /contacts': [bob, ann] })
  openApp('/contacts')

  await screen.findByRole('table')
  expect(names()).toEqual(['Ann', 'Bob'])
  expect(screen.getByRole('link', { name: 'Acme' }).getAttribute('href')).toBe('/organizations/3')
  const table = within(screen.getByRole('table'))
  // Blanks go last, and leads come before customers
  for (const column of ['Organization', 'Job title', 'Email', 'Phone']) {
    fireEvent.click(table.getByRole('button', { name: column }))
    expect(names()).toEqual(['Ann', 'Bob'])
  }
  fireEvent.click(table.getByRole('button', { name: 'Status' }))
  expect(names()).toEqual(['Bob', 'Ann'])

  press(/^Customer/)
  expect(names()).toEqual(['Ann'])
})

test('the list can be retried after it fails to load', async () => {
  const api = fakeApi({ 'GET /contacts': fail(500) })
  openApp('/contacts')

  expect(await screen.findByText(/The contacts could not be loaded/)).toBeTruthy()
  api.routes['GET /contacts'] = [bob]
  press('Try again')

  expect(await screen.findByRole('link', { name: 'Bob' })).toBeTruthy()
})

async function openAddForm() {
  fireEvent.click((await screen.findAllByRole('button', { name: 'Add contact' }))[0])
  await screen.findByLabelText('Name')
  return within(screen.getByRole('dialog'))
}

test('adding a contact checks the email, and sends the chosen organization', async () => {
  const api = fakeApi({
    'GET /contacts': [],
    'GET /organizations': [acme],
    'POST /contacts': ann,
  })
  openApp('/contacts')

  const dialog = await openAddForm()
  type('Name', 'Ann')
  type('Email', 'ann@')
  fireEvent.click(dialog.getByRole('button', { name: 'Add contact' }))
  expect(await screen.findByText('Enter an email address')).toBeTruthy()

  type('Email', 'ann@example.com')
  type('Status', 'qualified')
  pick('Organization', 'Acme')
  fireEvent.click(dialog.getByRole('button', { name: 'Add contact' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('POST /contacts')).toEqual([
    {
      name: 'Ann',
      email: 'ann@example.com',
      phone: '',
      job_title: '',
      organization_id: 3,
      status: 'qualified',
    },
  ])
})

test('an edit sends only what changed, including an emptied organization', async () => {
  const api = fakeApi({
    'GET /contacts': [ann],
    'GET /organizations': [acme],
    'PATCH /contacts/1': ann,
  })
  openApp('/contacts')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Ann' }))
  await screen.findByLabelText('Name')
  expect([valueOf('Email'), valueOf('Phone'), valueOf('Job title')]).toEqual([
    'ann@example.com',
    '555-0100',
    'Buyer',
  ])
  pick('Organization', 'No organization')
  press('Save changes')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('PATCH /contacts/1')).toEqual([{ organization_id: null }])
})

test('the form waits for the organizations, and can retry them', async () => {
  const api = fakeApi({ 'GET /contacts': [bob], 'GET /organizations': fail(500) })
  openApp('/contacts')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Bob' }))
  expect(await screen.findByText(/The form could not be loaded/)).toBeTruthy()
  api.routes['GET /organizations'] = []
  press('Try again')

  expect(await screen.findByLabelText('Name')).toBeTruthy()
  expect(valueOf('Email')).toBe('')
})

test('deleting from the list says what happens to the activities', async () => {
  fakeApi({
    'GET /contacts': [bob],
    'GET /contacts/2/delete-preview': { deals: 0, activities_kept: 0, activities_deleted: 0 },
  })
  openApp('/contacts')

  fireEvent.click(await screen.findByRole('button', { name: 'Delete Bob' }))

  expect(await screen.findByText('It has no deals or activities.')).toBeTruthy()
})

const page = (record: typeof ann) => ({
  [`GET /contacts/${record.id}`]: record,
  [`GET /contacts/${record.id}/timeline`]: [],
  'GET /organizations': [acme],
  'GET /deals': [
    deal({ id: 7, name: 'Big order', contact_id: 1 }),
    deal({ id: 8, name: 'Other order', contact_id: 9 }),
  ],
})

test("a contact's page shows details, links and the deals they lead", async () => {
  fakeApi(page(ann))
  openApp('/contacts/1')

  expect(await screen.findByRole('heading', { name: 'Ann' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'ann@example.com' }).getAttribute('href')).toBe(
    'mailto:ann@example.com',
  )
  expect(screen.getByRole('link', { name: 'Acme' }).getAttribute('href')).toBe('/organizations/3')
  expect(await screen.findByRole('link', { name: 'Big order' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Other order' })).toBeNull()

  press('Edit contact')
  expect(await screen.findByLabelText('Name')).toBeTruthy()
})

test('a contact with nothing filled in shows blanks', async () => {
  fakeApi(page(bob))
  openApp('/contacts/2')

  expect(await screen.findByText('Not the main contact on any deal.')).toBeTruthy()
  expect(screen.getAllByText('None')).toHaveLength(4)
})
