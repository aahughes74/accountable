import { Link } from 'react-router'
import type { Column } from '../../components/DataTable'
import { link } from '../../components/ui/styles'
import { money } from '../../lib/money'
import type { Organization } from '../types'

const text = (value: string | null) => value?.toLowerCase() ?? undefined

/** A website as it is shown, without http or https */
const shown = (address: string | null) => address?.replace(/^https?:\/\//i, '') ?? null

export const Website = ({ address }: { address: string | null }) =>
  address && (
    <a href={address} target="_blank" rel="noreferrer" className={link}>
      {shown(address)}
    </a>
  )

export const organizationColumns: Column<Organization>[] = [
  {
    id: 'name',
    header: 'Name',
    sortValue: (o) => text(o.name),
    searchText: (o) => o.name,
    cell: (o) => (
      <Link to={`/organizations/${o.id}`} className={link}>
        {o.name}
      </Link>
    ),
  },
  {
    id: 'industry',
    header: 'Industry',
    sortValue: (o) => text(o.industry),
    searchText: (o) => o.industry,
    cell: (o) => o.industry,
  },
  {
    id: 'website',
    header: 'Website',
    sortValue: (o) => text(shown(o.website)),
    searchText: (o) => shown(o.website),
    cell: (o) => <Website address={o.website} />,
  },
  {
    id: 'contacts',
    header: 'Contacts',
    numeric: true,
    sortValue: (o) => o.contact_count,
    cell: (o) => o.contact_count,
  },
  {
    id: 'deals',
    header: 'Open deals',
    numeric: true,
    sortValue: (o) => o.open_deal_count,
    cell: (o) => o.open_deal_count,
  },
  {
    id: 'value',
    header: 'Open value',
    numeric: true,
    sortValue: (o) => o.open_value,
    cell: (o) => money(o.open_value),
  },
]
