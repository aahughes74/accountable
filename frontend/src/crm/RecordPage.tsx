import { Pencil, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api'
import { Loading, LoadError } from '../components/States'
import { button, link, panel } from '../components/ui/styles'
import { useForms } from './forms'
import { useRecord, type Kind } from './records'

type Props<T> = {
  kind: Kind
  singular: string
  edit: (record: T) => void
  badge?: (record: T) => ReactNode
  children: (record: T) => ReactNode
}

/** The frame of every record page: the name, Edit and Delete, and the states. */
export default function RecordPage<
  T extends { id: number; name: string; created_by: string; updated_by: string },
>(props: Props<T>) {
  const { kind, singular, edit, badge, children } = props
  const id = Number(useParams().id)
  const { data, error, refetch } = useRecord<T>(kind, id)
  const forms = useForms()
  const navigate = useNavigate()
  const back = (
    <Link to={`/${kind}`} className={link}>
      All {kind}
    </Link>
  )

  if (error instanceof ApiError && (error.status === 404 || error.status === 422)) {
    return (
      <div className={panel}>
        <p className="mb-3">This {singular} does not exist. It may have been deleted.</p>
        {back}
      </div>
    )
  }
  if (!data) {
    return error ? (
      <LoadError what={`The ${singular}`} retry={() => void refetch()} />
    ) : (
      <Loading what={`the ${singular}`} />
    )
  }

  return (
    <>
      <p className="mb-1 text-[13px]">{back}</p>
      <header className="mb-5 flex items-center justify-between gap-4">
        <h1 className="flex min-w-0 items-center gap-3 text-[26px] leading-tight font-semibold tracking-tight">
          {data.name}
          {badge?.(data)}
        </h1>
        <div className="flex shrink-0 gap-2.5">
          <button type="button" className={button.plain} onClick={() => edit(data)}>
            <Pencil size={16} aria-hidden="true" />
            Edit {singular}
          </button>
          <button
            type="button"
            className={button.danger}
            onClick={() =>
              forms.deleteRecord(kind, data, () => void navigate(`/${kind}`, { replace: true }))
            }
          >
            <Trash2 size={16} aria-hidden="true" />
            Delete {singular}
          </button>
        </div>
      </header>
      <p className="-mt-3 mb-5 flex gap-5 text-[13px] text-muted">
        <span>Added by {data.created_by}</span>
        <span>Last changed by {data.updated_by}</span>
      </p>
      {children(data)}
    </>
  )
}

export function Details({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <section aria-label="Details" className={panel}>
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-6 gap-y-4">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] text-muted">{label}</dt>
            <dd className="font-medium break-words whitespace-pre-wrap">
              {value || <span className="text-muted">None</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

type LinkedProps<T> = {
  title: string
  empty: string
  list: { data: T[] | undefined; isError: boolean; refetch: () => unknown }
  linked: (record: T) => boolean
  row: (record: T) => ReactNode
}

/** A panel listing the records linked to the one on the page. */
export function Linked<T>({ title, empty, list, linked, row }: LinkedProps<T>) {
  const rows = list.data?.filter(linked).map(row)
  return (
    <section aria-label={title} className={panel}>
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      {!rows ? (
        list.isError ? (
          <LoadError what={`The ${title.toLowerCase()}`} retry={() => void list.refetch()} />
        ) : (
          <Loading what={title.toLowerCase()} rows={2} />
        )
      ) : rows.length ? (
        <ul className="grid gap-2">{rows}</ul>
      ) : (
        <p className="text-muted">{empty}</p>
      )}
    </section>
  )
}
