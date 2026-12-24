import { Link, useParams } from 'react-router'
import { link } from '../../components/ui/styles'
import Timeline from '../activities/Timeline'
import DealRow from '../deals/DealRow'
import { useDeals } from '../deals/queries'
import { useForms } from '../forms'
import { StatusLabel } from '../labels'
import RecordPage, { Details, Linked } from '../RecordPage'
import type { Contact } from '../types'

export default function ContactPage() {
  const forms = useForms()
  const deals = useDeals()
  const { id } = useParams()

  return (
    <RecordPage<Contact> key={id} kind="contacts" singular="contact" edit={forms.contact}>
      {(contact) => (
        <div className="grid gap-4">
          <Details
            items={[
              ['Status', <StatusLabel status={contact.status} />],
              [
                'Organization',
                contact.organization_id !== null && (
                  <Link to={`/organizations/${contact.organization_id}`} className={link}>
                    {contact.organization_name}
                  </Link>
                ),
              ],
              ['Job title', contact.job_title],
              [
                'Email',
                contact.email && (
                  <a href={`mailto:${contact.email}`} className={link}>
                    {contact.email}
                  </a>
                ),
              ],
              ['Phone', contact.phone],
            ]}
          />
          <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start gap-4">
            <Timeline kind="contacts" id={contact.id} />
            <Linked
              title="Deals"
              empty="Not the main contact on any deal."
              list={deals}
              linked={(deal) => deal.contact_id === contact.id}
              row={(deal) => <DealRow key={deal.id} deal={deal} />}
            />
          </div>
        </div>
      )}
    </RecordPage>
  )
}
