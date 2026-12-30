'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarClock, ChevronRight, ClipboardList, Factory, Plus, QrCode, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useOrgQuery } from '@/lib/hooks'
import { supabase } from '@/lib/supabase'
import type { Asset, User } from '@/lib/supabase'
import { CriticalityBadge } from '@/components/shared/badges'
import { EmptyState, ErrorNotice, PageHeader, PageLoading, StatCard } from '@/components/shared/page-header'
import { selectCompactClassName } from '@/components/shared/form'
import { AssetLabelDialog } from '@/components/assets/asset-label-dialog'
import { canManage, formatDate, formatNumber } from '@/lib/format'
import { Stagger, StaggerItem } from '@/components/motion/primitives'

type AssetRow = Asset & { openWorkOrders: number; activeSchedules: number }

type AssetData = {
  assets: AssetRow[]
  activeSchedules: number
}

async function loadAssets(user: User): Promise<AssetData> {
  const [assetsRes, woRes, pmRes] = await Promise.all([
    supabase.from('assets').select('*').eq('org_id', user.org_id).order('name'),
    supabase
      .from('work_orders')
      .select('asset_id, status')
      .eq('org_id', user.org_id)
      .in('status', ['open', 'in_progress', 'on_hold']),
    supabase.from('pm_schedules').select('asset_id').eq('org_id', user.org_id).eq('is_active', true),
  ])
  if (assetsRes.error) throw new Error(assetsRes.error.message)

  const openCount = new Map<string, number>()
  for (const wo of woRes.data ?? []) {
    if (wo.asset_id) openCount.set(wo.asset_id, (openCount.get(wo.asset_id) ?? 0) + 1)
  }
  const pmCount = new Map<string, number>()
  for (const pm of pmRes.data ?? []) {
    if (pm.asset_id) pmCount.set(pm.asset_id, (pmCount.get(pm.asset_id) ?? 0) + 1)
  }

  const assets = ((assetsRes.data ?? []) as Asset[]).map((asset) => ({
    ...asset,
    openWorkOrders: openCount.get(asset.id) ?? 0,
    activeSchedules: pmCount.get(asset.id) ?? 0,
  }))

  return { assets, activeSchedules: (pmRes.data ?? []).length }
}

export default function AssetsPage() {
  const { data, error, isLoading, user } = useOrgQuery('assets', loadAssets)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | Asset['status']>('all')
  const [labelsOpen, setLabelsOpen] = useState(false)

  const assets = useMemo(() => data?.assets ?? [], [data])
  const isManager = canManage(user?.role)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return assets.filter((asset) => {
      if (status !== 'all' && asset.status !== status) return false
      if (!needle) return true
      return [asset.name, asset.asset_number, asset.location, asset.equipment_type, asset.category, asset.serial_number]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    })
  }, [assets, query, status])

  const stats = useMemo(() => {
    const active = assets.filter((asset) => asset.status === 'active')
    return {
      active: active.length,
      critical: active.filter((asset) => asset.criticality === 'critical' || asset.criticality === 'high').length,
      openWork: assets.reduce((sum, asset) => sum + asset.openWorkOrders, 0),
      schedules: data?.activeSchedules ?? 0,
    }
  }, [assets, data])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Assets & parts"
        title="Assets"
        description="Equipment, buildings, and vehicles under maintenance. Open an asset to see its work orders, schedules, and service history — or print a QR label that scans straight to its record."
        actions={
          <>
            {assets.length > 0 && (
              <Button variant="outline" onClick={() => setLabelsOpen(true)} disabled={filtered.length === 0}>
                <QrCode className="h-4 w-4" aria-hidden="true" />
                Print labels
              </Button>
            )}
            {isManager && (
              <Link href="/dashboard/assets/new">
                <Button>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add asset
                </Button>
              </Link>
            )}
          </>
        }
      />

      {error && <ErrorNotice message={error.message} />}

      {assets.length > 0 && (
        <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Active assets" value={formatNumber(stats.active)} icon={Factory} />
          <StatCard
            label="High / critical"
            value={formatNumber(stats.critical)}
            hint="Assets that need priority attention"
          />
          <StatCard label="Open work on assets" value={formatNumber(stats.openWork)} icon={ClipboardList} />
          <StatCard label="Active PM schedules" value={formatNumber(stats.schedules)} icon={CalendarClock} />
        </Stagger>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="asset-search" className="sr-only">
            Search assets
          </label>
          <Input
            id="asset-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, number, location…"
            className="h-9 pl-8"
          />
        </div>
        <label htmlFor="asset-status" className="sr-only">
          Filter by status
        </label>
        <select
          id="asset-status"
          value={status}
          onChange={(event) => setStatus(event.target.value as 'all' | Asset['status'])}
          className={`${selectCompactClassName} sm:w-40`}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="retired">Retired</option>
        </select>
      </div>

      {isLoading ? (
        <PageLoading label="Loading assets…" />
      ) : assets.length === 0 ? (
        <Card className="py-0">
          <EmptyState
            icon={Factory}
            title="No assets yet"
            description="Add the equipment you maintain. Work orders, preventive schedules, and service history all attach to an asset."
            action={
              isManager ? (
                <Link href="/dashboard/assets/new">
                  <Button>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add your first asset
                  </Button>
                </Link>
              ) : (
                <p className="text-sm text-muted-foreground">Ask an admin or supervisor to add assets.</p>
              )
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-0">
          <EmptyState
            icon={Search}
            title="No assets match"
            description="Try a different search term or status filter."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setQuery('')
                  setStatus('all')
                }}
              >
                Clear filters
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Stagger key={`${query}-${status}`} instant className="divide-y divide-border/70">
            {filtered.map((asset) => (
              <StaggerItem as="li" key={asset.id}>
                <Link
                  href={`/dashboard/assets/${asset.id}`}
                  className="group flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-secondary/40 md:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-medium text-foreground group-hover:text-primary">{asset.name}</span>
                      <CriticalityBadge criticality={asset.criticality} />
                      {asset.status !== 'active' && (
                        <span className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
                          {asset.status}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="font-mono">{asset.asset_number}</span>
                      {asset.equipment_type ? ` · ${asset.equipment_type}` : ''}
                      {asset.location ? ` · ${asset.location}` : ''}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {asset.openWorkOrders > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-primary">
                          <ClipboardList className="h-3 w-3" aria-hidden="true" />
                          {asset.openWorkOrders} open work {asset.openWorkOrders === 1 ? 'order' : 'orders'}
                        </span>
                      )}
                      {asset.activeSchedules > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3 w-3" aria-hidden="true" />
                          {asset.activeSchedules} PM {asset.activeSchedules === 1 ? 'schedule' : 'schedules'}
                        </span>
                      )}
                      <span>
                        Last service {asset.last_service_date ? formatDate(asset.last_service_date) : '—'}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-all group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </Card>
      )}

      {labelsOpen && <AssetLabelDialog assets={filtered} onClose={() => setLabelsOpen(false)} />}
    </div>
  )
}
