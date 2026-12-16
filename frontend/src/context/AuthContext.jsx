import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { importGuestRecipes } from '../lib/data'
import { takeGuestRecipes } from '../hooks/useGuestRecipes'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [imported, setImported] = useState(0)
  const [importVersion, setImportVersion] = useState(0)

  const loadProfile = useCallback(async (userId) => {
    if (!userId) { setProfile(null); return }
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    setProfile(data)
  }, [])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      loadProfile(data.session?.user.id).finally(() => setLoading(false))
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        // Defer: Supabase recommends not awaiting other calls inside this callback.
        setTimeout(async () => {
          await loadProfile(next?.user.id)
          const guest = takeGuestRecipes()
          if (guest.length && next?.user) {
            try { await importGuestRecipes(next.user.id, guest); setImported(guest.length); setImportVersion(v => v + 1) }
            catch (e) { console.error('Could not import guest recipes', e) }
          }
        }, 0)
      }
      if (event === 'SIGNED_OUT') setProfile(null)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    profile,
    loading,
    imported,
    importVersion,
    clearImported: () => setImported(0),
    refreshProfile: () => loadProfile(session?.user.id),
    setProfile,
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    async signUp({ email, password, username, displayName, cookingLevel }) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username, display_name: displayName, cooking_level: cookingLevel },
          emailRedirectTo: `${window.location.origin}/`,
        },
      })
      if (error) throw error
      return { needsConfirmation: !data.session }
    },
    async signOut() {
      await supabase.auth.signOut()
    },
  }), [session, profile, loading, imported, importVersion, loadProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
