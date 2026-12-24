import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { addDays, localDate } from '../../lib/dates'
import {
  draw,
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
import FormsProvider from '../FormsProvider'
import { useForms } from '../forms'
import { contact, deal } from '../testDeals'
import type { Stage } from '../types'

afterEach(tidy)

const acme = organization({ id: 1, name: 'Acme' })
const ann = contact({ id: 4, name: 'Ann', organization_id: 1, organization_name: 'Acme' })
const big = deal({
  id: 1,
  name: 'Big order',
  organization_name: 'Acme',
  contact_id: 4,
  contact_name: 'Ann',
  stage: 'proposal',
  probability: 50,
  value: 9000,
  close_date: '2026-05-01',
})
const old = deal({
  id: 2,
  name: 'Old order',
  organization_id: null,
  organization_name: null,
  stage: 'won',
  probability: 100,
  value: 20,
  close_date: '2026-02-01',
  late: true,
})
const lists = { 'GET /organizations': [acme], 'GET /contacts': [ann] }

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

test('the list sorts by any column', async () => {
  fakeApi({ 'GET /deals': [big, old] })
  openApp('/deals')

  await screen.findByRole('table')
  expect(names()).toEqual(['Old order', 'Big order'])
  expect(screen.getByRole('link', { name: 'Acme' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Ann' })).toBeTruthy()
  expect(screen.getByText('Late')).toBeTruthy()

  const table = within(screen.getByRole('table'))
  for (const [column, first] of [
    ['Name', 'Big order'],
    ['Organization', 'Big order'],
    ['Main contact', 'Big order'],
    ['Stage', 'Big order'],
    ['Value', 'Old order'],
    ['Probability', 'Big order'],
  ]) {
    fireEvent.click(table.getByRole('button', { name: column }))
    expect(names()[0]).toBe(first)
  }
})

test('the list can be retried after it fails to load', async () => {
  const api = fakeApi({ 'GET /deals': fail(500) })
  openApp('/deals')

  expect(await screen.findByText(/The deals could not be loaded/)).toBeTruthy()
  api.routes['GET /deals'] = [big]
  press('Try again')

  expect(await screen.findByRole('link', { name: 'Big order' })).toBeTruthy()
})

async function openAddForm() {
  fireEvent.click((await screen.findAllByRole('button', { name: 'Add deal' }))[0])
  await screen.findByLabelText('Name')
  return within(screen.getByRole('dialog'))
}

test('a new deal is checked, then sent with numbers', async () => {
  const api = fakeApi({ ...lists, 'GET /deals': [], 'POST /deals': big })
  openApp('/deals')

  const dialog = await openAddForm()
  type('Value in US dollars', '1.5')
  type('Probability (%)', '101')
  type('Close date', '')
  fireEvent.click(dialog.getByRole('button', { name: 'Add deal' }))
  expect(await screen.findByText(/Enter a whole number of US dollars/)).toBeTruthy()
  expect(screen.getByText('Enter a whole number from 0 to 100')).toBeTruthy()
  expect(screen.getAllByText('This is required')).toHaveLength(3)

  type('Name', ' Big order ')
  pick('Organization', 'Acme')
  pick('Main contact', /Ann/)
  type('Value in US dollars', '9000')
  type('Probability (%)', '40')
  type('Close date', '2030-01-01')
  fireEvent.click(dialog.getByRole('button', { name: 'Add deal' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('POST /deals')).toEqual([
    {
      name: 'Big order',
      organization_id: 1,
      contact_id: 4,
      stage: 'new',
      value: 9000,
      probability: 40,
      close_date: '2030-01-01',
    },
  ])
})

test('a closed stage fixes the probability and refuses a future close date', async () => {
  fakeApi({ ...lists, 'GET /deals': [] })
  openApp('/deals')

  const dialog = await openAddForm()
  type('Stage', 'lost')
  expect(valueOf('Probability (%)')).toBe('0')
  expect(screen.getByText('Always 0% for Lost')).toBeTruthy()
  expect(screen.getByLabelText<HTMLInputElement>('Probability (%)').readOnly).toBe(true)
  expect(valueOf('Close date')).toBe(localDate())

  type('Close date', addDays(localDate(), 1))
  fireEvent.click(dialog.getByRole('button', { name: 'Add deal' }))

  expect(await screen.findByText("A closed deal's close date can't be in the future")).toBeTruthy()
})

test('without an organization there is nothing to add a deal to', async () => {
  fakeApi({ 'GET /organizations': [], 'GET /contacts': [], 'GET /deals': [] })
  openApp('/deals')

  fireEvent.click((await screen.findAllByRole('button', { name: 'Add deal' }))[0])
  expect(await screen.findByText(/Add an organization first/)).toBeTruthy()
  fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[1])

  expect(screen.queryByRole('dialog')).toBeNull()
})

test('the form waits for both lists, and can retry them', async () => {
  const api = fakeApi({ ...lists, 'GET /contacts': fail(500), 'GET /deals': [] })
  openApp('/deals')

  fireEvent.click((await screen.findAllByRole('button', { name: 'Add deal' }))[0])
  expect(await screen.findByText(/The form could not be loaded/)).toBeTruthy()
  api.routes['GET /contacts'] = [ann]
  press('Try again')

  expect(await screen.findByLabelText('Name')).toBeTruthy()
})

test('editing reads the deal first, and can retry it', async () => {
  const api = fakeApi({ ...lists, 'GET /deals': [big], 'GET /deals/1': fail(500) })
  openApp('/deals')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Big order' }))
  expect(await screen.findByText(/The form could not be loaded/)).toBeTruthy()
  api.routes['GET /deals/1'] = { ...big, value: 9500 }
  press('Try again')

  await screen.findByLabelText('Name')
  expect(valueOf('Value in US dollars')).toBe('9500')
})

test('reopening a deal reminds the user to check its close date', async () => {
  const closed = { ...old, organization_id: 1 }
  const reopened = { ...closed, stage: 'qualified' }
  const api = fakeApi({
    ...lists,
    'GET /deals': [closed],
    'GET /deals/2': closed,
    'PATCH /deals/2': reopened,
  })
  openApp('/deals')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Old order' }))
  await screen.findByLabelText('Name')
  type('Stage', 'qualified')
  press('Save changes')

  expect(await screen.findByText('Old order is open again. Check its close date.')).toBeTruthy()
  expect(api.bodies('PATCH /deals/2')).toEqual([
    { stage: 'qualified', probability: 25, close_date: '2026-02-01' },
  ])
  api.routes['GET /deals/2'] = reopened
  press('Edit deal')
  expect(await screen.findByRole('dialog')).toBeTruthy()
})

test('a deal whose organization was deleted can still be saved', async () => {
  const api = fakeApi({ ...lists, 'GET /deals': [old], 'GET /deals/2': old, 'PATCH /deals/2': old })
  openApp('/deals')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Old order' }))
  await screen.findByLabelText('Name')
  type('Value in US dollars', '30')
  press('Save changes')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('PATCH /deals/2')).toEqual([{ value: 30 }])
})

function AddFrom({ stage }: { stage: Stage }) {
  const forms = useForms()
  return <button onClick={() => forms.addDeal(stage)}>Add here</button>
}

test('a deal added from a column starts at that stage', async () => {
  fakeApi(lists)
  draw(
    <FormsProvider>
      <AddFrom stage="negotiation" />
    </FormsProvider>,
  )

  press('Add here')
  await screen.findByLabelText('Name')

  expect(valueOf('Stage')).toBe('negotiation')
  expect(valueOf('Probability (%)')).toBe('75')
  expect(valueOf('Close date')).toBe(addDays(localDate(), 30))
})

const page = (record: typeof big) => ({
  [`GET /deals/${record.id}`]: record,
  [`GET /deals/${record.id}/timeline`]: [],
  ...lists,
})

test("an open deal's page shows its figures and links", async () => {
  fakeApi(page(big))
  openApp('/deals/1')

  expect(await screen.findByRole('heading', { name: 'Big order' })).toBeTruthy()
  expect(screen.getByText('US$9,000')).toBeTruthy()
  expect(screen.getByText('50%')).toBeTruthy()
  expect(screen.getByText('Expected close date')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Acme' }).getAttribute('href')).toBe('/organizations/1')
  expect(screen.getByRole('link', { name: 'Ann' }).getAttribute('href')).toBe('/contacts/4')
  expect(screen.queryByText('Late')).toBeNull()

  press('Edit deal')
  expect(await screen.findByLabelText('Name')).toBeTruthy()
})

test('a late deal with nothing linked says so', async () => {
  fakeApi(page(old))
  openApp('/deals/2')

  const heading = await screen.findByRole('heading', { name: /Old order/ })
  expect(within(heading).getByText('Late')).toBeTruthy()
  expect(screen.getByText('Close date')).toBeTruthy()
  expect(screen.getAllByText('None')).toHaveLength(2)
})

test('deleting from the list says what is lost', async () => {
  fakeApi({
    'GET /deals': [big],
    'GET /deals/1/delete-preview': { activities_kept: 0, activities_deleted: 2 },
  })
  openApp('/deals')

  fireEvent.click(await screen.findByRole('button', { name: 'Delete Big order' }))

  expect(await screen.findByText(/2 activities will be deleted/)).toBeTruthy()
})
