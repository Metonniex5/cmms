'use client'

import Link from 'next/link'
import { AlertTriangle, CalendarClock, CheckCircle2, Package } from 'lucide-react'
import { motion } from 'motion/react'
import { DueLabel } from '@/components/shared/badges'
import { SectionCard } from '@/components/shared/page-header'
import { formatDate } from '@/lib/format'
import type { DashLowStock, DashPm, DashWorkOrder } from '@/components/dashboard/types'

type Row = {
  key: string
  href: string
  icon: typeof AlertTriangle
  iconClass: string
  title: string
  meta: string
  trailing: string
  trailingClass: string
  due?: { due_date: string | null; status: string }
}

export function AttentionList({
  overdue,
  pmOverdue,
  pmSoon,
  lowStock,
  today,
}: {
  overdue: DashWorkOrder[]
  pmOverdue: DashPm[]
  pmSoon: DashPm[]
  lowStock: DashLowStock[]
  today: string
}) {
  const rows: Row[] = [
    ...overdue.slice(0, 3).map<Row>((wo) => ({
      key: `wo-${wo.id}`,
      href: `/dashboard/work-orders/${wo.id}`,
      icon: AlertTriangle,
      iconClass: 'bg-destructive/10 text-destructive',
      title: wo.title,
      meta: `${wo.wo_number} · ${wo.asset?.name || 'No asset'} · ${
        wo.assignee ? wo.assignee.full_name || wo.assignee.email : 'Unassigned'
      }`,
      trailing: '',
      trailingClass: '',
      due: wo,
    })),
    ...pmOverdue.slice(0, 2).map<Row>((pm) => ({
      key: `pm-overdue-${pm.id}`,
      href: '/dashboard/pm',
      icon: CalendarClock,
      iconClass: 'bg-destructive/10 text-destructive',
      title: pm.title,
      meta: `Preventive · ${pm.asset?.name || 'No asset'} · due ${formatDate(pm.next_due_date)}`,
      trailing: 'Overdue',
      trailingClass: 'text-destructive',
    })),
    ...pmSoon.slice(0, 2).map<Row>((pm) => ({
      key: `pm-soon-${pm.id}`,
      href: '/dashboard/pm',
      icon: CalendarClock,
      iconClass: 'bg-warning/15 text-accent-foreground dark:text-warning',
      title: pm.title,
      meta: `Preventive · ${pm.asset?.name || 'No asset'}`,
      trailing: pm.next_due_date === today ? 'Due today' : `Due ${formatDate(pm.next_due_date)}`,
      trailingClass: 'text-muted-foreground',
    })),
    ...lowStock.slice(0, 2).map<Row>((item) => ({
      key: `stock-${item.id}`,
      href: '/dashboard/inventory',
      icon: Package,
      iconClass: 'bg-warning/15 text-accent-foreground dark:text-warning',
      title: item.name,
      meta: `${item.quantity_on_hand} on hand · reorder at ${item.reorder_level ?? 0}`,
      trailing: item.quantity_on_hand <= 0 ? 'Out of stock' : 'Low stock',
      trailingClass: 'text-accent-foreground dark:text-warning',
    })),
  ]

  return (
    <SectionCard
      title="Needs attention"
      description="Overdue jobs, preventive work coming due, and parts to reorder."
    >
      {rows.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success ring-1 ring-success/20">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-medium text-foreground">You are on top of it</p>
            <p className="text-sm text-muted-foreground">
              No overdue work orders, schedules, or low-stock parts right now.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border/70">
          {rows.map((row, index) => {
            const Icon = row.icon
            return (
              <motion.li
                key={row.key}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.045, ease: [0.16, 1, 0.3, 1] }}
              >
                <Link
                  href={row.href}
                  className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-secondary/40"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110 ${row.iconClass}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                      {row.title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{row.meta}</p>
                  </div>
                  {row.due ? (
                    <DueLabel wo={row.due} className="shrink-0" />
                  ) : (
                    <span className={`shrink-0 text-xs font-medium ${row.trailingClass}`}>{row.trailing}</span>
                  )}
                </Link>
              </motion.li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}
