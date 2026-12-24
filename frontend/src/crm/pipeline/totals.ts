import { STAGES } from '../stages'
import type { Deal } from '../types'

export type Totals = { count: number; value: number; expected: number }

/** Expected revenue is rounded once, after adding up. */
export function totals(deals: Deal[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((sum, deal) => sum + deal.value, 0),
    expected: Math.round(deals.reduce((sum, deal) => sum + deal.value * deal.probability, 0) / 100),
  }
}

export function boardTotals(deals: Deal[]) {
  const columns = STAGES.map((stage) => ({
    stage,
    ...totals(deals.filter((deal) => deal.stage === stage.id)),
  }))
  const open = totals(deals.filter((deal) => STAGES.some((s) => s.open && s.id === deal.stage)))
  // Bars compare the open stages with each other only
  const largest = Math.max(
    1,
    ...columns.filter((column) => column.stage.open).map((column) => column.value),
  )
  return { columns, open, largest }
}
