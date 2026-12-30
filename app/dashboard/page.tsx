'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { format } from 'date-fns'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Factory,
  Inbox,
  Package,
  Plus,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { Asset, InventoryItem, PmSchedule, User, WorkOrder, WorkOrderActivity } from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import {
  PRIORITY_RANK,
  addDays,
  canManage,
  firstName,
  formatDate,
  greeting,
  isOverdue,
  pluralize,
  toDateInputValue,
} from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DueLabel, PriorityBadge, StatusBadge } from '@/components/shared/badges'
import { EmptyState, ErrorNotice, PageLoading, SectionCard, StatCard } from '@/components/shared/page-header'
import { ActivityFeed } from '@/components/work-orders/activity-feed'
import { NewRequestDialog } from '@/components/requests/new-request-dialog'

type DashWorkOrder = Pick<
  WorkOrder,
  'id' | 'wo_number' | 'title' | 'status' | 'priority' | 'due_date' | 'assigned_to' | 'created_at' | 'completed_date' | 'source'
> & {
  asset: { name: string } | null
  assignee: { full_name: string | null; email: string } | null
}

type DashPm = Pick<PmSchedule, 'id' | 'title' | 'next_due_date' | 'asset_id'> & {
  asset: { name: string } | null
}

type DashActivity = WorkOrderActivity & {
  actor: { full_name: string | null; email: string } | null
  work_order: { id: string; wo_number: string; title: string } | null
}

type DashboardData = {
  workOrders: DashWorkOrder[]
  pmDue: DashPm[]
  lowStock: Pick<InventoryItem, 'id' | 'name' | 'part_number' | 'quantity_on_hand' | 'reorder_level' | 'location'>[]
  recentActivity: DashActivity[]
  pendingRequests: number
  assets: Pick<Asset, 'id' | 'name' | 'asset_number'>[]
  counts: { assets: number; inventory: number; pm: number }
}

async function loadDashboard(user: User): Promise<DashboardData> {
  const horizon = toDateInputValue(addDays(new Date(), 7))
  const [woRes, pmRes, inventoryRes, activityRes, requestsRes, assetsRes, assetsCountRes] = await Promise.all([
    supabase
      .from('work_orders')
      .select(
        'id, wo_number, title, status, priority, due_date, assigned_to, created_at, completed_date, source, asset:assets(name), assignee:users!assigned_to(full_name, email)',
      )
      .eq('org_id', user.org_id)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('pm_schedules')
      .select('id, title, next_due_date, asset_id, asset:assets(name)')
      .eq('org_id', user.org_id)
      .eq('is_active', true)
      .lte('next_due_date', horizon)
      .order('next_due_date', { ascending: true }),
    supabase
      .from('inventory')
      .select('id, name, part_number, quantity_on_hand, reorder_level, location')
      .eq('org_id', user.org_id)
      .order('name'),
    supabase
      .from('work_order_activity')
      .select(
        '*, actor:users!actor_id(full_name, email), work_order:work_orders(id, wo_number, title)',
      )
      .eq('org_id', user.org_id)
      .order('created_at', { ascending: false })
      .limit(7),
    supabase
      .from('work_requests')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', user.org_id)
      .eq('status', 'pending'),
    supabase.from('assets').select('id, name, asset_number').eq('org_id', user.org_id).order('name'),
    supabase.from('assets').select('id', { count: 'exact', head: true }).eq('org_id', user.org_id),
  ])

  if (woRes.error) throw new Error(woRes.error.message)

  const inventory = (inventoryRes.data ?? []) as DashboardData['lowStock']
  const lowStock = inventory.filter((item) => item.quantity_on_hand <= (item.reorder_level ?? 0))

  return {
    workOrders: (woRes.data ?? []) as unknown as DashWorkOrder[],
    pmDue: (pmRes.data ?? []) as unknown as DashPm[],
    lowStock,
    recentActivity: (activityRes.data ?? []) as DashActivity[],
    pendingRequests: requestsRes.count ?? 0,
    assets: (assetsRes.data ?? []) as DashboardData['assets'],
    counts: {
      assets: assetsCountRes.count ?? 0,
      inventory: inventory.length,
      pm: 0,
    },
  }
}

export default function DashboardPage() {
  const { data, error, isLoading, user, mutate } = useOrgQuery('dashboard', loadDashboard)
  const [requestOpen, setRequestOpen] = useState(false)

  const workOrders = useMemo(() => data?.workOrders ?? [], [data])
  const today = toDateInputValue(new Date())

  const derived = useMemo(() => {
    const open = workOrders.filter((wo) => ['open', 'in_progress', 'on_hold'].includes(wo.status))
    const overdue = open.filter((wo) => isOverdue(wo))
    const weekAhead = toDateInputValue(addDays(new Date(), 7))
    const dueThisWeek = open.filter((wo) => wo.due_date && wo.due_date >= today && wo.due_date <= weekAhead)
    const completedLastWeek = workOrders.filter(
      (wo) =>
        wo.status === 'completed' &&
        wo.completed_date &&
        wo.completed_date.slice(0, 10) >= toDateInputValue(addDays(new Date(), -7)),
    )
    return { open, overdue, dueThisWeek, completedLastWeek }
  }, [workOrders, today])

  const brief = useMemo(() => {
    const parts: string[] = []
    if (derived.overdue.length) parts.push(`${derived.overdue.length} overdue`)
    if (derived.dueThisWeek.length) parts.push(`${derived.dueThisWeek.length} due this week`)
    if (data?.pendingRequests) parts.push(`${pluralize(data.pendingRequests, 'request')} to review`)
    if (data?.lowStock.length) parts.push(`${pluralize(data.lowStock.length, 'part')} low on stock`)
    if (parts.length === 0) return 'All clear — nothing overdue, no requests waiting.'
    return `Today: ${parts.join(' · ')}.`
  }, [derived, data])

  const isManager = canManage(user?.role)
  const myWork = useMemo(
    () =>
      derived.open
        .filter((wo) => wo.assigned_to === user?.id)
        .sort((a, b) => {
          const ad = a.due_date ?? '9999-12-31'
          const bd = b.due_date ?? '9999-12-31'
          if (ad !== bd) return ad.localeCompare(bd)
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
        }),
    [derived.open, user?.id],
  )
  const unassignedQueue = useMemo(
    () =>
      derived.open
        .filter((wo) => !wo.assigned_to)
        .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]),
    [derived.open],
  )
  const managerQueue = useMemo(
    () =>
      [...derived.open].sort((a, b) => {
        const aOver = isOverdue(a) ? 0 : 1
        const bOver = isOverdue(b) ? 0 : 1
        if (aOver !== bOver) return aOver - bOver
        const ad = a.due_date ?? '9999-12-31'
        const bd = b.due_date ?? '9999-12-31'
        if (ad !== bd) return ad.localeCompare(bd)
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      }),
    [derived.open],
  )

  const queueTitle = isManager ? 'Open queue' : 'My work'
  const queue = isManager ? managerQueue : myWork

  const isEmptyWorkspace =
    !isLoading &&
    workOrders.length === 0 &&
    (data?.counts.assets ?? 0) === 0 &&
    (data?.counts.inventory ?? 0) === 0 &&
    !data?.recentActivity.length

  const pmOverdue = (data?.pmDue ?? []).filter((pm) => pm.next_due_date < today)
  const pmSoon = (data?.pmDue ?? []).filter((pm) => pm.next_due_date >= today)
  const attentionOverdue = derived.overdue.slice(0, 3)
  const hasAttention = attentionOverdue.length > 0 || (data?.pmDue.length ?? 0) > 0 || (data?.lowStock.length ?? 0) > 0

  return (
    <div className="space-y-6">
      {error && <ErrorNotice message={error.message} />}

      {/* Shift brief */}
      <section className="relative overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 p-5 md:flex-row md:items-end md:justify-between md:p-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {format(new Date(), 'EEEE, MMMM d')}
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold text-foreground md:text-[28px]">
              {greeting()}, {firstName(user?.full_name, user?.email)}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{brief}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href="/dashboard/work-orders/new">
              <Button>
                <Plus className="h-4 w-4" aria-hidden="true" />
                New work order
              </Button>
            </Link>
            <Button variant="outline" onClick={() => setRequestOpen(true)} disabled={!user}>
              <Inbox className="h-4 w-4" aria-hidden="true" />
              Report a problem
            </Button>
          </div>
        </div>
      </section>

      {isLoading && !data ? (
        <PageLoading label="Loading your operation…" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard
              label="Open work"
              value={derived.open.length}
              hint={`${derived.open.filter((wo) => wo.status === 'in_progress').length} in progress`}
              icon={ClipboardList}
              href="/dashboard/work-orders"
            />
            <StatCard
              label="Overdue"
              value={derived.overdue.length}
              hint={derived.overdue.length ? 'Past the due date' : 'Nothing overdue'}
              tone={derived.overdue.length ? 'danger' : 'success'}
              icon={AlertTriangle}
              href="/dashboard/work-orders"
            />
            <StatCard
              label="Due this week"
              value={derived.dueThisWeek.length}
              hint={derived.dueThisWeek.length ? 'Next 7 days' : 'Clear week ahead'}
              tone={derived.dueThisWeek.length ? 'warning' : 'default'}
              icon={CalendarClock}
              href="/dashboard/work-orders"
            />
            <StatCard
              label="Requests"
              value={data?.pendingRequests ?? 0}
              hint={data?.pendingRequests ? 'Waiting for triage' : 'Inbox clear'}
              icon={Inbox}
              href="/dashboard/requests"
            />
            <StatCard
              label="Low stock"
              value={data?.lowStock.length ?? 0}
              hint={data?.lowStock.length ? 'Reorder soon' : 'Stock healthy'}
              tone={data?.lowStock.length ? 'warning' : 'success'}
              icon={Package}
              href="/dashboard/inventory"
            />
          </div>

          {isEmptyWorkspace && (
            <SectionCard
              title="Get TaskLoop running in your operation"
              description="Four steps to go from empty workspace to a working maintenance program."
            >
              <ol className="grid gap-0 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
                {[
                  {
                    step: '01',
                    title: 'Add your equipment',
                    body: 'Create asset records for the machines and sites you maintain.',
                    href: '/dashboard/assets/new',
                    cta: 'Add asset',
                  },
                  {
                    step: '02',
                    title: 'Create a work order',
                    body: 'Log the first job and assign it to a technician.',
                    href: '/dashboard/work-orders/new',
                    cta: 'New work order',
                  },
                  {
                    step: '03',
                    title: 'Schedule preventive work',
                    body: 'Set up a recurring inspection so work orders create themselves.',
                    href: '/dashboard/pm',
                    cta: 'Open preventive',
                  },
                  {
                    step: '04',
                    title: 'Track your spare parts',
                    body: 'Add parts so stock deducts automatically when they are used.',
                    href: '/dashboard/inventory',
                    cta: 'Open parts',
                  },
                ].map((item) => (
                  <li key={item.step} className="p-5">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-xs font-semibold text-primary">{item.step}</span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{item.title}</p>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                        <Link
                          href={item.href}
                          className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                        >
                          {item.cta}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </SectionCard>
          )}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-6">
              {!isEmptyWorkspace && (
                <SectionCard
                  title="Needs attention"
                  description="Overdue jobs, preventive work coming due, and parts to reorder."
                >
                  {!hasAttention ? (
                    <div className="flex items-center gap-3 px-5 py-6">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-success/10 text-success">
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
                    <ul className="divide-y divide-border">
                      {attentionOverdue.map((wo) => (
                        <li key={wo.id}>
                          <Link
                            href={`/dashboard/work-orders/${wo.id}`}
                            className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/50"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-foreground">{wo.title}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {wo.wo_number} · {wo.asset?.name || 'No asset'} ·{' '}
                                {wo.assignee ? wo.assignee.full_name || wo.assignee.email : 'Unassigned'}
                              </p>
                            </div>
                            <DueLabel wo={wo} className="shrink-0" />
                          </Link>
                        </li>
                      ))}
                      {pmOverdue.slice(0, 2).map((pm) => (
                        <li key={pm.id}>
                          <Link
                            href="/dashboard/pm"
                            className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/50"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-foreground">{pm.title}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                Preventive · {pm.asset?.name || 'No asset'} · due {formatDate(pm.next_due_date)}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-medium text-destructive">Overdue</span>
                          </Link>
                        </li>
                      ))}
                      {pmSoon.slice(0, 2).map((pm) => (
                        <li key={pm.id}>
                          <Link
                            href="/dashboard/pm"
                            className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/50"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-warning/25 text-accent-foreground">
                              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-foreground">{pm.title}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                Preventive · {pm.asset?.name || 'No asset'}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {pm.next_due_date === today ? 'Due today' : `Due ${formatDate(pm.next_due_date)}`}
                            </span>
                          </Link>
                        </li>
                      ))}
                      {data?.lowStock.slice(0, 2).map((item) => (
                        <li key={item.id}>
                          <Link
                            href="/dashboard/inventory"
                            className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/50"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-warning/25 text-accent-foreground">
                              <Package className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {item.quantity_on_hand} on hand · reorder at {item.reorder_level ?? 0}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-medium text-accent-foreground">
                              {item.quantity_on_hand <= 0 ? 'Out of stock' : 'Low stock'}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </SectionCard>
              )}

              <SectionCard
                title={queueTitle}
                description={
                  isManager
                    ? 'Open work orders, overdue and highest priority first.'
                    : 'Jobs assigned to you, soonest due first.'
                }
                action={
                  <Link href="/dashboard/work-orders" className="text-xs font-medium text-primary hover:underline">
                    All work orders
                  </Link>
                }
              >
                {queue.length === 0 ? (
                  <EmptyState
                    icon={ClipboardList}
                    title={isManager ? 'The queue is clear' : 'Nothing assigned to you'}
                    description={
                      isManager
                        ? 'No open work orders. New requests and preventive schedules will land here.'
                        : 'When a work order is assigned to you, it will show up here.'
                    }
                    className="py-8"
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {queue.slice(0, 5).map((wo) => (
                      <li key={wo.id}>
                        <Link
                          href={`/dashboard/work-orders/${wo.id}`}
                          className="group flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-muted/50"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs text-muted-foreground">{wo.wo_number}</span>
                              <PriorityBadge priority={wo.priority} />
                              <StatusBadge status={wo.status} />
                            </div>
                            <p className="mt-1 truncate text-sm font-medium text-foreground group-hover:text-primary">
                              {wo.title}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {wo.asset?.name || 'No asset'}
                              {wo.assignee ? ` · ${wo.assignee.full_name || wo.assignee.email}` : ' · Unassigned'}
                            </p>
                          </div>
                          <DueLabel wo={wo} className="shrink-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>

              {!isManager && myWork.length === 0 && unassignedQueue.length > 0 && (
                <SectionCard
                  title="Unassigned queue"
                  description="Open jobs nobody has claimed yet. Open one to claim and start it."
                  action={
                    <Link href="/dashboard/work-orders" className="text-xs font-medium text-primary hover:underline">
                      View all
                    </Link>
                  }
                >
                  <ul className="divide-y divide-border">
                    {unassignedQueue.slice(0, 4).map((wo) => (
                      <li key={wo.id}>
                        <Link
                          href={`/dashboard/work-orders/${wo.id}`}
                          className="group flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-muted/50"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs text-muted-foreground">{wo.wo_number}</span>
                              <PriorityBadge priority={wo.priority} />
                            </div>
                            <p className="mt-1 truncate text-sm font-medium text-foreground group-hover:text-primary">
                              {wo.title}
                            </p>
                          </div>
                          <DueLabel wo={wo} className="shrink-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
              )}
            </div>

            <div className="min-w-0 space-y-6">
              <SectionCard title="Recent activity" description="Latest updates across the operation." bodyClassName="py-1">
                <ActivityFeed items={data?.recentActivity ?? []} emptyLabel="Activity will appear as work gets done." />
              </SectionCard>

              {data && data.lowStock.length > 0 && (
                <SectionCard title="Reorder parts" description="At or below reorder level.">
                  <ul className="divide-y divide-border">
                    {data.lowStock.slice(0, 6).map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-foreground">{item.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            <span className="font-mono">{item.part_number}</span>
                            {item.location ? ` · ${item.location}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-destructive">
                          {item.quantity_on_hand}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            / {item.reorder_level ?? 0}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="border-t border-border px-5 py-3">
                    <Link href="/dashboard/inventory" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                      Open parts inventory
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </SectionCard>
              )}

              <Card className="p-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  <Factory className="h-3.5 w-3.5" aria-hidden="true" />
                  Quick links
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {[
                    { label: 'New work order', href: '/dashboard/work-orders/new' },
                    { label: 'New request', href: '/dashboard/requests' },
                    { label: 'Preventive', href: '/dashboard/pm' },
                    { label: 'Reports', href: '/dashboard/reports' },
                  ].map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="rounded-md border border-border px-3 py-2 text-sm text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </>
      )}

      {user && (
        <NewRequestDialog
          open={requestOpen}
          onOpenChange={setRequestOpen}
          assets={data?.assets ?? []}
          orgId={user.org_id}
          userId={user.id}
          onCreated={() => mutate()}
        />
      )}
    </div>
  )
}
