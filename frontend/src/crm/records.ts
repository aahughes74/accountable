// Reading and saving records. A change can affect other records, so everything is read again after one.
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { request, send } from '../api'
import type { Contact, Organization, TimelineEntry } from './types'

export type Kind = 'organizations' | 'contacts' | 'deals'

export const useOrganizations = () =>
  useQuery({
    queryKey: ['organizations'],
    queryFn: () => request<Organization[]>('/organizations'),
  })

export const useContacts = () =>
  useQuery({ queryKey: ['contacts'], queryFn: () => request<Contact[]>('/contacts') })

export const useRecord = <T>(kind: Kind, id: number) =>
  useQuery({ queryKey: [kind, id], queryFn: () => request<T>(`/${kind}/${id}`) })

export const useTimeline = (kind: 'contacts' | 'deals', id: number) =>
  useQuery({
    queryKey: [kind, id, 'timeline'],
    queryFn: () => request<TimelineEntry[]>(`/${kind}/${id}/timeline`),
  })

/** Adds a record when there is no id, and changes it when there is. */
export async function save<T>(
  client: QueryClient,
  path: string,
  id: number | undefined,
  body: object,
) {
  const saved = await (id === undefined
    ? send<T>('POST', path, body)
    : send<T>('PATCH', `${path}/${id}`, body))
  await client.invalidateQueries()
  return saved
}

export function useRemove() {
  const client = useQueryClient()
  return async (path: Kind | 'activities', id: number) => {
    await send('DELETE', `/${path}/${id}`)
    // The deleted record's own page may still be open. Asking for it again would fail.
    const gone = (key: readonly unknown[]) => key[0] === path && key[1] === id
    await client.invalidateQueries({ predicate: (query) => !gone(query.queryKey) })
    setTimeout(() => client.removeQueries({ predicate: (query) => gone(query.queryKey) }))
  }
}

/** The fields whose values differ, which is all that an edit sends. */
export function changed<T extends object>(before: T, after: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(after).filter(([field, value]) => value !== before[field as keyof T]),
  ) as Partial<T>
}
