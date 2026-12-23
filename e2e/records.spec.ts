// Tables, forms and record pages. Tests share a database, so each uses names of its own.
import type { Locator, Page } from '@playwright/test'
import { card, column, names } from './board'
import { expect, test } from './fixtures'

async function add(page: Page, kind: string, data: object): Promise<number> {
  const answer = await page.request.post(`/api/${kind}`, { data })
  expect(answer.status()).toBe(201)
  return (await answer.json()).id
}

const dialog = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name })
const row = (page: Page, name: string) => page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) })
const search = (page: Page, plural: string, text: string) => page.getByRole('searchbox', { name: `Search ${plural}` }).fill(text)

/** Chooses an entry in a searchable picker. */
async function pick(page: Page, form: Locator, label: string, name: string) {
  await form.getByRole('combobox', { name: label }).click()
  await page.getByPlaceholder('Search', { exact: true }).fill(name)
  await page.getByRole('option', { name }).click()
}

const firstCells = (page: Page) => page.locator('tbody tr td:first-child')

test('records are added, found, sorted, edited and deleted, and stay that way', async ({ page, app }) => {
  await page.goto('/organizations')
  for (const name of ['Crud Zinc', 'Crud Amber']) {
    await page.getByRole('button', { name: 'Add organization' }).click()
    const form = dialog(page, 'Add organization')
    await form.getByLabel('Name').fill(name)
    await form.getByLabel('Website').fill('crud.example.com')
    await form.getByRole('button', { name: 'Add organization' }).click()
    await expect(form).toBeHidden()
  }
  await search(page, 'organizations', 'crud')
  await expect(firstCells(page)).toHaveText(['Crud Amber', 'Crud Zinc'])
  await page.getByRole('button', { name: 'Name', exact: true }).click()
  await expect(firstCells(page)).toHaveText(['Crud Zinc', 'Crud Amber'])

  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  let form = dialog(page, 'Add contact')
  await form.getByRole('button', { name: 'Add contact' }).click()
  await expect(form.getByRole('alert')).toHaveText('This is required')
  await form.getByLabel('Name').fill('Crud Person')
  await form.getByLabel('Email').fill('crud@example.com')
  await pick(page, form, 'Organization', 'Crud Amber')
  await form.getByRole('button', { name: 'Add contact' }).click()
  await expect(form).toBeHidden()

  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  form = dialog(page, 'Add deal')
  await form.getByLabel('Name').fill('Crud Deal')
  await pick(page, form, 'Organization', 'Crud Amber')
  await pick(page, form, 'Main contact', 'Crud Person')
  await form.getByLabel('Value').fill('12000')
  await form.getByRole('button', { name: 'Add deal' }).click()
  await expect(form).toBeHidden()

  await search(page, 'deals', 'crud deal')
  await page.getByRole('button', { name: 'Edit Crud Deal' }).click()
  form = dialog(page, 'Edit deal')
  await form.getByLabel('Value').fill('15000')

  // Closing with changes asks first
  await page.keyboard.press('Escape')
  await dialog(page, 'Discard your changes?').getByRole('button', { name: 'Keep editing' }).click()
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form).toBeHidden()
  await expect(row(page, 'Crud Deal')).toContainText('US$15,000')

  await app.restartBackend()
  await page.reload()
  await expect(row(page, 'Crud Deal')).toContainText('US$15,000')

  for (const [plural, singular, name] of [
    ['deals', 'deal', 'Crud Deal'],
    ['contacts', 'contact', 'Crud Person'],
    ['organizations', 'organization', 'Crud Zinc'],
  ]) {
    await page.goto(`/${plural}?q=crud`)
    await page.getByRole('button', { name: `Delete ${name}` }).click()
    await dialog(page, `Delete ${name}?`).getByRole('button', { name: `Delete ${singular}` }).click()
    await expect(row(page, name)).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('searchbox')).toBeVisible()
    await expect(row(page, name)).toHaveCount(0)
  }
})

test('a delete says what happens to linked records, and can be cancelled', async ({ page }) => {
  const organization_id = await add(page, 'organizations', { name: 'Linked Works' })
  const contact_id = await add(page, 'contacts', { name: 'Linked Person', organization_id })
  const deal_id = await add(page, 'deals', { name: 'Linked Deal', organization_id, contact_id, value: 1 })

  await page.goto('/organizations?q=linked')
  await page.getByRole('button', { name: 'Delete Linked Works' }).click()
  const message = dialog(page, 'Delete Linked Works?')
  await expect(message).toContainText('Their 1 contact and 1 deal will be kept, with no organization.')
  await message.getByRole('button', { name: 'Cancel' }).click()
  await expect(row(page, 'Linked Works')).toBeVisible()

  await page.getByRole('button', { name: 'Delete Linked Works' }).click()
  await message.getByRole('button', { name: 'Delete organization' }).click()
  await expect(row(page, 'Linked Works')).toHaveCount(0)

  // The deal is kept, and can still be edited without an organization
  await page.goto(`/deals/${deal_id}`)
  await page.getByRole('button', { name: 'Edit deal' }).click()
  const form = dialog(page, 'Edit deal')
  await form.getByLabel('Name').fill('Linked Deal kept')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('heading', { name: 'Linked Deal kept' })).toBeVisible()
})

test('records are edited and deleted from their own pages', async ({ page }) => {
  const organization_id = await add(page, 'organizations', { name: 'Own Page Org' })
  const contact_id = await add(page, 'contacts', { name: 'Own Page Contact', organization_id })
  const deal_id = await add(page, 'deals', { name: 'Own Page Deal', organization_id, value: 1 })

  for (const [plural, singular, id] of [
    ['deals', 'deal', deal_id],
    ['contacts', 'contact', contact_id],
    ['organizations', 'organization', organization_id],
  ] as const) {
    await page.goto(`/${plural}/${id}`)
    await page.getByRole('button', { name: `Edit ${singular}` }).click()
    const form = dialog(page, `Edit ${singular}`)
    await form.getByLabel('Name').fill(`Renamed ${singular}`)
    await form.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('heading', { name: `Renamed ${singular}` })).toBeVisible()

    await page.getByRole('button', { name: `Delete ${singular}` }).click()
    await dialog(page, `Delete Renamed ${singular}?`).getByRole('button', { name: `Delete ${singular}` }).click()
    await expect(page).toHaveURL(new RegExp(`/${plural}$`))
    await expect(page.getByRole('searchbox')).toBeVisible()
  }
})

test('contacts filter by status, links connect records, and going back restores the table', async ({ page }) => {
  const organization_id = await add(page, 'organizations', { name: 'Walk Org' })
  const contact_id = await add(page, 'contacts', { name: 'Walk Lead', organization_id })
  await add(page, 'contacts', { name: 'Walk Customer', organization_id, status: 'customer' })
  await add(page, 'deals', { name: 'Walk Deal', organization_id, contact_id, value: 1 })

  await page.goto('/contacts')
  await search(page, 'contacts', 'walk')
  await page.getByRole('button', { name: /^Lead/ }).click()
  await page.getByRole('button', { name: 'Name', exact: true }).click()
  await expect(firstCells(page)).toHaveText(['Walk Lead'])

  await page.getByRole('link', { name: 'Walk Lead' }).click()
  await page.getByRole('link', { name: 'Walk Deal' }).click()
  await expect(page.getByRole('heading', { name: 'Walk Deal' })).toBeVisible()
  await page.getByRole('link', { name: 'Walk Org' }).click()
  await expect(page.getByRole('region', { name: 'Contacts' }).getByRole('link')).toHaveText(['Walk Customer', 'Walk Lead'])
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link')).toHaveText(['Walk Deal'])

  for (let step = 0; step < 3; step++) await page.goBack()
  await expect(page.getByRole('searchbox')).toHaveValue('walk')
  await expect(page.getByRole('button', { name: /^Lead/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(firstCells(page)).toHaveText(['Walk Lead'])
  await expect(page).toHaveURL(/dir=desc/)
})

test('a deal is added from a column, opened from its card and moved by the form', async ({ page }) => {
  await add(page, 'organizations', { name: 'Column Org' })
  await page.goto('/pipeline')

  await page.getByRole('button', { name: 'Add deal to Proposal' }).click()
  let form = dialog(page, 'Add deal')
  await expect(form.getByLabel('Stage')).toHaveValue('proposal')
  await form.getByLabel('Name').fill('Column Deal')
  await pick(page, form, 'Organization', 'Column Org')
  await form.getByLabel('Value').fill('700')
  await form.getByRole('button', { name: 'Add deal' }).click()
  await expect(names(page, 'Proposal').first()).toHaveText('Column Deal')

  await card(page, 'Column Deal').click()
  await expect(page.getByRole('heading', { name: 'Column Deal' })).toBeVisible()

  await page.getByRole('button', { name: 'Edit deal' }).click()
  form = dialog(page, 'Edit deal')
  await form.getByLabel('Stage').selectOption('qualified')
  await expect(form.getByLabel('Probability')).toHaveValue('25')
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(form).toBeHidden()

  await page.goto('/pipeline')
  await expect(names(page, 'Qualified').first()).toHaveText('Column Deal')

  // By keyboard
  await card(page, 'Column Deal').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Column Deal' })).toBeVisible()
})

test('a late deal is marked in the table, on the board and on its page', async ({ page }) => {
  const organization_id = await add(page, 'organizations', { name: 'Late Org' })
  const id = await add(page, 'deals', { name: 'Overrun Deal', organization_id, value: 1, close_date: '2020-01-02' })

  await page.goto('/deals?q=overrun')
  await expect(row(page, 'Overrun Deal')).toContainText('Late')
  await page.goto('/pipeline')
  await expect(card(page, 'Overrun Deal')).toContainText('Late')
  await page.goto(`/deals/${id}`)
  await expect(page.getByRole('heading', { name: 'Overrun Deal' })).toContainText('Late')
})

test('reopening a deal asks for its close date to be checked', async ({ page }) => {
  const organization_id = await add(page, 'organizations', { name: 'Reopen Org' })
  const id = await add(page, 'deals', { name: 'Reopen Deal', organization_id, value: 1, stage: 'won', close_date: '2020-01-02' })

  await page.goto(`/deals/${id}`)
  await page.getByRole('button', { name: 'Edit deal' }).click()
  const form = dialog(page, 'Edit deal')
  await form.getByLabel('Stage').selectOption('proposal')
  await expect(form.getByLabel('Close date')).toHaveValue('2020-01-02')
  await form.getByRole('button', { name: 'Save changes' }).click()

  await expect(page.getByText('Reopen Deal is open again. Check its close date.')).toBeVisible()
  await page.getByRole('listitem').getByRole('button', { name: 'Edit deal' }).click()
  await expect(form.getByLabel('Close date')).toHaveValue('2020-01-02')
  await form.getByRole('button', { name: 'Cancel' }).click()

  // The same message after a move on the board
  await page.request.patch(`/api/deals/${id}`, { data: { stage: 'lost' } })
  await page.goto('/pipeline')
  await card(page, 'Reopen Deal').focus()
  for (const key of ['Space', 'ArrowLeft', 'Space']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(150)
  }
  await expect(column(page, 'Won')).toContainText('Reopen Deal')
  await card(page, 'Reopen Deal').focus()
  for (const key of ['Space', 'ArrowLeft', 'Space']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(150)
  }
  await expect(page.getByText('Reopen Deal is open again. Check its close date.')).toBeVisible()
})

test('activities are logged, edited, marked done and deleted in timelines', async ({ page }) => {
  const organization_id = await add(page, 'organizations', { name: 'Talk Org' })
  const contact_id = await add(page, 'contacts', { name: 'Talk Person', organization_id })
  const deal_id = await add(page, 'deals', { name: 'Talk Deal', organization_id, contact_id, value: 1 })
  await page.request.patch(`/api/deals/${deal_id}`, { data: { stage: 'qualified' } })
  const timeline = page.getByRole('region', { name: 'Timeline' })
  const entries = timeline.getByRole('listitem')

  for (const address of [`/contacts/${contact_id}`, `/deals/${deal_id}`]) {
    await page.goto(address)
    await expect(entries).toHaveText([/Moved from New to Qualified/])
    await expect(entries.getByRole('button')).toHaveCount(0)

    await timeline.getByRole('button', { name: 'Log activity' }).click()
    let form = dialog(page, 'Log activity')
    await form.getByLabel('Type').selectOption('call')
    await form.getByLabel('Description').fill('First call')
    await form.getByLabel('Follow-up date').fill('2020-01-02')
    await form.getByRole('button', { name: 'Log activity' }).click()
    await expect(entries).toHaveText([/First call.*Overdue follow-up Jan 2, 2020/, /Moved from New/])

    await timeline.getByRole('button', { name: 'Edit call: First call' }).click()
    form = dialog(page, 'Edit activity')
    await form.getByLabel('Description').fill('Second call')
    await form.getByRole('button', { name: 'Save changes' }).click()
    await expect(entries.first()).toContainText('Second call')

    await entries.first().getByRole('checkbox').check()
    await expect(entries.first()).toContainText('Followed up')
    await page.reload()
    await expect(entries.first().getByRole('checkbox')).toBeChecked()

    await timeline.getByRole('button', { name: 'Delete call: Second call' }).click()
    await dialog(page, 'Delete this call?').getByRole('button', { name: 'Delete activity' }).click()
    await expect(entries).toHaveText([/Moved from New to Qualified/])
  }
})
