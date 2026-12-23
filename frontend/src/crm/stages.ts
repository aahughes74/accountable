import type { Stage } from './types'

type StageDetails = {
  id: Stage
  name: string
  open: boolean
  /** A copy of the backend's list, checked by a test. The backend is what applies it. */
  probability: number
  color: string
}

export const STAGES: StageDetails[] = [
  { id: 'new', name: 'New', open: true, probability: 10, color: 'bg-green' },
  { id: 'qualified', name: 'Qualified', open: true, probability: 25, color: 'bg-marigold' },
  { id: 'proposal', name: 'Proposal', open: true, probability: 50, color: 'bg-coral' },
  { id: 'negotiation', name: 'Negotiation', open: true, probability: 75, color: 'bg-cerulean' },
  { id: 'won', name: 'Won', open: false, probability: 100, color: 'bg-midnight' },
  { id: 'lost', name: 'Lost', open: false, probability: 0, color: 'bg-mist' },
]

export const stageOf = (id: Stage) => STAGES.find((stage) => stage.id === id)!
