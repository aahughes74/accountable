import { Link } from 'react-router'
import { link } from '../../components/ui/styles'
import { money } from '../../lib/money'
import { Late, StageLabel } from '../labels'
import type { Deal } from '../types'

/** A deal in the list on an organization's or contact's page. */
export default function DealRow({ deal }: { deal: Deal }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <Link to={`/deals/${deal.id}`} className={link}>
        {deal.name}
      </Link>
      <span className="flex items-center gap-4 text-[13.5px]">
        {deal.late && <Late />}
        <StageLabel stage={deal.stage} />
        <span className="font-mono">{money(deal.value)}</span>
      </span>
    </li>
  )
}
