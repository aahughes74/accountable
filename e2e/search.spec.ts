// The search box in the top bar (S1 to S7).
import { expect, seed, test } from './fixtures'

test.beforeEach(({ app }) => seed(app))

test('finds an organization, a contact and a deal, by mouse and keyboard', async ({ page }) => {
  await page.goto('/')
  const box = page.getByRole('combobox', { name: 'Search all records' })
  const title = page.getByRole('heading', { level: 1 })

  await box.fill('northwind')
  await page.getByRole('option', { name: 'Northwind Foods' }).click()
  await expect(title).toHaveText('Northwind Foods')
  await expect(box).toHaveValue('')
  await expect(page.getByRole('option')).toHaveCount(0)

  await box.fill('ANA SIL')
  await expect(page.getByRole('option')).toHaveText(['Ana SilvaNorthwind Foods'])
  await box.press('Enter')
  await expect(title).toContainText('Ana Silva')

  await box.fill('fleet')
  await expect(page.getByRole('group', { name: 'Deals' })).toBeVisible()
  const second = page.getByRole('option').nth(1)
  const name = await second.locator('span').first().innerText()
  await box.press('ArrowDown')
  await box.press('Enter')
  await expect(title).toContainText(name)
})

test('Escape closes the list, and no matches says so', async ({ page }) => {
  await page.goto('/pipeline')
  const box = page.getByRole('combobox', { name: 'Search all records' })

  await box.fill('zzzz')
  await expect(page.getByText('No records match your search')).toBeVisible()
  await box.press('Escape')
  await expect(page.getByText('No records match your search')).toHaveCount(0)
})
