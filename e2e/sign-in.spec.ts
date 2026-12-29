// Signing in and out (A1 to A5), and whose name is on a change (A9).
import type { Page } from '@playwright/test'
import { ALEX, bearer, expect, PASSWORD, SAM, seed, sessionFor, test } from './fixtures'

async function signIn(page: Page, password = PASSWORD) {
  await page.getByLabel('Email').fill(SAM)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test.describe('signed out', () => {
  test.use({ signedInAs: null })

  test('every address shows the sign-in screen, then that page', async ({ page }) => {
    for (const [address, heading] of [
      ['/', 'Dashboard'],
      ['/organizations', 'Organizations'],
      ['/pipeline', 'Pipeline'],
      ['/nothing-here', 'Page not found'],
    ]) {
      await page.goto(address)
      await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
      await expect(page.getByRole('navigation')).toHaveCount(0)
      await signIn(page)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
      expect(new URL(page.url()).pathname).toBe(address)
      await page.evaluate(() => localStorage.clear())
    }
  })

  test('sign-in lasts across a reload', async ({ page }) => {
    await page.goto('/contacts')
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'Contacts' })).toBeVisible()

    await page.reload()

    await expect(page.getByRole('heading', { name: 'Contacts' })).toBeVisible()
    await expect(page.getByLabel('Password')).toHaveCount(0)
  })

  test.describe('with a wrong password', () => {
    test.use({ allowedErrors: [/Failed to load resource.*400/] })

    test('says so and keeps the email', async ({ page }) => {
      await page.goto('/')
      await signIn(page, 'wrong')

      await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect')
      await expect(page.getByLabel('Email')).toHaveValue(SAM)
    })
  })

  test('the API refuses', async ({ request }) => {
    expect((await request.get('/api/contacts')).status()).toBe(401)
    expect((await request.get('/api/health')).status()).toBe(200)
  })
})

test("a second person's edit shows their name as the last to change it", async ({
  app,
  page,
  request,
}) => {
  seed(app)
  const added = await request.post('/api/organizations', { data: { name: 'Shared Ltd' } })
  const { id } = await added.json()
  await page.goto(`/organizations/${id}`)
  await expect(page.getByText('Added by Sam Jones')).toBeVisible()
  await expect(page.getByText('Last changed by Sam Jones')).toBeVisible()

  const alex = await sessionFor(app.auth, ALEX)
  await request.patch(`/api/organizations/${id}`, {
    data: { industry: 'Retail' },
    headers: bearer(alex),
  })
  await page.reload()

  await expect(page.getByText('Added by Sam Jones')).toBeVisible()
  await expect(page.getByText(`Last changed by ${ALEX}`)).toBeVisible()
})
