// The speed limits in G6, with 500 organizations, 1,000 contacts and 500 deals.
import type { Locator, Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { card, column, names, pickUp } from './board'
import { expect, python, root, test } from './fixtures'

test.beforeAll(({ app }) => {
  execFileSync(python, [join(root, 'backend', 'tests', 'large_data.py')], {
    cwd: root,
    env: {
      ...process.env,
      ACCOUNTABLE_DATABASE_URL: `sqlite:///${app.database.replaceAll('\\', '/')}`,
    },
  })
})

const middle = (times: number[]) => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]
const list = (times: number[]) => times.map(Math.round).join(', ')

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true }).first()

// Each screen, with something that only appears once its data has arrived
const SCREENS: [screen: string, address: (ids: Ids) => string, shown: (page: Page) => Locator][] = [
  [
    'dashboard',
    () => '/',
    (page) => page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first(),
  ],
  ['organizations', () => '/organizations', (page) => link(page, 'Organization 000')],
  [
    'organization page',
    (ids) => `/organizations/${ids.organization}`,
    (page) => link(page, 'Contact 0000'),
  ],
  ['contacts', () => '/contacts', (page) => link(page, 'Contact 0000')],
  [
    'contact page',
    (ids) => `/contacts/${ids.contact}`,
    (page) => page.getByText('Activity 0', { exact: true }),
  ],
  ['deals', () => '/deals', (page) => page.locator('tbody tr').first()],
  [
    'deal page',
    (ids) => `/deals/${ids.deal}`,
    (page) => page.getByText('Activity 0', { exact: true }),
  ],
  ['pipeline', () => '/pipeline', (page) => card(page, 'Deal 000')],
]

type Ids = { organization: number; contact: number; deal: number }

/** The records that the large data set links together: the first of each kind. */
async function firstIds(page: Page): Promise<Ids> {
  const id = async (kind: string, name: string): Promise<number> => {
    const records: { id: number; name: string }[] = await (
      await page.request.get(`/api/${kind}`)
    ).json()
    return records.find((record) => record.name === name)!.id
  }
  return {
    organization: await id('organizations', 'Organization 000'),
    contact: await id('contacts', 'Contact 0000'),
    deal: await id('deals', 'Deal 000'),
  }
}

for (const [screen, address, shown] of SCREENS) {
  test(`${screen}: data is shown within 1 second`, async ({ page }) => {
    const url = address(await firstIds(page))
    const times: number[] = []
    // The first load warms up the development server and is not counted
    for (let run = 0; run < 6; run++) {
      const started = Date.now()
      await page.goto(url)
      await expect(shown(page)).toBeVisible()
      if (run > 0) times.push(Date.now() - started)
    }
    console.log(`${screen} load: ${list(times)} ms`)
    expect(middle(times)).toBeLessThanOrEqual(1000)
  })
}

/**
 * Types in the search box, or clicks a heading, and times it from inside the page until the
 * next frame has been drawn. Returns the time and the first row as it then stands.
 */
function timed(target: Locator, text?: string) {
  return target.evaluate(async (element, text) => {
    const started = performance.now()
    if (text === undefined) (element as HTMLElement).click()
    else {
      // React only notices a new value that is set this way
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, text)
      element.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
    return {
      time: performance.now() - started,
      first: document.querySelector('tbody tr td')?.textContent,
    }
  }, text)
}

// Searching for the last record, then clearing the search; sorting by name, both ways
for (const [plural, last, first] of [
  ['organizations', 'Organization 499', 'Organization 000'],
  ['contacts', 'Contact 0999', 'Contact 0000'],
  ['deals', 'Deal 499', 'Deal 000'],
]) {
  test(`${plural}: search and sort show their result within 100 milliseconds`, async ({ page }) => {
    await page.goto(`/${plural}?sort=name`)
    await expect(link(page, first)).toBeVisible()
    const box = page.getByRole('searchbox')
    const heading = page.getByRole('table').getByRole('button', { name: 'Name', exact: true })

    const searches: number[] = []
    for (let run = 0; run < 5; run++) {
      const found = await timed(box, last)
      expect(found.first).toBe(last)
      const cleared = await timed(box, '')
      expect(cleared.first).toBe(first)
      searches.push(found.time, cleared.time)
    }
    const sorts: number[] = []
    for (let run = 0; run < 5; run++) {
      const down = await timed(heading)
      expect(down.first).toBe(last)
      const up = await timed(heading)
      expect(up.first).toBe(first)
      sorts.push(down.time, up.time)
    }

    console.log(`${plural} search: ${list(searches)} ms; sort: ${list(sorts)} ms`)
    expect(middle(searches)).toBeLessThanOrEqual(100)
    expect(middle(sorts)).toBeLessThanOrEqual(100)
  })
}

test('dragging a card across the board stays smooth with 500 deals', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(names(page, 'Lost')).toHaveCount(83)

  const first = await names(page, 'New').first().innerText()
  const lost = (await column(page, 'Lost').boundingBox())!
  await page.evaluate(() => {
    const frames: number[] = []
    let last = performance.now()
    const tick = (now: number) => {
      frames.push(now - last)
      last = now
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    Object.assign(window, { frames })
  })

  await pickUp(page, first, { x: lost.x + lost.width / 2, y: 500 })
  for (const y of [700, 350, 800, 450]) await page.mouse.move(lost.x + 20, y, { steps: 30 })
  for (const x of [200, lost.x, 300]) await page.mouse.move(x, 500, { steps: 30 })
  const frames = await page.evaluate(() =>
    (window as unknown as { frames: number[] }).frames.slice(1),
  )
  await page.mouse.up()

  frames.sort((a, b) => a - b)
  const at = (share: number) => Math.round(frames[Math.floor(frames.length * share)])
  console.log(
    `drag: ${frames.length} frames, middle ${at(0.5)} ms, 95th ${at(0.95)} ms, worst ${at(0.999)} ms`,
  )
  expect(at(0.95)).toBeLessThanOrEqual(33)
})

test('cards further down a long column can be dragged after scrolling to them', async ({
  page,
}) => {
  await page.goto('/pipeline')
  await expect(names(page, 'Lost')).toHaveCount(83)
  const last = await names(page, 'New').last().innerText()

  await card(page, last).scrollIntoViewIfNeeded()
  // The card is swapped for a draggable one as it comes into view, so wait before measuring it
  await expect(card(page, last)).toHaveAttribute('aria-roledescription', 'sortable')
  const { x, width } = (await column(page, 'Qualified').boundingBox())!
  await pickUp(page, last, { x: x + width / 2, y: 500 })
  await page.mouse.up()

  await expect(
    column(page, 'Qualified').getByRole('heading', { name: last, exact: true }),
  ).toBeAttached()
  await expect(names(page, 'New')).toHaveCount(83)

  // By keyboard, into a column that is scrolled to a different place
  await card(page, last).focus()
  for (const key of ['Space', 'ArrowRight', 'Space']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(300)
  }
  await expect(
    column(page, 'Proposal').getByRole('heading', { name: last, exact: true }),
  ).toBeAttached()
})
