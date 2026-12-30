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

// The profile (and with it org_id) is loaded through a server route that
// verifies the access token, so a missing profile row can be repaired instead
// of leaving the user without an org.
async function loadProfile(accessToken: string): Promise<User | null> {
  const response = await fetch('/api/auth/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })

  if (!response.ok) {
    console.error('[v0] Profile request failed with status', response.status)
    return null
  }

  const { profile } = await response.json()
  if (!profile) return null

  return { ...profile, organization_id: profile.org_id }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    const checkAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const profile = session?.access_token ? await loadProfile(session.access_token) : null
        if (active) setUser(profile)
      } catch (error) {
        console.error('[v0] Auth check error:', error)
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    }

    checkAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!session?.access_token) {
        setUser(null)
        return
      }

      try {
        const profile = await loadProfile(session.access_token)
        if (active) setUser(profile)
      } catch (error) {
        console.error('[v0] Profile load error on auth change:', error)
      }
    })

    return () => {
      active = false
      subscription?.unsubscribe()
    }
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
