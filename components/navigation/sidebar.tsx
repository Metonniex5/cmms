'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart3,
  CalendarClock,
  ClipboardList,
  Command,
  Factory,
  Inbox,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { openCommandPalette } from '@/lib/command-events'
import { useLiveSync } from '@/lib/live'
import { LiveDot, SPRING_SNAPPY } from '@/components/motion/primitives'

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
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground btn-glow ring-1 ring-inset ring-white/15">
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
            'mt-1 block text-[10px] font-semibold uppercase tracking-[0.18em]',
            onDark ? 'text-sidebar-foreground/50' : 'text-muted-foreground',
          )}
        >
          Maintenance OS
        </span>
      </span>
    </div>
  )
}

export function SidebarNav({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void
  collapsed?: boolean
}) {
  const pathname = usePathname()
  const groupId = useId()

  return (
    <nav
      className={cn('scrollbar-slim flex-1 overflow-y-auto overflow-x-hidden py-5', collapsed ? 'px-2' : 'px-3')}
      aria-label="Main"
    >
      <div className="space-y-6">
        {sections.map((section) => (
          <div key={section.label}>
            {collapsed ? (
              <div className="mx-auto mb-2 h-px w-6 bg-sidebar-border" aria-hidden="true" />
            ) : (
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/40">
                {section.label}
              </p>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const active = isActive(pathname, item)
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'group relative flex items-center gap-3 rounded-lg py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                        collapsed ? 'justify-center px-0' : 'px-3',
                        active ? 'text-sidebar-accent-foreground' : 'text-sidebar-foreground/60 hover:text-sidebar-foreground',
                      )}
                    >
                      {active && (
                        <>
                          <motion.span
                            layoutId={`${groupId}-active`}
                            className="absolute inset-0 rounded-lg bg-sidebar-accent ring-1 ring-inset ring-white/5"
                            transition={SPRING_SNAPPY}
                          />
                          {!collapsed && (
                            <motion.span
                              layoutId={`${groupId}-bar`}
                              className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-sidebar-primary"
                              transition={SPRING_SNAPPY}
                            />
                          )}
                        </>
                      )}
                      <Icon
                        className={cn(
                          'relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110',
                          active ? 'text-sidebar-primary' : 'opacity-75 group-hover:opacity-100',
                        )}
                        aria-hidden="true"
                      />
                      <span className={collapsed ? 'sr-only' : 'relative z-10 truncate whitespace-nowrap'}>
                        {item.label}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  )
}

export function SettingsLink({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void
  collapsed?: boolean
}) {
  const pathname = usePathname()
  const active = pathname === '/dashboard/settings' || pathname.startsWith('/dashboard/settings/')
  return (
    <Link
      href="/dashboard/settings"
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? 'Settings' : undefined}
      title={collapsed ? 'Settings' : undefined}
      className={cn(
        'group relative flex items-center gap-3 rounded-lg py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring',
        collapsed ? 'justify-center px-0' : 'px-3',
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
      )}
    >
      <Settings
        className={cn(
          'h-4 w-4 shrink-0 transition-transform duration-300 group-hover:rotate-45',
          active && 'text-sidebar-primary',
        )}
        aria-hidden="true"
      />
      <span className={collapsed ? 'sr-only' : 'truncate'}>Settings</span>
    </Link>
  )
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const { status } = useLiveSync()
  const syncLabel =
    status === 'live'
      ? 'Live sync active'
      : status === 'offline'
        ? 'Offline — reconnecting'
        : status === 'degraded'
          ? 'Sync paused'
          : 'Connecting…'
  const syncTone =
    status === 'live' ? 'success' : status === 'connecting' ? 'primary' : status === 'degraded' ? 'warning' : 'destructive'

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 76 : 264 }}
      transition={{ type: 'spring', stiffness: 340, damping: 34 }}
      className="relative z-20 hidden shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex"
    >
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-sidebar-border',
          collapsed ? 'justify-center px-2' : 'justify-between px-4',
        )}
      >
        <Link
          href="/dashboard"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          aria-label="TaskLoop dashboard"
        >
          {collapsed ? (
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground btn-glow">
              <Wrench className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            </span>
          ) : (
            <BrandMark />
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-sidebar-foreground/50 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <SidebarNav collapsed={collapsed} />

      <div className="shrink-0 space-y-2 border-t border-sidebar-border p-3">
        {!collapsed && (
          <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-3">
            <div className="flex items-center gap-2 text-[11px] font-medium text-sidebar-foreground/80">
              <LiveDot tone={syncTone} />
              {syncLabel}
            </div>
            <button
              type="button"
              onClick={openCommandPalette}
              className="mt-2.5 flex w-full items-center justify-between rounded-lg border border-sidebar-border bg-sidebar px-2.5 py-1.5 text-xs font-medium text-sidebar-foreground/70 transition-colors hover:border-sidebar-primary/40 hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <span className="inline-flex items-center gap-1.5">
                <Command className="h-3 w-3" aria-hidden="true" />
                Quick actions
              </span>
              <kbd className="rounded border border-sidebar-border px-1.5 py-0.5 text-[10px] text-sidebar-foreground/60">
                ⌘K
              </kbd>
            </button>
          </div>
        )}
        <SettingsLink collapsed={collapsed} />
        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="flex h-9 w-full items-center justify-center rounded-lg text-sidebar-foreground/50 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </motion.aside>
  )
}
