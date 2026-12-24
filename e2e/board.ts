// Shared by the tests that use the pipeline board.
import type { Locator, Page } from '@playwright/test'
import { expect } from './fixtures'

export const column = (page: Page, stage: string) =>
  page.getByRole('region', { name: stage, exact: true })
export const card = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name} `) })
export const names = (page: Page, stage: string) =>
  column(page, stage).getByRole('heading', { level: 3 })

async function centre(target: Locator) {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box }
}

/** Picks a card up with the mouse and leaves it held over a point. */
export async function pickUp(page: Page, name: string, to: { x: number; y: number }) {
  const from = await centre(card(page, name))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 10, from.y, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps: 15 })
}

/** Drags a card onto another card, above or below its middle. */
export async function dragToCard(page: Page, name: string, other: string, half: 'upper' | 'lower') {
  const { x, y } = await centre(card(page, other))
  await pickUp(page, name, { x, y: y + (half === 'upper' ? -10 : 10) })
  await page.mouse.up()
}

/** Drags a card to the empty space low down in a column. */
export async function dragToColumn(page: Page, name: string, stage: string) {
  const { x, box } = await centre(column(page, stage))
  await pickUp(page, name, { x, y: box.y + box.height - 40 })
  await page.mouse.up()
}

export async function expectOrder(page: Page, stage: string, order: string[]) {
  await expect(names(page, stage)).toHaveText(order)
}
