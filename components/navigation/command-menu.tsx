'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import {
  BarChart3,
  CalendarClock,
  ClipboardList,
  Command,
  Factory,
  Inbox,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Plus,
  Settings,
  Sun,
} from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { OPEN_COMMAND_EVENT, requestNewWorkRequest } from '@/lib/command-events'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'

const pages = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Work orders', href: '/dashboard/work-orders', icon: ClipboardList },
  { label: 'Work requests', href: '/dashboard/requests', icon: Inbox },
  { label: 'Preventive maintenance', href: '/dashboard/pm', icon: CalendarClock },
  { label: 'Assets', href: '/dashboard/assets', icon: Factory },
  { label: 'Parts inventory', href: '/dashboard/inventory', icon: Package },
  { label: 'Reports', href: '/dashboard/reports', icon: BarChart3 },
  { label: 'Settings', href: '/dashboard/settings', icon: Settings },
]

export function CommandMenu() {
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    const onOpenEvent = () => setOpen(true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener(OPEN_COMMAND_EVENT, onOpenEvent)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(OPEN_COMMAND_EVENT, onOpenEvent)
    }
  }, [])

  const go = (href: string) => {
    setOpen(false)
    router.push(href)
  }

  const reportProblem = () => {
    setOpen(false)
    requestNewWorkRequest()
  }

  const toggleTheme = () => {
    setOpen(false)
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }

  const signOut = async () => {
    setOpen(false)
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Quick actions"
      description="Jump to a page or run an action"
      className="border-border/80 bg-popover/95 backdrop-blur-xl card-surface sm:max-w-lg"
    >
      <CommandInput placeholder="Search pages and actions…" />
      <CommandList className="max-h-[min(420px,60vh)]">
        <CommandEmpty>No matches. Try “work orders” or “theme”.</CommandEmpty>
        <CommandGroup heading="Jump to">
          {pages.map((page) => {
            const Icon = page.icon
            return (
              <CommandItem key={page.href} value={page.label} onSelect={() => go(page.href)}>
                <Icon className="text-muted-foreground" aria-hidden="true" />
                {page.label}
              </CommandItem>
            )
          })}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Actions">
          <CommandItem value="new work order create" onSelect={() => go('/dashboard/work-orders/new')}>
            <Plus className="text-muted-foreground" aria-hidden="true" />
            New work order
          </CommandItem>
          <CommandItem value="report a problem request issue" onSelect={reportProblem}>
            <Inbox className="text-muted-foreground" aria-hidden="true" />
            Report a problem
          </CommandItem>
          <CommandItem value="toggle theme light dark appearance" onSelect={toggleTheme}>
            {resolvedTheme === 'dark' ? (
              <Sun className="text-muted-foreground" aria-hidden="true" />
            ) : (
              <Moon className="text-muted-foreground" aria-hidden="true" />
            )}
            Switch to {resolvedTheme === 'dark' ? 'light' : 'dark'} mode
          </CommandItem>
          <CommandItem
            value="sign out log out"
            onSelect={async () => {
              try {
                await signOut()
              } catch {
                toast.error('Could not sign out')
              }
            }}
          >
            <LogOut className="text-muted-foreground" aria-hidden="true" />
            Sign out
          </CommandItem>
        </CommandGroup>
      </CommandList>
      <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Command className="h-3 w-3" aria-hidden="true" />
          Quick actions
        </span>
        <span className="flex items-center gap-3">
          <span>↑↓ to navigate</span>
          <span>↵ to open</span>
          <span>esc to close</span>
        </span>
      </div>
    </CommandDialog>
  )
}
