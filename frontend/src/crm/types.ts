export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'

export type Deal = {
  id: number
  name: string
  organization_id: number | null
  organization_name: string | null
  contact_id: number | null
  contact_name: string | null
  stage: Stage
  value: number
  probability: number
  close_date: string
  position: number
  late: boolean
  created_at: string
  updated_at: string
}
