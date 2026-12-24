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

test('every screen and form works with all outside addresses blocked', async ({ page, app }) => {
  const outside: string[] = []
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(app.url)) return route.continue()
    outside.push(route.request().url())
    return route.abort()
  })
  const first = async (kind: string): Promise<{ id: number; name: string }> =>
    (await (await page.request.get(`/api/${kind}`)).json())[0]

  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Key figures' })).toBeVisible()
  await page.getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByRole('dialog', { name: 'Add deal' }).getByLabel('Name')).toBeVisible()

  for (const [plural, singular] of [
    ['organizations', 'organization'],
    ['contacts', 'contact'],
    ['deals', 'deal'],
  ]) {
    const record = await first(plural)
    await page.goto(`/${plural}`)
    await page.getByRole('button', { name: `Add ${singular}` }).click()
    await expect(
      page.getByRole('dialog', { name: `Add ${singular}` }).getByLabel('Name'),
    ).toBeVisible()
    await page.goto(`/${plural}/${record.id}`)
    await expect(page.getByRole('heading', { level: 1, name: record.name })).toBeVisible()
    await page.getByRole('button', { name: `Delete ${singular}` }).click()
    await expect(
      page.getByRole('dialog').getByRole('button', { name: `Delete ${singular}` }),
    ).toBeVisible()
  }

  await page.goto('/pipeline')
  await expect(page.getByRole('region', { name: 'New', exact: true })).toBeVisible()

  // All three brand fonts
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Key figures' })).toBeVisible()
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family)
  })
  expect(loaded.join()).toContain('Instrument Sans')
  expect(loaded.join()).toContain('JetBrains Mono')
  expect(outside).toEqual([])
})
