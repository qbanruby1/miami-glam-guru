import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type AuthValue = {
  ready: boolean
  session: Session | null
  preview: boolean
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const preview = import.meta.env.DEV
    ? new URLSearchParams(window.location.search).get('preview') === '1'
    : false

  useEffect(() => {
    let live = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!live) return
      setSession(data.session)
      setReady(true)
      if (data.session && navigator.onLine) {
        const user = await supabase.auth.getUser()
        if (!live) return
        if (user.error) {
          await supabase.auth.signOut()
          setSession(null)
        }
      }
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setReady(true)
    })
    return () => {
      live = false
      data.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo(() => ({ ready, session, preview }), [ready, session, preview])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('Auth is unavailable.')
  return value
}
