// Loading, empty and error states. Answers from the backend are replaced, so no data changes.
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const SCREENS = [
  { address: '/', api: 'dashboard', loading: 'Loading the dashboard', failed: 'The dashboard' },
  {
    address: '/organizations',
    api: 'organizations',
    loading: 'Loading organizations',
    failed: 'The organizations',
  },
  { address: '/contacts', api: 'contacts', loading: 'Loading contacts', failed: 'The contacts' },
  { address: '/deals', api: 'deals', loading: 'Loading deals', failed: 'The deals' },
  { address: '/pipeline', api: 'deals', loading: 'Loading deals', failed: 'The deals' },
]

/** Answers every list with nothing in it */
const emptyLists = (page: Page) =>
  page.route(/\/api\/(organizations|contacts|deals)$/, (route) => route.fulfill({ json: [] }))

test.describe('when loading fails', () => {
  test.use({ allowedErrors: [/Failed to load resource.*500/] })

  for (const { address, api, loading, failed } of SCREENS) {
    test(`${address} shows placeholders, then what went wrong, and can try again`, async ({
      page,
    }) => {
      let answer = () => {}
      const held = new Promise<void>((done) => (answer = done))
      const pattern = `**/api/${api}`
      await page.route(pattern, async (route) => {
        await held
        await route.fulfill({ status: 500 })
      })

      await page.goto(address)
      await expect(page.getByRole('status', { name: loading })).toBeVisible()
      answer()

      // The request is tried three times before the message shows
      const message = page.getByRole('alert').filter({ hasText: `${failed} could not be loaded` })
      await expect(message).toBeVisible({ timeout: 10_000 })

      await page.unroute(pattern)
      await message.getByRole('button', { name: 'Try again' }).click()
      await expect(message).toHaveCount(0)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    })
  }

  test('a failed save keeps the form open with what was entered', async ({ page }) => {
    await page.route('**/api/organizations', (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status: 500 }) : route.continue(),
    )
    await page.goto('/organizations')
    await page.getByRole('button', { name: 'Add organization' }).click()
    const form = page.getByRole('dialog', { name: 'Add organization' })
    await form.getByLabel('Name').fill('Unsaved Org')
    await form.getByRole('button', { name: 'Add organization' }).click()

    await expect(form.getByRole('alert')).toHaveText(
      'Not saved. The server did not answer properly. Try again.',
    )
    await expect(form.getByLabel('Name')).toHaveValue('Unsaved Org')
  })
})

test('empty tables and an empty board say what to add first', async ({ page }) => {
  await emptyLists(page)

  for (const singular of ['organization', 'contact', 'deal']) {
    await page.goto(`/${singular}s`)
    await expect(page.getByText(`No ${singular}s yet. Add your first ${singular}.`)).toBeVisible()
  }
  await page.goto('/pipeline')
  await expect(page.getByText('No deals yet. Add your first deal.')).toBeVisible()

  // A deal needs an organization
  await page.getByRole('button', { name: 'Add deal', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Add deal' })).toContainText(
    'Add an organization first.',
  )
})

test.describe('a record that is gone', () => {
  test.use({ allowedErrors: [/Failed to load resource.*404/] })

  test('says so', async ({ page }) => {
    await page.goto('/deals/999999')
    await expect(
      page.getByText('This deal does not exist. It may have been deleted.'),
    ).toBeVisible()
  })
})

test.describe('when what a screen also needs fails to load', () => {
  test.use({ allowedErrors: [/Failed to load resource.*500/] })

  const fail = (page: Page, lists: RegExp) =>
    page.route(lists, (route) => route.fulfill({ status: 500 }))
  const failure = (page: Page, what: string) =>
    page.getByRole('alert').filter({ hasText: `${what} could not be loaded` })

  for (const [kind, lists] of [
    ['organizations', ['contacts', 'deals']],
    ['contacts', ['deals']],
  ] as const) {
    test(`a page under ${kind} says so instead of showing an empty list`, async ({ page }) => {
      const records: { id: number }[] = await (await page.request.get(`/api/${kind}`)).json()
      const pattern = new RegExp(`/api/(${lists.join('|')})$`)
      await fail(page, pattern)
      await page.goto(`/${kind}/${records[0].id}`)

      for (const list of lists)
        await expect(failure(page, `The ${list}`)).toBeVisible({ timeout: 10_000 })
      await expect(
        page.getByText(/^(No contacts at|No deals with|Not the main contact)/),
      ).toHaveCount(0)

      await page.unroute(pattern)
      for (const list of lists) {
        await failure(page, `The ${list}`).getByRole('button', { name: 'Try again' }).click()
        await expect(failure(page, `The ${list}`)).toHaveCount(0)
      }
    })
  }

  for (const [screen, add, list] of [
    ['/deals', 'Add deal', 'organizations'],
    ['/deals', 'Add deal', 'contacts'],
    ['/contacts', 'Add contact', 'organizations'],
  ]) {
    test(`the ${add} form says so when the ${list} fail to load`, async ({ page }) => {
      const pattern = new RegExp(`/api/${list}$`)
      await fail(page, pattern)
      await page.goto(screen)
      await page.getByRole('button', { name: add }).first().click()
      const form = page.getByRole('dialog', { name: add })
      const message = form.getByRole('alert').filter({ hasText: 'The form could not be loaded' })
      await expect(message).toBeVisible({ timeout: 10_000 })

      await page.unroute(pattern)
      await message.getByRole('button', { name: 'Try again' }).click()
      await expect(form.getByLabel('Name')).toBeVisible()
    })
  }
})
