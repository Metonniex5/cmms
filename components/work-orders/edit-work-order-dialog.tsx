'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, selectClassName } from '@/components/shared/form'
import { PRIORITIES, PRIORITY_LABELS, WORK_TYPES, WORK_TYPE_LABELS } from '@/lib/format'
import type { Priority, WorkOrder, WorkType } from '@/lib/supabase'

export type WorkOrderEditValues = {
  title: string
  description: string | null
  work_type: WorkType
  asset_id: string | null
  priority: Priority
  assigned_to: string | null
  due_date: string | null
  estimated_hours: number | null
}

export type EditableWorkOrder = Pick<
  WorkOrder,
  'title' | 'description' | 'work_type' | 'asset_id' | 'priority' | 'assigned_to' | 'due_date' | 'estimated_hours'
>

export function EditWorkOrderDialog({
  open,
  onOpenChange,
  workOrder,
  assets,
  members,
  busy,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  workOrder: EditableWorkOrder
  assets: { id: string; name: string; asset_number: string }[]
  members: { id: string; full_name: string | null; email: string; role: string }[]
  busy: boolean
  onSave: (values: WorkOrderEditValues) => void
}) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    work_type: 'corrective' as WorkType,
    asset_id: '',
    priority: 'medium' as Priority,
    assigned_to: '',
    due_date: '',
    estimated_hours: '',
  })
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setForm({
      title: workOrder.title ?? '',
      description: workOrder.description ?? '',
      work_type: (workOrder.work_type as WorkType) || 'corrective',
      asset_id: workOrder.asset_id ?? '',
      priority: workOrder.priority || 'medium',
      assigned_to: workOrder.assigned_to ?? '',
      due_date: workOrder.due_date ? workOrder.due_date.slice(0, 10) : '',
      estimated_hours:
        workOrder.estimated_hours === null || workOrder.estimated_hours === undefined
          ? ''
          : String(workOrder.estimated_hours),
    })
    setError('')
  }, [open, workOrder])

  const update = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const title = form.title.trim()
    if (title.length < 3) {
      setError('Give the work order a short, clear title.')
      return
    }
    const hours = form.estimated_hours.trim() === '' ? null : Number(form.estimated_hours)
    if (hours !== null && (Number.isNaN(hours) || hours < 0)) {
      setError('Estimated hours must be a positive number.')
      return
    }

    onSave({
      title,
      description: form.description.trim() || null,
      work_type: form.work_type,
      asset_id: form.asset_id || null,
      priority: form.priority,
      assigned_to: form.assigned_to || null,
      due_date: form.due_date || null,
      estimated_hours: hours,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit work order</DialogTitle>
          <DialogDescription>
            Correct the scope, re-link the equipment, or adjust the plan. Changes are recorded in the activity log.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field label="Title" htmlFor="edit-wo-title">
            <Input
              id="edit-wo-title"
              value={form.title}
              onChange={(event) => update('title', event.target.value)}
              required
              disabled={busy}
            />
          </Field>

          <Field label="Description" htmlFor="edit-wo-description">
            <Textarea
              id="edit-wo-description"
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              rows={4}
              disabled={busy}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Work type" htmlFor="edit-wo-type">
              <select
                id="edit-wo-type"
                value={form.work_type}
                onChange={(event) => update('work_type', event.target.value)}
                className={selectClassName}
                disabled={busy}
              >
                {WORK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {WORK_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Asset" htmlFor="edit-wo-asset">
              <select
                id="edit-wo-asset"
                value={form.asset_id}
                onChange={(event) => update('asset_id', event.target.value)}
                className={selectClassName}
                disabled={busy}
              >
                <option value="">No asset</option>
                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name} ({asset.asset_number})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Priority" htmlFor="edit-wo-priority">
              <select
                id="edit-wo-priority"
                value={form.priority}
                onChange={(event) => update('priority', event.target.value)}
                className={selectClassName}
                disabled={busy}
              >
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {PRIORITY_LABELS[priority]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Assign to" htmlFor="edit-wo-assignee">
              <select
                id="edit-wo-assignee"
                value={form.assigned_to}
                onChange={(event) => update('assigned_to', event.target.value)}
                className={selectClassName}
                disabled={busy}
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
            </Field>

            <Field label="Due date" htmlFor="edit-wo-due">
              <Input
                id="edit-wo-due"
                type="date"
                value={form.due_date}
                onChange={(event) => update('due_date', event.target.value)}
                disabled={busy}
              />
            </Field>

            <Field label="Estimated hours" htmlFor="edit-wo-hours">
              <Input
                id="edit-wo-hours"
                type="number"
                min="0"
                step="0.25"
                value={form.estimated_hours}
                onChange={(event) => update('estimated_hours', event.target.value)}
                placeholder="e.g. 2"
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
            <Button type="submit" disabled={busy} aria-busy={busy}>
              {busy ? 'Saving…' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
