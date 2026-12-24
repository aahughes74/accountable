import { useMemo, useRef, useState, type ReactNode } from 'react'
import FormUnavailable from '../components/FormUnavailable'
import { Opener } from '../components/ui/Modal'
import ActivityForm from './activities/ActivityForm'
import ContactForm from './contacts/ContactForm'
import DealForm from './deals/DealForm'
import { reopens } from './deals/form'
import { DeleteActivity, DeleteRecord } from './DeleteDialog'
import { FormsContext, type Forms } from './forms'
import OrganizationForm from './organizations/OrganizationForm'
import { useRecord } from './records'
import { reopenedMessage } from './reopened'
import type { Deal } from './types'

/** Reads the deal before showing its form, so that the form never starts from old values. */
function EditDeal({ id, forms, onClose }: { id: number; forms: Forms; onClose: () => void }) {
  const { data, isFetchedAfterMount, isError, refetch } = useRecord<Deal>('deals', id)
  const [deal, setDeal] = useState<Deal>()
  if (!deal && data && isFetchedAfterMount) setDeal(data)

  if (!deal) {
    return (
      <FormUnavailable
        title="Edit deal"
        failed={isError}
        retry={() => void refetch()}
        onClose={onClose}
      />
    )
  }
  return (
    <DealForm
      record={deal}
      onClose={onClose}
      onSaved={(saved) => {
        if (reopens(deal.stage, saved.stage)) reopenedMessage(forms, saved)
      }}
    />
  )
}

export default function FormsProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<ReactNode>(null)
  const opener = useRef<Element | null>(null)

  const forms = useMemo<Forms>(() => {
    const close = () => setDialog(null)
    const show = (next: ReactNode) => {
      opener.current = document.activeElement
      setDialog(next)
    }
    const forms: Forms = {
      organization: (record) => show(<OrganizationForm record={record} onClose={close} />),
      contact: (record) => show(<ContactForm record={record} onClose={close} />),
      addDeal: (stage) => show(<DealForm stage={stage} onClose={close} />),
      editDeal: (id) => show(<EditDeal key={id} id={id} forms={forms} onClose={close} />),
      logActivity: (target) => show(<ActivityForm target={target} onClose={close} />),
      editActivity: (activity) => show(<ActivityForm record={activity} onClose={close} />),
      deleteActivity: (activity) => show(<DeleteActivity activity={activity} onClose={close} />),
      deleteRecord: (kind, record, onDeleted) =>
        show(
          <DeleteRecord
            kind={kind}
            id={record.id}
            name={record.name}
            onDeleted={onDeleted}
            onClose={close}
          />,
        ),
    }
    return forms
  }, [])

  return (
    <FormsContext.Provider value={forms}>
      {children}
      <Opener value={opener}>{dialog}</Opener>
    </FormsContext.Provider>
  )
}
