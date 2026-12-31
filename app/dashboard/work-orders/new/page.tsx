'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Asset, User } from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import { friendlyError } from '@/lib/errors'
import {
  PRIORITIES,
  PRIORITY_LABELS,
  ROLE_LABELS,
  WORK_TYPES,
  WORK_TYPE_LABELS,
} from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ErrorNotice, PageHeader, PageLoading } from '@/components/shared/page-header'
import { Field, selectClassName } from '@/components/shared/form'

type Options = {
  assets: Pick<Asset, 'id' | 'name' | 'asset_number' | 'location'>[]
  members: Pick<User, 'id' | 'full_name' | 'email' | 'role'>[]
}

async function loadOptions(user: User): Promise<Options> {
  const [assetsRes, membersRes] = await Promise.all([
    supabase.from('assets').select('id, name, asset_number, location').eq('org_id', user.org_id).order('name'),
    supabase
      .from('users')
      .select('id, full_name, email, role')
      .eq('org_id', user.org_id)
      .eq('status', 'active')
      .order('full_name'),
  ])
  if (assetsRes.error) throw new Error(assetsRes.error.message)
  if (membersRes.error) throw new Error(membersRes.error.message)
  return {
    assets: (assetsRes.data ?? []) as Options['assets'],
    members: (membersRes.data ?? []) as Options['members'],
  }
}

function NewWorkOrderForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const presetAsset = searchParams.get('asset') || ''
  const { data, error, isLoading, user } = useOrgQuery('new-work-order-options', loadOptions)

  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [form, setForm] = useState({
    title: '',
    description: '',
    work_type: 'corrective',
    asset_id: presetAsset,
    priority: 'medium',
    assigned_to: '',
    due_date: '',
    estimated_hours: '',
  })

  useEffect(() => {
    if (presetAsset) {
      setForm((prev) => (prev.asset_id ? prev : { ...prev, asset_id: presetAsset }))
    }
  }, [presetAsset])

  const update = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user) return
    const title = form.title.trim()
    if (title.length < 3) {
      setFormError('Give the work order a short, clear title.')
      return
    }
    const hours = form.estimated_hours.trim() === '' ? null : Number(form.estimated_hours)
    if (hours !== null && (Number.isNaN(hours) || hours < 0)) {
      setFormError('Estimated hours must be a positive number.')
      return
    }

    setSaving(true)
    setFormError('')
    try {
      const { data: created, error: insertError } = await supabase
        .from('work_orders')
        .insert({
          org_id: user.org_id,
          wo_number: '',
          title,
          description: form.description.trim() || null,
          work_type: form.work_type,
          asset_id: form.asset_id || null,
          priority: form.priority,
          assigned_to: form.assigned_to || null,
          due_date: form.due_date || null,
          estimated_hours: hours,
          status: 'open',
          source: 'manual',
          created_by: user.id,
        })
        .select('id')
        .single()
      if (insertError) throw insertError
      toast.success('Work order created')
      router.push(`/dashboard/work-orders/${created.id}`)
    } catch (err) {
      setFormError(friendlyError(err, 'Failed to create work order'))
      setSaving(false)
    }
  }

  if (isLoading && !data) return <PageLoading label="Preparing the form…" />

  const assets = data?.assets ?? []
  const members = (data?.members ?? []).filter((member) => member.role !== 'viewer')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/dashboard/work-orders"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Work orders
      </Link>

      <PageHeader
        eyebrow="Operations"
        title="New work order"
        description="Describe the job, link the equipment, and assign it to the right person. The WO number is assigned automatically."
      />

      {error && <ErrorNotice message={error.message} />}

      <Card className="p-5 md:p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <Field label="Title" htmlFor="wo-title">
              <Input
                id="wo-title"
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                placeholder="e.g. Conveyor gearbox making grinding noise"
                required
                disabled={saving}
              />
            </Field>

            <Field label="Description" htmlFor="wo-description" hint="Symptoms, what was observed, and any safety notes.">
              <Textarea
                id="wo-description"
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                placeholder="What is wrong, when it started, and what needs to be checked…"
                rows={4}
                disabled={saving}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Work type" htmlFor="wo-type">
              <select
                id="wo-type"
                value={form.work_type}
                onChange={(event) => update('work_type', event.target.value)}
                className={selectClassName}
                disabled={saving}
              >
                {WORK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {WORK_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Asset" htmlFor="wo-asset">
              <select
                id="wo-asset"
                value={form.asset_id}
                onChange={(event) => update('asset_id', event.target.value)}
                className={selectClassName}
                disabled={saving}
              >
                <option value="">No asset</option>
                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name} ({asset.asset_number})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Priority" htmlFor="wo-priority">
              <select
                id="wo-priority"
                value={form.priority}
                onChange={(event) => update('priority', event.target.value)}
                className={selectClassName}
                disabled={saving}
              >
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {PRIORITY_LABELS[priority]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Assign to" htmlFor="wo-assignee">
              <select
                id="wo-assignee"
                value={form.assigned_to}
                onChange={(event) => update('assigned_to', event.target.value)}
                className={selectClassName}
                disabled={saving}
              >
                <option value="">Unassigned</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.full_name || member.email} · {ROLE_LABELS[member.role as keyof typeof ROLE_LABELS] || member.role}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Due date" htmlFor="wo-due">
              <Input
                id="wo-due"
                type="date"
                value={form.due_date}
                onChange={(event) => update('due_date', event.target.value)}
                disabled={saving}
              />
            </Field>

            <Field label="Estimated hours" htmlFor="wo-hours">
              <Input
                id="wo-hours"
                type="number"
                min="0"
                step="0.25"
                value={form.estimated_hours}
                onChange={(event) => update('estimated_hours', event.target.value)}
                placeholder="e.g. 2"
                disabled={saving}
              />
            </Field>
          </div>

          {formError && <ErrorNotice message={formError} />}

          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Creating…' : 'Create work order'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

export default function NewWorkOrderPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading…" />}>
      <NewWorkOrderForm />
    </Suspense>
  )
}
