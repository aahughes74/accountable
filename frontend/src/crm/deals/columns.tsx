import { Link } from 'react-router'
import type { Column } from '../../components/DataTable'
import { link } from '../../components/ui/styles'
import { longDate } from '../../lib/dates'
import { money } from '../../lib/money'
import { Late, StageLabel } from '../labels'
import { STAGES, stageOf } from '../stages'
import type { Deal } from '../types'

const text = (value: string | null) => value?.toLowerCase() ?? undefined

export const dealColumns: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    sortValue: (d) => text(d.name),
    searchText: (d) => d.name,
    cell: (d) => (
      <Link to={`/deals/${d.id}`} className={link}>
        {d.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    sortValue: (d) => text(d.organization_name),
    searchText: (d) => d.organization_name,
    cell: (d) =>
      d.organization_id !== null && (
        <Link to={`/organizations/${d.organization_id}`} className={link}>
          {d.organization_name}
        </Link>
      ),
  },
  {
    id: 'contact',
    header: 'Main contact',
    sortValue: (d) => text(d.contact_name),
    searchText: (d) => d.contact_name,
    cell: (d) =>
      d.contact_id !== null && (
        <Link to={`/contacts/${d.contact_id}`} className={link}>
          {d.contact_name}
        </Link>
      ),
  },
  {
    id: 'stage',
    header: 'Stage',
    // Pipeline order, not alphabetical
    sortValue: (d) => STAGES.findIndex((stage) => stage.id === d.stage),
    searchText: (d) => stageOf(d.stage).name,
    cell: (d) => <StageLabel stage={d.stage} />,
  },
  {
    id: 'value',
    header: 'Value',
    numeric: true,
    sortValue: (d) => d.value,
    cell: (d) => money(d.value),
  },
  {
    id: 'probability',
    header: 'Probability',
    numeric: true,
    sortValue: (d) => d.probability,
    cell: (d) => `${d.probability}%`,
  },
  {
    id: 'close',
    header: 'Close date',
    sortValue: (d) => d.close_date,
    cell: (d) => (
      <span className="inline-flex items-center gap-1.5 font-mono text-[13.5px] whitespace-nowrap">
        {d.late && <Late />}
        {longDate(d.close_date)}
      </span>
    ),
  },
]
