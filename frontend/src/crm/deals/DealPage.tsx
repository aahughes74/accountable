import { Link, useParams } from 'react-router'
import { link } from '../../components/ui/styles'
import { longDate } from '../../lib/dates'
import { money } from '../../lib/money'
import Timeline from '../activities/Timeline'
import { useForms } from '../forms'
import { Late, StageLabel } from '../labels'
import RecordPage, { Details } from '../RecordPage'
import { stageOf } from '../stages'
import type { Deal } from '../types'

export default function DealPage() {
  const forms = useForms()
  const { id } = useParams()

  return (
    <RecordPage<Deal>
      key={id}
      kind="deals"
      singular="deal"
      edit={(deal) => forms.editDeal(deal.id)}
      badge={(deal) => deal.late && <Late />}
    >
      {(deal) => (
        <div className="grid gap-4">
          <Details
            items={[
              ['Stage', <StageLabel stage={deal.stage} />],
              ['Value', <span className="font-mono">{money(deal.value)}</span>],
              ['Probability', <span className="font-mono">{deal.probability}%</span>],
              [
                stageOf(deal.stage).open ? 'Expected close date' : 'Close date',
                <span className="font-mono">{longDate(deal.close_date)}</span>,
              ],
              [
                'Organization',
                deal.organization_id !== null && (
                  <Link to={`/organizations/${deal.organization_id}`} className={link}>
                    {deal.organization_name}
                  </Link>
                ),
              ],
              [
                'Main contact',
                deal.contact_id !== null && (
                  <Link to={`/contacts/${deal.contact_id}`} className={link}>
                    {deal.contact_name}
                  </Link>
                ),
              ],
            ]}
          />
          <Timeline kind="deals" id={deal.id} />
        </div>
      )}
    </RecordPage>
  )
}
