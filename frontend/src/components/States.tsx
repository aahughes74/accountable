import type { ReactNode } from 'react'
import { button, panel } from './ui/styles'

/** Grey placeholders in the shape of rows of content. */
export function Loading({ what, rows = 6 }: { what: string; rows?: number }) {
  return (
    <div role="status" aria-label={`Loading ${what}`} className={`${panel} grid gap-3`}>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="h-7 animate-pulse rounded-lg bg-page" />
      ))}
    </div>
  )
}

export function LoadError({ what, retry }: { what: string; retry: () => void }) {
  return (
    <div role="alert" className={`${panel} flex items-center justify-between gap-4`}>
      <p>{what} could not be loaded. Check that the app is still running.</p>
      <button type="button" className={button.quiet} onClick={retry}>
        Try again
      </button>
    </div>
  )
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 py-8 text-center">
      <p className="text-muted">{children}</p>
      {action}
    </div>
  )
}
