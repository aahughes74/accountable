import { useMemo, useState, type ReactNode } from 'react'
import { Loading } from '../components/States'
import Modal from '../components/ui/Modal'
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
  const { data, isFetchedAfterMount, isError } = useRecord<Deal>('deals', id)
  const [deal, setDeal] = useState<Deal>()
  if (!deal && data && isFetchedAfterMount) setDeal(data)

  if (!deal) {
    return (
      <Modal title="Edit deal" onClose={onClose}>
        {isError ? <p role="alert">The deal could not be loaded.</p> : <Loading what="the deal" rows={4} />}
      </Modal>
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

  const forms = useMemo<Forms>(() => {
    const close = () => setDialog(null)
    const forms: Forms = {
      organization: (record) => setDialog(<OrganizationForm record={record} onClose={close} />),
      contact: (record) => setDialog(<ContactForm record={record} onClose={close} />),
      addDeal: (stage) => setDialog(<DealForm stage={stage} onClose={close} />),
      editDeal: (id) => setDialog(<EditDeal key={id} id={id} forms={forms} onClose={close} />),
      logActivity: (target) => setDialog(<ActivityForm target={target} onClose={close} />),
      editActivity: (activity) => setDialog(<ActivityForm record={activity} onClose={close} />),
      deleteActivity: (activity) => setDialog(<DeleteActivity activity={activity} onClose={close} />),
      deleteRecord: (kind, record, onDeleted) =>
        setDialog(
          <DeleteRecord kind={kind} id={record.id} name={record.name} onDeleted={onDeleted} onClose={close} />,
        ),
    }
    return forms
  }, [])

  return (
    <FormsContext.Provider value={forms}>
      {children}
      {dialog}
    </FormsContext.Provider>
  )
}
