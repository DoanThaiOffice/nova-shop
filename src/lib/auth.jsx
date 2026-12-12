import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from './supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (user) => {
    if (!user) return setProfile(null)
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    setProfile(data)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfile(data.session?.user)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      // tránh gọi supabase trực tiếp trong callback (khuyến nghị của Supabase)
      setTimeout(() => loadProfile(s?.user), 0)
      if (event === 'PASSWORD_RECOVERY') window.location.hash = '#/dat-lai-mat-khau'
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const role = profile?.is_active === false ? 'customer' : profile?.role || 'customer'
  const isStaff = role === 'staff' || role === 'admin'
  const isAdmin = role === 'admin'
  const can = (perm) => isAdmin || (role === 'staff' && (profile?.permissions || []).includes(perm))

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    loading,
    isStaff,
    isAdmin,
    can,
    refreshProfile: () => loadProfile(session?.user),
    signOut: () => supabase.auth.signOut(),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
