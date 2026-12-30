'use client'

import Link from 'next/link'
import { CheckCircle2, Package, PenLine, PlusCircle, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { SOURCE_LABELS, formatRelative } from '@/lib/format'
import type { WorkOrderActivity } from '@/lib/supabase'

type ActivityRow = WorkOrderActivity & {
  actor?: { full_name?: string | null; email?: string | null } | null
  work_order?: { id: string; wo_number: string; title?: string } | null
}

const icons: Record<string, LucideIcon> = {
  created: PlusCircle,
  updated: PenLine,
  completed: CheckCircle2,
  part_used: Package,
}

const verbs: Record<string, string> = {
  created: 'created the work order',
  updated: 'updated the work order',
  completed: 'completed the work order',
  part_used: 'logged a part',
}

export function ActivityFeed({ items, emptyLabel = 'No activity yet.' }: { items: ActivityRow[]; emptyLabel?: string }) {
  if (!items.length) {
    return <p className="px-5 py-6 text-sm text-muted-foreground">{emptyLabel}</p>
  }

  return (
    <ol className="space-y-4 px-5 py-4">
      {items.map((entry, index) => {
        const Icon = icons[entry.event_type] ?? PenLine
        let verb = verbs[entry.event_type] ?? entry.event_type.replace(/_/g, ' ')
        if (entry.event_type === 'created' && entry.detail && SOURCE_LABELS[entry.detail]) {
          verb = `created the work order · ${SOURCE_LABELS[entry.detail]}`
        }
        const actor = entry.actor ? entry.actor.full_name || entry.actor.email : null
        return (
          <motion.li
            key={entry.id}
            className="flex gap-3"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: index * 0.04, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
              <Icon className="h-3 w-3" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug text-foreground">
                <span className="font-medium">{actor || 'System'}</span>{' '}
                <span className="text-muted-foreground">{verb}</span>
              </p>
              {entry.detail && entry.event_type !== 'created' && (
                <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">
                  {entry.event_type === 'part_used' ? `Part used: ${entry.detail}` : entry.detail}
                </p>
              )}
              <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                {formatRelative(entry.created_at)}
                {entry.work_order && (
                  <>
                    {' · '}
                    <Link href={`/dashboard/work-orders/${entry.work_order.id}`} className="text-primary hover:underline">
                      {entry.work_order.wo_number}
                    </Link>
                  </>
                )}
              </p>
            </div>
          </motion.li>
        )
      })}
    </ol>
  )
}
