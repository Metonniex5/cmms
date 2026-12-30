'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Package, PackagePlus, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useOrgQuery } from '@/lib/hooks'
import { supabase } from '@/lib/supabase'
import type { InventoryItem, InventoryTransaction, User } from '@/lib/supabase'
import { EmptyState, ErrorNotice, PageHeader, PageLoading, SectionCard, StatCard } from '@/components/shared/page-header'
import { AddPartDialog } from '@/components/inventory/add-part-dialog'
import { StockAdjustDialog } from '@/components/inventory/stock-adjust-dialog'
import { canManage, formatCurrency, formatNumber, formatRelative, personName } from '@/lib/format'
import { AnimatedBar, Stagger, StaggerItem } from '@/components/motion/primitives'
import { cn } from '@/lib/utils'

type TxRow = InventoryTransaction & {
  item: { name: string; part_number: string } | null
  actor: { full_name: string | null; email: string } | null
  work_order: { wo_number: string } | null
}

type InventoryData = {
  inventory: InventoryItem[]
  transactions: TxRow[]
}

async function loadInventory(user: User): Promise<InventoryData> {
  const [itemsRes, txRes] = await Promise.all([
    supabase.from('inventory').select('*').eq('org_id', user.org_id).order('name'),
    supabase
      .from('inventory_transactions')
      .select(
        '*, item:inventory(name, part_number), actor:users!created_by(full_name, email), work_order:work_orders(wo_number)',
      )
      .eq('org_id', user.org_id)
      .order('created_at', { ascending: false })
      .limit(25),
  ])
  if (itemsRes.error) throw new Error(itemsRes.error.message)
  return {
    inventory: (itemsRes.data ?? []) as InventoryItem[],
    transactions: (txRes.data ?? []) as TxRow[],
  }
}

const transactionLabels: Record<string, string> = {
  receipt: 'Received',
  usage: 'Used on work order',
  adjustment: 'Count adjustment',
  return: 'Returned',
}

function isLow(item: InventoryItem) {
  return item.quantity_on_hand <= (item.reorder_level ?? 0)
}

export default function InventoryPage() {
  const { data, error, isLoading, user, mutate } = useOrgQuery('inventory', loadInventory)
  const [query, setQuery] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [adding, setAdding] = useState(false)
  const [adjusting, setAdjusting] = useState<InventoryItem | null>(null)

  const isManager = canManage(user?.role)
  const items = useMemo(() => data?.inventory ?? [], [data])
  const transactions = data?.transactions ?? []

  const stats = useMemo(() => {
    return {
      total: items.length,
      low: items.filter((item) => item.quantity_on_hand > 0 && isLow(item)).length,
      out: items.filter((item) => item.quantity_on_hand <= 0).length,
      value: items.reduce((sum, item) => sum + Number(item.unit_cost ?? 0) * item.quantity_on_hand, 0),
    }
  }, [items])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      if (lowOnly && !isLow(item)) return false
      if (!needle) return true
      return [item.name, item.part_number, item.category, item.location, item.supplier]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    })
  }, [items, query, lowOnly])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Assets & parts"
        title="Parts inventory"
        description="Spare parts stock with reorder alerts. Parts issued on work orders are deducted automatically and logged below."
        actions={
          isManager ? (
            <Button onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add part
            </Button>
          ) : undefined
        }
      />

      {error && <ErrorNotice message={error.message} />}

      {items.length > 0 && (
        <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Parts tracked" value={formatNumber(stats.total)} icon={Package} />
          <StatCard
            label="Low stock"
            value={formatNumber(stats.low)}
            hint={stats.low > 0 ? 'At or below reorder level' : 'Stock levels healthy'}
            tone={stats.low > 0 ? 'warning' : 'success'}
          />
          <StatCard
            label="Out of stock"
            value={formatNumber(stats.out)}
            hint={stats.out > 0 ? 'Reorder now' : 'Nothing out of stock'}
            tone={stats.out > 0 ? 'danger' : 'default'}
          />
          <StatCard label="Stock value" value={formatCurrency(stats.value, { compact: true })} hint="On-hand quantity × unit cost" />
        </Stagger>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <label htmlFor="part-search" className="sr-only">
                Search parts
              </label>
              <Input
                id="part-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, part number, location…"
                className="h-9 pl-8"
              />
            </div>
            <button
              type="button"
              onClick={() => setLowOnly((value) => !value)}
              aria-pressed={lowOnly}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
                lowOnly
                  ? 'bg-destructive/10 text-destructive ring-1 ring-destructive/30'
                  : 'border border-border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Low stock only
            </button>
          </div>

          {isLoading ? (
            <PageLoading label="Loading inventory…" />
          ) : items.length === 0 ? (
            <Card className="py-0">
              <EmptyState
                icon={Package}
                title="No parts tracked yet"
                description="Add the spare parts you keep on the shelf. When stock drops to the reorder level, it shows up here and on the dashboard."
                action={
                  isManager ? (
                    <Button onClick={() => setAdding(true)}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add first part
                    </Button>
                  ) : (
                    <p className="text-sm text-muted-foreground">Ask an admin or supervisor to add parts.</p>
                  )
                }
              />
            </Card>
          ) : filtered.length === 0 ? (
            <Card className="py-0">
              <EmptyState
                icon={Search}
                title={lowOnly ? 'No low-stock parts' : 'No parts match'}
                description={lowOnly ? 'Everything is above its reorder level.' : 'Try a different search term.'}
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setQuery('')
                      setLowOnly(false)
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            </Card>
          ) : (
            <Card className="gap-0 overflow-hidden py-0">
              <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.55fr)_minmax(0,0.55fr)_auto] items-center gap-4 border-b border-border bg-muted/40 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground md:grid">
                <span>Part</span>
                <span>Stock level</span>
                <span className="whitespace-nowrap text-right">Unit cost</span>
                <span className="text-right">Value</span>
                <span className="w-20" />
              </div>
              <Stagger key={`${query}-${lowOnly}`} instant className="divide-y divide-border/70">
                {filtered.map((item) => {
                  const low = isLow(item)
                  const out = item.quantity_on_hand <= 0
                  const reorder = item.reorder_level ?? 0
                  const barWidth = reorder > 0 ? Math.min(100, Math.round(((item.quantity_on_hand ?? 0) / (reorder * 2)) * 100)) : 100
                  return (
                    <StaggerItem
                      as="li"
                      key={item.id}
                      className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-secondary/30 md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.55fr)_minmax(0,0.55fr)_auto] md:items-center md:gap-4 md:px-5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                          {out ? (
                            <span className="whitespace-nowrap rounded-full border border-destructive/25 bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-destructive">
                              Out of stock
                            </span>
                          ) : low ? (
                            <span className="whitespace-nowrap rounded-full border border-warning/50 bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-foreground dark:text-warning">
                              Low stock
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          <span className="font-mono">{item.part_number}</span>
                          {item.location ? ` · ${item.location}` : ''}
                          {item.supplier ? ` · ${item.supplier}` : ''}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <p className="whitespace-nowrap text-sm text-foreground">
                          <span className="font-semibold tabular-nums">{item.quantity_on_hand}</span>
                          <span className="ml-1 text-xs text-muted-foreground">on hand</span>
                          <span className="ml-1.5 text-xs text-muted-foreground">· min {reorder}</span>
                        </p>
                        <AnimatedBar
                          value={Math.max(4, barWidth)}
                          className="mt-1.5 w-full max-w-32"
                          barClassName={out ? 'bg-destructive' : low ? 'bg-warning' : 'bg-success'}
                        />
                      </div>

                      <span className="whitespace-nowrap text-sm tabular-nums text-foreground md:text-right">
                        {formatCurrency(item.unit_cost)}
                      </span>
                      <span className="whitespace-nowrap text-sm font-medium tabular-nums text-foreground md:text-right">
                        {formatCurrency(Number(item.unit_cost ?? 0) * item.quantity_on_hand)}
                      </span>

                      <div className="flex md:justify-end">
                        {isManager && (
                          <Button size="sm" variant="outline" onClick={() => setAdjusting(item)}>
                            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            Adjust
                          </Button>
                        )}
                      </div>
                    </StaggerItem>
                  )
                })}
              </Stagger>
            </Card>
          )}
        </div>

        <div className="min-w-0">
          <SectionCard title="Stock movements" description="Latest issues, receipts, and counts." bodyClassName="py-1">
            {transactions.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <PackagePlus className="mx-auto h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No movements yet. Issued parts and stock receipts will appear here.
                </p>
              </div>
            ) : (
              <Stagger instant className="divide-y divide-border/70">
                {transactions.map((tx) => (
                  <StaggerItem as="li" key={tx.id} className="flex items-start gap-3 px-5 py-3">
                    <span
                      className={cn(
                        'mt-0.5 shrink-0 font-mono text-sm font-semibold tabular-nums',
                        tx.change > 0 ? 'text-success' : 'text-destructive',
                      )}
                    >
                      {tx.change > 0 ? `+${tx.change}` : tx.change}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">{tx.item?.name || 'Deleted part'}</p>
                      <p className="text-xs text-muted-foreground">
                        {transactionLabels[tx.transaction_type] || tx.transaction_type}
                        {tx.work_order ? (
                          <>
                            {' · '}
                            <Link href="/dashboard/work-orders" className="text-primary hover:underline">
                              {tx.work_order.wo_number}
                            </Link>
                          </>
                        ) : null}
                      </p>
                      {tx.note && <p className="mt-0.5 text-xs text-muted-foreground">{tx.note}</p>}
                      <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                        {tx.actor ? personName(tx.actor, 'Team member') : 'System'} · {formatRelative(tx.created_at)}
                      </p>
                    </div>
                  </StaggerItem>
                ))}
              </Stagger>
            )}
          </SectionCard>
        </div>
      </div>

      {user && isManager && (
        <>
          <AddPartDialog open={adding} onOpenChange={setAdding} orgId={user.org_id} onCreated={() => mutate()} />
          <StockAdjustDialog item={adjusting} onClose={() => setAdjusting(null)} onDone={() => mutate()} />
        </>
      )}
    </div>
  )
}
