// Light, dark and system theme. Each test starts in a new browser context, so with nothing saved.
import type { Locator, Page } from '@playwright/test'
import { column } from './board'
import { expect, seed, test } from './fixtures'

const PAGE = { light: 'rgb(240, 244, 245)', dark: 'rgb(4, 35, 46)' }
const BLACK = 'rgb(0, 0, 0)'
const RAISED = 'rgb(7, 57, 72)'
const MIDNIGHT = 'rgb(7, 59, 76)'
const SEA_MIST = 'rgb(205, 216, 219)'
const DIM = 'rgb(74, 107, 120)'
const MUTED = 'rgb(143, 169, 179)'

const html = (page: Page) => page.locator('html')
const menu = (page: Page) => page.getByRole('button', { name: 'User menu' })
async function choose(page: Page, theme: 'Light' | 'Dark' | 'System') {
  await menu(page).click()
  await page.getByRole('menuitemradio', { name: theme }).click()
}
const background = (target: Locator, color: string) =>
  expect(target).toHaveCSS('background-color', color)

const chooseDark = (page: Page) =>
  page.addInitScript(() => localStorage.setItem('accountable-theme', 'dark'))

async function expectMode(page: Page, mode: 'light' | 'dark') {
  if (mode === 'dark') await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  else await expect(html(page)).not.toHaveAttribute('data-theme')
  await expect(html(page)).toHaveCSS('color-scheme', mode === 'dark' ? 'dark' : 'normal')
  await background(page.locator('body'), PAGE[mode])
}

test('starts light, even when the device asks for dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(menu(page)).toBeVisible()
  await expectMode(page, 'light')
})

test('dark and light are kept after a reload', async ({ page }) => {
  await page.goto('/')
  await choose(page, 'Dark')
  await expectMode(page, 'dark')

  await page.reload()
  await expectMode(page, 'dark')
  await page.goto('/pipeline')
  await expectMode(page, 'dark')

  await choose(page, 'Light')
  await expectMode(page, 'light')
  await page.reload()
  await expect(menu(page)).toBeVisible()
  await expectMode(page, 'light')
})

test('system follows the device, while open and after a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await choose(page, 'System')
  await expectMode(page, 'dark')

  await page.emulateMedia({ colorScheme: 'light' })
  await expectMode(page, 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectMode(page, 'dark')

  await page.reload()
  await expectMode(page, 'dark')
  await menu(page).click()
  await expect(page.getByRole('menuitemradio', { name: 'System' })).toBeChecked()
})

for (const saved of ['dark', 'system']) {
  test(`a saved ${saved} choice is set before the app's script runs`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.route('**/src/main.tsx', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: '' }),
    )
    await page.addInitScript((value) => localStorage.setItem('accountable-theme', value), saved)
    await page.goto('/')
    await expect(page.locator('#root')).toBeEmpty()
    await expect(html(page)).toHaveAttribute('data-theme', 'dark')
    await expect(html(page)).toHaveCSS('color-scheme', 'dark')
  })
}

test.describe('signed out', () => {
  test.use({ signedInAs: null })

  test('the sign-in screen has the theme', async ({ page }) => {
    await chooseDark(page)
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    await expectMode(page, 'dark')
  })
})

test.describe('on every address', () => {
  test.use({ allowedErrors: [/Failed to load resource.*404/] })

  test('there is a user menu', async ({ app, page, request }) => {
    seed(app)
    const addresses = ['/', '/pipeline', '/nothing-here']
    for (const kind of ['organizations', 'contacts', 'deals']) {
      const [first] = await (await request.get(`/api/${kind}`)).json()
      addresses.push(`/${kind}`, `/${kind}/${first.id}`, `/${kind}/999999`)
    }
    for (const address of addresses) {
      await page.goto(address)
      await expect(page.getByRole('heading').or(page.getByText('does not exist'))).not.toHaveCount(
        0,
      )
      await expect(menu(page), address).toBeVisible()
    }
  })
})

test.describe('in dark mode', () => {
  test.beforeEach(async ({ app, page }) => {
    seed(app)
    await chooseDark(page)
  })

  test('the dashboard has the dark colors', async ({ page }) => {
    await page.goto('/')
    await background(page.locator('body'), PAGE.dark)
    await background(page.getByRole('region', { name: 'Key figures' }), BLACK)
    await background(page.getByRole('complementary'), BLACK)
    await background(page.getByRole('link', { name: 'Dashboard' }), SEA_MIST)
    await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCSS('color', MIDNIGHT)
    await background(page.getByRole('region', { name: 'Follow-ups' }), MIDNIGHT)
    await expect(page.locator('.fill-won')).toHaveCSS('fill', SEA_MIST)
    await expect(page.locator('.recharts-cartesian-axis-tick-value').first()).toHaveCSS(
      'fill',
      MUTED,
    )
    await expect(page.locator('.recharts-label-list text').first()).toHaveCSS('fill', SEA_MIST)

    await page
      .getByRole('checkbox', { name: /^Mark done/ })
      .first()
      .click()
    const message = page.getByRole('listitem').filter({ hasText: 'Follow-up marked done' })
    await background(message, PAGE.dark)
    await expect(message).toHaveCSS('color', SEA_MIST)
  })

  test('search results and the user menu have the dark colors', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('combobox', { name: 'Search all records' }).fill('north')
    await background(page.getByRole('listbox').locator('..'), RAISED)
    await page.keyboard.press('Escape')
    await menu(page).click()
    await background(page.getByRole('menu'), RAISED)
  })

  test('the pipeline has the dark stage colors', async ({ page }) => {
    await page.goto('/pipeline')
    await background(column(page, 'Won').locator('.bg-won'), SEA_MIST)
    await background(column(page, 'Lost').locator('.bg-lost'), DIM)
  })

  test('a dialog and its picker have the dark colors', async ({ page }) => {
    await page.goto('/deals')
    await page.getByRole('button', { name: 'Add deal' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add deal' })
    await background(dialog, BLACK)
    await dialog.getByRole('combobox', { name: 'Organization' }).click()
    await background(
      page
        .getByRole('dialog')
        .filter({ has: page.getByPlaceholder('Search', { exact: true }) })
        .last(),
      RAISED,
    )
    await background(page.getByPlaceholder('Search', { exact: true }), PAGE.dark)
    await background(page.getByRole('option', { selected: true }), PAGE.dark)
  })

  test('a dragged card stands apart from the board', async ({ page }) => {
    await page.goto('/pipeline')
    const card = column(page, 'New').getByRole('listitem').first()
    const box = (await card.boundingBox())!
    await page.mouse.move(box.x + 20, box.y + 20)
    await page.mouse.down()
    await page.mouse.move(box.x + 60, box.y + 60, { steps: 5 })
    await background(page.locator('.cursor-grabbing'), RAISED)
    await page.keyboard.press('Escape')
    await page.mouse.up()
  })
})
