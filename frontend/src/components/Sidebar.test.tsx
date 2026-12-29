import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test } from 'vitest'
import Sidebar from './Sidebar'

afterEach(cleanup)

test('the sidebar holds the five sections, marks the current one, and has no buttons', () => {
  render(
    <MemoryRouter initialEntries={['/deals']}>
      <Sidebar />
    </MemoryRouter>,
  )

  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Dashboard',
    'Organizations',
    'Contacts',
    'Deals',
    'Pipeline',
  ])
  expect(screen.getByRole('link', { name: 'Deals' }).getAttribute('aria-current')).toBe('page')
  expect(screen.queryByRole('button')).toBeNull()
})
