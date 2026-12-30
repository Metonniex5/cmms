'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart3,
  CalendarClock,
  ClipboardList,
  Factory,
  Inbox,
  LayoutDashboard,
  Package,
  Settings,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

type NavItem = { label: string; href: string; icon: LucideIcon; exact?: boolean }

const sections: { label: string; items: NavItem[] }[] = [
  {
    label: 'Operate',
    items: [
      { label: 'Overview', href: '/dashboard', icon: LayoutDashboard, exact: true },
      { label: 'Work orders', href: '/dashboard/work-orders', icon: ClipboardList },
      { label: 'Requests', href: '/dashboard/requests', icon: Inbox },
      { label: 'Preventive', href: '/dashboard/pm', icon: CalendarClock },
    ],
  },
  {
    label: 'Assets & parts',
    items: [
      { label: 'Assets', href: '/dashboard/assets', icon: Factory },
      { label: 'Parts inventory', href: '/dashboard/inventory', icon: Package },
    ],
  },
  {
    label: 'Analyze',
    items: [{ label: 'Reports', href: '/dashboard/reports', icon: BarChart3 }],
  },
]

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href
  return pathname === item.href || pathname.startsWith(`${item.href}/`)
}

export function BrandMark({ onDark = true }: { onDark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-accent-foreground shadow-sm">
        <Wrench className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
      </span>
      <span className="leading-none">
        <span
          className={cn(
            'block font-display text-[17px] font-bold tracking-tight',
            onDark ? 'text-sidebar-foreground' : 'text-foreground',
          )}
        >
          TaskLoop
        </span>
        <span
          className={cn(
            'mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.16em]',
            onDark ? 'text-sidebar-foreground/50' : 'text-muted-foreground',
          )}
        >
          Maintenance OS
        </span>
      </span>
    </div>
  )
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()

  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main">
      {sections.map((section) => (
        <div key={section.label}>
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/40">
            {section.label}
          </p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item)
              const Icon = item.icon
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                        : 'text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                    )}
                  >
                    {active && (
                      <span
                        className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-sidebar-primary"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-sidebar-primary' : 'opacity-80')} aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function SettingsLink({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const active = pathname === '/dashboard/settings' || pathname.startsWith('/dashboard/settings/')
  return (
    <Link
      href="/dashboard/settings"
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
      )}
    >
      <Settings className={cn('h-4 w-4', active && 'text-sidebar-primary')} aria-hidden="true" />
      Settings
    </Link>
  )
}

export function Sidebar() {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex h-16 items-center border-b border-sidebar-border px-5">
        <Link href="/dashboard" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          <BrandMark />
        </Link>
      </div>
      <SidebarNav />
      <div className="border-t border-sidebar-border p-3">
        <SettingsLink />
        <p className="px-3 pt-3 text-[11px] text-sidebar-foreground/35">TaskLoop · Maintenance operations</p>
      </div>
    </aside>
  )
}
