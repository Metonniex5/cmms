'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Keyboard } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { OPEN_SHORTCUTS_EVENT } from '@/lib/command-events'

const NAV_KEYS: Record<string, { href: string; label: string }> = {
  o: { href: '/dashboard', label: 'Overview' },
  w: { href: '/dashboard/work-orders', label: 'Work orders' },
  r: { href: '/dashboard/requests', label: 'Work requests' },
  p: { href: '/dashboard/pm', label: 'Preventive maintenance' },
  a: { href: '/dashboard/assets', label: 'Assets' },
  i: { href: '/dashboard/inventory', label: 'Parts inventory' },
  b: { href: '/dashboard/reports', label: 'Reports' },
  s: { href: '/dashboard/settings', label: 'Settings' },
}

const GUIDE: { title: string; items: { keys: string[]; label: string }[] }[] = [
  {
    title: 'Go anywhere',
    items: Object.entries(NAV_KEYS).map(([key, entry]) => ({
      keys: ['G', key.toUpperCase()],
      label: entry.label,
    })),
  },
  {
    title: 'Actions',
    items: [
      { keys: ['⌘', 'K'], label: 'Open quick actions' },
      { keys: ['N'], label: 'New work order' },
      { keys: ['?'], label: 'Show this guide' },
      { keys: ['Esc'], label: 'Close dialogs and menus' },
    ],
  },
]

export function KeyboardShortcuts() {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let navPrefix = false
    let navTimer: ReturnType<typeof setTimeout> | null = null

    const resetPrefix = () => {
      navPrefix = false
      if (navTimer) {
        clearTimeout(navTimer)
        navTimer = null
      }
    }

    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null
      if (!el) return false
      return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (isTypingTarget(event.target)) return
      // Never hijack keys while any dialog, sheet, or menu is open.
      if (document.querySelector('[role="dialog"][data-state="open"], [role="menu"][data-state="open"]')) {
        resetPrefix()
        return
      }

      const key = event.key.toLowerCase()

      if (navPrefix) {
        resetPrefix()
        const destination = NAV_KEYS[key]
        if (destination) {
          event.preventDefault()
          router.push(destination.href)
        }
        return
      }

      if (key === 'g') {
        navPrefix = true
        navTimer = setTimeout(() => {
          navPrefix = false
        }, 1200)
        return
      }
      if (key === '?') {
        event.preventDefault()
        setOpen(true)
        return
      }
      if (key === 'n') {
        event.preventDefault()
        router.push('/dashboard/work-orders/new')
      }
    }

    const onOpenEvent = () => setOpen(true)

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener(OPEN_SHORTCUTS_EVENT, onOpenEvent)
    return () => {
      resetPrefix()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(OPEN_SHORTCUTS_EVENT, onOpenEvent)
    }
  }, [router])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="card-surface max-h-[85vh] gap-0 overflow-y-auto border-border/80 bg-popover/95 p-0 backdrop-blur-xl sm:max-w-2xl">
        <DialogHeader className="border-b border-border px-5 py-4 text-left">
          <DialogTitle className="flex items-center gap-2 font-display text-base font-semibold tracking-tight">
            <Keyboard className="h-4 w-4 text-primary" aria-hidden="true" />
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Press G, then a letter, to jump straight to a page. On Windows or Linux, use Ctrl instead of ⌘.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 p-5 sm:grid-cols-2">
          {GUIDE.map((group) => (
            <section key={group.title}>
              <h2 className="pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {group.title}
              </h2>
              <ul className="divide-y divide-border/70">
                {group.items.map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-sm text-foreground">{item.label}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.map((key, index) => (
                        <span key={`${item.label}-${key}-${index}`} className="flex items-center gap-1">
                          {index > 0 && <span className="text-[10px] text-muted-foreground/60">then</span>}
                          <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground">
                            {key}
                          </kbd>
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
