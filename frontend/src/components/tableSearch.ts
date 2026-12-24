// What a table is showing, kept in the web address so that going back restores it (T4).

export type TableView = {
  search: string
  sort: string
  descending: boolean
  page: number
  filter: string
}

export function readView(params: URLSearchParams, firstSort: string): TableView {
  return {
    search: params.get('q') ?? '',
    sort: params.get('sort') ?? firstSort,
    descending: params.get('dir') === 'desc',
    page: Math.max(1, Math.floor(Number(params.get('page')) || 1)),
    filter: params.get('status') ?? '',
  }
}

export function writeView(view: TableView, firstSort: string): URLSearchParams {
  const params = new URLSearchParams()
  if (view.search) params.set('q', view.search)
  if (view.sort !== firstSort) params.set('sort', view.sort)
  if (view.descending) params.set('dir', 'desc')
  if (view.page > 1) params.set('page', String(view.page))
  if (view.filter) params.set('status', view.filter)
  return params
}

/** Ignores case and matches any of the texts. */
export function matches(texts: (string | null | undefined)[], search: string): boolean {
  const wanted = search.trim().toLowerCase()
  return !wanted || texts.some((text) => text?.toLowerCase().includes(wanted))
}
