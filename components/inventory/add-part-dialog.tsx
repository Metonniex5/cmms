'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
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
import { Field } from '@/components/shared/form'

export function AddPartDialog({
  open,
  onOpenChange,
  orgId,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  orgId: string
  onCreated: () => void
}) {
  const [form, setForm] = useState({
    name: '',
    part_number: '',
    category: '',
    quantity_on_hand: '0',
    reorder_level: '5',
    reorder_quantity: '10',
    unit_cost: '',
    supplier: '',
    supplier_sku: '',
    location: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setForm({
        name: '',
        part_number: '',
        category: '',
        quantity_on_hand: '0',
        reorder_level: '5',
        reorder_quantity: '10',
        unit_cost: '',
        supplier: '',
        supplier_sku: '',
        location: '',
      })
      setError('')
    }
  }, [open])

  const update = (field: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [field]: value }))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const name = form.name.trim()
    const partNumber = form.part_number.trim()
    if (!name || !partNumber) {
      setError('Name and part number are required.')
      return
    }
    const quantity = Number(form.quantity_on_hand || '0')
    const reorderLevel = Number(form.reorder_level || '0')
    const reorderQuantity = Number(form.reorder_quantity || '0')
    const unitCost = form.unit_cost.trim() === '' ? null : Number(form.unit_cost)
    if (![quantity, reorderLevel, reorderQuantity].every((value) => Number.isInteger(value) && value >= 0)) {
      setError('Quantities must be whole numbers of zero or more.')
      return
    }
    if (unitCost !== null && (Number.isNaN(unitCost) || unitCost < 0)) {
      setError('Unit cost must be a positive number.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const { error: insertError } = await supabase.from('inventory').insert({
        org_id: orgId,
        name,
        part_number: partNumber,
        category: form.category.trim() || null,
        quantity_on_hand: quantity,
        reorder_level: reorderLevel,
        reorder_quantity: reorderQuantity,
        unit_cost: unitCost,
        supplier: form.supplier.trim() || null,
        supplier_sku: form.supplier_sku.trim() || null,
        location: form.location.trim() || null,
      })
      if (insertError) throw insertError
      toast.success('Part added to inventory')
      onOpenChange(false)
      onCreated()
    } catch (err) {
      setError(friendlyError(err, 'Could not add the part'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add part</DialogTitle>
          <DialogDescription>Track a spare part so technicians can issue it on work orders.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Part name" htmlFor="part-name" className="sm:col-span-2">
              <Input
                id="part-name"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="e.g. Compressor air filter"
                required
                disabled={busy}
              />
            </Field>
            <Field label="Part number" htmlFor="part-number">
              <Input
                id="part-number"
                value={form.part_number}
                onChange={(event) => update('part_number', event.target.value)}
                placeholder="e.g. AF-2040"
                required
                disabled={busy}
              />
            </Field>
            <Field label="Category" htmlFor="part-category">
              <Input
                id="part-category"
                value={form.category}
                onChange={(event) => update('category', event.target.value)}
                placeholder="e.g. Filters"
                disabled={busy}
              />
            </Field>
            <Field label="Quantity on hand" htmlFor="part-qty">
              <Input
                id="part-qty"
                type="number"
                min="0"
                step="1"
                value={form.quantity_on_hand}
                onChange={(event) => update('quantity_on_hand', event.target.value)}
                disabled={busy}
              />
            </Field>
            <Field label="Reorder level" htmlFor="part-reorder" hint="Alert when stock drops to or below this.">
              <Input
                id="part-reorder"
                type="number"
                min="0"
                step="1"
                value={form.reorder_level}
                onChange={(event) => update('reorder_level', event.target.value)}
                disabled={busy}
              />
            </Field>
            <Field label="Reorder quantity" htmlFor="part-reorder-qty">
              <Input
                id="part-reorder-qty"
                type="number"
                min="0"
                step="1"
                value={form.reorder_quantity}
                onChange={(event) => update('reorder_quantity', event.target.value)}
                disabled={busy}
              />
            </Field>
            <Field label="Unit cost (USD)" htmlFor="part-cost">
              <Input
                id="part-cost"
                type="number"
                min="0"
                step="0.01"
                value={form.unit_cost}
                onChange={(event) => update('unit_cost', event.target.value)}
                placeholder="0.00"
                disabled={busy}
              />
            </Field>
            <Field label="Storage location" htmlFor="part-location">
              <Input
                id="part-location"
                value={form.location}
                onChange={(event) => update('location', event.target.value)}
                placeholder="e.g. Shelf B-3"
                disabled={busy}
              />
            </Field>
            <Field label="Supplier" htmlFor="part-supplier">
              <Input
                id="part-supplier"
                value={form.supplier}
                onChange={(event) => update('supplier', event.target.value)}
                disabled={busy}
              />
            </Field>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Adding…' : 'Add part'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
