import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fail, fakeApi, openApp, press, tidy, type } from './crm/app.test-helpers'
import { supabase, SAM } from './lib/supabase.test-helpers'

beforeEach(() => {
  supabase.session = SAM
})

afterEach(() => {
  cleanup()
  tidy()
  vi.clearAllMocks()
})

const acme = () => ({
  'GET /organizations': [
    { id: 1, name: 'Acme', contact_count: 0, open_deal_count: 0, open_value: 0 },
  ],
})

const signInButton = () => screen.findByRole('button', { name: 'Sign in' })

async function signInWith(email: string, password: string) {
  await signInButton()
  type('Email', email)
  type('Password', password)
  press('Sign in')
}

test('the dashboard says when its figures cannot be loaded', async () => {
  fakeApi({ 'GET /dashboard': fail(500) })

  openApp('/')

  expect(await screen.findByText(/The dashboard could not be loaded/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  expect(fetch).toHaveBeenCalledWith('/api/dashboard', {
    headers: { Authorization: 'Bearer token-for-sam' },
  })
})

test('signed out, any address shows the sign-in screen, then that page', async () => {
  supabase.session = null
  const api = fakeApi(acme())
  openApp('/organizations')

  expect(await signInButton()).toBeTruthy()
  expect(screen.queryByRole('navigation')).toBeNull()
  expect(api.calls).toEqual([])
  await signInWith('sam@example.com', 'secret')

  expect(await screen.findByRole('link', { name: 'Acme' })).toBeTruthy()
  expect(supabase.signInWithPassword).toHaveBeenCalledWith({
    email: 'sam@example.com',
    password: 'secret',
  })
})

test.each([
  [400, 'Email or password is incorrect'],
  [0, 'Sign-in could not be reached. Check your internet connection and try again.'],
])('a sign-in refused with status %i says why and keeps the email', async (status, message) => {
  supabase.session = null
  supabase.signInWithPassword.mockResolvedValueOnce({ error: { status } })
  openApp('/')

  await signInWith('sam@example.com', 'wrong')

  expect((await screen.findByRole('alert')).textContent).toBe(message)
  expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('sam@example.com')
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
})

test('the button says so while signing in', async () => {
  supabase.session = null
  supabase.signInWithPassword.mockReturnValueOnce(new Promise(() => {}))
  openApp('/')

  await signInWith('sam@example.com', 'secret')

  const button = await screen.findByRole<HTMLButtonElement>('button', { name: 'Signing in...' })
  expect(button.disabled).toBe(true)
})

test('an empty form asks for both, without asking Supabase', async () => {
  supabase.session = null
  openApp('/')

  fireEvent.click(await signInButton())

  expect(await screen.findByText('Enter your email')).toBeTruthy()
  expect(screen.getByText('Enter your password')).toBeTruthy()
  expect(supabase.signInWithPassword).not.toHaveBeenCalled()
})

test('signing out forgets everything that was loaded', async () => {
  const api = fakeApi(acme())
  const client = openApp('/organizations')
  await screen.findByRole('link', { name: 'Acme' })

  act(() => supabase.become(null))

  expect(await signInButton()).toBeTruthy()
  expect(screen.queryByText('Acme')).toBeNull()
  expect(client.getQueryCache().getAll()).toEqual([])

  api.routes['GET /organizations'] = []
  act(() => supabase.become(SAM))
  expect(await screen.findByText(/No organizations yet/)).toBeTruthy()
})

test('another person signing in does not see what the last one loaded', async () => {
  const api = fakeApi(acme())
  openApp('/organizations')
  await screen.findByRole('link', { name: 'Acme' })

  api.routes['GET /organizations'] = []
  act(() => supabase.become({ ...SAM, user: { ...SAM.user, id: 'alex' } }))

  const main = within(await screen.findByRole('main'))
  await waitFor(() => expect(main.queryByText('Acme')).toBeNull())
  expect(await main.findByText(/No organizations yet/)).toBeTruthy()
})

test('a request the backend refuses ends the sign-in', async () => {
  fakeApi({ 'GET /organizations': fail(401) })
  openApp('/organizations')

  expect(await signInButton()).toBeTruthy()
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: 'local' })
})
