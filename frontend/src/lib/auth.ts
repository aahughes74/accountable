// Sign-in through Supabase Auth (A1 to A5). The browser holds only the publishable key.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

let client: SupabaseClient | undefined

// Made when first needed, so that a test of one screen needs no Supabase
const auth = () =>
  (client ??= createClient(
    import.meta.env.SUPABASE_URL as string,
    import.meta.env.SUPABASE_PUBLISHABLE_KEY as string,
  )).auth

/**
 * Who is signed in: undefined while that is being checked, and null for nobody. `onLeave` is
 * called when the person who was signed in no longer is.
 */
export function useSession(onLeave: () => void) {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    let person: string | undefined
    const { data } = auth().onAuthStateChange((_, next) => {
      if (person && next?.user.id !== person) onLeave()
      person = next?.user.id
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [onLeave])
  return session
}

/** Signs in, and returns what to tell the person if that did not work (A2). */
export async function signIn(email: string, password: string) {
  const { error } = await auth().signInWithPassword({ email, password })
  if (!error) return undefined
  return error.status === 400
    ? 'Email or password is incorrect'
    : 'Sign-in could not be reached. Check your internet connection and try again.'
}

/** This browser only (A4) */
export async function signOut() {
  await auth().signOut({ scope: 'local' })
}

/** The token to send with a request. Fails if it has expired and cannot be renewed just now. */
export async function accessToken() {
  if (!client) return undefined
  const { data, error } = await client.auth.getSession()
  if (error) throw error
  return data.session?.access_token
}

/** For a token the backend refused. A newer sign-in is left alone. */
export async function endSession(refused: string) {
  if ((await accessToken()) === refused) await signOut()
}
