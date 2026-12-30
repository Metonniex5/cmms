import { cn } from '@/lib/utils'
import {
  PRIORITY_LABELS,
  REQUEST_STATUS_LABELS,
  STATUS_LABELS,
  WORK_TYPE_LABELS,
  dueMeta,
} from '@/lib/format'
import type { Priority, RequestStatus, WorkOrderStatus, WorkType } from '@/lib/supabase'

const base =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] leading-4'

const statusStyles: Record<WorkOrderStatus, string> = {
  open: 'border-primary/30 bg-primary/10 text-primary',
  in_progress: 'border-warning/40 bg-warning/15 text-accent-foreground dark:text-warning',
  on_hold: 'border-border bg-secondary text-secondary-foreground',
  completed: 'border-success/25 bg-success/10 text-success',
  cancelled: 'border-border bg-transparent text-muted-foreground',
}

export function StatusBadge({ status, className }: { status: WorkOrderStatus; className?: string }) {
  return (
    <span className={cn(base, statusStyles[status] ?? statusStyles.open, className)}>
      <span
        className={cn('h-1.5 w-1.5 rounded-full bg-current', status === 'in_progress' && 'animate-pulse')}
        aria-hidden="true"
      />
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

const priorityStyles: Record<Priority, string> = {
  critical: 'border-destructive/25 bg-destructive/10 text-destructive',
  high: 'border-warning/40 bg-warning/15 text-accent-foreground dark:text-warning',
  medium: 'border-border bg-secondary text-secondary-foreground',
  low: 'border-border bg-transparent text-muted-foreground',
}

const priorityDot: Record<Priority, string> = {
  critical: 'bg-destructive',
  high: 'bg-warning',
  medium: 'bg-muted-foreground/60',
  low: 'bg-muted-foreground/30',
}

export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  return (
    <span className={cn(base, priorityStyles[priority] ?? priorityStyles.medium, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', priorityDot[priority])} aria-hidden="true" />
      {PRIORITY_LABELS[priority] ?? priority}
    </span>
  )
}

export function CriticalityBadge({ criticality, className }: { criticality: Priority; className?: string }) {
  return (
    <span className={cn(base, priorityStyles[criticality] ?? priorityStyles.medium, className)}>
      {PRIORITY_LABELS[criticality] ?? criticality} criticality
    </span>
  )
}

const requestStyles: Record<RequestStatus, string> = {
  pending: 'border-warning/40 bg-warning/15 text-accent-foreground dark:text-warning',
  approved: 'border-primary/30 bg-primary/10 text-primary',
  converted: 'border-success/25 bg-success/10 text-success',
  declined: 'border-border bg-transparent text-muted-foreground',
}

export function RequestStatusBadge({ status, className }: { status: RequestStatus; className?: string }) {
  return (
    <span className={cn(base, requestStyles[status] ?? requestStyles.pending, className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {REQUEST_STATUS_LABELS[status] ?? status}
    </span>
  )
}

export function WorkTypeTag({ type, className }: { type: WorkType; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground',
        className,
      )}
    >
      {WORK_TYPE_LABELS[type] ?? type}
    </span>
  )
}

export function DueLabel({
  wo,
  className,
}: {
  wo: { due_date: string | null; status: string }
  className?: string
}) {
  const meta = dueMeta(wo)
  if (!meta) return null
  return (
    <span
      className={cn(
        'text-xs font-medium tabular-nums',
        meta.tone === 'danger' && 'text-destructive',
        meta.tone === 'warning' && 'text-accent-foreground dark:text-warning',
        meta.tone === 'muted' && 'text-muted-foreground',
        meta.tone === 'success' && 'text-success',
        className,
      )}
    >
      {meta.text}
    </span>
  )
}
