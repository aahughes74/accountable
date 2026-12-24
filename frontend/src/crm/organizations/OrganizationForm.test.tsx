import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import OrganizationForm from './OrganizationForm'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('industry suggests the industries already used, once each', async () => {
  const organizations = ['Retail', 'Energy', null, 'Retail'].map((industry, id) => ({
    id,
    industry,
  }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(organizations)))

  render(
    <QueryClientProvider client={new QueryClient()}>
      <OrganizationForm onClose={() => {}} />
    </QueryClientProvider>,
  )

  const list = screen.getByLabelText<HTMLInputElement>('Industry').getAttribute('list')!
  await waitFor(() =>
    expect(
      [...document.querySelectorAll<HTMLOptionElement>(`#${list} option`)].map((o) => o.value),
    ).toEqual(['Energy', 'Retail']),
  )
})
