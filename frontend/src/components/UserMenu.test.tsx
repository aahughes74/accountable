import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { draw, fail, fakeApi, tidy } from '../crm/app.test-helpers'
import { signOut } from '../lib/auth'
import UserMenu from './UserMenu'

vi.mock('../lib/auth', () => ({ signOut: vi.fn(), accessToken: vi.fn(), endSession: vi.fn() }))

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

afterEach(() => {
  cleanup()
  tidy()
  vi.clearAllMocks()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.choice
  document.documentElement.removeAttribute('style')
})

const sam = { name: 'Sam Lee Jones', email: 'sam@example.com' }
const button = () => screen.getByRole('button', { name: 'User menu' })
const item = (name: string) => screen.getByRole('menuitemradio', { name })
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key })

async function open(person: object = sam) {
  fakeApi({ 'GET /me': person })
  draw(<UserMenu />)
  await waitFor(() => expect(button().textContent).not.toBe(''))
  button().focus()
  press('Enter')
  await screen.findByRole('menu')
}

test.each([
  [sam, 'SJ'],
  [{ name: 'cher', email: 'cher@example.com' }, 'C'],
  [{ name: 'alex@example.com', email: 'alex@example.com' }, 'A'],
])('the initials of %o are %s', async (person, expected) => {
  fakeApi({ 'GET /me': person })
  draw(<UserMenu />)

  await waitFor(() => expect(button().textContent).toBe(expected))
})

test('the menu shows the name, email and theme, with the current one marked', async () => {
  await open()

  expect(screen.getByText('Sam Lee Jones')).toBeTruthy()
  expect(screen.getByText('sam@example.com')).toBeTruthy()
  expect(item('Light').getAttribute('aria-checked')).toBe('true')
  expect(item('Dark').getAttribute('aria-checked')).toBe('false')
  expect(item('System').getAttribute('aria-checked')).toBe('false')
})

test.each([
  ['Dark', 'dark'],
  ['System', 'dark'],
  ['Light', undefined],
])('choosing %s by keyboard sets the theme', async (label, theme) => {
  await open()

  item(label).focus()
  press('Enter')

  expect(document.documentElement.dataset.theme).toBe(theme)
  expect(document.documentElement.dataset.choice).toBe(label.toLowerCase())
})

test('the arrow keys move and Escape closes', async () => {
  await open()
  await waitFor(() => expect(document.activeElement).toBe(item('Light')))

  press('ArrowDown')
  await waitFor(() => expect(document.activeElement).toBe(item('Dark')))
  press('Escape')

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  expect(document.activeElement).toBe(button())
})

test('Sign out signs out', async () => {
  await open()

  screen.getByRole('menuitem', { name: 'Sign out' }).focus()
  press('Enter')

  expect(signOut).toHaveBeenCalled()
})

test('signing out is still there when the name cannot be loaded', async () => {
  const api = fakeApi({ 'GET /me': fail(500) })
  draw(<UserMenu />)
  await waitFor(() => expect(api.calls).toHaveLength(1))

  button().focus()
  press('Enter')

  expect(await screen.findByRole('menuitem', { name: 'Sign out' })).toBeTruthy()
})
