export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email'

type Stored = {
  id: number
  created_at: string
  updated_at: string
  // People's names
  created_by: string
  updated_by: string
}

export type Organization = Stored & {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  open_deal_count: number
  open_value: number
}

export type Contact = Stored & {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  organization_name: string | null
  status: Status
}

export type Deal = Stored & {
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
}

type Entry = {
  id: number
  at: string
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
}

export type Activity = Entry & {
  kind: 'activity'
  type: ActivityType
  description: string
  follow_up_date: string | null
  done: boolean
  created_by: string
  updated_by: string
}

export type StageChange = Entry & {
  kind: 'stage_change'
  from_stage: Stage
  to_stage: Stage
  changed_by: string
}

export type TimelineEntry = Activity | StageChange

export type FollowUp = Activity & {
  organization_name: string | null
  overdue: boolean
  due_today: boolean
}

export type Dashboard = {
  deal_count: number
  open_pipeline: number
  expected_revenue: number
  won_this_month: number
  open_deals: number
  late_deals: number
  overdue_follow_ups: number
  months: { month: string; revenue: number; deals: number }[]
  pipeline: { stage: Stage; value: number; expected_revenue: number }[]
  funnel: { stage: Stage; value: number }[]
  follow_ups: FollowUp[]
  recent_activity: TimelineEntry[]
}
