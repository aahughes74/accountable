import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { dateTime, localDateTime } from '../../lib/dates'
import {
  activity,
  fail,
  fakeApi,
  openApp,
  press,
  stageChange,
  tidy,
  type,
  valueOf,
} from '../app.test-helpers'
import { contact, deal } from '../testDeals'
import type { TimelineEntry } from '../types'

afterEach(tidy)

const call = activity({
  id: 1,
  type: 'call',
  description: 'Rang about price',
  follow_up_date: '2020-01-05',
  deal_id: 7,
  deal_name: 'Big order',
})
const move = stageChange({ id: 1, deal_id: 7, deal_name: 'Big order', changed_by: 'Alex Roe' })

const contactRoutes = (entries: TimelineEntry[]) => ({
  'GET /contacts/1': contact({ id: 1, name: 'Ann' }),
  'GET /contacts/1/timeline': entries,
  'GET /deals': [],
})

const timeline = () => within(screen.getByRole('region', { name: 'Timeline' }))

async function openTimeline(entries: TimelineEntry[]) {
  const api = fakeApi(contactRoutes(entries))
  openApp('/contacts/1')
  await screen.findByRole('heading', { name: 'Ann' })
  return api
}

test("a contact's timeline shows activities and stage changes with their deal", async () => {
  await openTimeline([call, move])

  expect(await screen.findByText('Rang about price')).toBeTruthy()
  expect(screen.getByText('Moved from New to Qualified')).toBeTruthy()
  expect(screen.getAllByRole('link', { name: 'Big order' })).toHaveLength(2)
  expect(screen.getAllByText(dateTime(call.at))).toHaveLength(2)
  expect(screen.getByText(/Overdue follow-up/)).toBeTruthy()
  const [rang, moved] = timeline().getAllByRole('listitem')
  expect(rang.textContent).toContain(' by Sam Jones')
  expect(moved.textContent).toContain(' by Alex Roe')
  // Stage changes are history, so they can't be edited or deleted
  expect(timeline().getAllByRole('button', { name: /^(Edit|Delete) / })).toHaveLength(2)
})

test('follow-ups say whether they are done or still to come', async () => {
  await openTimeline([
    activity({ id: 1, follow_up_date: '2020-01-05', done: true }),
    activity({ id: 2, follow_up_date: '2999-01-05' }),
  ])

  expect(await screen.findByText(/Followed up/)).toBeTruthy()
  expect(screen.getByText('Follow up', { exact: false, selector: 'span' })).toBeTruthy()
  expect(screen.queryByText(/Overdue/)).toBeNull()
})

test('ticking a follow-up saves it', async () => {
  const api = await openTimeline([call])
  api.routes['PATCH /activities/1'] = call
  const box = await screen.findByRole<HTMLInputElement>('checkbox')
  api.routes['GET /contacts/1/timeline'] = [{ ...call, done: true }]

  fireEvent.click(box)

  expect(await screen.findByText(/Followed up/)).toBeTruthy()
  expect(api.bodies('PATCH /activities/1')).toEqual([{ done: true }])
})

test('a follow-up that cannot be saved goes back and says so', async () => {
  const api = await openTimeline([call])
  api.routes['PATCH /activities/1'] = fail(500)
  const box = await screen.findByRole<HTMLInputElement>('checkbox')

  fireEvent.click(box)

  expect(await screen.findByText('The follow-up could not be saved. Try again.')).toBeTruthy()
  expect(box.checked).toBe(false)
  expect(box.disabled).toBe(false)
})

test('a timeline that fails to load can be retried', async () => {
  const api = fakeApi({ ...contactRoutes([]), 'GET /contacts/1/timeline': fail(500) })
  openApp('/contacts/1')

  expect(await screen.findByText(/The timeline could not be loaded/)).toBeTruthy()
  api.routes['GET /contacts/1/timeline'] = []
  press('Try again')

  expect(await screen.findByText(/No activity yet/)).toBeTruthy()
})

async function openLogForm(entries: TimelineEntry[] = []) {
  const api = await openTimeline(entries)
  fireEvent.click(await screen.findByRole('button', { name: 'Log activity' }))
  return { api, dialog: within(screen.getByRole('dialog')) }
}

test('logging an activity checks it, and leaves the time to the server', async () => {
  const { api, dialog } = await openLogForm()
  api.routes['POST /activities'] = call
  type('When it happened', '2999-01-01T10:00')
  fireEvent.click(dialog.getByRole('button', { name: 'Log activity' }))
  expect(await screen.findByText("This can't be in the future")).toBeTruthy()
  expect(screen.getByText('This is required')).toBeTruthy()

  type('When it happened', localDateTime(new Date()))
  type('Description', '  Sent quote ')
  type('Type', 'email')
  fireEvent.click(dialog.getByRole('button', { name: 'Log activity' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('POST /activities')[0]).toMatchObject({
    contact_id: 1,
    type: 'email',
    description: 'Sent quote',
    follow_up_date: null,
    done: false,
  })
})

test('a chosen time and follow-up are sent with a new activity', async () => {
  const { api, dialog } = await openLogForm([move])
  api.routes['POST /activities'] = call
  expect(screen.queryByLabelText('Follow-up is done')).toBeNull()
  type('Description', 'Met')
  type('When it happened', '2020-03-04T09:30')
  type('Follow-up date', '2030-01-01')
  fireEvent.click(screen.getByLabelText('Follow-up is done'))
  fireEvent.click(dialog.getByRole('button', { name: 'Log activity' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('POST /activities')[0]).toMatchObject({
    happened_at: new Date('2020-03-04T09:30').toISOString(),
    follow_up_date: '2030-01-01',
    done: true,
  })
})

async function openEditForm() {
  const api = await openTimeline([call])
  api.routes['PATCH /activities/1'] = call
  fireEvent.click(await screen.findByRole('button', { name: 'Edit call: Rang about price' }))
  return api
}

test('editing an activity sends only what changed', async () => {
  const api = await openEditForm()
  expect(valueOf('Type')).toBe('call')
  expect(valueOf('When it happened')).toBe(localDateTime(new Date(call.at)))
  type('Description', 'Rang twice')
  press('Save changes')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('PATCH /activities/1')).toEqual([{ description: 'Rang twice' }])
})

test('emptying the follow-up date clears it, and a new time is sent', async () => {
  const api = await openEditForm()
  type('Follow-up date', '')
  type('When it happened', '2020-03-04T09:30')
  press('Save changes')

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('PATCH /activities/1')).toEqual([
    { follow_up_date: null, happened_at: new Date('2020-03-04T09:30').toISOString() },
  ])
})

test('deleting an activity names it, and removes it once confirmed', async () => {
  const api = await openTimeline([call])
  api.routes['DELETE /activities/1'] = null
  fireEvent.click(await screen.findByRole('button', { name: 'Delete call: Rang about price' }))
  expect(screen.getByRole('dialog').textContent).toContain('"Rang about price" will be deleted')
  api.routes['GET /contacts/1/timeline'] = []
  press('Delete activity')

  expect(await screen.findByText(/No activity yet/)).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test("on a deal's page new activities belong to the deal, which is not linked again", async () => {
  const api = fakeApi({
    'GET /deals/7': deal({ id: 7, name: 'Big order' }),
    'GET /deals/7/timeline': [call],
    'POST /activities': call,
  })
  openApp('/deals/7')
  await screen.findByText('Rang about price')
  expect(timeline().queryByRole('link', { name: 'Big order' })).toBeNull()

  press('Log activity')
  type('Description', 'Note')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log activity' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.bodies('POST /activities')[0]).toMatchObject({ deal_id: 7 })
})
