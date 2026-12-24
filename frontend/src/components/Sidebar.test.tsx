import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import Sidebar from './Sidebar'

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.theme
  document.documentElement.removeAttribute('style')
  vi.unstubAllGlobals()
})

test('the toggle names the mode it switches to, and switches', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  render(
    <MemoryRouter>
      <Sidebar />
    </MemoryRouter>,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
  expect(document.documentElement.dataset.theme).toBe('dark')

  fireEvent.click(screen.getByRole('button', { name: 'Light mode' }))
  expect(document.documentElement.dataset.theme).toBeUndefined()
})
