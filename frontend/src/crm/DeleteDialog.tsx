import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { request } from '../api'
import Modal from '../components/ui/Modal'
import { button } from '../components/ui/styles'
import { consequences, type Preview } from './deletion'
import { useRemove, type Kind } from './records'

const SINGULAR = {
  organizations: 'organization',
  contacts: 'contact',
  deals: 'deal',
  activities: 'activity',
}

type Frame = {
  title: string
  what: Kind | 'activities'
  id: number
  message: string | undefined
  problem?: string
  onDeleted?: () => void
  onClose: () => void
}

function Confirm({ title, what, id, message, problem, onDeleted, onClose }: Frame) {
  const remove = useRemove()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function confirm() {
    setBusy(true)
    setFailed(false)
    try {
      await remove(what, id)
      onClose()
      onDeleted?.()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <Modal title={title} narrow onClose={onClose}>
      <p className="mb-5 whitespace-pre-wrap">
        {message ?? problem ?? 'Checking what is linked to it'}
      </p>
      {failed && (
        <p role="alert" className="mb-3 font-medium text-raspberry-text">
          Not deleted. Try again.
        </p>
      )}
      <div className="flex justify-end gap-2.5">
        <button type="button" className={button.quiet} onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className={button.danger}
          disabled={busy || !message}
          onClick={confirm}
        >
          Delete {SINGULAR[what]}
        </button>
      </div>
    </Modal>
  )
}

type RecordProps = {
  kind: Kind
  id: number
  name: string
  onDeleted?: () => void
  onClose: () => void
}

export function DeleteRecord({ kind, id, name, onDeleted, onClose }: RecordProps) {
  const preview = useQuery({
    queryKey: [kind, id, 'delete-preview'],
    queryFn: () => request<object>(`/${kind}/${id}/delete-preview`),
    // Counts from an earlier look could be out of date
    gcTime: 0,
  })
  return (
    <Confirm
      title={`Delete ${name}?`}
      what={kind}
      id={id}
      message={preview.data && consequences({ ...preview.data, kind } as Preview)}
      problem={
        preview.isError
          ? 'The linked records could not be checked. Close this and try again.'
          : undefined
      }
      onDeleted={onDeleted}
      onClose={onClose}
    />
  )
}

type ActivityProps = {
  activity: { id: number; type: string; description: string }
  onClose: () => void
}

export function DeleteActivity({ activity, onClose }: ActivityProps) {
  return (
    <Confirm
      title={`Delete this ${activity.type}?`}
      what="activities"
      id={activity.id}
      message={`"${activity.description}" will be deleted, along with any follow-up on it.`}
      onClose={onClose}
    />
  )
}
