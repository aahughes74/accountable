import { useState, type ReactNode } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError } from '../api'
import Modal from './ui/Modal'
import { button } from './ui/styles'

type Props<In extends FieldValues, Out> = {
  title: string
  submitLabel: string
  form: UseFormReturn<In, unknown, Out>
  onSubmit: (values: Out) => Promise<unknown>
  onClose: () => void
  children: ReactNode
}

/** An add or edit form. A failed save keeps it open, and closing with changes asks first. */
export default function FormDialog<In extends FieldValues, Out>(props: Props<In, Out>) {
  const { title, submitLabel, form, onSubmit, onClose, children } = props
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState('')
  const { isDirty, isSubmitting } = form.formState

  const close = () => (isDirty ? setAsking(true) : onClose())

  const submit = form.handleSubmit(async (values) => {
    setFailure('')
    try {
      await onSubmit(values)
      onClose()
    } catch (error) {
      const fields = error instanceof ApiError ? Object.entries(error.fields) : []
      for (const [field, message] of fields) form.setError(field as Path<In>, { message })
      // A message for a field the form doesn't show still has to be seen
      setFailure(
        fields.length > 0
          ? `Not saved. ${fields.map(([, message]) => message).join('. ')}`
          : 'Not saved. The server did not answer properly. Try again.',
      )
    }
  })

  return (
    <Modal title={title} onClose={close}>
      <form onSubmit={submit} noValidate className="grid gap-3.5">
        {children}
        {failure && (
          <p role="alert" className="font-medium text-raspberry-dark">
            {failure}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-2.5">
          <button type="button" className={button.quiet} onClick={close}>
            Cancel
          </button>
          <button type="submit" className={button.main} disabled={isSubmitting}>
            {submitLabel}
          </button>
        </div>
      </form>
      {asking && (
        <Modal title="Discard your changes?" narrow onClose={() => setAsking(false)}>
          <p className="mb-5">What you entered has not been saved.</p>
          <div className="flex justify-end gap-2.5">
            <button type="button" className={button.quiet} onClick={() => setAsking(false)}>
              Keep editing
            </button>
            <button type="button" className={button.danger} onClick={onClose}>
              Discard changes
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  )
}
