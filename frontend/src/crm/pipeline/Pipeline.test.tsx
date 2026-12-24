import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { json, renderScreen, settle, stubBrowser } from '../../components/render.test-helpers'
import { applyMove } from '../deals/moves'
import { deal } from '../testDeals'
import type { Deal } from '../types'
import Pipeline from './Pipeline'

const STAGE_NAMES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']

/** jsdom lays nothing out, so columns are put side by side and cards under each other. */
function layOut(this: Element) {
  const section = this.closest('section[aria-label]')
  const column = STAGE_NAMES.indexOf(section?.getAttribute('aria-label') ?? '')
  if (column === -1) {
    // The card that follows the pointer is placed by its style
    const overlay = this.closest<HTMLElement>('[style*="position: fixed"]')
    if (!overlay) return new DOMRect()
    const { left, top, width, height } = overlay.style
    return new DOMRect(...[left, top, width, height].map((size) => parseFloat(size) || 0))
  }
  if (this === section) return new DOMRect(column * 200, 0, 180, 800)
  const item = this.closest('li')
  if (!item) return new DOMRect()
  const place = [...item.parentElement!.children].indexOf(item)
  return new DOMRect(column * 200, 100 + place * 100, 180, 80)
}

/** Says whether each card is in view, which decides whether it takes part in dragging */
function observeCards(inView: boolean) {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private report: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.report([{ isIntersecting: inView }])
      }
      disconnect() {}
    },
  )
}

const DEALS = [
  deal({ id: 1, name: 'Cold store', stage: 'new', value: 1000, position: 0 }),
  deal({ id: 2, name: 'Vans', stage: 'new', value: 3000, position: 1, late: true }),
  deal({ id: 3, name: 'Racking', stage: 'won', value: 500, probability: 100 }),
  deal({ id: 4, name: 'Scales', stage: 'qualified', value: 0, organization_name: null }),
]

/** A backend that keeps the moves it accepts, unless it is told to refuse them */
function server(deals: Deal[] = DEALS, refuse = false) {
  let saved = deals
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return json(saved)
    if (refuse) return json({}, 500)
    const { stage, before_id } = JSON.parse(init.body as string) as {
      stage: Deal['stage']
      before_id: number | null
    }
    saved = applyMove(saved, { id: Number(url.split('/')[3]), stage, beforeId: before_id })
    return json({})
  })
  vi.stubGlobal('fetch', fetch)
  const moves = () =>
    fetch.mock.calls
      .filter(([, init]) => init?.method === 'POST')
      .map(([url, init]) => [url, JSON.parse(init!.body as string) as unknown])
  return { fetch, moves }
}

beforeEach(() => {
  stubBrowser()
  observeCards(true)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(layOut)
})
afterEach(() => {
  act(() => void toast.dismiss())
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function open() {
  const view = renderScreen(<Pipeline />)
  await screen.findByRole('region', { name: 'New' })
  return view
}

const column = (name: string) => screen.getByRole('region', { name })
const cards = (name: string) =>
  within(column(name))
    .queryAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent)
/** The draggable card itself, not the copy that follows the pointer */
const card = (name: string) =>
  STAGE_NAMES.flatMap((stage) => within(column(stage)).queryAllByRole('button')).find(
    (button) => button.querySelector('h3')?.textContent === name,
  )!
const announced = () => document.querySelector('[id^="DndLiveRegion"]')!.textContent

async function key(target: Element, code: string) {
  fireEvent.keyDown(target, { code, key: code === 'Space' ? ' ' : code })
  await settle()
}

/** Picks a card up with the keyboard, presses the arrows, and ends with the last key */
async function carry(name: string, arrows: string[], end = 'Space') {
  const picked = card(name)
  picked.focus()
  await key(picked, 'Space')
  for (const arrow of arrows) await key(document.activeElement!, arrow)
  await key(document.activeElement!, end)
}

test('shows placeholders, then six columns with their deals and totals', async () => {
  server()
  renderScreen(<Pipeline />)
  expect(screen.getByRole('status', { name: 'Loading deals' })).toBeTruthy()

  await screen.findByRole('region', { name: 'New' })
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(
    expect.arrayContaining(STAGE_NAMES),
  )
  expect(cards('New')).toEqual(['Cold store', 'Vans'])
  expect(column('New').textContent).toContain('US$4,000')
  expect(within(column('New')).getByTitle('New: US$4,000, expected US$400')).toBeTruthy()
  expect(card('Vans').textContent).toContain('Late')
  expect(card('Cold store').textContent).not.toContain('Late')
  expect(card('Scales').textContent).toContain('No organization')

  const totals = screen.getAllByRole('definition').map((d) => d.textContent)
  expect(totals).toEqual(['US$4,000', 'US$400'])
  expect(screen.queryByText('No deals yet. Add your first deal.')).toBeNull()
})

test('the bars compare the open stages, and Won and Lost have a thin strip', async () => {
  server()
  await open()

  const bar = (name: string) =>
    column(name).querySelector<HTMLElement>(':scope > div > div')!.style.height
  expect(bar('New')).toBe('104px')
  expect(bar('Qualified')).toBe('4px')
  expect(bar('Won')).toBe('8px')
  expect(bar('Lost')).toBe('8px')
})

test('with no deals it says so, and each Add button opens the form', async () => {
  server([])
  const { forms } = await open()

  expect(screen.getByText('No deals yet. Add your first deal.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(forms.addDeal).toHaveBeenLastCalledWith()
  fireEvent.click(screen.getByRole('button', { name: 'Add deal to Proposal' }))
  expect(forms.addDeal).toHaveBeenLastCalledWith('proposal')
})

test('a load error can be tried again', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(json({}, 500))
  fetch.mockImplementation(async () => json(DEALS))
  vi.stubGlobal('fetch', fetch)
  renderScreen(<Pipeline />)

  expect((await screen.findByRole('alert')).textContent).toContain('The deals could not be')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('region', { name: 'New' })).toBeTruthy()
})

test.each([true, false])('a card opens its deal by click or Enter (in view: %s)', async (near) => {
  observeCards(near)
  server()
  await open()
  const address = () => screen.getByTestId('address').textContent

  fireEvent.click(card('Vans'))
  expect(address()).toBe('/deals/2')
  fireEvent.keyDown(card('Cold store'), { key: 'Enter', code: 'Enter' })
  expect(address()).toBe('/deals/1')
  fireEvent.keyDown(card('Racking'), { key: 'a', code: 'KeyA' })
  expect(address()).toBe('/deals/1')
})

test('a card with the focus keeps it when it becomes ready for dragging', async () => {
  type Report = (entries: { isIntersecting: boolean }[]) => void
  const reports: Report[] = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: Report) {
        reports.push(callback)
      }
      observe() {}
      disconnect() {}
    },
  )
  server([DEALS[0]])
  await open()
  const report = reports.at(-1)!
  card('Cold store').focus()

  act(() => report([{ isIntersecting: true }]))

  expect(card('Cold store').getAttribute('aria-roledescription')).toBe('sortable')
  expect(document.activeElement).toBe(card('Cold store'))

  // Leaving the view does not take a focused card out of dragging
  act(() => report([{ isIntersecting: false }]))
  expect(card('Cold store').getAttribute('aria-roledescription')).toBe('sortable')
})

test('by keyboard, a card moves within its column and the new order is saved', async () => {
  const { moves } = server()
  await open()

  await carry('Vans', ['ArrowUp'])

  expect(cards('New')).toEqual(['Vans', 'Cold store'])
  await vi.waitFor(() =>
    expect(moves()).toEqual([['/api/deals/2/move', { stage: 'new', before_id: 1 }]]),
  )
  expect(announced()).toBe('Dropped Vans in New.')
})

test('by keyboard, a card moves to another column and the figures follow', async () => {
  const { moves } = server()
  await open()

  const vans = card('Vans')
  vans.focus()
  await key(vans, 'Space')
  expect(announced()).toContain('Vans')
  await key(document.activeElement!, 'ArrowRight')
  expect(cards('Qualified')).toContain('Vans')
  expect(announced()).toBe('Vans is over Qualified.')
  await key(document.activeElement!, 'Space')

  expect(cards('New')).toEqual(['Cold store'])
  expect(column('Qualified').textContent).toContain('US$3,000')
  await vi.waitFor(() => expect(moves()).toHaveLength(1))
  expect(moves()[0][1]).toMatchObject({ stage: 'qualified' })
})

test('a card can go into an empty column', async () => {
  const { moves } = server()
  await open()

  await carry('Scales', ['ArrowRight'])

  expect(cards('Proposal')).toEqual(['Scales'])
  await vi.waitFor(() =>
    expect(moves()).toEqual([['/api/deals/4/move', { stage: 'proposal', before_id: null }]]),
  )
})

test('Escape puts the card back, and nothing is saved', async () => {
  const { moves } = server()
  await open()

  await carry('Vans', ['ArrowRight'], 'Escape')

  expect(cards('New')).toEqual(['Cold store', 'Vans'])
  expect(announced()).toBe('Move cancelled. Vans is back where it was.')
  expect(moves()).toEqual([])
})

test('dropping a card where it was saves nothing', async () => {
  const { moves } = server()
  await open()

  await carry('Cold store', [])

  expect(cards('New')).toEqual(['Cold store', 'Vans'])
  expect(moves()).toEqual([])
})

test('a move that cannot be saved goes back, with a message naming the deal', async () => {
  server(DEALS, true)
  await open()

  await carry('Vans', ['ArrowUp'])

  expect(await screen.findByText('Vans could not be moved. It is back where it was.')).toBeTruthy()
  await vi.waitFor(() => expect(cards('New')).toEqual(['Cold store', 'Vans']))
})

test('reopening a closed deal asks to check its close date', async () => {
  server()
  const { forms } = await open()

  await carry('Racking', ['ArrowLeft'])

  expect(await screen.findByText('Racking is open again. Check its close date.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Edit deal' }))
  expect(forms.editDeal).toHaveBeenCalledWith(3)
})

const pointer = { isPrimary: true, button: 0, pointerId: 1 }

async function drag(name: string, to: { x: number; y: number }) {
  const held = card(name)
  const from = held.getBoundingClientRect()
  fireEvent.pointerDown(held, { ...pointer, clientX: from.x + 10, clientY: from.y + 10 })
  // The first movement starts the drag, the next ones place the card
  for (const offset of [20, 1, 0]) {
    fireEvent.pointerMove(document, { ...pointer, clientX: to.x + offset, clientY: to.y })
    await settle()
  }
  fireEvent.pointerUp(document, { ...pointer, clientX: to.x, clientY: to.y })
  await settle()
}

test('by mouse, a card can be dropped below the cards of another column', async () => {
  const { moves } = server()
  await open()

  await drag('Scales', { x: 30, y: 600 })

  expect(cards('New')).toEqual(['Cold store', 'Vans', 'Scales'])
  await vi.waitFor(() =>
    expect(moves()).toEqual([['/api/deals/4/move', { stage: 'new', before_id: null }]]),
  )
})
