import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { getSupabase } from '../lib/supabase'

/**
 * Tracks the active Supabase Auth session for Tarseen.
 * Fails soft (returns null session) when Supabase env vars are not set.
 */
export function useSupabaseSession(): {
  session: Session | null
  isPending: boolean
} {
  const [session, setSession] = useState<Session | null>(null)
  const [isPending, setIsPending] = useState(true)

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined

    try {
      const supabase = getSupabase()
      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (!active) return
          setSession(data.session ?? null)
          setIsPending(false)
        })
        .catch(() => {
          if (!active) return
          setSession(null)
          setIsPending(false)
        })

      const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (!active) return
        setSession(nextSession ?? null)
        setIsPending(false)
      })
      unsubscribe = () => listener.subscription.unsubscribe()
    } catch {
      setSession(null)
      setIsPending(false)
    }

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return { session, isPending }
}
