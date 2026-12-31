'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { loginHref } from '@/lib/redirect'
import { LiveSyncProvider } from '@/lib/live'
import { Sidebar } from '@/components/navigation/sidebar'
import { Header } from '@/components/navigation/header'
import { CommandMenu } from '@/components/navigation/command-menu'
import { KeyboardShortcuts } from '@/components/navigation/keyboard-shortcuts'
import { SyncBanner } from '@/components/live/sync-status'
import { PageTransition } from '@/components/motion/primitives'
import { BootScreen } from '@/components/shared/boot-screen'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      // Keep the scanned or bookmarked destination so sign-in returns to it.
      router.replace(loginHref(`${window.location.pathname}${window.location.search}`))
    }
  }, [user, loading, router])

  if (loading) {
    return <BootScreen label="Loading your workspace…" />
  }

  if (!user) {
    return null
  }

  return (
    <LiveSyncProvider>
      <div className="relative flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div className="relative flex min-w-0 flex-1 flex-col">
          <Header user={user} />
          <SyncBanner />
          <main className="scrollbar-slim relative flex-1 overflow-y-auto">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-80 overflow-hidden" aria-hidden="true">
              <div className="absolute inset-0 bg-grid-fade opacity-60" />
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
              <div className="absolute top-0 h-px w-1/3 animate-beam bg-gradient-to-r from-transparent via-primary to-transparent" />
            </div>
            <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 md:px-8 md:py-8">
              <PageTransition>{children}</PageTransition>
            </div>
          </main>
        </div>
        <CommandMenu />
        <KeyboardShortcuts />
      </div>
    </LiveSyncProvider>
  )
}
