'use client'

import { useAuth } from '@/lib/auth-context'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Sidebar } from '@/components/navigation/sidebar'
import { Header } from '@/components/navigation/header'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    // Only redirect if we're done loading and no user
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  // Show shell immediately if we have minimal user data (ID and email)
  // Full profile will load in background
  const canShowUI = user || (typeof window !== 'undefined' && 
    (!!localStorage.getItem('supabase.auth.token') || 
     document.cookie.includes('sb-')))

  if (!loading && !user) {
    return null // Redirecting to login
  }

  // If auth is still loading but we might have a session, show shell with skeleton
  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {user && <Header user={user} />}
        <main className="flex-1 overflow-auto">
          {loading && !user ? (
            <div className="flex items-center justify-center h-screen">
              <div className="text-center">
                <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-muted-foreground text-sm">Verifying access...</p>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  )
}
