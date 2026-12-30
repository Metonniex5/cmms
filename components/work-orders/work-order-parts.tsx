'use client'

import { useState } from 'react'
import { PackagePlus } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { InventoryItem, WorkOrderItem } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { formatCurrency } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { selectClassName } from '@/components/shared/form'

type ItemRow = WorkOrderItem & {
  item?: { name: string | null; part_number: string | null; unit_cost: number | null } | null
}

export function WorkOrderParts({
  items,
  inventory,
  canEdit,
  closed,
  workOrderId,
  onChanged,
}: {
  items: ItemRow[]
  inventory: Pick<InventoryItem, 'id' | 'name' | 'part_number' | 'quantity_on_hand' | 'unit_cost'>[]
  canEdit: boolean
  closed: boolean
  workOrderId: string
  onChanged: () => void
}) {
  const [itemId, setItemId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [busy, setBusy] = useState(false)

  const total = items.reduce((sum, row) => sum + (row.unit_cost ?? row.item?.unit_cost ?? 0) * row.quantity_used, 0)
  const selected = inventory.find((entry) => entry.id === itemId)

  const addPart = async (event: React.FormEvent) => {
    event.preventDefault()
    const qty = Number(quantity)
    if (!itemId) {
      toast.error('Choose a part first')
      return
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error('Quantity must be a whole number greater than zero')
      return
    }
    setBusy(true)
    try {
      const { data, error } = await supabase.rpc('use_part_on_work_order', {
        p_work_order: workOrderId,
        p_item: itemId,
        p_quantity: qty,
      })
      if (error) throw error
      toast.success(`Part issued — ${data} left in stock`)
      setItemId('')
      setQuantity('1')
      onChanged()
    } catch (error) {
      toast.error(friendlyError(error, 'Could not issue the part'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {items.length === 0 ? (
        <p className="px-5 py-5 text-sm text-muted-foreground">
          No parts issued yet.{canEdit && !closed ? ' Record parts below as they are used.' : ''}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {row.item?.name || 'Deleted part'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {row.item?.part_number ? `${row.item.part_number} · ` : ''}
                  {row.quantity_used} × {formatCurrency(row.unit_cost ?? row.item?.unit_cost ?? 0)}
                </p>
              </div>
              <p className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                {formatCurrency((row.unit_cost ?? row.item?.unit_cost ?? 0) * row.quantity_used)}
              </p>
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <div className="flex items-center justify-between border-t border-border px-5 py-2.5 text-sm">
          <span className="text-muted-foreground">Parts total</span>
          <span className="font-semibold tabular-nums text-foreground">{formatCurrency(total)}</span>
        </div>
      )}

      {canEdit && !closed && (
        <form onSubmit={addPart} className="space-y-2 border-t border-border bg-muted/40 px-5 py-4">
          <p className="text-xs font-medium text-muted-foreground">Issue a part from inventory</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="part-select" className="sr-only">
              Part
            </label>
            <select
              id="part-select"
              value={itemId}
              onChange={(event) => setItemId(event.target.value)}
              className={`${selectClassName} h-9 min-w-0 flex-1`}
              disabled={busy || inventory.length === 0}
            >
              <option value="">{inventory.length ? 'Select a part…' : 'No parts in inventory'}</option>
              {inventory.map((entry) => (
                <option key={entry.id} value={entry.id} disabled={entry.quantity_on_hand <= 0}>
                  {entry.name} ({entry.quantity_on_hand} in stock)
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <label htmlFor="part-quantity" className="sr-only">
                Quantity
              </label>
              <Input
                id="part-quantity"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                className="h-9 w-20"
                disabled={busy}
              />
              <Button type="submit" size="sm" variant="outline" className="h-9" disabled={busy || !itemId}>
                <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {busy ? 'Issuing…' : 'Issue part'}
              </Button>
            </div>
          </div>
          {selected && (
            <p className="text-xs text-muted-foreground">
              {selected.part_number} · {selected.quantity_on_hand} on hand · {formatCurrency(selected.unit_cost ?? 0)} each
            </p>
          )}
        </form>
      )}
    </div>
  )
}
