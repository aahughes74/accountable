// Small labels used wherever a stage, status or late deal is shown.
import { Clock } from 'lucide-react'
import { stageOf } from './stages'
import { STATUSES } from './status'
import type { Stage, Status } from './types'

const pill = 'inline-flex items-center gap-1.5 whitespace-nowrap'

function Dot({ color, label }: { color: string; label: string }) {
  return (
    <span className={pill}>
      <span aria-hidden="true" className={`size-2.5 rounded-full ${color}`} />
      {label}
    </span>
  )
}

export const StageLabel = ({ stage }: { stage: Stage }) => (
  <Dot color={stageOf(stage).color} label={stageOf(stage).name} />
)

export function StatusLabel({ status }: { status: Status }) {
  const { color, label } = STATUSES.find((entry) => entry.value === status)!
  return <Dot color={color} label={label} />
}

export const Late = () => (
  <span className="inline-flex items-center gap-1 rounded-md bg-raspberry-dark py-0.5 pr-[7px] pl-[5px] font-sans text-xs font-semibold text-white">
    <Clock size={12} aria-hidden="true" />
    Late
  </span>
)
