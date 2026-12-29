// A pretend Supabase for tests: vi.mock('@supabase/supabase-js', () => import(this file)).
import { vi } from 'vitest'

export const SAM = {
  access_token: 'token-for-sam',
  user: { id: 'sam', email: 'sam@example.com', user_metadata: { full_name: 'Sam Jones' } },
}

type Listener = (event: string, session: typeof SAM | null) => void
const listeners = new Set<Listener>()

export const supabase = {
  session: SAM as typeof SAM | null,
  /** Signs someone in or out, as Supabase would report it */
  become(session: typeof SAM | null) {
    supabase.session = session
    listeners.forEach((listener) => listener(session ? 'SIGNED_IN' : 'SIGNED_OUT', session))
  },
  signInWithPassword: vi.fn(async (): Promise<{ error: { status: number } | null }> => {
    supabase.become(SAM)
    return { error: null }
  }),
  signOut: vi.fn(async (options: { scope: string }): Promise<void> => {
    if (options.scope) supabase.become(null)
  }),
}

export const createClient = () => ({
  auth: {
    getSession: async () => ({ data: { session: supabase.session }, error: null }),
    onAuthStateChange: (listener: Listener) => {
      listeners.add(listener)
      queueMicrotask(() => listener('INITIAL_SESSION', supabase.session))
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } }
    },
    signInWithPassword: supabase.signInWithPassword,
    signOut: supabase.signOut,
  },
})
