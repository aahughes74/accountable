import type { Page } from '@playwright/test'
import { card, column, dragToCard, dragToColumn, expectOrder, pickUp } from './board'
import { expect, test } from './fixtures'

type Deal = { id: number; name: string; stage: string; probability: number }

// Listed bottom first, because a new deal goes to the top of its column
const DEALS = [
  { name: 'Cedar', stage: 'new', value: 3000 },
  { name: 'Birch', stage: 'new', value: 2000 },
  { name: 'Aspen', stage: 'new', value: 1000 },
  { name: 'Elm', stage: 'proposal', value: 8000 },
  { name: 'Dogwood', stage: 'proposal', value: 4000 },
  { name: 'Fir', stage: 'won', value: 9000 },
]

test.beforeEach(async ({ page }) => {
  for (const deal of await deals(page)) await page.request.delete(`/api/deals/${deal.id}`)
  const answer = await page.request.post('/api/organizations', { data: { name: 'Board test' } })
  const organization_id = (await answer.json()).id
  for (const deal of DEALS) {
    // Far in the past, so that every open deal is late
    const data = { ...deal, organization_id, close_date: '2020-01-02' }
    expect((await page.request.post('/api/deals', { data })).status()).toBe(201)
  }
  await page.goto('/pipeline')
  await expectOrder(page, 'New', ['Aspen', 'Birch', 'Cedar'])
})

async function deals(page: Page): Promise<Deal[]> {
  return (await page.request.get('/api/deals')).json()
}

/** The board is drawn before a move is saved, so wait for the saving before looking. */
async function expectSaved(page: Page, name: string, stage: string, probability: number) {
  await expect
    .poll(async () => (await deals(page)).find((deal) => deal.name === name))
    .toMatchObject({ stage, probability })
}

test('a card dragged to another column changes stage, totals and probability', async ({ page }) => {
  await expect(column(page, 'New')).toContainText('US$6,000')

  await dragToCard(page, 'Birch', 'Elm', 'upper')

  await expectOrder(page, 'Proposal', ['Dogwood', 'Birch', 'Elm'])
  await expect(column(page, 'New')).toContainText('US$4,000')
  await expect(column(page, 'Proposal')).toContainText('US$14,000')
  await expect(column(page, 'Proposal')).toContainText('Expected US$7,000')
  await expectSaved(page, 'Birch', 'proposal', 50)

  await page.reload()
  await expectOrder(page, 'Proposal', ['Dogwood', 'Birch', 'Elm'])
  await expectOrder(page, 'New', ['Aspen', 'Cedar'])

  await page.goto('/deals?q=birch')
  await expect(page.getByRole('row').filter({ hasText: 'Birch' })).toContainText(/Proposal.*50%/)
})

test('a card stays where it is dropped within its column', async ({ page }) => {
  await dragToCard(page, 'Aspen', 'Cedar', 'lower')
  await expectOrder(page, 'New', ['Birch', 'Cedar', 'Aspen'])
  await dragToCard(page, 'Aspen', 'Cedar', 'upper')
  await expectOrder(page, 'New', ['Birch', 'Aspen', 'Cedar'])

  await expect
    .poll(async () => (await deals(page)).filter((deal) => deal.stage === 'new').length)
    .toBe(3)
  await page.reload()
  await expectOrder(page, 'New', ['Birch', 'Aspen', 'Cedar'])
  await expectSaved(page, 'Aspen', 'new', 10)
})

test('a card can be dropped at the bottom of a column and into an empty one', async ({ page }) => {
  await dragToColumn(page, 'Aspen', 'Proposal')
  await expectOrder(page, 'Proposal', ['Dogwood', 'Elm', 'Aspen'])

  await dragToColumn(page, 'Birch', 'Negotiation')
  await expectOrder(page, 'Negotiation', ['Birch'])
  await expectSaved(page, 'Birch', 'negotiation', 75)

  await page.reload()
  await expectOrder(page, 'Proposal', ['Dogwood', 'Elm', 'Aspen'])
  await expectOrder(page, 'Negotiation', ['Birch'])
})

test('a card can be moved with only the keyboard', async ({ page }) => {
  const press = async (key: string) => {
    await page.keyboard.press(key)
    // dnd-kit measures and redraws between key presses
    await page.waitForTimeout(150)
  }
  await card(page, 'Aspen').focus()

  // Down one place
  for (const key of ['Space', 'ArrowDown', 'Space']) await press(key)
  await expectOrder(page, 'New', ['Birch', 'Aspen', 'Cedar'])

  // Across an empty column into Proposal, then down one
  await card(page, 'Aspen').focus()
  for (const key of ['Space', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'Space']) await press(key)
  await expectOrder(page, 'Proposal', ['Dogwood', 'Aspen', 'Elm'])
  await expectSaved(page, 'Aspen', 'proposal', 50)

  // To the empty column beside it
  await card(page, 'Aspen').focus()
  for (const key of ['Space', 'ArrowRight', 'Space']) await press(key)
  await expectOrder(page, 'Negotiation', ['Aspen'])
  await expectSaved(page, 'Aspen', 'negotiation', 75)

  // Escape puts it back
  await card(page, 'Aspen').focus()
  for (const key of ['Space', 'ArrowLeft', 'Escape']) await press(key)
  await expectOrder(page, 'Negotiation', ['Aspen'])
})

test('late deals are marked until they are closed', async ({ page }) => {
  await expect(card(page, 'Aspen')).toContainText('Late')
  await expect(card(page, 'Fir')).not.toContainText('Late')

  await dragToColumn(page, 'Aspen', 'Lost')

  await expect(card(page, 'Aspen')).not.toContainText('Late')
  await expectSaved(page, 'Aspen', 'lost', 0)
})

test('quick moves are saved in the order they were made', async ({ page }) => {
  await page.route('**/api/deals/*/move', async (route) => {
    await new Promise((done) => setTimeout(done, 700))
    await route.continue()
  })

  await dragToColumn(page, 'Aspen', 'Qualified')
  await dragToCard(page, 'Birch', 'Aspen', 'upper')
  await expectOrder(page, 'Qualified', ['Birch', 'Aspen'])

  await expectSaved(page, 'Birch', 'qualified', 25)
  await page.reload()
  await expectOrder(page, 'Qualified', ['Birch', 'Aspen'])
})

test('all six columns fit in a 1280 pixel window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })

  await expect(column(page, 'Lost')).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1280)
})

test('a narrower window scrolls sideways while dragging', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 })
  await expect(column(page, 'Lost')).not.toBeInViewport()

  // Held at the right edge until the last column has scrolled into view
  await pickUp(page, 'Aspen', { x: 895, y: 500 })
  await expect(async () => {
    await page.mouse.move(890 + Math.random() * 8, 500)
    await expect(column(page, 'Lost')).toBeInViewport({ ratio: 0.9, timeout: 100 })
  }).toPass()
  const box = (await column(page, 'Lost').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, 500, { steps: 5 })
  await page.mouse.up()

  await expectOrder(page, 'Lost', ['Aspen'])
  await expectSaved(page, 'Aspen', 'lost', 0)
})

test.describe('when saving fails', () => {
  test.use({ allowedErrors: [/Failed to load resource.*500/] })

  test('the card and figures go back, and a message explains', async ({ page }) => {
    let answer = () => {}
    const held = new Promise<void>((done) => (answer = done))
    await page.route('**/api/deals/*/move', async (route) => {
      await held
      await route.fulfill({ status: 500 })
    })

    await dragToColumn(page, 'Aspen', 'Negotiation')
    await expectOrder(page, 'Negotiation', ['Aspen'])
    await expect(column(page, 'New')).toContainText('US$5,000')

    answer()

    await expect(page.getByText('Aspen could not be moved. It is back where it was.')).toBeVisible()
    await expectOrder(page, 'New', ['Aspen', 'Birch', 'Cedar'])
    await expect(column(page, 'New')).toContainText('US$6,000')
    await expectOrder(page, 'Negotiation', [])
  })
})

test('the keyboard focus stays on a card that was out of view', async ({ page }) => {
  const organization = await page.request.post('/api/organizations', {
    data: { name: 'Long column' },
  })
  const organization_id = (await organization.json()).id
  // A new deal goes to the top of its column, so these push Fir far below the window
  for (let number = 0; number < 20; number++) {
    const data = { name: `Won ${number}`, stage: 'won', value: 100, organization_id }
    expect((await page.request.post('/api/deals', { data })).status()).toBe(201)
  }
  await page.setViewportSize({ width: 1440, height: 700 })
  await page.reload()
  await expect(card(page, 'Fir')).not.toBeInViewport()

  await page.getByRole('button', { name: 'Add deal to Lost' }).focus()
  await page.keyboard.press('Shift+Tab')

  await expect(card(page, 'Fir')).toBeInViewport()
  // The card is made ready for dragging once it is in view, which must not drop the focus
  await expect(card(page, 'Fir')).toHaveAttribute('aria-roledescription', 'sortable')
  await expect(card(page, 'Fir')).toBeFocused()
})
