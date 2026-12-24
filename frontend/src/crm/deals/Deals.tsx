import DataTable from '../../components/DataTable'
import Page from '../../components/Page'
import { Loading, LoadError } from '../../components/States'
import { useForms } from '../forms'
import { dealColumns } from './columns'
import { useDeals } from './queries'

export default function Deals() {
  const { data, isError, refetch } = useDeals()
  const forms = useForms()

  if (!data) {
    return (
      <Page title="Deals">
        {isError ? (
          <LoadError what="The deals" retry={() => void refetch()} />
        ) : (
          <Loading what="deals" />
        )}
      </Page>
    )
  }
  return (
    <DataTable
      plural="deals"
      singular="deal"
      rows={data}
      columns={dealColumns}
      firstSort="close"
      onAdd={() => forms.addDeal()}
      onEdit={(row) => forms.editDeal(row.id)}
      onDelete={(row) => forms.deleteRecord('deals', row)}
    />
  )
}
