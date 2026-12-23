import type { Deal } from './types'

/** A deal for unit tests. */
export const deal = (changes: Partial<Deal> & { id: number }): Deal => ({
  name: `Deal ${changes.id}`,
  organization_id: 1,
  organization_name: 'Northwind Foods',
  contact_id: null,
  contact_name: null,
  stage: 'new',
  value: 1000,
  probability: 10,
  close_date: '2026-04-01',
  position: 0,
  late: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...changes,
})
