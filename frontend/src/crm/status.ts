import type { Status } from './types'

export const STATUSES: { value: Status; label: string; color: string }[] = [
  { value: 'lead', label: 'Lead', color: 'bg-coral' },
  { value: 'qualified', label: 'Qualified', color: 'bg-marigold' },
  { value: 'customer', label: 'Customer', color: 'bg-green' },
]
