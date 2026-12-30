'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { PRIORITIES, PRIORITY_LABELS, canManage } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ErrorNotice, PageHeader } from '@/components/shared/page-header'
import { Field, selectClassName } from '@/components/shared/form'

function generateAssetNumber() {
  return `AST-${Date.now().toString(36).toUpperCase()}`
}

export default function NewAssetPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    asset_number: generateAssetNumber(),
    name: '',
    equipment_type: '',
    category: '',
    location: '',
    manufacturer: '',
    model: '',
    serial_number: '',
    criticality: 'medium',
    status: 'active',
    purchase_date: '',
    purchase_cost: '',
    notes: '',
  })

  const update = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user) return
    const name = form.name.trim()
    const assetNumber = form.asset_number.trim()
    if (name.length < 2) {
      setError('Give the asset a name.')
      return
    }
    if (!assetNumber) {
      setError('An asset number is required.')
      return
    }
    const cost = form.purchase_cost.trim() === '' ? null : Number(form.purchase_cost)
    if (cost !== null && (Number.isNaN(cost) || cost < 0)) {
      setError('Purchase cost must be a positive number.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const { data: created, error: insertError } = await supabase
        .from('assets')
        .insert({
          org_id: user.org_id,
          asset_number: assetNumber,
          name,
          equipment_type: form.equipment_type.trim() || null,
          category: form.category.trim() || null,
          location: form.location.trim() || null,
          manufacturer: form.manufacturer.trim() || null,
          model: form.model.trim() || null,
          serial_number: form.serial_number.trim() || null,
          criticality: form.criticality,
          status: form.status,
          purchase_date: form.purchase_date || null,
          purchase_cost: cost,
          notes: form.notes.trim() || null,
        })
        .select('id')
        .single()
      if (insertError) throw insertError
      toast.success('Asset added')
      router.push(`/dashboard/assets/${created.id}`)
    } catch (err) {
      setError(friendlyError(err, 'Failed to add the asset'))
      setSaving(false)
    }
  }

  if (user && !canManage(user.role)) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          href="/dashboard/assets"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Assets
        </Link>
        <ErrorNotice message="Only admins and supervisors can add assets." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/dashboard/assets"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Assets
      </Link>

      <PageHeader
        eyebrow="Assets & parts"
        title="Add asset"
        description="Create the equipment record once — every work order, schedule, and cost will roll up here."
      />

      <Card className="p-5 md:p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Asset name" htmlFor="asset-name" className="sm:col-span-2">
              <Input
                id="asset-name"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="e.g. Air compressor #2"
                required
                disabled={saving}
              />
            </Field>

            <Field label="Asset number" htmlFor="asset-number">
              <Input
                id="asset-number"
                value={form.asset_number}
                onChange={(event) => update('asset_number', event.target.value)}
                disabled={saving}
              />
            </Field>

            <Field label="Equipment type" htmlFor="asset-type">
              <Input
                id="asset-type"
                value={form.equipment_type}
                onChange={(event) => update('equipment_type', event.target.value)}
                placeholder="e.g. HVAC, Pump, Forklift"
                disabled={saving}
              />
            </Field>

            <Field label="Location" htmlFor="asset-location">
              <Input
                id="asset-location"
                value={form.location}
                onChange={(event) => update('location', event.target.value)}
                placeholder="e.g. Building A, roof"
                disabled={saving}
              />
            </Field>

            <Field label="Category" htmlFor="asset-category">
              <Input
                id="asset-category"
                value={form.category}
                onChange={(event) => update('category', event.target.value)}
                placeholder="e.g. HVAC"
                disabled={saving}
              />
            </Field>

            <Field label="Criticality" htmlFor="asset-criticality" hint="Critical assets can be prioritised in reports and schedules.">
              <select
                id="asset-criticality"
                value={form.criticality}
                onChange={(event) => update('criticality', event.target.value)}
                className={selectClassName}
                disabled={saving}
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {PRIORITY_LABELS[value]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Status" htmlFor="asset-status">
              <select
                id="asset-status"
                value={form.status}
                onChange={(event) => update('status', event.target.value)}
                className={selectClassName}
                disabled={saving}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="retired">Retired</option>
              </select>
            </Field>

            <Field label="Manufacturer" htmlFor="asset-manufacturer">
              <Input
                id="asset-manufacturer"
                value={form.manufacturer}
                onChange={(event) => update('manufacturer', event.target.value)}
                disabled={saving}
              />
            </Field>

            <Field label="Model" htmlFor="asset-model">
              <Input
                id="asset-model"
                value={form.model}
                onChange={(event) => update('model', event.target.value)}
                disabled={saving}
              />
            </Field>

            <Field label="Serial number" htmlFor="asset-serial">
              <Input
                id="asset-serial"
                value={form.serial_number}
                onChange={(event) => update('serial_number', event.target.value)}
                disabled={saving}
              />
            </Field>

            <Field label="Purchase date" htmlFor="asset-purchase-date">
              <Input
                id="asset-purchase-date"
                type="date"
                value={form.purchase_date}
                onChange={(event) => update('purchase_date', event.target.value)}
                disabled={saving}
              />
            </Field>

            <Field label="Purchase cost (USD)" htmlFor="asset-purchase-cost">
              <Input
                id="asset-purchase-cost"
                type="number"
                min="0"
                step="0.01"
                value={form.purchase_cost}
                onChange={(event) => update('purchase_cost', event.target.value)}
                placeholder="0.00"
                disabled={saving}
              />
            </Field>
          </div>

          <Field label="Notes" htmlFor="asset-notes">
            <Textarea
              id="asset-notes"
              value={form.notes}
              onChange={(event) => update('notes', event.target.value)}
              placeholder="Warranty info, quirks, spare parts to keep on hand…"
              rows={3}
              disabled={saving}
            />
          </Field>

          {error && <ErrorNotice message={error} />}

          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Adding…' : 'Add asset'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
