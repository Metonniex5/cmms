'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, LogOut, Menu, Plus, Search, Settings } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { User } from '@/lib/supabase'
import { ROLE_LABELS, initials } from '@/lib/format'
import { openCommandPalette } from '@/lib/command-events'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { BrandMark, SettingsLink, SidebarNav } from '@/components/navigation/sidebar'
import { ThemeToggle } from '@/components/navigation/theme-toggle'
import { LiveDot } from '@/components/motion/primitives'

function pageMeta(pathname: string): { section: string; title: string } {
  if (pathname === '/dashboard') return { section: 'Command center', title: 'Overview' }
  if (pathname.startsWith('/dashboard/work-orders/new')) return { section: 'Operate', title: 'New work order' }
  if (pathname.startsWith('/dashboard/work-orders/')) return { section: 'Operate', title: 'Work order' }
  if (pathname.startsWith('/dashboard/work-orders')) return { section: 'Operate', title: 'Work orders' }
  if (pathname.startsWith('/dashboard/requests')) return { section: 'Operate', title: 'Work requests' }
  if (pathname.startsWith('/dashboard/pm')) return { section: 'Operate', title: 'Preventive maintenance' }
  if (pathname.startsWith('/dashboard/assets/new')) return { section: 'Assets & parts', title: 'New asset' }
  if (pathname.startsWith('/dashboard/assets/')) return { section: 'Assets & parts', title: 'Asset record' }
  if (pathname.startsWith('/dashboard/assets')) return { section: 'Assets & parts', title: 'Assets' }
  if (pathname.startsWith('/dashboard/inventory')) return { section: 'Assets & parts', title: 'Parts inventory' }
  if (pathname.startsWith('/dashboard/reports')) return { section: 'Analyze', title: 'Reports' }
  if (pathname.startsWith('/dashboard/settings')) return { section: 'Workspace', title: 'Settings' }
  return { section: 'Workspace', title: 'Dashboard' }
}

function ShiftClock() {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  if (!now) return null

  return (
    <span className="hidden items-center gap-2 rounded-full border border-border bg-card/60 px-2.5 py-1 text-[11px] font-medium tabular-nums text-muted-foreground xl:inline-flex">
      <LiveDot tone="success" />
      {format(now, 'EEE · HH:mm')}
    </span>
  )
}

export function Header({ user }: { user: User }) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const meta = pageMeta(pathname)

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border/70 bg-background/75 px-4 backdrop-blur-xl md:px-6">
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

      <Link href="/dashboard" className="md:hidden" aria-label="TaskLoop dashboard">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-display text-sm font-bold text-primary-foreground btn-glow">
          T
        </span>
      </Link>

      <div className="hidden min-w-0 md:block">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{meta.section}</p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={meta.title}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="truncate font-display text-[15px] font-semibold tracking-tight text-foreground"
          >
            {meta.title}
          </motion.p>
        </AnimatePresence>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <ShiftClock />

        <button
          type="button"
          onClick={openCommandPalette}
          className="group hidden h-9 items-center gap-2 rounded-lg border border-border bg-card/60 px-2.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex lg:w-48 lg:justify-between"
          aria-label="Open quick actions"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Quick actions…</span>
          </span>
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground lg:inline">
            ⌘K
          </kbd>
        </button>

        <Button
          variant="outline"
          size="icon"
          className="sm:hidden"
          onClick={openCommandPalette}
          aria-label="Open quick actions"
        >
          <Search className="h-4 w-4" />
        </Button>

        <ThemeToggle />

        <Link
          href="/dashboard/work-orders/new"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground btn-glow transition-all duration-200 hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">New work order</span>
          <span className="sm:hidden">New</span>
        </Link>

        <div className="mx-0.5 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="group flex items-center gap-2 rounded-lg p-1 pr-1.5 outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Account menu"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary font-mono text-[11px] font-semibold text-secondary-foreground ring-1 ring-border"
                aria-hidden="true"
              >
                {initials(user.full_name, user.email)}
              </span>
              <span className="hidden text-left leading-tight lg:block">
                <span className="block max-w-32 truncate text-sm font-medium text-foreground">
                  {user.full_name || user.email}
                </span>
                <span className="block text-[11px] text-muted-foreground">{ROLE_LABELS[user.role]}</span>
              </span>
              <ChevronDown
                className="hidden h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180 lg:block"
                aria-hidden="true"
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-sm font-semibold text-foreground">{user.full_name || 'Team member'}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              <span className="mt-2 inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {ROLE_LABELS[user.role]}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings">
                <Settings className="h-4 w-4" aria-hidden="true" />
                Workspace settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={handleSignOut}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
