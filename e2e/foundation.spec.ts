import { expect, test } from './fixtures'

test('opens on the dashboard, with figures from the backend', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Key figures' })).toBeVisible()
})

test('the sidebar opens each section', async ({ page }) => {
  await page.goto('/')
  const sidebar = page.getByRole('navigation', { name: 'Sections' })

  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) {
    await sidebar.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { name })).toBeVisible()
    await expect(sidebar.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
  }
})

test('the brand fonts come from the app, not the internet', async ({ page, app }) => {
  const outside: string[] = []
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(app.url)) return route.continue()
    outside.push(route.request().url())
    return route.abort()
  })

  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Key figures' })).toBeVisible()

  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family)
  })
  expect(loaded.join()).toContain('Instrument Sans')
  expect(outside).toEqual([])
})
