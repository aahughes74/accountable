import DataTable from '../../components/DataTable'
import Page from '../../components/Page'
import { Loading, LoadError } from '../../components/States'
import { useForms } from '../forms'
import { useContacts } from '../records'
import { STATUSES } from '../status'
import type { Contact } from '../types'
import { contactColumns } from './columns'

const statusFilter = {
  label: 'Status',
  options: STATUSES,
  of: (contact: Contact) => contact.status,
}

export default function Contacts() {
  const { data, isError, refetch } = useContacts()
  const forms = useForms()

  if (!data) {
    return (
      <Page title="Contacts">
        {isError ? (
          <LoadError what="The contacts" retry={() => void refetch()} />
        ) : (
          <Loading what="contacts" />
        )}
      </Page>
    )
  }
  return (
    <DataTable
      plural="contacts"
      singular="contact"
      rows={data}
      columns={contactColumns}
      firstSort="name"
      filter={statusFilter}
      onAdd={() => forms.contact()}
      onEdit={forms.contact}
      onDelete={(row) => forms.deleteRecord('contacts', row)}
    />
  )
}
