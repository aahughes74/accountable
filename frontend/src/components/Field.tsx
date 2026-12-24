import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
  id: string
  label: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
}

/** A labelled form input with its message. The input takes the same id. */
export default function Field({ id, label, error, hint, required, children }: Props) {
  return (
    <div>
      <div className="mb-1 text-[13px] font-medium text-muted">
        <label htmlFor={id}>{label}</label>
        {required && <span aria-hidden="true"> *</span>}
      </div>
      {children}
      {hint && <p className="mt-1 text-[13px] text-muted">{hint}</p>}
      {error && (
        <p
          role="alert"
          className="mt-1 flex items-center gap-1 text-[13px] font-medium text-raspberry-text"
        >
          <CircleAlert size={14} aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}
