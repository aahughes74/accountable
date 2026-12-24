import { Link } from 'react-router'
import type { Column } from '../../components/DataTable'
import { link } from '../../components/ui/styles'
import { StatusLabel } from '../labels'
import { STATUSES } from '../status'
import type { Contact } from '../types'

const text = (value: string | null) => value?.toLowerCase() ?? undefined
const statusName = (contact: Contact) => STATUSES.find((s) => s.value === contact.status)!.label

export const contactColumns: Column<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    sortValue: (c) => text(c.name),
    searchText: (c) => c.name,
    cell: (c) => (
      <Link to={`/contacts/${c.id}`} className={link}>
        {c.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    sortValue: (c) => text(c.organization_name),
    searchText: (c) => c.organization_name,
    cell: (c) =>
      c.organization_id !== null && (
        <Link to={`/organizations/${c.organization_id}`} className={link}>
          {c.organization_name}
        </Link>
      ),
  },
  {
    id: 'job',
    header: 'Job title',
    sortValue: (c) => text(c.job_title),
    searchText: (c) => c.job_title,
    cell: (c) => c.job_title,
  },
  {
    id: 'email',
    header: 'Email',
    sortValue: (c) => text(c.email),
    searchText: (c) => c.email,
    cell: (c) => c.email,
  },
  {
    id: 'phone',
    header: 'Phone',
    sortValue: (c) => text(c.phone),
    searchText: (c) => c.phone,
    cell: (c) => c.phone,
  },
  {
    id: 'status',
    header: 'Status',
    sortValue: (c) => STATUSES.findIndex((s) => s.value === c.status),
    searchText: statusName,
    cell: (c) => <StatusLabel status={c.status} />,
  },
]
