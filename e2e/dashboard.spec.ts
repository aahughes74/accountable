import type { Page } from '@playwright/test'
import { expect, seed, test } from './fixtures'

// Each test starts from the sample data, whatever ran before it
test.beforeEach(({ app }) => seed(app))

const figures = (page: Page) => page.getByRole('region', { name: 'Key figures' })
const followUps = (page: Page) => page.getByRole('region', { name: 'Follow-ups' })
const recent = (page: Page) => page.getByRole('region', { name: 'Recent activity' })
const wonThisMonth = (page: Page) => figures(page).locator('dt:text-is("Won this month") + dd')
const money = (dollars: number) => `US$${dollars.toLocaleString('en-US')}`
const today = () => new Date().toLocaleDateString('sv')

async function get(page: Page, path: string) {
  return (await page.request.get(`/api${path}`)).json()
}

test('the app opens on the dashboard, with sample data in all five sections', async ({ page }) => {
  await page.goto('/')
  const data = await get(page, '/dashboard')

  await expect(figures(page)).toContainText(money(data.open_pipeline))
  await expect(figures(page)).toContainText(money(data.expected_revenue))
  await expect(figures(page)).toContainText(
    `${data.open_deals} deals open, ${data.late_deals} running late`,
  )
  await expect(figures(page).locator('path')).toHaveCount(5)
  await expect(
    page.getByRole('region', { name: 'Revenue won by month' }).locator('.recharts-line-curve'),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Deals won by month' }).locator('.recharts-bar-rectangle'),
  ).toHaveCount(12)
  await expect(followUps(page).getByRole('checkbox')).toHaveCount(data.follow_ups.length)
  await expect(recent(page).getByRole('listitem')).toHaveCount(10)

  const sidebar = page.getByRole('navigation', { name: 'Sections' })
  for (const name of ['Organizations', 'Contacts', 'Deals']) {
    await sidebar.getByRole('link', { name }).click()
    await expect(page.getByRole('row')).toHaveCount(name === 'Organizations' ? 25 : 26)
  }
  await sidebar.getByRole('link', { name: 'Pipeline' }).click()
  await expect(
    page
      .getByRole('region', { name: 'New', exact: true })
      .getByRole('heading', { level: 3 })
      .first(),
  ).toBeVisible()
})

test('follow-ups are in order, and can be marked done and undone', async ({ page }) => {
  const [contact] = await get(page, '/contacts')
  const data = {
    type: 'call',
    contact_id: contact.id,
    description: 'Ring back today',
    follow_up_date: today(),
  }
  expect((await page.request.post('/api/activities', { data })).status()).toBe(201)
  const { follow_ups, overdue_follow_ups } = await get(page, '/dashboard')
  await page.goto('/')

  const rows = followUps(page).getByRole('listitem')
  await expect(rows.locator('p')).toHaveText(
    follow_ups.map((f: { description: string }) => f.description),
  )
  // Overdue first, then those due today and later
  await expect(rows.first()).toContainText('overdue')
  const added = follow_ups.findIndex(
    (f: { description: string }) => f.description === 'Ring back today',
  )
  expect(added).toBeGreaterThanOrEqual(overdue_follow_ups)
  await expect(rows.nth(added)).toContainText('Today')
  await expect(followUps(page)).toContainText(`${overdue_follow_ups} overdue`)

  const box = followUps(page).getByRole('checkbox', { name: 'Mark done: Ring back today' })
  await box.click()
  await expect(box).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(box).toBeVisible()
  await expect(box).not.toBeChecked()
  await box.click()
  await expect(box).toHaveCount(0)
  await page.reload()
  await expect(followUps(page).getByRole('listitem').first()).toBeVisible()
  await expect(box).toHaveCount(0)
})

test('recent activity links to contacts and deals', async ({ page }) => {
  const [contact] = await get(page, '/contacts')
  const [deal] = await get(page, '/deals')
  for (const links of [{ deal_id: deal.id }, { contact_id: contact.id }]) {
    const data = { type: 'note', description: 'Fresh note', ...links }
    expect((await page.request.post('/api/activities', { data })).status()).toBe(201)
  }

  await page.goto('/')
  await recent(page).getByRole('listitem').first().getByRole('link', { name: contact.name }).click()
  await expect(page.getByRole('heading', { name: contact.name })).toBeVisible()
  await page.goBack()
  await recent(page).getByRole('listitem').nth(1).getByRole('link', { name: deal.name }).click()
  await expect(page.getByRole('heading', { name: deal.name })).toBeVisible()
})

test('winning a deal changes the dashboard and makes the contact a customer', async ({ page }) => {
  const [organization] = await get(page, '/organizations')
  const post = async (path: string, data: object) =>
    (await page.request.post(`/api/${path}`, { data })).json()
  const contact = await post('contacts', { name: 'Win Person', organization_id: organization.id })
  const deal = await post('deals', {
    name: 'Win Deal',
    organization_id: organization.id,
    contact_id: contact.id,
    value: 1_000_000,
  })
  const before = (await get(page, '/dashboard')).won_this_month
  await page.goto('/')
  await expect(wonThisMonth(page)).toHaveText(money(before))

  await recent(page).getByRole('link').first().waitFor()
  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Deals' })
    .click()
  await page.getByRole('searchbox').fill('win deal')
  await page.getByRole('link', { name: deal.name }).click()
  await page.getByRole('button', { name: 'Edit deal' }).click()
  const form = page.getByRole('dialog', { name: 'Edit deal' })
  await form.getByLabel('Stage').selectOption('won')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form).toBeHidden()

  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Dashboard' })
    .click()
  await expect(wonThisMonth(page)).toHaveText(money(before + 1_000_000))
  await expect(recent(page).getByRole('listitem').first()).toContainText('Moved from New to Won')

  await page.goto(`/contacts/${contact.id}`)
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Customer')
})
