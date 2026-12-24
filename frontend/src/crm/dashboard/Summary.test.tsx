import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import type { Dashboard } from '../types'
import Summary from './Summary'

afterEach(cleanup)

/** A dashboard with nothing open and no value anywhere */
const figures = (deal_count: number): Dashboard => ({
  deal_count,
  open_pipeline: 0,
  expected_revenue: 0,
  won_this_month: 0,
  open_deals: 0,
  late_deals: 0,
  overdue_follow_ups: 0,
  months: [],
  pipeline: [],
  funnel: (['new', 'qualified', 'proposal', 'negotiation', 'won'] as const).map((stage) => ({
    stage,
    value: 0,
  })),
  follow_ups: [],
  recent_activity: [],
})

test('says there are no deals only when there are none', () => {
  render(<Summary data={figures(0)} />)
  expect(screen.getByText('No deals yet. Add your first deal.')).toBeTruthy()
})

test('shows the funnel when the only deals are closed and worth nothing', () => {
  render(<Summary data={figures(1)} />)
  expect(screen.queryByText('No deals yet. Add your first deal.')).toBeNull()
  expect(screen.getByRole('img', { name: /Funnel/ })).toBeTruthy()
})
