'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Factory,
  Inbox,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  UserCheck,
  UserRound,
  XCircle,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type {
  InventoryItem,
  User,
  WorkOrder,
  WorkOrderActivity,
  WorkOrderComment,
  WorkOrderItem,
  WorkOrderTask,
} from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import { friendlyError } from '@/lib/errors'
import {
  PRIORITIES,
  PRIORITY_LABELS,
  SOURCE_LABELS,
  WORK_TYPE_LABELS,
  canExecute,
  canManage,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatHours,
  isClosedStatus,
  personName,
} from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DueLabel, PriorityBadge, StatusBadge, WorkTypeTag } from '@/components/shared/badges'
import { ErrorNotice, PageLoading, SectionCard } from '@/components/shared/page-header'
import { MetaRow, selectClassName } from '@/components/shared/form'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { ActivityFeed } from '@/components/work-orders/activity-feed'
import { WorkOrderChecklist } from '@/components/work-orders/work-order-checklist'
import { WorkOrderParts } from '@/components/work-orders/work-order-parts'
import { WorkOrderComments } from '@/components/work-orders/work-order-comments'
import { CompleteWorkOrderDialog, type CompletionValues } from '@/components/work-orders/complete-work-order-dialog'
import { EditWorkOrderDialog, type WorkOrderEditValues } from '@/components/work-orders/edit-work-order-dialog'
import { EASE_OUT, Reveal } from '@/components/motion/primitives'

type Person = { full_name: string | null; email: string } | null

type Member = { id: string; full_name: string | null; email: string; role: string }

type DetailData = {
  wo: WorkOrder & {
    asset: { id: string; name: string; asset_number: string; location: string | null } | null
    assignee: Person
    creator: Person
    completer: Person
    schedule: { id: string; title: string } | null
  }
  tasks: WorkOrderTask[]
  comments: (WorkOrderComment & { author: Person })[]
  activity: (WorkOrderActivity & { actor: Person })[]
  items: (WorkOrderItem & { item: { name: string | null; part_number: string | null; unit_cost: number | null } | null })[]
  members: Member[]
  assets: { id: string; name: string; asset_number: string }[]
  inventory: Pick<InventoryItem, 'id' | 'name' | 'part_number' | 'quantity_on_hand' | 'unit_cost'>[]
}

async function loadDetail(user: User, id: string): Promise<DetailData> {
  const [woRes, tasksRes, commentsRes, activityRes, itemsRes, membersRes, inventoryRes, assetsRes] = await Promise.all([
    supabase
      .from('work_orders')
      .select(
        '*, asset:assets(id, name, asset_number, location), assignee:users!assigned_to(full_name, email), creator:users!created_by(full_name, email), completer:users!completed_by(full_name, email), schedule:pm_schedules(id, title)',
      )
      .eq('id', id)
      .eq('org_id', user.org_id)
      .maybeSingle(),
    supabase.from('work_order_tasks').select('*').eq('work_order_id', id).order('position', { ascending: true }),
    supabase
      .from('work_order_comments')
      .select('*, author:users!author_id(full_name, email)')
      .eq('work_order_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('work_order_activity')
      .select('*, actor:users!actor_id(full_name, email)')
      .eq('work_order_id', id)
      .order('created_at', { ascending: false })
      .limit(40),
    supabase
      .from('work_order_items')
      .select('*, item:inventory(name, part_number, unit_cost)')
      .eq('work_order_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('users')
      .select('id, full_name, email, role')
      .eq('org_id', user.org_id)
      .eq('status', 'active')
      .order('full_name'),
    supabase
      .from('inventory')
      .select('id, name, part_number, quantity_on_hand, unit_cost')
      .eq('org_id', user.org_id)
      .order('name'),
    supabase
      .from('assets')
      .select('id, name, asset_number')
      .eq('org_id', user.org_id)
      .order('name'),
  ])

  if (woRes.error) throw new Error(woRes.error.message)
  if (!woRes.data) throw new Error('Work order not found, or you do not have access to it.')

  return {
    wo: woRes.data as DetailData['wo'],
    tasks: (tasksRes.data ?? []) as WorkOrderTask[],
    comments: (commentsRes.data ?? []) as DetailData['comments'],
    activity: (activityRes.data ?? []) as DetailData['activity'],
    items: (itemsRes.data ?? []) as DetailData['items'],
    members: (membersRes.data ?? []) as Member[],
    inventory: (inventoryRes.data ?? []) as DetailData['inventory'],
    assets: (assetsRes.data ?? []) as DetailData['assets'],
  }
}

export default function WorkOrderDetailPage() {
  const params = useParams<{ id: string }>()
  const id = typeof params.id === 'string' ? params.id : ''
  const { data, error, isLoading, user, mutate } = useOrgQuery<DetailData>(
    id ? `work-order:${id}` : null,
    (u) => loadDetail(u, id),
  )
  const [busy, setBusy] = useState<string | null>(null)
  const [completeOpen, setCompleteOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  const run = async (key: string, fn: () => Promise<void>, successMessage?: string) => {
    setBusy(key)
    try {
      await fn()
      if (successMessage) toast.success(successMessage)
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'That action did not go through'))
    } finally {
      setBusy(null)
    }
  }

  const updateWo = (key: string, patch: Record<string, unknown>, successMessage?: string) =>
    run(
      key,
      async () => {
        const { error: updateError } = await supabase.from('work_orders').update(patch).eq('id', id)
        if (updateError) throw updateError
      },
      successMessage,
    )

  const handleComplete = async (values: CompletionValues) => {
    setBusy('complete')
    try {
      const { error: rpcError } = await supabase.rpc('complete_work_order', {
        p_work_order: id,
        p_summary: values.summary,
        p_actual_hours: values.actualHours,
        p_labor_cost: values.laborCost,
      })
      if (rpcError) throw rpcError
      toast.success('Work order completed and added to the asset history')
      setCompleteOpen(false)
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not complete the work order'))
    } finally {
      setBusy(null)
    }
  }

  if (isLoading && !data) {
    return <PageLoading label="Loading work order…" />
  }

  if ((error && !data) || (!data && !isLoading)) {
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/work-orders"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Work orders
        </Link>
        <ErrorNotice message={error?.message || 'Work order not found.'} />
      </div>
    )
  }

  if (!data || !user) return null

  const { wo, tasks, comments, activity, items, members, inventory, assets } = data

  const handleEdit = async (values: WorkOrderEditValues) => {
    setBusy('edit')
    try {
      const { error: updateError } = await supabase
        .from('work_orders')
        .update(values)
        .eq('id', id)
        .eq('org_id', wo.org_id)
      if (updateError) throw updateError
      toast.success('Work order updated')
      setEditOpen(false)
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not update the work order'))
    } finally {
      setBusy(null)
    }
  }
  const isManager = canManage(user.role)
  const closed = isClosedStatus(wo.status)
  const execute = canExecute(user.role, user.id, wo.assigned_to)
  const canEditTasks = execute && !closed
  const totalCost = Number(wo.labor_cost ?? 0) + Number(wo.parts_cost ?? 0)
  const primaryAction = wo.status === 'in_progress' || wo.status === 'on_hold'

  const showChecklist = tasks.length > 0 || canEditTasks

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/work-orders"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Work orders
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="card-surface relative overflow-hidden rounded-2xl border border-border/80 bg-card p-5 md:p-6"
      >
        <div className="bg-grid-fade pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-muted-foreground">{wo.wo_number}</span>
            <StatusBadge status={wo.status} />
            <PriorityBadge priority={wo.priority} />
            <WorkTypeTag type={wo.work_type} />
          </div>
          <h1 className="mt-2 text-2xl font-semibold text-balance text-foreground md:text-3xl">{wo.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {wo.asset ? (
              <Link
                href={`/dashboard/assets/${wo.asset.id}`}
                className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary"
              >
                <Factory className="h-3.5 w-3.5" aria-hidden="true" />
                {wo.asset.name}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Factory className="h-3.5 w-3.5" aria-hidden="true" />
                No asset linked
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              {wo.assignee ? personName(wo.assignee) : 'Unassigned'}
            </span>
            {!closed && <DueLabel wo={wo} />}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isManager && (
            <Button variant="outline" onClick={() => setEditOpen(true)} disabled={busy !== null}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit
            </Button>
          )}
          {closed ? (
            isManager && (
              <Button
                variant="outline"
                onClick={() =>
                  updateWo(
                    'reopen',
                    { status: 'in_progress', completed_date: null, completed_by: null },
                    'Work order reopened',
                  )
                }
                disabled={busy !== null}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reopen work order
              </Button>
            )
          ) : (
            <>
              {wo.status === 'open' && user.role === 'technician' && !wo.assigned_to && (
                <Button
                  onClick={() =>
                    updateWo('claim', { assigned_to: user.id, status: 'in_progress' }, 'Work order claimed — good luck')
                  }
                  disabled={busy !== null}
                >
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  Claim &amp; start
                </Button>
              )}
              {wo.status === 'open' && execute && (wo.assigned_to || isManager) && (
                <Button
                  onClick={() => updateWo('start', { status: 'in_progress' }, 'Work started')}
                  disabled={busy !== null}
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Start work
                </Button>
              )}
              {wo.status === 'in_progress' && execute && (
                <Button
                  variant="outline"
                  onClick={() => updateWo('hold', { status: 'on_hold' }, 'Work order put on hold')}
                  disabled={busy !== null}
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  Put on hold
                </Button>
              )}
              {wo.status === 'on_hold' && execute && (
                <Button
                  variant="outline"
                  onClick={() => updateWo('resume', { status: 'in_progress' }, 'Work resumed')}
                  disabled={busy !== null}
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Resume
                </Button>
              )}
              {primaryAction && execute && (
                <Button onClick={() => setCompleteOpen(true)} disabled={busy !== null}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Complete
                </Button>
              )}
              {isManager && (
                <ConfirmButton
                  trigger={
                    <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Cancel
                    </Button>
                  }
                  title="Cancel this work order?"
                  description="The job stays on record but is removed from the active queue. You can still see it under Cancelled."
                  confirmLabel="Cancel work order"
                  destructive
                  onConfirm={() => updateWo('cancel', { status: 'cancelled' }, 'Work order cancelled')}
                />
              )}
            </>
          )}
        </div>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <SectionCard title="Work scope">
            <div className="space-y-4 px-5 py-4">
              {wo.description ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{wo.description}</p>
              ) : (
                <p className="text-sm text-muted-foreground">No description was added to this work order.</p>
              )}
              {wo.notes && (
                <div className="rounded-lg border border-border bg-muted/50 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Completion notes
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{wo.notes}</p>
                </div>
              )}
            </div>
          </SectionCard>

          {showChecklist && (
            <SectionCard
              title="Checklist"
              description={
                wo.schedule
                  ? `Steps from ${wo.schedule.title}`
                  : 'Break the job into steps so nothing gets missed.'
              }
            >
              <WorkOrderChecklist
                tasks={tasks}
                canEdit={canEditTasks}
                closed={closed}
                workOrderId={wo.id}
                orgId={wo.org_id}
                userId={user.id}
                onChanged={() => mutate()}
              />
            </SectionCard>
          )}

          <SectionCard title="Parts used" description="Stock is deducted from inventory the moment a part is issued.">
            <WorkOrderParts
              items={items}
              inventory={inventory}
              canEdit={execute && !closed}
              closed={closed}
              workOrderId={wo.id}
              onChanged={() => mutate()}
            />
          </SectionCard>

          <SectionCard title="Team updates" description="Notes, context, and hand-off comments for this job.">
            <WorkOrderComments
              comments={comments}
              workOrderId={wo.id}
              orgId={wo.org_id}
              userId={user.id}
              onChanged={() => mutate()}
            />
          </SectionCard>
        </div>

        <Reveal className="min-w-0 space-y-6" delay={0.06}>
          <SectionCard title="Details">
            <dl className="divide-y divide-border px-5 py-1">
              <MetaRow label="Asset">
                {wo.asset ? (
                  <Link href={`/dashboard/assets/${wo.asset.id}`} className="font-medium text-primary hover:underline">
                    {wo.asset.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">None</span>
                )}
              </MetaRow>

              {isManager && !closed ? (
                <>
                  <div className="py-2">
                    <MetaRow label="Assignee">
                      <select
                        aria-label="Assignee"
                        value={wo.assigned_to ?? ''}
                        onChange={(event) =>
                          updateWo('assign', { assigned_to: event.target.value || null }, 'Assignee updated')
                        }
                        disabled={busy !== null}
                        className={`${selectClassName} h-8 text-sm`}
                      >
                        <option value="">Unassigned</option>
                        {members
                          .filter((member) => member.role !== 'viewer')
                          .map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.full_name || member.email}
                            </option>
                          ))}
                      </select>
                    </MetaRow>
                  </div>
                  <div className="py-2">
                    <MetaRow label="Priority">
                      <select
                        aria-label="Priority"
                        value={wo.priority}
                        onChange={(event) =>
                          updateWo('priority', { priority: event.target.value }, 'Priority updated')
                        }
                        disabled={busy !== null}
                        className={`${selectClassName} h-8 text-sm`}
                      >
                        {PRIORITIES.map((value) => (
                          <option key={value} value={value}>
                            {PRIORITY_LABELS[value]}
                          </option>
                        ))}
                      </select>
                    </MetaRow>
                  </div>
                  <div className="py-2">
                    <MetaRow label="Due date">
                      <Input
                        aria-label="Due date"
                        type="date"
                        value={wo.due_date ?? ''}
                        onChange={(event) =>
                          updateWo('due', { due_date: event.target.value || null }, 'Due date updated')
                        }
                        disabled={busy !== null}
                        className="h-8 text-sm"
                      />
                    </MetaRow>
                  </div>
                </>
              ) : (
                <>
                  <MetaRow label="Assignee">
                    {wo.assignee ? personName(wo.assignee) : <span className="text-muted-foreground">Unassigned</span>}
                  </MetaRow>
                  <MetaRow label="Priority">{PRIORITY_LABELS[wo.priority]}</MetaRow>
                  <MetaRow label="Due date">
                    {wo.due_date ? formatDate(wo.due_date) : <span className="text-muted-foreground">None</span>}
                  </MetaRow>
                </>
              )}

              <MetaRow label="Work type">{WORK_TYPE_LABELS[wo.work_type]}</MetaRow>
              <MetaRow label="Estimated">
                {wo.estimated_hours !== null ? formatHours(wo.estimated_hours) : <span className="text-muted-foreground">—</span>}
              </MetaRow>
              <MetaRow label="Source">
                {wo.schedule ? (
                  <Link href="/dashboard/pm" className="inline-flex items-center gap-1 text-primary hover:underline">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    {wo.schedule.title}
                  </Link>
                ) : wo.request_id ? (
                  <Link href="/dashboard/requests" className="inline-flex items-center gap-1 text-primary hover:underline">
                    <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                    Work request
                  </Link>
                ) : (
                  SOURCE_LABELS[wo.source] || wo.source
                )}
              </MetaRow>
              <MetaRow label="Created">
                <span className="text-muted-foreground">
                  {wo.creator ? personName(wo.creator, 'Team member') : 'Team member'} · {formatDate(wo.created_at)}
                </span>
              </MetaRow>
              {wo.started_at && (
                <MetaRow label="Started">
                  <span className="text-muted-foreground">{formatDateTime(wo.started_at)}</span>
                </MetaRow>
              )}
              {wo.status === 'completed' && wo.completed_date && (
                <MetaRow label="Completed">
                  <span className="text-muted-foreground">
                    {wo.completer ? personName(wo.completer, 'Team member') : 'Team member'} ·{' '}
                    {formatDateTime(wo.completed_date)}
                  </span>
                </MetaRow>
              )}
            </dl>
          </SectionCard>

          <SectionCard title="Time & cost">
            <dl className="divide-y divide-border px-5 py-1">
              <MetaRow label="Estimated hours">
                {wo.estimated_hours !== null ? formatHours(wo.estimated_hours) : <span className="text-muted-foreground">—</span>}
              </MetaRow>
              <MetaRow label="Actual hours">
                {wo.actual_hours !== null ? formatHours(wo.actual_hours) : <span className="text-muted-foreground">—</span>}
              </MetaRow>
              <MetaRow label="Labor cost">
                <span className="tabular-nums">{formatCurrency(wo.labor_cost)}</span>
              </MetaRow>
              <MetaRow label="Parts cost">
                <span className="tabular-nums">{formatCurrency(wo.parts_cost)}</span>
              </MetaRow>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">Total cost</dt>
                <dd className="font-display text-lg font-semibold tabular-nums text-foreground">
                  {formatCurrency(totalCost)}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard title="Activity" bodyClassName="py-1">
            <ActivityFeed items={activity} />
          </SectionCard>
        </Reveal>
      </div>

      <CompleteWorkOrderDialog
        open={completeOpen}
        onOpenChange={setCompleteOpen}
        estimatedHours={wo.estimated_hours}
        defaultHours={wo.actual_hours ?? wo.estimated_hours}
        busy={busy === 'complete'}
        onConfirm={handleComplete}
      />

      {isManager && (
        <EditWorkOrderDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          workOrder={wo}
          assets={assets}
          members={members}
          busy={busy === 'edit'}
          onSave={handleEdit}
        />
      )}
    </div>
  )
}
