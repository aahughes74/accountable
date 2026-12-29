import { afterEach, expect, test, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { accessToken, endSession, useSession } from './auth'
import { supabase, SAM } from './supabase.test-helpers'

vi.mock('@supabase/supabase-js', () => import('./supabase.test-helpers'))

afterEach(() => vi.clearAllMocks())

test('there is no token before anyone has asked who is signed in', async () => {
  expect(await accessToken()).toBeUndefined()
})

test('a refused token signs out, unless a newer one has taken its place', async () => {
  const { result } = renderHook(() => useSession(() => {}))
  await waitFor(() => expect(result.current).toBeTruthy())

  await endSession('an-older-token')
  expect(supabase.signOut).not.toHaveBeenCalled()

  await endSession(SAM.access_token)
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: 'local' })
})
