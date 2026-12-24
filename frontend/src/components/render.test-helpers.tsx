// Shared set-up for component tests: the providers a screen needs, and what jsdom leaves out.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { vi } from 'vitest'
import { FormsContext, type Forms } from '../crm/forms'

/** jsdom has none of these, which cmdk, Recharts and Sonner ask for. */
export function stubBrowser() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  Element.prototype.scrollIntoView = () => {}
}

export const fakeForms = () => ({
  organization: vi.fn<Forms['organization']>(),
  contact: vi.fn<Forms['contact']>(),
  addDeal: vi.fn<Forms['addDeal']>(),
  editDeal: vi.fn<Forms['editDeal']>(),
  logActivity: vi.fn<Forms['logActivity']>(),
  editActivity: vi.fn<Forms['editActivity']>(),
  deleteActivity: vi.fn<Forms['deleteActivity']>(),
  deleteRecord: vi.fn<Forms['deleteRecord']>(),
})

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function Address() {
  return <output data-testid="address">{useLocation().pathname}</output>
}

export function renderScreen(screen: ReactElement) {
  const forms = fakeForms()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter useTransitions={false}>
        <FormsContext.Provider value={forms}>
          {screen}
          <Address />
          <Toaster />
        </FormsContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...view, forms, client }
}

/** Lets timers that dnd-kit and Radix set up run. */
export const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 20)))
