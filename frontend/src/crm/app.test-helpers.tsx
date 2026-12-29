/* Draws the app, or part of it, against a pretend backend. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { toast } from 'sonner'
import { vi } from 'vitest'
import App from '../App'
import type { Activity, Organization, StageChange } from './types'

vi.mock('@supabase/supabase-js', () => import('../lib/supabase.test-helpers'))

type Body = Record<string, unknown> | undefined
/** What a route answers with: JSON, or a function for anything that depends on the request */
type Reply = object | ((body: Body) => unknown) | null

export const fail = (status: number, errors?: Record<string, string>) => (): Response =>
  Response.json(errors ? { errors } : {}, { status })

function answer(reply: Reply | undefined, body: Body) {
  if (reply === undefined) return fail(404)()
  const value = typeof reply === 'function' ? (reply as (body: Body) => unknown)(body) : reply
  if (value instanceof Response || value instanceof Promise) return value
  return value === null ? new Response(null, { status: 204 }) : Response.json(value)
}

/** Routes are keyed "GET /contacts". A test can change them while it runs. */
export function fakeApi(routes: Record<string, Reply>) {
  const calls: { route: string; body: Body }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const route = `${init?.method ?? 'GET'} ${url.replace(/^\/api/, '')}`
      const body = init?.body ? (JSON.parse(init.body as string) as Body) : undefined
      calls.push({ route, body })
      return answer(routes[route], body)
    }),
  )
  const bodies = (route: string) => calls.filter((c) => c.route === route).map((c) => c.body)
  return { routes, calls, bodies }
}

// jsdom has none of these: the pickers use two of them, and the theme the third
export function stubLayout() {
  if (!window.matchMedia) {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  }
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  Element.prototype.scrollIntoView = () => {}
}

export function tidy() {
  toast.dismiss()
  cleanup()
  vi.unstubAllGlobals()
}

function Address() {
  const { pathname, search } = useLocation()
  return <output aria-label="Address">{pathname + search}</output>
}

export const address = () => screen.getByLabelText('Address').textContent

export function draw(content: ReactNode, at = '/') {
  stubLayout()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]} useTransitions={false}>
        {content}
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

export const openApp = (at: string) => draw(<App />, at)

export const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

export const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }))

export const valueOf = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value

/** Opens a searchable picker and chooses one of its entries */
export function pick(label: string, option: string | RegExp) {
  fireEvent.click(screen.getByRole('combobox', { name: label }))
  fireEvent.click(screen.getByRole('option', { name: option }))
}

const people = { created_by: 'Sam Jones', updated_by: 'Sam Jones' }
const stamps = { created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...people }

export const organization = (changes: Partial<Organization> & { id: number }): Organization => ({
  name: `Organization ${changes.id}`,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
  ...stamps,
  ...changes,
})

const entry = {
  at: '2026-02-10T12:00:00Z',
  contact_id: null,
  contact_name: null,
  deal_id: null,
  deal_name: null,
}

export const activity = (changes: Partial<Activity> & { id: number }): Activity => ({
  ...entry,
  kind: 'activity',
  type: 'note',
  description: `Activity ${changes.id}`,
  follow_up_date: null,
  done: false,
  ...people,
  ...changes,
})

export const stageChange = (changes: Partial<StageChange> & { id: number }): StageChange => ({
  ...entry,
  kind: 'stage_change',
  from_stage: 'new',
  to_stage: 'qualified',
  changed_by: 'Sam Jones',
  ...changes,
})
