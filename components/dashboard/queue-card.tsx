'use client'

import { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, ClipboardList } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { DueLabel, PriorityBadge, StatusBadge } from '@/components/shared/badges'
import { EmptyState, SectionCard } from '@/components/shared/page-header'
import { SPRING_SNAPPY } from '@/components/motion/primitives'
import { addDays, isOverdue, toDateInputValue } from '@/lib/format'
import type { DashWorkOrder } from '@/components/dashboard/types'
import { cn } from '@/lib/utils'

type Filter = 'all' | 'overdue' | 'due_soon' | 'in_progress'

const tabs: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'due_soon', label: 'Due soon' },
  { value: 'in_progress', label: 'In progress' },
]

export function QueueCard({
  workOrders,
  title,
  description,
  emptyTitle,
  emptyDescription,
}: {
  workOrders: DashWorkOrder[]
  title: string
  description: string
  emptyTitle: string
  emptyDescription: string
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const groupId = useId()
  const today = toDateInputValue(new Date())
  const horizon = toDateInputValue(addDays(new Date(), 7))

  const flagged = useMemo(
    () =>
      workOrders.map((wo) => ({
        wo,
        overdue: isOverdue(wo),
        dueSoon: Boolean(wo.due_date && wo.due_date >= today && wo.due_date <= horizon),
      })),
    [workOrders, today, horizon],
  )

  const counts: Record<Filter, number> = useMemo(
    () => ({
      all: flagged.length,
      overdue: flagged.filter((item) => item.overdue).length,
      due_soon: flagged.filter((item) => !item.overdue && item.dueSoon).length,
      in_progress: flagged.filter((item) => item.wo.status === 'in_progress').length,
    }),
    [flagged],
  )

  const filtered = flagged.filter((item) => {
    if (filter === 'overdue') return item.overdue
    if (filter === 'due_soon') return !item.overdue && item.dueSoon
    if (filter === 'in_progress') return item.wo.status === 'in_progress'
    return true
  })

  const visible = filtered.slice(0, 6)

  return (
    <SectionCard
      title={title}
      description={description}
      action={
        <Link
          href="/dashboard/work-orders"
          className="group inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          All work orders
          <ArrowUpRight
            className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      }
      bodyClassName="min-h-24"
    >
      {workOrders.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-border/70 px-4 py-3" role="tablist" aria-label="Filter open queue">
          <LayoutGroup id={groupId}>
            {tabs.map((tab) => {
              const active = filter === tab.value
              const count = counts[tab.value]
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.value)}
                  className={cn(
                    'relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                    active ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                    !active && 'border border-border bg-card/60 hover:border-primary/30',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={`${groupId}-pill`}
                      className="absolute inset-0 rounded-lg bg-primary"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  <span
                    className={cn(
                      'relative z-10 tabular-nums',
                      active ? 'text-primary-foreground/75' : 'text-muted-foreground/70',
                    )}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </LayoutGroup>
        </div>
      )}

      {workOrders.length === 0 ? (
        <EmptyState icon={ClipboardList} title={emptyTitle} description={emptyDescription} className="py-8" />
      ) : visible.length === 0 ? (
        <div className="flex items-center justify-center px-5 py-10 text-sm text-muted-foreground">
          No work orders match this filter.
        </div>
      ) : (
        <ul className="divide-y divide-border/70">
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map(({ wo }) => (
              <motion.li
                key={wo.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <Link
                  href={`/dashboard/work-orders/${wo.id}`}
                  className="group flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-secondary/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{wo.wo_number}</span>
                      <PriorityBadge priority={wo.priority} />
                      <StatusBadge status={wo.status} />
                    </div>
                    <p className="mt-1.5 truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                      {wo.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {wo.asset?.name || 'No asset'}
                      {wo.assignee ? ` · ${wo.assignee.full_name || wo.assignee.email}` : ' · Unassigned'}
                    </p>
                  </div>
                  <DueLabel wo={wo} className="shrink-0" />
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </SectionCard>
  )
}
