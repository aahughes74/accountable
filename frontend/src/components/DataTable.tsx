import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Empty } from './States'
import { matches, readView, writeView, type TableView } from './tableSearch'
import { button, input, panel } from './ui/styles'

export type Column<T> = {
  id: string
  header: string
  /** What the column sorts by. Undefined is a blank, which goes last. */
  sortValue: (row: T) => string | number | undefined
  /** The words the search box looks in, for columns that show text */
  searchText?: (row: T) => string | null
  cell: (row: T) => ReactNode
  numeric?: boolean
}

export const PAGE_SIZE = 25

const features = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
})

const compare = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), 'en-US', { sensitivity: 'base' })

type Props<T extends { id: number; name: string }> = {
  /** "organizations" */
  plural: string
  /** "organization" */
  singular: string
  rows: T[]
  columns: Column<T>[]
  firstSort: string
  onAdd: () => void
  onEdit: (row: T) => void
  onDelete: (row: T) => void
  filter?: { label: string; options: { value: string; label: string }[]; of: (row: T) => string }
}

export default function DataTable<T extends { id: number; name: string }>(props: Props<T>) {
  const { plural, singular, rows, columns, firstSort, onAdd, onEdit, onDelete, filter } = props
  const [params, setParams] = useSearchParams()
  const asked = readView(params, firstSort)
  // The web address can be typed by hand, and name a column that isn't there
  const view = columns.some((column) => column.id === asked.sort)
    ? asked
    : { ...asked, sort: firstSort }

  /** Anything but turning the page goes back to the first page. */
  const show = (changes: Partial<TableView>) =>
    setParams(writeView({ ...view, page: 1, ...changes }, firstSort), { replace: true })

  const searched = rows.filter((row) =>
    matches(
      columns.map((column) => column.searchText?.(row)),
      view.search,
    ),
  )
  const found =
    filter && view.filter ? searched.filter((row) => filter.of(row) === view.filter) : searched

  const definitions = useMemo<ColumnDef<typeof features, T, unknown>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        accessorFn: (row: T) => column.sortValue(row),
        sortFn: (a, b, id) => compare(a.getValue(id), b.getValue(id)),
        sortUndefined: 'last',
      })),
    [columns],
  )

  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE))
  const page = Math.min(view.page, pages)
  const table = useTable({
    features,
    columns: definitions,
    data: found,
    state: {
      sorting: [{ id: view.sort, desc: view.descending }],
      pagination: { pageIndex: page - 1, pageSize: PAGE_SIZE },
    },
    autoResetPageIndex: false,
  })

  const add = (
    <button type="button" className={button.main} onClick={onAdd}>
      <Plus size={18} aria-hidden="true" />
      Add {singular}
    </button>
  )

  return (
    <>
      <header className="mb-5 flex items-center justify-between">
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">
          {plural[0].toUpperCase() + plural.slice(1)}
        </h1>
        {add}
      </header>
      <div className={panel}>
        {rows.length === 0 ? (
          <Empty action={add}>
            No {plural} yet. Add your first {singular}.
          </Empty>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div className="relative w-[320px]">
                <Search
                  size={16}
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  aria-label={`Search ${plural}`}
                  placeholder={`Search ${plural}`}
                  className={`${input} pl-9`}
                  value={view.search}
                  onChange={(event) => show({ search: event.target.value })}
                />
              </div>
              {filter && (
                <div role="group" aria-label={filter.label} className="flex gap-1.5">
                  {[{ value: '', label: 'All' }, ...filter.options].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={view.filter === option.value}
                      onClick={() => show({ filter: option.value })}
                      className={`rounded-xl px-3 py-2 font-medium ${view.filter === option.value ? 'bg-selected text-on-selected' : 'bg-page text-muted'}`}
                    >
                      {option.label}{' '}
                      <span className="font-mono text-[13px]">
                        {option.value
                          ? searched.filter((row) => filter.of(row) === option.value).length
                          : searched.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {found.length === 0 ? (
              <Empty
                action={
                  <button
                    type="button"
                    className={button.quiet}
                    onClick={() => show({ search: '', filter: '' })}
                  >
                    Clear search
                  </button>
                }
              >
                No {plural} match your search
              </Empty>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[13px] text-muted">
                    {columns.map((column) => {
                      const sorted = view.sort === column.id
                      const Arrow = view.descending ? ArrowDown : ArrowUp
                      return (
                        <th
                          key={column.id}
                          aria-sort={
                            sorted ? (view.descending ? 'descending' : 'ascending') : undefined
                          }
                          className={`px-2.5 pb-2 font-medium whitespace-nowrap ${column.numeric ? 'text-right' : ''}`}
                        >
                          <button
                            type="button"
                            className={`inline-flex items-center gap-1 ${sorted ? 'font-semibold text-ink' : ''}`}
                            onClick={() =>
                              show({ sort: column.id, descending: sorted && !view.descending })
                            }
                          >
                            {column.header}
                            {sorted && <Arrow size={13} aria-hidden="true" />}
                          </button>
                        </th>
                      )
                    })}
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {table.getRowModel().rows.map(({ original: row }) => (
                    <tr key={row.id} className="odd:bg-page/70">
                      {columns.map((column) => (
                        <td
                          key={column.id}
                          className={`px-2.5 py-2 first:rounded-l-xl ${column.numeric ? 'text-right font-mono text-[13.5px] whitespace-nowrap' : ''}`}
                        >
                          {column.cell(row)}
                        </td>
                      ))}
                      <td className="w-px rounded-r-xl px-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          className={button.icon}
                          aria-label={`Edit ${row.name}`}
                          onClick={() => onEdit(row)}
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={button.icon}
                          aria-label={`Delete ${row.name}`}
                          onClick={() => onDelete(row)}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {found.length > PAGE_SIZE && (
              <nav aria-label="Pages" className="mt-4 flex items-center justify-end gap-3">
                <span className="text-[13px] text-muted">
                  Page <span className="font-mono">{page}</span> of{' '}
                  <span className="font-mono">{pages}</span>
                </span>
                <button
                  type="button"
                  className={button.quiet}
                  disabled={page === 1}
                  onClick={() => show({ page: page - 1 })}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className={button.quiet}
                  disabled={page === pages}
                  onClick={() => show({ page: page + 1 })}
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </>
  )
}
