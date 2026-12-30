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
import { Field } from '@/components/shared/form'

export type CompletionValues = {
  summary: string
  actualHours: number | null
  laborCost: number | null
}

export function CompleteWorkOrderDialog({
  open,
  onOpenChange,
  estimatedHours,
  defaultHours,
  busy,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  estimatedHours: number | null
  defaultHours: number | null
  busy: boolean
  onConfirm: (values: CompletionValues) => void
}) {
  const [summary, setSummary] = useState('')
  const [hours, setHours] = useState('')
  const [laborCost, setLaborCost] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setSummary('')
      setHours(defaultHours !== null && defaultHours !== undefined ? String(defaultHours) : '')
      setLaborCost('')
      setError('')
    }
  }, [open, defaultHours])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const parsedHours = hours.trim() === '' ? null : Number(hours)
    const parsedCost = laborCost.trim() === '' ? null : Number(laborCost)
    if (parsedHours !== null && (Number.isNaN(parsedHours) || parsedHours < 0)) {
      setError('Enter a valid number of hours.')
      return
    }
    if (parsedCost !== null && (Number.isNaN(parsedCost) || parsedCost < 0)) {
      setError('Enter a valid labor cost.')
      return
    }
    onConfirm({ summary: summary.trim(), actualHours: parsedHours, laborCost: parsedCost })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Complete work order</DialogTitle>
          <DialogDescription>
            Record what was done. This closes the work order and adds the job to the asset&apos;s service history.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Completion notes" htmlFor="completion-summary">
            <Textarea
              id="completion-summary"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              placeholder="What was done, what was found, any follow-up needed…"
              rows={3}
              disabled={busy}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Actual hours" htmlFor="completion-hours" hint={estimatedHours ? `Estimated ${estimatedHours} h` : undefined}>
              <Input
                id="completion-hours"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.25"
                value={hours}
                onChange={(event) => setHours(event.target.value)}
                placeholder="0"
                disabled={busy}
              />
            </Field>
            <Field label="Labor cost (USD)" htmlFor="completion-cost">
              <Input
                id="completion-cost"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={laborCost}
                onChange={(event) => setLaborCost(event.target.value)}
                placeholder="0.00"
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
              {busy ? 'Completing…' : 'Mark as complete'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
