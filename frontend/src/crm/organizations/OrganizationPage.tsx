import { Link } from 'react-router'
import { link } from '../../components/ui/styles'
import DealRow from '../deals/DealRow'
import { useDeals } from '../deals/queries'
import { useForms } from '../forms'
import { StatusLabel } from '../labels'
import RecordPage, { Details, Linked } from '../RecordPage'
import { useContacts } from '../records'
import type { Organization } from '../types'
import { Website } from './columns'

export default function OrganizationPage() {
  const forms = useForms()
  const contacts = useContacts().data ?? []
  const deals = useDeals().data ?? []

  return (
    <RecordPage<Organization> kind="organizations" singular="organization" edit={forms.organization}>
      {(organization) => (
        <div className="grid gap-4">
          <Details
            items={[
              ['Industry', organization.industry],
              ['Website', <Website address={organization.website} />],
              ['Notes', organization.notes],
            ]}
          />
          <div className="grid grid-cols-2 items-start gap-4">
            <Linked title="Contacts" empty="No contacts at this organization.">
              {contacts
                .filter((contact) => contact.organization_id === organization.id)
                .map((contact) => (
                  <li key={contact.id} className="flex items-center justify-between gap-3">
                    <Link to={`/contacts/${contact.id}`} className={link}>
                      {contact.name}
                    </Link>
                    <StatusLabel status={contact.status} />
                  </li>
                ))}
            </Linked>
            <Linked title="Deals" empty="No deals with this organization.">
              {deals
                .filter((deal) => deal.organization_id === organization.id)
                .map((deal) => (
                  <DealRow key={deal.id} deal={deal} />
                ))}
            </Linked>
          </div>
        </div>
      )}
    </RecordPage>
  )
}
