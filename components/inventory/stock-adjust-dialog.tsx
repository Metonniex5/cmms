'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { InventoryItem } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, selectClassName } from '@/components/shared/form'

type Mode = 'receive' | 'count'

export function StockAdjustDialog({
  item,
  onClose,
  onDone,
}: {
  item: Pick<InventoryItem, 'id' | 'name' | 'part_number' | 'quantity_on_hand' | 'unit_cost'> | null
  onClose: () => void
  onDone: () => void
}) {
  const [mode, setMode] = useState<Mode>('receive')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (item) {
      setMode('receive')
      setAmount('')
      setNote('')
      setError('')
    }
  }, [item])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!item) return
    const value = Number(amount)
    if (!Number.isInteger(value) || value < 0) {
      setError('Enter a whole number of zero or more.')
      return
    }
    const delta = mode === 'receive' ? value : value - item.quantity_on_hand
    if (delta === 0) {
      setError(mode === 'receive' ? 'Enter a quantity greater than zero.' : 'That already matches the stock on hand.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data, error: rpcError } = await supabase.rpc('adjust_inventory_stock', {
        p_item: item.id,
        p_delta: delta,
        p_note: note.trim() || null,
      })
      if (rpcError) throw rpcError
      toast.success(`${item.name}: ${data} on hand`)
      onDone()
      onClose()
    } catch (err) {
      setError(friendlyError(err, 'Could not update stock'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={item !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adjust stock</DialogTitle>
          <DialogDescription>
            {item ? `${item.name} · ${item.part_number} · ${item.quantity_on_hand} on hand` : ''}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Adjustment type">
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'receive'}
              onClick={() => setMode('receive')}
              className={
                mode === 'receive'
                  ? 'rounded-md border border-primary bg-primary/10 px-3 py-2 text-left text-sm font-medium text-primary'
                  : 'rounded-md border border-border bg-card px-3 py-2 text-left text-sm text-muted-foreground hover:text-foreground'
              }
            >
              Receive stock
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">Add a delivery to the shelf</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'count'}
              onClick={() => setMode('count')}
              className={
                mode === 'count'
                  ? 'rounded-md border border-primary bg-primary/10 px-3 py-2 text-left text-sm font-medium text-primary'
                  : 'rounded-md border border-border bg-card px-3 py-2 text-left text-sm text-muted-foreground hover:text-foreground'
              }
            >
              Set exact count
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">After a physical count</span>
            </button>
          </div>

          <Field
            label={mode === 'receive' ? 'Quantity received' : 'Counted quantity on hand'}
            htmlFor="adjust-amount"
          >
            <Input
              id="adjust-amount"
              type="number"
              min="0"
              step="1"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder={mode === 'receive' ? 'e.g. 12' : String(item?.quantity_on_hand ?? 0)}
              disabled={busy}
              required
            />
          </Field>

          <Field label="Note (optional)" htmlFor="adjust-note">
            <Input
              id="adjust-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={mode === 'receive' ? 'e.g. PO 4821 delivery' : 'e.g. Cycle count, shelf B-3'}
              disabled={busy}
            />
          </Field>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : mode === 'receive' ? 'Receive stock' : 'Set count'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
