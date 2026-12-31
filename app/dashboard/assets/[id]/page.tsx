'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, CalendarClock, ClipboardList, DollarSign, Pencil, Plus, QrCode, Wrench } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type {
  Asset,
  MaintenanceHistoryEntry,
  PmSchedule,
  User,
  WorkOrder,
} from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import {
  canManage,
  daysUntilDate,
  formatCurrency,
  formatDate,
  formatRelative,
  frequencyLabel,
  isClosedStatus,
  personName,
} from '@/lib/format'
import { Button } from '@/components/ui/button'
import { CriticalityBadge, DueLabel, PriorityBadge, StatusBadge } from '@/components/shared/badges'
import { EmptyState, ErrorNotice, PageLoading, SectionCard, StatCard } from '@/components/shared/page-header'
import { MetaRow } from '@/components/shared/form'
import { AssetLabelDialog } from '@/components/assets/asset-label-dialog'
import { Stagger } from '@/components/motion/primitives'

type AssetDetailData = {
  asset: Asset & { parent: { id: string; name: string } | null }
  workOrders: (WorkOrder & { assignee: { full_name: string | null; email: string } | null })[]
  schedules: PmSchedule[]
  history: (MaintenanceHistoryEntry & {
    technician: { full_name: string | null; email: string } | null
    work_order: { id: string; wo_number: string; title: string } | null
  })[]
}

async function loadAsset(user: User, id: string): Promise<AssetDetailData> {
  const [assetRes, woRes, pmRes, historyRes] = await Promise.all([
    supabase
      .from('assets')
      .select('*, parent:assets!parent_id(id, name)')
      .eq('id', id)
      .eq('org_id', user.org_id)
      .maybeSingle(),
    supabase
      .from('work_orders')
      .select('*, assignee:users!assigned_to(full_name, email)')
      .eq('asset_id', id)
      .eq('org_id', user.org_id)
      .order('created_at', { ascending: false })
      .limit(60),
    supabase.from('pm_schedules').select('*').eq('asset_id', id).order('next_due_date'),
    supabase
      .from('maintenance_history')
      .select(
        '*, technician:users!technician_id(full_name, email), work_order:work_orders(id, wo_number, title)',
      )
      .eq('asset_id', id)
      .eq('org_id', user.org_id)
      .order('maintenance_date', { ascending: false })
      .limit(50),
  ])

  if (assetRes.error) throw new Error(assetRes.error.message)
  if (!assetRes.data) throw new Error('Asset not found, or you do not have access to it.')

  const rawAsset = assetRes.data as Omit<AssetDetailData['asset'], 'parent'> & {
    parent: AssetDetailData['asset']['parent'] | AssetDetailData['asset']['parent'][]
  }
  const parent = Array.isArray(rawAsset.parent) ? (rawAsset.parent[0] ?? null) : (rawAsset.parent ?? null)

  return {
    asset: { ...rawAsset, parent },
    workOrders: (woRes.data ?? []) as AssetDetailData['workOrders'],
    schedules: (pmRes.data ?? []) as PmSchedule[],
    history: (historyRes.data ?? []) as AssetDetailData['history'],
  }
}

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>()
  const id = typeof params.id === 'string' ? params.id : ''
  const { data, error, isLoading, user } = useOrgQuery<AssetDetailData>(
    id ? `asset:${id}` : null,
    (u) => loadAsset(u, id),
  )
  const [labelOpen, setLabelOpen] = useState(false)

  if (isLoading && !data) return <PageLoading label="Loading asset…" />

  if ((error && !data) || (!data && !isLoading)) {
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/assets"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Assets
        </Link>
        <ErrorNotice message={error?.message || 'Asset not found.'} />
      </div>
    )
  }

  if (!data || !user) return null

  const { asset, workOrders, schedules, history } = data
  const isManager = canManage(user.role)
  const openOrders = workOrders.filter((wo) => !isClosedStatus(wo.status))
  const completedOrders = workOrders.filter((wo) => wo.status === 'completed')
  const activeSchedules = schedules.filter((schedule) => schedule.is_active)
  const totalCost = history.reduce((sum, entry) => sum + Number(entry.cost ?? 0), 0)

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/assets"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Assets
      </Link>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold text-muted-foreground">{asset.asset_number}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-balance text-foreground md:text-3xl">{asset.name}</h1>
            <CriticalityBadge criticality={asset.criticality} />
            {asset.status !== 'active' && (
              <span className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
                {asset.status}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {[asset.equipment_type, asset.location].filter(Boolean).join(' · ') || 'No equipment type or location set'}
            {asset.parent && (
              <>
                <span className="mx-1.5 text-border">/</span>
                Part of{' '}
                <Link href={`/dashboard/assets/${asset.parent.id}`} className="font-medium text-foreground hover:text-primary">
                  {asset.parent.name}
                </Link>
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link href={`/dashboard/work-orders/new?asset=${asset.id}`}>
            <Button>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New work order
            </Button>
          </Link>
          <Button variant="outline" onClick={() => setLabelOpen(true)}>
            <QrCode className="h-4 w-4" aria-hidden="true" />
            Print label
          </Button>
          {isManager && (
            <Link href={`/dashboard/assets/${asset.id}/edit`}>
              <Button variant="outline">
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit asset
              </Button>
            </Link>
          )}
          {isManager && (
            <Link href="/dashboard/pm">
              <Button variant="outline">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                Preventive schedules
              </Button>
            </Link>
          )}
        </div>
      </div>

      <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Open work orders"
          value={openOrders.length}
          icon={ClipboardList}
          hint={openOrders.length ? 'Active on this asset' : 'Nothing open'}
        />
        <StatCard label="PM schedules" value={activeSchedules.length} icon={CalendarClock} />
        <StatCard
          label="Maintenance cost"
          value={formatCurrency(totalCost, { compact: true })}
          icon={DollarSign}
          hint={`${history.length} service ${history.length === 1 ? 'record' : 'records'}`}
        />
        <StatCard
          label="Last service"
          value={asset.last_service_date ? formatDate(asset.last_service_date, '—').replace(/, \d{4}$/, '') : 'Never'}
          icon={Wrench}
          hint={
            history.length
              ? `Latest: ${history[0].maintenance_type || 'Service'}`
              : 'No maintenance logged yet'
          }
        />
      </Stagger>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <SectionCard
            title="Open work orders"
            description="Jobs currently planned or in progress on this asset."
            action={
              <Link href="/dashboard/work-orders" className="text-xs font-medium text-primary hover:underline">
                All work orders
              </Link>
            }
          >
            {openOrders.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No open work orders"
                description="Nothing is currently queued for this asset."
                className="py-8"
              />
            ) : (
              <ul className="divide-y divide-border">
                {openOrders.map((wo) => (
                  <li key={wo.id}>
                    <Link
                      href={`/dashboard/work-orders/${wo.id}`}
                      className="group flex items-start justify-between gap-4 px-5 py-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">{wo.wo_number}</span>
                          <StatusBadge status={wo.status} />
                          <PriorityBadge priority={wo.priority} />
                        </div>
                        <p className="mt-1 truncate text-sm font-medium text-foreground group-hover:text-primary">
                          {wo.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {wo.assignee ? personName(wo.assignee) : 'Unassigned'}
                        </p>
                      </div>
                      <DueLabel wo={wo} className="shrink-0 pt-1" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Service history" description="Completed maintenance with cost and technician.">
            {history.length === 0 ? (
              <EmptyState
                icon={Wrench}
                title="No service history yet"
                description="Complete a work order on this asset and it will appear here automatically."
                className="py-8"
              />
            ) : (
              <ul className="divide-y divide-border">
                {history.map((entry) => (
                  <li key={entry.id} className="flex items-start justify-between gap-4 px-5 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{formatDate(entry.maintenance_date)}</span>
                        {entry.maintenance_type && (
                          <span className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {entry.maintenance_type}
                          </span>
                        )}
                        {entry.work_order && (
                          <Link
                            href={`/dashboard/work-orders/${entry.work_order.id}`}
                            className="font-mono text-xs text-primary hover:underline"
                          >
                            {entry.work_order.wo_number}
                          </Link>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-foreground">{entry.work_order?.title || 'Maintenance'}</p>
                      {entry.notes && (
                        <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                          {entry.notes}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {entry.technician ? personName(entry.technician, 'Technician') : 'Technician not recorded'}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                      {formatCurrency(entry.cost)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {completedOrders.length > 0 && (
            <SectionCard title="Completed work orders" description="Closed jobs for this asset.">
              <ul className="divide-y divide-border">
                {completedOrders.slice(0, 8).map((wo) => (
                  <li key={wo.id}>
                    <Link
                      href={`/dashboard/work-orders/${wo.id}`}
                      className="group flex items-center justify-between gap-3 px-5 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm text-foreground group-hover:text-primary">
                          <span className="font-mono text-xs text-muted-foreground">{wo.wo_number}</span> · {wo.title}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {wo.completed_date ? formatDate(wo.completed_date) : formatRelative(wo.updated_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <SectionCard title="Asset details">
            <dl className="divide-y divide-border px-5 py-1">
              <MetaRow label="Asset number">
                <span className="font-mono text-xs">{asset.asset_number}</span>
              </MetaRow>
              <MetaRow label="Equipment type">{asset.equipment_type || '—'}</MetaRow>
              <MetaRow label="Category">{asset.category || '—'}</MetaRow>
              <MetaRow label="Location">{asset.location || '—'}</MetaRow>
              <MetaRow label="Manufacturer">{asset.manufacturer || '—'}</MetaRow>
              <MetaRow label="Model">{asset.model || '—'}</MetaRow>
              <MetaRow label="Serial number">
                <span className="font-mono text-xs">{asset.serial_number || '—'}</span>
              </MetaRow>
              <MetaRow label="Purchase date">{asset.purchase_date ? formatDate(asset.purchase_date) : '—'}</MetaRow>
              <MetaRow label="Purchase cost">
                <span className="tabular-nums">{asset.purchase_cost !== null ? formatCurrency(asset.purchase_cost) : '—'}</span>
              </MetaRow>
              <MetaRow label="Last service">{asset.last_service_date ? formatDate(asset.last_service_date) : '—'}</MetaRow>
            </dl>
            {asset.notes && (
              <div className="border-t border-border px-5 py-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Notes</p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{asset.notes}</p>
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Preventive maintenance"
            description={schedules.length ? 'Recurring jobs attached to this asset.' : undefined}
            action={
              <Link href="/dashboard/pm" className="text-xs font-medium text-primary hover:underline">
                {isManager ? 'Manage' : 'View all'}
              </Link>
            }
          >
            {schedules.length === 0 ? (
              <p className="px-5 py-5 text-sm text-muted-foreground">
                No preventive schedule is attached to this asset yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {schedules.map((schedule) => {
                  const days = daysUntilDate(schedule.next_due_date)
                  const overdue = schedule.is_active && days !== null && days < 0
                  return (
                    <li key={schedule.id} className="px-5 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">{schedule.title}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {frequencyLabel(schedule.frequency_interval, schedule.frequency_unit)}
                          </p>
                        </div>
                        <span
                          className={
                            !schedule.is_active
                              ? 'shrink-0 text-xs text-muted-foreground'
                              : overdue
                                ? 'shrink-0 text-xs font-medium text-destructive'
                                : 'shrink-0 text-xs text-muted-foreground'
                          }
                        >
                          {!schedule.is_active
                            ? 'Paused'
                            : overdue
                              ? `Overdue ${Math.abs(days ?? 0)}d`
                              : `Next ${formatDate(schedule.next_due_date)}`}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      {labelOpen && <AssetLabelDialog assets={[asset]} onClose={() => setLabelOpen(false)} />}
    </div>
  )
}
