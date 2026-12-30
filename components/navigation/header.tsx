'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LogOut, Menu, Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { User } from '@/lib/supabase'
import { ROLE_LABELS, initials } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { BrandMark, SettingsLink, SidebarNav } from '@/components/navigation/sidebar'

export function Header({ user }: { user: User }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-card/90 px-4 backdrop-blur md:px-8">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" size="icon" className="md:hidden" aria-label="Open navigation">
            <Menu className="h-4 w-4" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-16 items-center border-b border-sidebar-border px-5">
            <BrandMark />
          </div>
          <SidebarNav onNavigate={() => setOpen(false)} />
          <div className="border-t border-sidebar-border p-3">
            <SettingsLink onNavigate={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <p className="hidden text-sm text-muted-foreground md:block">
        <span className="font-medium text-foreground">{user.full_name || user.email}</span>
        <span className="mx-2 text-border">/</span>
        {ROLE_LABELS[user.role]}
      </p>

      <div className="ml-auto flex items-center gap-2">
        <Link
          href="/dashboard/work-orders/new"
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">New work order</span>
          <span className="sm:hidden">New</span>
        </Link>

        <div className="mx-1 h-6 w-px bg-border" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar text-[11px] font-semibold text-sidebar-foreground"
            aria-hidden="true"
          >
            {initials(user.full_name, user.email)}
          </span>
          <div className="hidden leading-tight lg:block">
            <p className="max-w-36 truncate text-sm font-medium text-foreground">{user.full_name || user.email}</p>
            <p className="text-xs text-muted-foreground">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>

        <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label="Sign out" title="Sign out">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  )
}
