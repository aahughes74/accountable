import DataTable from '../../components/DataTable'
import { Loading, LoadError } from '../../components/States'
import Page from '../../components/Page'
import { useForms } from '../forms'
import { useOrganizations } from '../records'
import { organizationColumns } from './columns'

export default function Organizations() {
  const { data, isError, refetch } = useOrganizations()
  const forms = useForms()

  if (!data) {
    return (
      <Page title="Organizations">
        {isError ? (
          <LoadError what="The organizations" retry={() => void refetch()} />
        ) : (
          <Loading what="organizations" />
        )}
      </Page>
    )
  }
  return (
    <DataTable
      plural="organizations"
      singular="organization"
      rows={data}
      columns={organizationColumns}
      firstSort="name"
      onAdd={() => forms.organization()}
      onEdit={forms.organization}
      onDelete={(row) => forms.deleteRecord('organizations', row)}
    />
  )
}
