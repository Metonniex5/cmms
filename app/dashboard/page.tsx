'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { format } from 'date-fns'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  ClipboardList,
  Factory,
  Inbox,
  Package,
  Plus,
} from 'lucide-react'
import { motion } from 'motion/react'
import { supabase } from '@/lib/supabase'
import type { User } from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import {
  PRIORITY_RANK,
  ROLE_LABELS,
  addDays,
  canManage,
  firstName,
  greeting,
  isOverdue,
  pluralize,
  toDateInputValue,
} from '@/lib/format'
import {
  OPEN_NEW_REQUEST_EVENT,
  consumePendingNewRequest,
  openCommandPalette,
} from '@/lib/command-events'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DueLabel, PriorityBadge } from '@/components/shared/badges'
import { EmptyState, ErrorNotice, PageLoading, SectionCard, StatCard } from '@/components/shared/page-header'
import { ActivityFeed } from '@/components/work-orders/activity-feed'
import { NewRequestDialog } from '@/components/requests/new-request-dialog'
import { WorkloadRing } from '@/components/dashboard/workload-ring'
import { ThroughputChart } from '@/components/dashboard/throughput-chart'
import { QueueCard } from '@/components/dashboard/queue-card'
import { AttentionList } from '@/components/dashboard/attention-list'
import type { DashboardData, DashWorkOrder, ThroughputPoint } from '@/components/dashboard/types'
import {
  AnimatedBar,
  EASE_OUT,
  LiveDot,
  Reveal,
  STAGGER_ITEM,
  Stagger,
} from '@/components/motion/primitives'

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
      .select('*, actor:users!actor_id(full_name, email), work_order:work_orders(id, wo_number, title)')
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
    workOrders: (woRes.data ?? []) as unknown as DashboardData['workOrders'],
    pmDue: (pmRes.data ?? []) as unknown as DashboardData['pmDue'],
    lowStock,
    recentActivity: (activityRes.data ?? []) as unknown as DashboardData['recentActivity'],
    pendingRequests: requestsRes.count ?? 0,
    assets: (assetsRes.data ?? []) as DashboardData['assets'],
    counts: {
      assets: assetsCountRes.count ?? 0,
      inventory: inventory.length,
      pm: 0,
    },
  }
}

const quickLinks = [
  { label: 'New work order', href: '/dashboard/work-orders/new', icon: ClipboardList },
  { label: 'New request', href: '/dashboard/requests', icon: Inbox },
  { label: 'Preventive', href: '/dashboard/pm', icon: CalendarClock },
  { label: 'Reports', href: '/dashboard/reports', icon: BarChart3 },
]

const onboardingSteps = [
  {
    step: '01',
    title: 'Add your equipment',
    body: 'Create asset records for the machines and sites you maintain.',
    href: '/dashboard/assets/new',
    cta: 'Add asset',
    icon: Factory,
  },
  {
    step: '02',
    title: 'Create a work order',
    body: 'Log the first job and assign it to a technician.',
    href: '/dashboard/work-orders/new',
    cta: 'New work order',
    icon: ClipboardList,
  },
  {
    step: '03',
    title: 'Schedule preventive work',
    body: 'Set up a recurring inspection so work orders create themselves.',
    href: '/dashboard/pm',
    cta: 'Open preventive',
    icon: CalendarClock,
  },
  {
    step: '04',
    title: 'Track your spare parts',
    body: 'Add parts so stock deducts automatically when they are used.',
    href: '/dashboard/inventory',
    cta: 'Open parts',
    icon: Package,
  },
]

export default function DashboardPage() {
  const { data, error, isLoading, user, mutate } = useOrgQuery('dashboard', loadDashboard)
  const [requestOpen, setRequestOpen] = useState(false)

  useEffect(() => {
    const openRequest = () => {
      if (consumePendingNewRequest() && user) setRequestOpen(true)
    }
    openRequest()
    window.addEventListener(OPEN_NEW_REQUEST_EVENT, openRequest)
    return () => window.removeEventListener(OPEN_NEW_REQUEST_EVENT, openRequest)
  }, [user])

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

  const workloadSegments = useMemo(
    () => [
      {
        label: 'Open',
        value: derived.open.filter((wo) => wo.status === 'open').length,
        color: 'var(--chart-1)',
      },
      {
        label: 'In progress',
        value: derived.open.filter((wo) => wo.status === 'in_progress').length,
        color: 'var(--chart-2)',
      },
      {
        label: 'On hold',
        value: derived.open.filter((wo) => wo.status === 'on_hold').length,
        color: 'var(--chart-5)',
      },
    ],
    [derived.open],
  )

  const throughput = useMemo<ThroughputPoint[]>(() => {
    const days: { key: string; label: string; completed: number }[] = []
    for (let i = 13; i >= 0; i -= 1) {
      const date = addDays(new Date(), -i)
      days.push({ key: toDateInputValue(date), label: format(date, 'MMM d'), completed: 0 })
    }
    const byKey = new Map(days.map((day) => [day.key, day]))
    for (const wo of workOrders) {
      if (wo.status !== 'completed' || !wo.completed_date) continue
      const bucket = byKey.get(wo.completed_date.slice(0, 10))
      if (bucket) bucket.completed += 1
    }
    return days.map(({ label, completed }) => ({ label, completed }))
  }, [workOrders])

  const throughputTotal = throughput.reduce((sum, point) => sum + point.completed, 0)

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

  return (
    <div className="space-y-6">
      {error && <ErrorNotice message={error.message} />}

      {/* Shift brief */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
        className="card-surface relative overflow-hidden rounded-2xl border border-border/80 bg-card"
      >
        <div className="bg-grid-fade pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent"
          aria-hidden="true"
        />
        <div className="relative grid gap-6 p-5 md:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <LiveDot tone={derived.overdue.length ? 'warning' : 'success'} />
                {format(new Date(), 'EEEE, MMMM d')}
              </span>
              {user && (
                <span className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                  {ROLE_LABELS[user.role]}
                </span>
              )}
            </div>
            <h1 className="mt-4 text-balance font-display text-3xl font-semibold leading-[1.08] tracking-tight text-foreground md:text-[38px]">
              {greeting()},{' '}
              <span className="text-gradient">{firstName(user?.full_name, user?.email)}</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-[15px]">{brief}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link href="/dashboard/work-orders/new">
                <Button size="lg">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New work order
                </Button>
              </Link>
              <Button size="lg" variant="outline" onClick={() => setRequestOpen(true)} disabled={!user}>
                <Inbox className="h-4 w-4" aria-hidden="true" />
                Report a problem
              </Button>
              <button
                type="button"
                onClick={openCommandPalette}
                className="hidden h-10 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:text-foreground md:inline-flex"
              >
                <kbd className="rounded border border-border bg-background/60 px-1.5 py-0.5 text-[10px] font-medium">⌘K</kbd>
                Quick actions
              </button>
            </div>
          </div>

          <div className="relative rounded-xl border border-border/80 bg-background/50 p-4 backdrop-blur-sm">
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Live workload
              </p>
              <span className="text-[10px] font-medium text-muted-foreground">
                {derived.completedLastWeek.length} closed · 7d
              </span>
            </div>
            <WorkloadRing segments={workloadSegments} />
          </div>
        </div>
      </motion.section>

      {isLoading && !data ? (
        <PageLoading label="Loading your operation…" />
      ) : (
        <>
          <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-5">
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
          </Stagger>

          {isEmptyWorkspace && (
            <Reveal>
              <SectionCard
                title="Get TaskLoop running in your operation"
                description="Four steps to go from empty workspace to a working maintenance program."
              >
                <Stagger className="grid divide-y divide-border/70 md:grid-cols-2 md:divide-x md:divide-y-0" instant>
                  {onboardingSteps.map((item) => {
                    const Icon = item.icon
                    return (
                      <motion.div key={item.step} variants={STAGGER_ITEM} className="group p-5 transition-colors hover:bg-secondary/30">
                        <div className="flex items-start gap-3.5">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold text-primary">{item.step}</span>
                              <p className="text-sm font-semibold text-foreground">{item.title}</p>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                            <Link
                              href={item.href}
                              className="group/link mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                            >
                              {item.cta}
                              <ArrowRight
                                className="h-3.5 w-3.5 transition-transform group-hover/link:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </Link>
                          </div>
                        </div>
                      </motion.div>
                    )
                  })}
                </Stagger>
              </SectionCard>
            </Reveal>
          )}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-6">
              {!isEmptyWorkspace && (
                <AttentionList
                  overdue={derived.overdue}
                  pmOverdue={pmOverdue}
                  pmSoon={pmSoon}
                  lowStock={data?.lowStock ?? []}
                  today={today}
                />
              )}

              <QueueCard
                workOrders={queue}
                title={queueTitle}
                description={
                  isManager
                    ? 'Open work orders, overdue and highest priority first.'
                    : 'Jobs assigned to you, soonest due first.'
                }
                emptyTitle={isManager ? 'The queue is clear' : 'Nothing assigned to you'}
                emptyDescription={
                  isManager
                    ? 'No open work orders. New requests and preventive schedules will land here.'
                    : 'When a work order is assigned to you, it will show up here.'
                }
              />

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
                  <ul className="divide-y divide-border/70">
                    {unassignedQueue.slice(0, 4).map((wo: DashWorkOrder) => (
                      <li key={wo.id}>
                        <Link
                          href={`/dashboard/work-orders/${wo.id}`}
                          className="group flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-secondary/40"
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
              <Reveal delay={0.05}>
                <SectionCard
                  title="Throughput"
                  description="Work orders completed, last 14 days."
                  action={
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">
                      {throughputTotal} closed
                    </span>
                  }
                  bodyClassName="px-2 pb-3 pt-4"
                >
                  <ThroughputChart data={throughput} />
                </SectionCard>
              </Reveal>

              <Reveal delay={0.08}>
                <SectionCard title="Recent activity" description="Latest updates across the operation." bodyClassName="py-1">
                  <ActivityFeed items={data?.recentActivity ?? []} emptyLabel="Activity will appear as work gets done." />
                </SectionCard>
              </Reveal>

              {data && data.lowStock.length > 0 && (
                <Reveal delay={0.1}>
                  <SectionCard title="Reorder parts" description="At or below reorder level.">
                    <ul className="divide-y divide-border/70">
                      {data.lowStock.slice(0, 6).map((item, index) => {
                        const reorder = item.reorder_level ?? 0
                        const ratio = reorder > 0 ? Math.min(100, Math.round((item.quantity_on_hand / reorder) * 100)) : 0
                        return (
                          <li key={item.id} className="px-5 py-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm text-foreground">{item.name}</p>
                                <p className="truncate text-xs text-muted-foreground">
                                  <span className="font-mono">{item.part_number}</span>
                                  {item.location ? ` · ${item.location}` : ''}
                                </p>
                              </div>
                              <span className="shrink-0 text-sm font-semibold tabular-nums text-destructive">
                                {item.quantity_on_hand}
                                <span className="ml-1 text-xs font-normal text-muted-foreground">/ {reorder}</span>
                              </span>
                            </div>
                            <AnimatedBar
                              value={ratio}
                              delay={index * 0.05}
                              className="mt-2"
                              barClassName={item.quantity_on_hand <= 0 ? 'bg-destructive' : 'bg-warning'}
                            />
                          </li>
                        )
                      })}
                    </ul>
                    <div className="border-t border-border/70 px-5 py-3">
                      <Link
                        href="/dashboard/inventory"
                        className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                      >
                        Open parts inventory
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </SectionCard>
                </Reveal>
              )}

              <Reveal delay={0.12}>
                <Card className="p-4">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    <Factory className="h-3.5 w-3.5" aria-hidden="true" />
                    Quick links
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {quickLinks.map((link) => {
                      const Icon = link.icon
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          className="group flex items-center justify-between gap-2 rounded-lg border border-border bg-background/40 px-3 py-2.5 text-sm text-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Icon className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
                            {link.label}
                          </span>
                          <ArrowUpRight
                            className="h-3.5 w-3.5 text-muted-foreground/50 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                            aria-hidden="true"
                          />
                        </Link>
                      )
                    })}
                  </div>
                </Card>
              </Reveal>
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
