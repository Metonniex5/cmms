'use client'

import { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarClock, ClipboardList, LayoutGrid, List, Plus, Search, X } from 'lucide-react'
import { LayoutGroup, motion } from 'motion/react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useOrgQuery } from '@/lib/hooks'
import { supabase } from '@/lib/supabase'
import type { Priority, User, WorkOrder, WorkOrderStatus } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import type { BoardAction } from '@/lib/work-order-flow'
import { DueLabel, PriorityBadge, StatusBadge } from '@/components/shared/badges'
import { EmptyState, ErrorNotice, PageHeader, PageLoading } from '@/components/shared/page-header'
import { selectCompactClassName } from '@/components/shared/form'
import { SPRING_SNAPPY, Stagger, StaggerItem } from '@/components/motion/primitives'
import { CompleteWorkOrderDialog, type CompletionValues } from '@/components/work-orders/complete-work-order-dialog'
import { WorkOrderBoard } from '@/components/work-orders/work-order-board'
import { cn } from '@/lib/utils'
import {
  PRIORITIES,
  PRIORITY_LABELS,
  PRIORITY_RANK,
  STATUS_LABELS,
  WO_STATUSES,
  formatDate,
  formatShortDate,
  isClosedStatus,
  personName,
} from '@/lib/format'

type WorkOrderRow = WorkOrder & {
  asset: { name: string } | null
  assignee: { full_name: string | null; email: string } | null
}

async function loadWorkOrders(user: User): Promise<WorkOrderRow[]> {
  const { data, error } = await supabase
    .from('work_orders')
    .select('*, asset:assets(name), assignee:users!assigned_to(full_name, email)')
    .eq('org_id', user.org_id)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as WorkOrderRow[]
}

const filterStatuses: (WorkOrderStatus | 'all')[] = ['all', ...WO_STATUSES]

const VIEWS = [
  { value: 'list', label: 'List', icon: List },
  { value: 'board', label: 'Board', icon: LayoutGrid },
] as const

export default function WorkOrdersPage() {
  const { data, error, isLoading, user, mutate } = useOrgQuery('work-orders', loadWorkOrders)
  const [status, setStatus] = useState<WorkOrderStatus | 'all'>('all')
  const [priority, setPriority] = useState<Priority | 'all'>('all')
  const [mine, setMine] = useState(false)
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'list' | 'board'>('list')
  const [completing, setCompleting] = useState<WorkOrderRow | null>(null)
  const [completeBusy, setCompleteBusy] = useState(false)
  const statusGroupId = useId()
  const viewGroupId = useId()

  const rows = useMemo(() => data ?? [], [data])

  const searched = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((wo) => {
      if (mine && (!user || wo.assigned_to !== user.id)) return false
      if (priority !== 'all' && wo.priority !== priority) return false
      if (!needle) return true
      return [wo.wo_number, wo.title, wo.asset?.name, personName(wo.assignee, '')]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    })
  }, [rows, mine, priority, query, user])

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: searched.length }
    for (const wo of searched) {
      map[wo.status] = (map[wo.status] ?? 0) + 1
    }
    return map
  }, [searched])

  const filtered = useMemo(() => {
    const base = status === 'all' ? searched : searched.filter((wo) => wo.status === status)
    return [...base].sort((a, b) => {
      const aClosed = isClosedStatus(a.status)
      const bClosed = isClosedStatus(b.status)
      if (aClosed !== bClosed) return aClosed ? 1 : -1
      if (aClosed) {
        return (b.completed_date || b.updated_at).localeCompare(a.completed_date || a.updated_at)
      }
      const aDue = a.due_date ?? '9999-12-31'
      const bDue = b.due_date ?? '9999-12-31'
      if (aDue !== bDue) return aDue.localeCompare(bDue)
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    })
  }, [searched, status])

  const hasFilters = status !== 'all' || priority !== 'all' || mine || query.trim() !== ''
  const clearFilters = () => {
    setStatus('all')
    setPriority('all')
    setMine(false)
    setQuery('')
  }

  const chooseView = (next: 'list' | 'board') => {
    setView(next)
    // The board shows every workflow column, so a status tab would be misleading there.
    if (next === 'board') setStatus('all')
  }

  const moveWorkOrder = async (wo: WorkOrderRow, action: BoardAction) => {
    if (!user) return
    const patch = action.patch?.(wo, user)
    if (!patch) return
    const optimistic = rows.map((row) => (row.id === wo.id ? { ...row, ...patch } : row))
    try {
      await mutate(
        async (current) => {
          const { error: updateError } = await supabase
            .from('work_orders')
            .update(patch)
            .eq('id', wo.id)
            .eq('org_id', user.org_id)
          if (updateError) throw updateError
          return (current ?? rows).map((row) => (row.id === wo.id ? { ...row, ...patch } : row))
        },
        { optimisticData: optimistic, rollbackOnError: true, populateCache: true, revalidate: true },
      )
      toast.success(`${wo.wo_number} moved to ${STATUS_LABELS[action.to]}`)
    } catch (err) {
      toast.error(friendlyError(err, 'Could not update the work order'))
    }
  }

  const handleQuickComplete = async (values: CompletionValues) => {
    if (!completing) return
    setCompleteBusy(true)
    try {
      const { error: rpcError } = await supabase.rpc('complete_work_order', {
        p_work_order: completing.id,
        p_summary: values.summary,
        p_actual_hours: values.actualHours,
        p_labor_cost: values.laborCost,
      })
      if (rpcError) throw rpcError
      toast.success(`${completing.wo_number} completed and logged to asset history`)
      setCompleting(null)
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not complete the work order'))
    } finally {
      setCompleteBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Work orders"
        description="Every repair, inspection, and scheduled job in one queue. Overdue work is surfaced first."
        actions={
          <Link href="/dashboard/work-orders/new">
            <Button>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New work order
            </Button>
          </Link>
        }
      />

      {error && <ErrorNotice message={error.message} />}

      <div className="space-y-3">
        {view === 'list' && (
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status">
          <LayoutGroup id={statusGroupId}>
            {filterStatuses.map((value) => {
              const active = status === value
              const label = value === 'all' ? 'All' : STATUS_LABELS[value]
              const count = counts[value] ?? 0
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatus(value)}
                  className={cn(
                    'relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'text-primary-foreground'
                      : 'border border-border bg-card/60 text-muted-foreground hover:border-primary/30 hover:text-foreground',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={`${statusGroupId}-pill`}
                      className="absolute inset-0 rounded-lg bg-primary"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="relative z-10">{label}</span>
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="wo-search" className="sr-only">
              Search work orders
            </label>
            <Input
              id="wo-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search number, title, asset…"
              className="h-9 pl-8"
            />
          </div>
          <label htmlFor="wo-priority" className="sr-only">
            Filter by priority
          </label>
          <select
            id="wo-priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value as Priority | 'all')}
            className={selectCompactClassName}
          >
            <option value="all">All priorities</option>
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setMine((value) => !value)}
            aria-pressed={mine}
            className={
              mine
                ? 'inline-flex h-9 items-center rounded-md bg-secondary px-3 text-sm font-medium text-secondary-foreground ring-1 ring-primary/40'
                : 'inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground'
            }
          >
            Assigned to me
          </button>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          )}
          <div
            className="ml-auto inline-flex rounded-lg border border-border bg-card/60 p-0.5"
            role="group"
            aria-label="Work order view"
          >
            {VIEWS.map((option) => {
              const active = view === option.value
              const Icon = option.icon
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => chooseView(option.value)}
                  className={cn(
                    'relative inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                    active ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={`${viewGroupId}-view`}
                      className="absolute inset-0 rounded-md bg-primary"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                  <span className="relative z-10">{option.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {isLoading ? (
        <PageLoading label="Loading work orders…" />
      ) : rows.length === 0 ? (
        <Card className="py-0">
          <EmptyState
            icon={ClipboardList}
            title="No work orders yet"
            description="Create the first work order, or convert a request from your team into one."
            action={
              <Link href="/dashboard/work-orders/new">
                <Button>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create work order
                </Button>
              </Link>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-0">
          <EmptyState
            icon={Search}
            title="Nothing matches those filters"
            description="Try a different status, priority, or search term."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        </Card>
      ) : view === 'board' && user ? (
        <WorkOrderBoard
          rows={searched}
          user={user}
          onMove={moveWorkOrder}
          onComplete={(wo) => setCompleting(wo)}
        />
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Stagger key={`${status}-${priority}-${mine}-${query}`} instant className="divide-y divide-border/70">
            {filtered.map((wo) => (
              <StaggerItem as="li" key={wo.id}>
                <Link
                  href={`/dashboard/work-orders/${wo.id}`}
                  className="group block px-4 py-3.5 transition-colors hover:bg-secondary/40 md:px-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium text-muted-foreground">{wo.wo_number}</span>
                        <StatusBadge status={wo.status} />
                        <PriorityBadge priority={wo.priority} />
                        {wo.source === 'pm' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                            <CalendarClock className="h-3 w-3" aria-hidden="true" />
                            PM
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[15px] font-medium text-foreground group-hover:text-primary">
                        {wo.title}
                      </p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {wo.asset?.name || 'No asset'}
                        <span className="mx-1.5 text-border">/</span>
                        {wo.assignee ? personName(wo.assignee) : 'Unassigned'}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5 text-right">
                      {!isClosedStatus(wo.status) && <DueLabel wo={wo} />}
                      {wo.status === 'completed' && wo.completed_date && (
                        <span className="text-xs text-muted-foreground">
                          Closed {formatShortDate(wo.completed_date)}
                        </span>
                      )}
                      {(wo.status === 'open' || wo.status === 'in_progress' || wo.status === 'on_hold') && (
                        <span className="text-[11px] text-muted-foreground/80">
                          Opened {formatDate(wo.created_at)}
                        </span>
                      )}
                      {wo.status === 'cancelled' && (
                        <span className="text-xs text-muted-foreground">Cancelled</span>
                      )}
                    </div>
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </Card>
      )}

      <CompleteWorkOrderDialog
        open={completing !== null}
        onOpenChange={(next) => {
          if (!next && !completeBusy) setCompleting(null)
        }}
        estimatedHours={completing?.estimated_hours ?? null}
        defaultHours={completing?.actual_hours ?? null}
        busy={completeBusy}
        onConfirm={handleQuickComplete}
      />
    </div>
  )
}
