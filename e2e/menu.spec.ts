// The user menu in the top bar (A4, A11, A12).
import { expect, SAM, test } from './fixtures'

test('shows the initials, and the name and email', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'User menu' })
  await expect(button).toHaveText('SJ')

  await button.click()

  const menu = page.getByRole('menu')
  await expect(menu).toContainText('Sam Jones')
  await expect(menu).toContainText(SAM)
  await expect(menu.getByRole('menuitemradio')).toHaveText(['Light', 'Dark', 'System'])
})

test('works with the keyboard', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'User menu' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(button).toBeFocused()

  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('signs out, leaving nothing on screen', async ({ page }) => {
  await page.goto('/organizations')
  await expect(page.getByRole('table')).toBeVisible()

  await page.getByRole('button', { name: 'User menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()

  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})
