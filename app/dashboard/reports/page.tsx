'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { format, startOfMonth, subDays, subMonths } from 'date-fns'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { BarChart3, CalendarCheck2, CheckCircle2, Clock, DollarSign, Timer } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { PmSchedule, User, WorkOrder } from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import {
  PRIORITY_LABELS,
  WORK_TYPE_LABELS,
  formatCurrency,
  formatNumber,
  parseTimestamp,
  personName,
} from '@/lib/format'
import { Card } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { EmptyState, ErrorNotice, PageHeader, PageLoading, SectionCard, StatCard } from '@/components/shared/page-header'
import { AnimatedBar, AnimatedValue, Reveal, Stagger } from '@/components/motion/primitives'

type ReportWorkOrder = Pick<
  WorkOrder,
  | 'id'
  | 'status'
  | 'priority'
  | 'work_type'
  | 'created_at'
  | 'completed_date'
  | 'due_date'
  | 'labor_cost'
  | 'parts_cost'
  | 'asset_id'
  | 'assigned_to'
> & {
  asset: { name: string } | null
  assignee: { full_name: string | null; email: string } | null
}

type ReportData = {
  workOrders: ReportWorkOrder[]
  schedules: Pick<PmSchedule, 'id' | 'is_active' | 'next_due_date'>[]
}

async function loadReports(user: User): Promise<ReportData> {
  const [woRes, pmRes] = await Promise.all([
    supabase
      .from('work_orders')
      .select(
        'id, status, priority, work_type, created_at, completed_date, due_date, labor_cost, parts_cost, asset_id, assigned_to, asset:assets(name), assignee:users!assigned_to(full_name, email)',
      )
      .eq('org_id', user.org_id)
      .order('created_at', { ascending: false })
      .limit(2000),
    supabase.from('pm_schedules').select('id, is_active, next_due_date').eq('org_id', user.org_id),
  ])
  if (woRes.error) throw new Error(woRes.error.message)
  return {
    workOrders: (woRes.data ?? []) as unknown as ReportWorkOrder[],
    schedules: (pmRes.data ?? []) as ReportData['schedules'],
  }
}

const chartConfig = {
  planned: { label: 'Planned', color: 'var(--chart-3)' },
  reactive: { label: 'Reactive', color: 'var(--chart-2)' },
} satisfies ChartConfig

function costOf(wo: ReportWorkOrder) {
  return Number(wo.labor_cost ?? 0) + Number(wo.parts_cost ?? 0)
}

export default function ReportsPage() {
  const { data, error, isLoading } = useOrgQuery('reports', loadReports)
  const workOrders = useMemo(() => data?.workOrders ?? [], [data])
  const schedules = data?.schedules ?? []

  const metrics = useMemo(() => {
    const now = new Date()
    const thirtyAgo = subDays(now, 30)
    const sixtyAgo = subDays(now, 60)
    const ninetyAgo = subDays(now, 90)
    const todayKey = format(now, 'yyyy-MM-dd')

    const completed = workOrders.filter((wo) => wo.status === 'completed' && wo.completed_date)
    const completedWindow = (from: Date, to: Date) =>
      completed.filter((wo) => {
        const date = parseTimestamp(wo.completed_date)
        return date !== null && date >= from && date < to
      })

    const last30 = completedWindow(thirtyAgo, now)
    const prior30 = completedWindow(sixtyAgo, thirtyAgo)

    const withDue = last30.filter((wo) => wo.due_date)
    const onTime = withDue.filter((wo) => wo.completed_date!.slice(0, 10) <= wo.due_date!)
    const onTimeRate = withDue.length ? Math.round((onTime.length / withDue.length) * 100) : null

    const durations = last30
      .map((wo) => {
        const start = parseTimestamp(wo.created_at)
        const end = parseTimestamp(wo.completed_date)
        if (!start || !end) return null
        return Math.max(0, (end.getTime() - start.getTime()) / 86_400_000)
      })
      .filter((value): value is number => value !== null)
    const mttr = durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : null

    const spend = last30.reduce((sum, wo) => sum + costOf(wo), 0)
    const avgCost = last30.length ? spend / last30.length : 0

    const activeSchedules = schedules.filter((schedule) => schedule.is_active)
    const compliantSchedules = activeSchedules.filter((schedule) => schedule.next_due_date >= todayKey)
    const pmCompliance = activeSchedules.length
      ? Math.round((compliantSchedules.length / activeSchedules.length) * 100)
      : null

    // Monthly completion trend, last 6 months
    const monthKeys: { key: string; label: string }[] = []
    for (let i = 5; i >= 0; i -= 1) {
      const month = startOfMonth(subMonths(now, i))
      monthKeys.push({ key: format(month, 'yyyy-MM'), label: format(month, 'MMM') })
    }
    const monthly = monthKeys.map(({ key, label }) => {
      const rows = completed.filter((wo) => wo.completed_date!.slice(0, 7) === key)
      const planned = rows.filter((wo) => wo.work_type !== 'corrective').length
      return { month: label, planned, reactive: rows.length - planned }
    })

    // Work mix in the last 90 days (created)
    const recentTypes = workOrders.filter((wo) => {
      const created = parseTimestamp(wo.created_at)
      return created !== null && created >= ninetyAgo
    })
    const typeMix = (['preventive', 'corrective', 'inspection', 'improvement'] as const).map((type) => ({
      type,
      label: WORK_TYPE_LABELS[type],
      count: recentTypes.filter((wo) => wo.work_type === type).length,
    }))
    const plannedShare = recentTypes.length
      ? Math.round((recentTypes.filter((wo) => wo.work_type !== 'corrective').length / recentTypes.length) * 100)
      : null

    // Spend by asset (90 days, completed)
    const assetSpendMap = new Map<string, { name: string; jobs: number; cost: number }>()
    for (const wo of completedWindow(ninetyAgo, now)) {
      if (!wo.asset_id) continue
      const entry = assetSpendMap.get(wo.asset_id) ?? { name: wo.asset?.name || 'Unknown asset', jobs: 0, cost: 0 }
      entry.jobs += 1
      entry.cost += costOf(wo)
      assetSpendMap.set(wo.asset_id, entry)
    }
    const topAssets = [...assetSpendMap.values()].sort((a, b) => b.cost - a.cost).slice(0, 6)

    // Team workload
    const teamMap = new Map<string, { name: string; open: number; completed: number }>()
    const openStatuses = ['open', 'in_progress', 'on_hold']
    for (const wo of workOrders) {
      if (!wo.assigned_to) continue
      const entry = teamMap.get(wo.assigned_to) ?? {
        name: personName(wo.assignee, 'Team member'),
        open: 0,
        completed: 0,
      }
      if (openStatuses.includes(wo.status)) entry.open += 1
      if (wo.status === 'completed' && wo.completed_date) {
        const done = parseTimestamp(wo.completed_date)
        if (done && done >= ninetyAgo) entry.completed += 1
      }
      teamMap.set(wo.assigned_to, entry)
    }
    const team = [...teamMap.values()].sort((a, b) => b.completed + b.open - (a.completed + a.open)).slice(0, 8)

    const priorityCounts = (['critical', 'high', 'medium', 'low'] as const).map((priority) => ({
      priority,
      label: PRIORITY_LABELS[priority],
      open: workOrders.filter(
        (wo) => wo.priority === priority && openStatuses.includes(wo.status),
      ).length,
    }))

    return {
      completedLast30: last30.length,
      completedPrior30: prior30.length,
      onTimeRate,
      onTimeRatio: `${onTime.length}/${withDue.length}`,
      mttr,
      spend,
      avgCost,
      pmCompliance,
      overduePm: activeSchedules.length - compliantSchedules.length,
      monthly,
      typeMix,
      plannedShare,
      topAssets,
      team,
      priorityCounts,
      totalCompleted: completed.length,
    }
  }, [workOrders, schedules])

  if (isLoading && !data) return <PageLoading label="Crunching the numbers…" />

  const hasData = workOrders.length > 0 || schedules.length > 0
  const maxTypeCount = Math.max(1, ...metrics.typeMix.map((entry) => entry.count))

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analyze"
        title="Reports"
        description="Live reliability metrics calculated from your work orders — no estimates, no placeholder numbers. Performance cards cover the last 30 days; trend charts cover 6 months."
      />

      {error && <ErrorNotice message={error.message} />}

      {!hasData ? (
        <Card className="py-0">
          <EmptyState
            icon={BarChart3}
            title="No maintenance data yet"
            description="Reports fill in as work orders are created and completed. Start by logging a job or adding a preventive schedule."
            action={
              <Link href="/dashboard/work-orders/new" className="text-sm font-medium text-primary hover:underline">
                Create a work order
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard
              label="Completed (30 days)"
              value={metrics.completedLast30}
              hint={
                metrics.completedLast30 === metrics.completedPrior30
                  ? 'Same as prior 30 days'
                  : `${metrics.completedLast30 > metrics.completedPrior30 ? '+' : ''}${metrics.completedLast30 - metrics.completedPrior30} vs prior 30 days`
              }
              icon={CheckCircle2}
            />
            <StatCard
              label="On-time rate"
              value={metrics.onTimeRate === null ? '—' : `${metrics.onTimeRate}%`}
              hint={metrics.onTimeRate === null ? 'No due dates in period' : `${metrics.onTimeRatio} closed by due date`}
              tone={metrics.onTimeRate !== null && metrics.onTimeRate < 80 ? 'warning' : 'default'}
              icon={CalendarCheck2}
            />
            <StatCard
              label="Mean repair time"
              value={metrics.mttr === null ? '—' : `${metrics.mttr.toFixed(1)}d`}
              hint="Created to completed"
              icon={Timer}
            />
            <StatCard
              label="Maint. spend"
              value={formatCurrency(metrics.spend, { compact: true })}
              hint={`Avg ${formatCurrency(metrics.avgCost)} per work order`}
              icon={DollarSign}
            />
            <StatCard
              label="PM compliance"
              value={metrics.pmCompliance === null ? '—' : `${metrics.pmCompliance}%`}
              hint={
                metrics.pmCompliance === null
                  ? 'No active schedules'
                  : metrics.overduePm
                    ? `${metrics.overduePm} schedule${metrics.overduePm === 1 ? '' : 's'} overdue`
                    : 'All schedules on time'
              }
              tone={metrics.overduePm > 0 ? 'danger' : 'default'}
              icon={Clock}
            />
          </Stagger>

          <Reveal className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <SectionCard
              title="Completed work orders"
              description="Last 6 months, split into planned work and reactive repairs."
            >
              <div className="px-3 pb-4 pt-5 md:px-5">
                <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
                  <BarChart data={metrics.monthly} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="planned" stackId="jobs" fill="var(--color-planned)" radius={[0, 0, 4, 4]} />
                    <Bar dataKey="reactive" stackId="jobs" fill="var(--color-reactive)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartContainer>
                <div className="mt-3 flex items-center gap-5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-chart-3" aria-hidden="true" />
                    Planned (PM, inspections, improvements)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-chart-2" aria-hidden="true" />
                    Reactive repairs
                  </span>
                </div>
              </div>
            </SectionCard>

            <SectionCard
              title="Work mix"
              description="Work orders created in the last 90 days."
            >
              <div className="space-y-4 px-5 py-5">
                {metrics.typeMix.map((entry, index) => (
                  <div key={entry.type}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-foreground">{entry.label}</span>
                      <span className="font-medium tabular-nums text-foreground">{entry.count}</span>
                    </div>
                    <AnimatedBar
                      value={Math.round((entry.count / maxTypeCount) * 100)}
                      delay={index * 0.06}
                      className="mt-1.5"
                      barClassName={entry.type === 'corrective' ? 'bg-chart-2' : 'bg-chart-3'}
                    />
                  </div>
                ))}
                <div className="border-t border-border pt-4 text-sm text-muted-foreground">
                  {metrics.plannedShare === null ? (
                    'No work orders created in the last 90 days.'
                  ) : (
                    <>
                      <span className="font-display text-2xl font-semibold tabular-nums text-foreground">
                        {metrics.plannedShare}%
                      </span>{' '}
                      planned — the rest is reactive. Higher planned share means fewer surprise breakdowns.
                    </>
                  )}
                </div>
              </div>
            </SectionCard>
          </Reveal>

          <Reveal className="grid gap-6 lg:grid-cols-2">
            <SectionCard
              title="Maintenance spend by asset"
              description="Completed work in the last 90 days (labor + parts)."
            >
              {metrics.topAssets.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted-foreground">
                  No completed work on assets in the last 90 days.
                </p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {metrics.topAssets.map((asset) => (
                    <li key={asset.name} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-secondary/30">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{asset.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {asset.jobs} completed {asset.jobs === 1 ? 'job' : 'jobs'}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                        {formatCurrency(asset.cost)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard
              title="Team workload"
              description="Open assignments and completions in the last 90 days."
            >
              {metrics.team.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted-foreground">
                  No work orders have been assigned to team members yet.
                </p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {metrics.team.map((member) => (
                    <li key={member.name} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-secondary/30">
                      <p className="min-w-0 truncate text-sm font-medium text-foreground">{member.name}</p>
                      <div className="flex shrink-0 items-center gap-4 text-xs text-muted-foreground">
                        <span>
                          <span className="font-medium tabular-nums text-foreground">{member.open}</span> open
                        </span>
                        <span>
                          <span className="font-medium tabular-nums text-foreground">{member.completed}</span> completed
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </Reveal>

          <Reveal>
            <SectionCard title="Open work by priority" description="Current backlog across the team.">
              <div className="grid grid-cols-2 divide-border md:grid-cols-4 md:divide-x">
                {metrics.priorityCounts.map((entry) => (
                  <div key={entry.priority} className="px-5 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      {entry.label}
                    </p>
                    <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-foreground">
                      <AnimatedValue value={formatNumber(entry.open)} />
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>
          </Reveal>
        </>
      )}
    </div>
  )
}
