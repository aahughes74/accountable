// The speed limits in G6, with 500 organizations, 1,000 contacts and 500 deals.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { card, column, names, pickUp } from './board'
import { expect, python, root, test } from './fixtures'

test.beforeAll(({ app }) => {
  execFileSync(python, [join(root, 'backend', 'tests', 'large_data.py')], {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DATABASE_URL: `sqlite:///${app.database.replaceAll('\\', '/')}` },
  })
})

test('the board shows its data within 1 second', async ({ page }) => {
  const times: number[] = []
  // The first load warms up the development server and is not counted
  for (let run = 0; run < 6; run++) {
    const started = Date.now()
    await page.goto('/pipeline')
    await expect(card(page, 'Deal 000')).toBeVisible()
    if (run > 0) times.push(Date.now() - started)
  }
  const middle = times.sort((a, b) => a - b)[2]
  console.log(`board load: ${times.join(', ')} ms`)
  expect(middle).toBeLessThanOrEqual(1000)
})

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
  const frames = await page.evaluate(() => (window as unknown as { frames: number[] }).frames.slice(1))
  await page.mouse.up()

  frames.sort((a, b) => a - b)
  const at = (share: number) => Math.round(frames[Math.floor(frames.length * share)])
  console.log(`drag: ${frames.length} frames, middle ${at(0.5)} ms, 95th ${at(0.95)} ms, worst ${at(0.999)} ms`)
  expect(at(0.95)).toBeLessThanOrEqual(33)
})

test('cards further down a long column can be dragged after scrolling to them', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(names(page, 'Lost')).toHaveCount(83)
  const last = await names(page, 'New').last().innerText()

  await card(page, last).scrollIntoViewIfNeeded()
  // The card is swapped for a draggable one as it comes into view, so wait before measuring it
  await expect(card(page, last)).toHaveAttribute('aria-roledescription', 'sortable')
  const { x, width } = (await column(page, 'Qualified').boundingBox())!
  await pickUp(page, last, { x: x + width / 2, y: 500 })
  await page.mouse.up()

  await expect(column(page, 'Qualified').getByRole('heading', { name: last, exact: true })).toBeAttached()
  await expect(names(page, 'New')).toHaveCount(83)

  // By keyboard, into a column that is scrolled to a different place
  await card(page, last).focus()
  for (const key of ['Space', 'ArrowRight', 'Space']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(300)
  }
  await expect(column(page, 'Proposal').getByRole('heading', { name: last, exact: true })).toBeAttached()
})
