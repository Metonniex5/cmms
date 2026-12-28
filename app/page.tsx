'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'

export default function Home() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    // Check session immediately without waiting for full profile
    const checkSession = async () => {
      try {
        // Try to use service worker or read from localStorage if available
        const hasSession = typeof window !== 'undefined' && 
          (!!localStorage.getItem('supabase.auth.token') || 
           document.cookie.includes('sb-'))
        
        // If we have a session but no user yet, give auth context a moment
        if (hasSession && !user && loading) {
          return // Still loading, wait for useAuth
        }

        // If auth is done loading, redirect
        if (!loading) {
          router.push(user ? '/dashboard' : '/login')
        }
      } catch (error) {
        console.log('[v0] Session check error:', error)
        // Fallback to login if anything fails
        if (!loading) {
          router.push('/login')
        }
      }
    }

    checkSession()
  }, [user, loading, router])

  return (
    <div className="flex items-center justify-center h-screen bg-background">
      <div className="text-center">
        <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-muted-foreground text-sm">Loading TaskLoop...</p>
      </div>
    </div>
  )
}
