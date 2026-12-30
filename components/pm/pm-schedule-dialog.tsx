'use client'

import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Asset, PmSchedule, User } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { FREQUENCY_UNITS, PRIORITIES, PRIORITY_LABELS, toDateInputValue } from '@/lib/format'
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

type Unit = 'days' | 'weeks' | 'months'

export function PmScheduleDialog({
  open,
  onOpenChange,
  schedule,
  assets,
  members,
  orgId,
  userId,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  schedule: PmSchedule | null
  assets: Pick<Asset, 'id' | 'name' | 'asset_number'>[]
  members: Pick<User, 'id' | 'full_name' | 'email' | 'role'>[]
  orgId: string
  userId: string
  onSaved: () => void
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assetId, setAssetId] = useState('')
  const [assignee, setAssignee] = useState('')
  const [priority, setPriority] = useState('medium')
  const [interval, setInterval] = useState('1')
  const [unit, setUnit] = useState<Unit>('months')
  const [nextDue, setNextDue] = useState('')
  const [estimatedHours, setEstimatedHours] = useState('')
  const [steps, setSteps] = useState<string[]>([])
  const [stepInput, setStepInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setStepInput('')
    if (schedule) {
      setTitle(schedule.title)
      setDescription(schedule.description || '')
      setAssetId(schedule.asset_id || '')
      setAssignee(schedule.assigned_to || '')
      setPriority(schedule.priority)
      setInterval(String(schedule.frequency_interval))
      setUnit(schedule.frequency_unit)
      setNextDue(schedule.next_due_date.slice(0, 10))
      setEstimatedHours(schedule.estimated_hours !== null ? String(schedule.estimated_hours) : '')
      setSteps((schedule.checklist || []).map((step) => step.title).filter(Boolean))
    } else {
      setTitle('')
      setDescription('')
      setAssetId('')
      setAssignee('')
      setPriority('medium')
      setInterval('1')
      setUnit('months')
      setNextDue(toDateInputValue(new Date()))
      setEstimatedHours('')
      setSteps([])
    }
  }, [open, schedule])

  const addStep = () => {
    const value = stepInput.trim()
    if (!value) return
    setSteps((prev) => [...prev, value])
    setStepInput('')
  }

  const removeStep = (index: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== index))
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (title.trim().length < 3) {
      setError('Give the schedule a short, clear title.')
      return
    }
    const parsedInterval = Number(interval)
    if (!Number.isInteger(parsedInterval) || parsedInterval < 1 || parsedInterval > 365) {
      setError('Repeat interval must be between 1 and 365.')
      return
    }
    if (!nextDue) {
      setError('Pick the first due date.')
      return
    }
    const hours = estimatedHours.trim() === '' ? null : Number(estimatedHours)
    if (hours !== null && (Number.isNaN(hours) || hours < 0)) {
      setError('Estimated hours must be a positive number.')
      return
    }

    setBusy(true)
    setError('')
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      asset_id: assetId || null,
      assigned_to: assignee || null,
      priority,
      frequency_interval: parsedInterval,
      frequency_unit: unit,
      next_due_date: nextDue,
      estimated_hours: hours,
      checklist: steps.filter(Boolean).map((stepTitle) => ({ title: stepTitle })),
    }

    try {
      if (schedule) {
        const { error: updateError } = await supabase.from('pm_schedules').update(payload).eq('id', schedule.id)
        if (updateError) throw updateError
        toast.success('Schedule updated')
      } else {
        const { error: insertError } = await supabase
          .from('pm_schedules')
          .insert({ ...payload, org_id: orgId, created_by: userId, is_active: true })
        if (insertError) throw insertError
        toast.success('Preventive schedule created')
      }
      onOpenChange(false)
      onSaved()
    } catch (err) {
      setError(friendlyError(err, 'Could not save the schedule'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{schedule ? 'Edit preventive schedule' : 'New preventive schedule'}</DialogTitle>
          <DialogDescription>
            TaskLoop creates a work order automatically each time this job comes due.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title" htmlFor="pm-title">
            <Input
              id="pm-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Monthly compressor inspection"
              required
              disabled={busy}
            />
          </Field>

          <Field label="Instructions" htmlFor="pm-description">
            <Textarea
              id="pm-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What needs to be checked or serviced each time?"
              rows={2}
              disabled={busy}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Asset" htmlFor="pm-asset">
              <select
                id="pm-asset"
                value={assetId}
                onChange={(event) => setAssetId(event.target.value)}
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
            <Field label="Assign to" htmlFor="pm-assignee">
              <select
                id="pm-assignee"
                value={assignee}
                onChange={(event) => setAssignee(event.target.value)}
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
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Repeat every" htmlFor="pm-interval" className="sm:col-span-2">
              <div className="flex gap-2">
                <Input
                  id="pm-interval"
                  type="number"
                  min="1"
                  max="365"
                  value={interval}
                  onChange={(event) => setInterval(event.target.value)}
                  disabled={busy}
                  className="w-20"
                />
                <select
                  aria-label="Repeat unit"
                  value={unit}
                  onChange={(event) => setUnit(event.target.value as Unit)}
                  className={selectClassName}
                  disabled={busy}
                >
                  {FREQUENCY_UNITS.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {entry.plural}
                    </option>
                  ))}
                </select>
              </div>
            </Field>
            <Field label="Next due" htmlFor="pm-next">
              <Input
                id="pm-next"
                type="date"
                value={nextDue}
                onChange={(event) => setNextDue(event.target.value)}
                disabled={busy}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Priority" htmlFor="pm-priority">
              <select
                id="pm-priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                className={selectClassName}
                disabled={busy}
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {PRIORITY_LABELS[value]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Estimated hours" htmlFor="pm-hours">
              <Input
                id="pm-hours"
                type="number"
                min="0"
                step="0.25"
                value={estimatedHours}
                onChange={(event) => setEstimatedHours(event.target.value)}
                placeholder="e.g. 1.5"
                disabled={busy}
              />
            </Field>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Checklist steps</p>
            {steps.length > 0 && (
              <ul className="divide-y divide-border rounded-md border border-border">
                {steps.map((step, index) => (
                  <li key={`${step}-${index}`} className="flex items-center gap-2 px-3 py-2 text-sm text-foreground">
                    <span className="font-mono text-[11px] text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1">{step}</span>
                    <button
                      type="button"
                      onClick={() => removeStep(index)}
                      aria-label={`Remove step ${index + 1}`}
                      disabled={busy}
                      className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <label htmlFor="pm-step-input" className="sr-only">
                Add a checklist step
              </label>
              <Input
                id="pm-step-input"
                value={stepInput}
                onChange={(event) => setStepInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                    event.preventDefault()
                    addStep()
                  }
                }}
                placeholder="e.g. Check oil level and top up if needed"
                disabled={busy}
                className="h-9"
              />
              <Button type="button" variant="outline" size="sm" className="h-9" onClick={addStep} disabled={busy || !stepInput.trim()}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Steps are copied onto every work order this schedule creates.</p>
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
              {busy ? 'Saving…' : schedule ? 'Save schedule' : 'Create schedule'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
