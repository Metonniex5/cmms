'use client'

import { useState, useEffect, useContext, createContext, ReactNode } from 'react'
import { supabase } from './supabase'
import type { User } from './supabase'

interface AuthContextType {
  user: User | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [profileCache, setProfileCache] = useState<{ [key: string]: User }>({})

  useEffect(() => {
    // Get initial session - set loading false immediately if no session
    const checkAuth = async () => {
      try {
        // Set a timeout to prevent hanging on production
        const authPromise = supabase.auth.getUser()
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Auth timeout')), 5000)
        )

        const { data: { user: authUser } } = await Promise.race([
          authPromise,
          timeoutPromise
        ]) as any

        if (authUser) {
          // Check cache first
          if (profileCache[authUser.id]) {
            setUser({ ...profileCache[authUser.id], organization_id: profileCache[authUser.id].org_id })
            setLoading(false)
            return
          }

          // Fetch profile with timeout
          const profilePromise = supabase
            .from('users')
            .select('*')
            .eq('id', authUser.id)
            .single()

          const profileTimeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Profile fetch timeout')), 4000)
          )

          const { data: profile, error } = await Promise.race([
            profilePromise,
            profileTimeoutPromise
          ]) as any
          
          if (error) {
            console.error('[v0] Profile fetch error:', error)
            // Fall back to minimal user object
            const minimalUser = { id: authUser.id, email: authUser.email } as User
            setUser(minimalUser)
          } else if (profile) {
            // Cache the profile
            setProfileCache(prev => ({ ...prev, [authUser.id]: profile }))
            const userWithAlias = { ...profile, organization_id: profile.org_id }
            setUser(userWithAlias)
          }
        } else {
          setUser(null)
        }
      } catch (error) {
        console.error('[v0] Auth check error:', error)
        // On timeout or error, just set loading to false so UI doesn't hang
        setUser(null)
      } finally {
        setLoading(false)
      }
    }

    checkAuth()

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        try {
          // Check cache first
          if (profileCache[session.user.id]) {
            const cached = profileCache[session.user.id]
            setUser({ ...cached, organization_id: cached.org_id })
            return
          }

          const { data: profile, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', session.user.id)
            .single()
          
          if (error) {
            console.error('[v0] Profile fetch error on auth change:', error)
            // Immediately set minimal user, profile will load in background
            setUser({ id: session.user.id, email: session.user.email } as User)
          } else if (profile) {
            // Cache the profile
            setProfileCache(prev => ({ ...prev, [session.user.id]: profile }))
            const userWithAlias = { ...profile, organization_id: profile.org_id }
            setUser(userWithAlias)
          }
        } catch (error) {
          console.error('[v0] Error fetching profile on auth change:', error)
          // Set minimal user on error
          setUser({ id: session.user.id, email: session.user.email } as User)
        }
      } else {
        setUser(null)
      }
    })

    return () => subscription?.unsubscribe()
  }, [profileCache])

  const signOut = async () => {
    await supabase.auth.signOut()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (undefined === context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
