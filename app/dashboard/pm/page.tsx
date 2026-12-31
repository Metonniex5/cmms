'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarClock, Pause, Pencil, Play, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Asset, PmSchedule, User } from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import { friendlyError } from '@/lib/errors'
import {
  addDays,
  canManage,
  daysUntilDate,
  formatDate,
  frequencyLabel,
  personName,
  toDateInputValue,
} from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorNotice, PageHeader, PageLoading, SectionCard, StatCard } from '@/components/shared/page-header'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { PmScheduleDialog } from '@/components/pm/pm-schedule-dialog'
import { Stagger, StaggerItem } from '@/components/motion/primitives'
import { cn } from '@/lib/utils'

type PmRow = PmSchedule & {
  asset: { id: string; name: string } | null
  assignee: { full_name: string | null; email: string } | null
}

type PmData = {
  schedules: PmRow[]
  assets: Pick<Asset, 'id' | 'name' | 'asset_number' | 'location'>[]
  members: Pick<User, 'id' | 'full_name' | 'email' | 'role'>[]
}

async function loadPm(user: User): Promise<PmData> {
  const [pmRes, assetsRes, membersRes] = await Promise.all([
    supabase
      .from('pm_schedules')
      .select('*, asset:assets(id, name), assignee:users!assigned_to(full_name, email)')
      .eq('org_id', user.org_id)
      .order('next_due_date', { ascending: true }),
    supabase.from('assets').select('id, name, asset_number, location').eq('org_id', user.org_id).order('name'),
    supabase
      .from('users')
      .select('id, full_name, email, role')
      .eq('org_id', user.org_id)
      .eq('status', 'active')
      .order('full_name'),
  ])
  if (pmRes.error) throw new Error(pmRes.error.message)
  return {
    schedules: (pmRes.data ?? []) as PmRow[],
    assets: (assetsRes.data ?? []) as PmData['assets'],
    members: (membersRes.data ?? []) as PmData['members'],
  }
}

function dueTone(nextDue: string, active: boolean): { text: string; className: string } {
  const days = daysUntilDate(nextDue)
  if (!active) return { text: 'Paused', className: 'text-muted-foreground' }
  if (days === null) return { text: formatDate(nextDue), className: 'text-muted-foreground' }
  if (days < 0) return { text: `Due ${Math.abs(days)}d ago`, className: 'text-destructive font-medium' }
  if (days === 0) return { text: 'Due today', className: 'text-accent-foreground dark:text-warning font-medium' }
  if (days <= 7) return { text: `Due in ${days}d`, className: 'text-accent-foreground dark:text-warning font-medium' }
  return { text: `Due ${formatDate(nextDue)}`, className: 'text-muted-foreground' }
}

export default function PreventiveMaintenancePage() {
  const { data, error, isLoading, user, mutate } = useOrgQuery('pm-schedules', loadPm)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<PmSchedule | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const isManager = canManage(user?.role)
  const schedules = useMemo(() => data?.schedules ?? [], [data])

  const stats = useMemo(() => {
    const active = schedules.filter((schedule) => schedule.is_active)
    const horizon = toDateInputValue(addDays(new Date(), 7))
    const today = toDateInputValue(new Date())
    return {
      active: active.length,
      dueSoon: active.filter((schedule) => schedule.next_due_date <= horizon).length,
      overdue: active.filter((schedule) => schedule.next_due_date < today).length,
      generatedThisMonth: schedules.filter(
        (schedule) =>
          schedule.last_generated_date && schedule.last_generated_date.slice(0, 7) === today.slice(0, 7),
      ).length,
    }
  }, [schedules])

  const runDue = async () => {
    setBusy('run')
    try {
      const { data: created, error: rpcError } = await supabase.rpc('generate_due_pm_work_orders')
      if (rpcError) throw rpcError
      const count = Number(created ?? 0)
      toast.success(count > 0 ? `${count} work ${count === 1 ? 'order' : 'orders'} generated` : 'Nothing is due right now')
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not generate preventive work orders'))
    } finally {
      setBusy(null)
    }
  }

  const toggleActive = async (schedule: PmRow) => {
    setBusy(schedule.id)
    try {
      const { error: updateError } = await supabase
        .from('pm_schedules')
        .update({ is_active: !schedule.is_active })
        .eq('id', schedule.id)
      if (updateError) throw updateError
      toast.success(schedule.is_active ? 'Schedule paused' : 'Schedule activated')
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not update the schedule'))
    } finally {
      setBusy(null)
    }
  }

  const remove = async (schedule: PmRow) => {
    try {
      const { error: deleteError } = await supabase.from('pm_schedules').delete().eq('id', schedule.id)
      if (deleteError) throw deleteError
      toast.success('Schedule deleted')
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not delete the schedule'))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operate"
        title="Preventive maintenance"
        description="Recurring jobs that turn themselves into work orders before something breaks. Checklists are copied onto every generated work order."
        actions={
          <>
            {isManager && (
              <Button variant="outline" onClick={runDue} disabled={busy !== null}>
                <RefreshCw className={cn('h-4 w-4', busy === 'run' && 'animate-spin')} aria-hidden="true" />
                Generate due work orders
              </Button>
            )}
            {isManager && (
              <Button
                onClick={() => {
                  setEditing(null)
                  setDialogOpen(true)
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New schedule
              </Button>
            )}
          </>
        }
      />

      {error && <ErrorNotice message={error.message} />}

      {schedules.length > 0 && (
        <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Active schedules" value={stats.active} icon={CalendarClock} />
          <StatCard
            label="Due within 7 days"
            value={stats.dueSoon}
            hint={stats.dueSoon > 0 ? 'Generates on the next run' : 'Nothing due soon'}
            tone={stats.dueSoon > 0 ? 'warning' : 'default'}
          />
          <StatCard
            label="Overdue"
            value={stats.overdue}
            hint={stats.overdue > 0 ? 'Schedules past their due date' : 'All caught up'}
            tone={stats.overdue > 0 ? 'danger' : 'success'}
          />
          <StatCard label="Generated this month" value={stats.generatedThisMonth} />
        </Stagger>
      )}

      {isLoading ? (
        <PageLoading label="Loading schedules…" />
      ) : schedules.length === 0 ? (
        <Card className="py-0">
          <EmptyState
            icon={CalendarClock}
            title="No preventive schedules yet"
            description="Set up recurring maintenance like monthly inspections or quarterly servicing. TaskLoop will create the work orders for you."
            action={
              isManager ? (
                <Button
                  onClick={() => {
                    setEditing(null)
                    setDialogOpen(true)
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create schedule
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">Ask an admin or supervisor to set one up.</p>
              )
            }
          />
        </Card>
      ) : (
        <SectionCard title="Schedules" description="Ordered by next due date.">
          <Stagger instant className="divide-y divide-border/70">
          {schedules.map((schedule) => {
            const tone = dueTone(schedule.next_due_date, schedule.is_active)
            return (
              <StaggerItem key={schedule.id} className={cn('flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-secondary/20 md:flex-row md:items-center md:justify-between md:px-5', !schedule.is_active && 'opacity-70')}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-medium text-foreground">{schedule.title}</h3>
                    <span className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {frequencyLabel(schedule.frequency_interval, schedule.frequency_unit)}
                    </span>
                    {!schedule.is_active && (
                      <span className="inline-flex items-center rounded-md border border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Paused
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {schedule.asset ? (
                      <Link href={`/dashboard/assets/${schedule.asset.id}`} className="font-medium text-foreground hover:text-primary">
                        {schedule.asset.name}
                      </Link>
                    ) : (
                      'No asset'
                    )}
                    <span className="mx-1.5 text-border">/</span>
                    {schedule.assignee ? personName(schedule.assignee) : 'Unassigned'}
                    {schedule.checklist?.length > 0 && (
                      <>
                        <span className="mx-1.5 text-border">/</span>
                        {schedule.checklist.length} checklist {schedule.checklist.length === 1 ? 'step' : 'steps'}
                      </>
                    )}
                  </p>
                  <p className="mt-1.5 text-xs">
                    <span className={tone.className}>{tone.text}</span>
                    {schedule.last_generated_date && (
                      <span className="text-muted-foreground"> · Last work order generated {formatDate(schedule.last_generated_date)}</span>
                    )}
                  </p>
                </div>

                {isManager && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(schedule)
                        setDialogOpen(true)
                      }}
                      disabled={busy === schedule.id}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleActive(schedule)}
                      disabled={busy === schedule.id}
                    >
                      {schedule.is_active ? (
                        <>
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Activate
                        </>
                      )}
                    </Button>
                    <ConfirmButton
                      trigger={
                        <Button size="icon" variant="ghost" aria-label={`Delete ${schedule.title}`} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      }
                      title={`Delete "${schedule.title}"?`}
                      description="Work orders that were already generated stay on record. This schedule will stop creating new ones."
                      confirmLabel="Delete schedule"
                      destructive
                      onConfirm={() => remove(schedule)}
                    />
                  </div>
                )}
              </StaggerItem>
            )
          })}
          </Stagger>
        </SectionCard>
      )}

      {user && isManager && (
        <PmScheduleDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          schedule={editing}
          assets={data?.assets ?? []}
          members={data?.members ?? []}
          orgId={user.org_id}
          userId={user.id}
          onSaved={() => mutate()}
        />
      )}
    </div>
  )
}
