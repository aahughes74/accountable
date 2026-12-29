import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { json, renderScreen, stubBrowser } from '../../components/render.test-helpers'
import { addDays, localDate } from '../../lib/dates'
import type { Activity, Dashboard as Figures, FollowUp, TimelineEntry } from '../types'
import Dashboard from './Dashboard'

const activity = (changes: Partial<Activity> & { id: number }): Activity => ({
  kind: 'activity',
  type: 'call',
  description: `Activity ${changes.id}`,
  at: new Date().toISOString(),
  contact_id: 7,
  contact_name: 'Ada Park',
  deal_id: null,
  deal_name: null,
  follow_up_date: null,
  done: false,
  created_by: 'Sam Jones',
  updated_by: 'Sam Jones',
  ...changes,
})

const followUp = (changes: Partial<FollowUp> & { id: number }): FollowUp => ({
  ...activity(changes),
  follow_up_date: localDate(),
  organization_name: 'Northwind Foods',
  overdue: false,
  due_today: true,
  ...changes,
})

const figures = (changes: Partial<Figures> = {}): Figures => ({
  deal_count: 3,
  open_pipeline: 48500,
  expected_revenue: 12000,
  won_this_month: 900,
  open_deals: 1,
  late_deals: 2,
  overdue_follow_ups: 1,
  months: [
    { month: '2026-01', revenue: 5000, deals: 2 },
    { month: '2026-02', revenue: 900, deals: 1 },
  ],
  pipeline: [{ stage: 'new', value: 48500, expected_revenue: 12000 }],
  funnel: [
    { stage: 'new', value: 90000 },
    { stage: 'won', value: 900 },
  ],
  follow_ups: [],
  recent_activity: [],
  ...changes,
})

/** Answers the dashboard, and every change with whatever `patch` gives */
function server(data: Figures, patch: () => Response = () => json({})) {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === 'PATCH' ? patch() : json(data),
  )
  vi.stubGlobal('fetch', fetch)
  const patches = () =>
    fetch.mock.calls
      .filter(([, init]) => init?.method === 'PATCH')
      .map(([url, init]) => [url, JSON.parse(init!.body as string) as unknown])
  return { fetch, patches }
}

beforeEach(() => {
  stubBrowser()
  // Without ResizeObserver, Recharts keeps a chart at its first size instead of measuring none
  vi.stubGlobal('ResizeObserver', undefined)
  // Tooltips work out the month from where the pointer is in the chart
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 640, 262))
})
afterEach(() => {
  // Messages outlive the screen that raised them
  act(() => void toast.dismiss())
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const region = (name: string) => screen.findByRole('region', { name })

test('shows placeholders, then the figures, funnel and open pipeline', async () => {
  server(figures())
  const { forms } = renderScreen(<Dashboard />)
  expect(screen.getByRole('status', { name: 'Loading the dashboard' })).toBeTruthy()

  const panel = await region('Key figures')
  expect(panel.textContent).toContain('US$48,500')
  expect(panel.textContent).toContain('1 deal open, 2 running late')
  expect(panel.textContent).toContain('3 deals won')
  expect(
    within(panel)
      .getByRole('img', { name: /Funnel/ })
      .querySelectorAll('path'),
  ).toHaveLength(2)
  const open = within(panel).getByRole('list', { name: 'Open pipeline by stage' })
  expect(open.textContent).toContain('New: Open now US$48.5KExpected US$12K')
  expect(within(open).getByTitle('US$48,500')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(forms.addDeal).toHaveBeenCalledOnce()
})

test('with no deals, the panel offers to add the first', async () => {
  server(figures({ deal_count: 0 }))
  const { forms } = renderScreen(<Dashboard />)

  const panel = await region('Key figures')
  fireEvent.click(within(panel).getByRole('button', { name: 'Add deal' }))

  expect(forms.addDeal).toHaveBeenCalledOnce()
  expect(within(panel).queryByRole('img')).toBeNull()
})

test('a load error can be tried again', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(json({}, 500))
  fetch.mockImplementation(async () => json(figures()))
  vi.stubGlobal('fetch', fetch)
  renderScreen(<Dashboard />)

  expect((await screen.findByRole('alert')).textContent).toContain('The dashboard could not be')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await region('Key figures')).toBeTruthy()
})

test('both charts are drawn by month, with the latest revenue and each deal count', async () => {
  server(figures())
  renderScreen(<Dashboard />)

  const revenue = await region('Revenue won by month')
  expect(revenue.querySelectorAll('circle')).toHaveLength(2)
  expect(revenue.textContent).toContain('JanFeb')
  // Coming down to the newest month, the figure goes under the dot
  const dot = revenue.querySelectorAll('circle')[1]
  const figure = [...revenue.querySelectorAll('text')].find((t) => t.textContent === 'US$900')!
  expect(Number(figure.getAttribute('y'))).toBeGreaterThan(Number(dot.getAttribute('cy')))

  const deals = await region('Deals won by month')
  expect(deals.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(2)
  expect(
    [...deals.querySelectorAll('.recharts-label-list text')].map((t) => t.textContent),
  ).toEqual(['2', '1'])
})

test('going up to the newest month, the figure goes above the dot', async () => {
  server(
    figures({
      months: [
        { month: '2026-01', revenue: 100, deals: 1 },
        { month: '2026-02', revenue: 5000, deals: 1 },
      ],
    }),
  )
  renderScreen(<Dashboard />)

  const revenue = await region('Revenue won by month')
  const dot = revenue.querySelectorAll('circle')[1]
  const figure = [...revenue.querySelectorAll('text')].find((t) => t.textContent === 'US$5K')!
  expect(Number(figure.getAttribute('y'))).toBeLessThan(Number(dot.getAttribute('cy')))
})

test('pointing at a month gives its full figure', async () => {
  server(figures())
  renderScreen(<Dashboard />)

  for (const [name, expected] of [
    ['Revenue won by month', 'Jan 2026Revenue won : US$5,000'],
    ['Deals won by month', 'Jan 2026Deals won : 2'],
  ]) {
    const chart = await region(name)
    fireEvent.mouseMove(chart.querySelector('.recharts-wrapper')!, { clientX: 80, clientY: 100 })
    await vi.waitFor(() => expect(chart.textContent).toContain(expected))
  }
})

test('follow-ups say when they are due and link to their deal or contact', async () => {
  server(
    figures({
      follow_ups: [
        followUp({ id: 1, follow_up_date: addDays(localDate(), -6), overdue: true }),
        followUp({
          id: 2,
          contact_id: null,
          contact_name: null,
          deal_id: 3,
          deal_name: 'Cold store',
          organization_name: null,
        }),
      ],
    }),
  )
  renderScreen(<Dashboard />)

  const panel = await region('Follow-ups')
  expect(panel.textContent).toContain('1 overdue')
  const [late, today] = within(panel).getAllByRole('listitem')
  expect(late.textContent).toContain('6 days overdue')
  expect(within(late).getByRole('link').textContent).toBe('Ada Park, Northwind Foods')
  expect(within(late).getByRole('link').getAttribute('href')).toBe('/contacts/7')
  expect(today.textContent).toContain('Today')
  expect(within(today).getByRole('link').textContent).toBe('Cold store')
  expect(within(today).getByRole('link').getAttribute('href')).toBe('/deals/3')
})

test('with nothing to follow up or show, both panels say so', async () => {
  server(figures())
  renderScreen(<Dashboard />)

  expect((await region('Follow-ups')).textContent).toContain('No follow-ups left.')
  expect((await region('Recent activity')).textContent).toContain('No activity yet.')
})

test('a follow-up can be marked done, and undone from the message', async () => {
  const { patches } = server(figures({ follow_ups: [followUp({ id: 1 })] }))
  renderScreen(<Dashboard />)

  const box = await screen.findByRole<HTMLInputElement>('checkbox', {
    name: 'Mark done: Activity 1',
  })
  fireEvent.click(box)
  expect(box.checked).toBe(true)
  expect(box.disabled).toBe(true)

  expect(await screen.findByText('Follow-up marked done')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))

  await vi.waitFor(() =>
    expect(patches()).toEqual([
      ['/api/activities/1', { done: true }],
      ['/api/activities/1', { done: false }],
    ]),
  )
})

test('a follow-up that cannot be saved is unticked, with a message', async () => {
  server(figures({ follow_ups: [followUp({ id: 1 })] }), () => json({}, 500))
  renderScreen(<Dashboard />)

  const box = await screen.findByRole<HTMLInputElement>('checkbox')
  fireEvent.click(box)

  expect(await screen.findByText('The follow-up could not be saved. Try again.')).toBeTruthy()
  await vi.waitFor(() => expect(box.checked).toBe(false))
  expect(box.disabled).toBe(false)
  expect(screen.queryByText('Follow-up marked done')).toBeNull()
})

test('recent activity names the type of each entry and links where it came from', async () => {
  const entries: TimelineEntry[] = [
    activity({ id: 1, type: 'email', description: 'Sent the quote' }),
    {
      kind: 'stage_change',
      id: 1,
      at: new Date().toISOString(),
      contact_id: 7,
      contact_name: 'Ada Park',
      deal_id: 3,
      deal_name: 'Cold store',
      from_stage: 'proposal',
      to_stage: 'negotiation',
      changed_by: 'Alex Roe',
    },
  ]
  server(figures({ recent_activity: entries }))
  renderScreen(<Dashboard />)

  const [email, moved] = within(await region('Recent activity')).getAllByRole('listitem')
  expect(email.textContent).toContain('Email')
  expect(email.textContent).toContain('Ada Park by Sam Jones')
  expect(moved.textContent).toContain('Cold store by Alex Roe')
  expect(within(email).getByTitle('Sent the quote')).toBeTruthy()
  expect(within(email).getByRole('link', { name: 'Ada Park' }).getAttribute('href')).toBe(
    '/contacts/7',
  )
  expect(moved.textContent).toContain('Stage change')
  expect(moved.textContent).toContain('Moved from Proposal to Negotiation')
  expect(within(moved).getByRole('link', { name: 'Cold store' }).getAttribute('href')).toBe(
    '/deals/3',
  )
})
