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

  useEffect(() => {
    // Get initial session
    const checkAuth = async () => {
      try {
        const { data: { user: authUser } } = await supabase.auth.getUser()
        if (authUser) {
        const { data: profile, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', authUser.id)
          .single()
        
        if (error) {
          console.error('[v0] Profile fetch error:', error)
          setUser(null)
        } else if (profile) {
          // Add organization_id alias for backwards compatibility
          const userWithAlias = { ...profile, organization_id: profile.org_id }
          setUser(userWithAlias)
          }
        } else {
          setUser(null)
        }
      } catch (error) {
        console.error('[v0] Auth check error:', error)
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
          const { data: profile, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', session.user.id)
            .single()
          
          if (error) {
            console.error('[v0] Profile fetch error on auth change:', error)
            // If we can't fetch the profile but user is authenticated, still allow access
            // This handles edge cases where profile might be delayed
            setUser({ id: session.user.id, email: session.user.email } as User)
          } else if (profile) {
            // Add organization_id alias for backwards compatibility
            const userWithAlias = { ...profile, organization_id: profile.org_id }
            setUser(userWithAlias)
          }
        } catch (error) {
          console.error('[v0] Error fetching profile on auth change:', error)
        }
      } else {
        setUser(null)
      }
    })

    return () => subscription?.unsubscribe()
  }, [])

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
