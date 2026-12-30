'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { PRIORITIES, PRIORITY_LABELS } from '@/lib/format'
import type { Priority } from '@/lib/supabase'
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

type Member = { id: string; full_name: string | null; email: string; role: string }

export function ConvertRequestDialog({
  request,
  onClose,
  members,
  onConverted,
}: {
  request: { id: string; request_number: string; title: string; priority: Priority } | null
  onClose: () => void
  members: Member[]
  onConverted: () => void
}) {
  const router = useRouter()
  const [priority, setPriority] = useState<Priority>('medium')
  const [assignee, setAssignee] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (request) {
      setPriority(request.priority)
      setAssignee('')
      setDueDate('')
      setError('')
    }
  }, [request])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!request) return
    setBusy(true)
    setError('')
    try {
      const { data: woId, error: rpcError } = await supabase.rpc('convert_request_to_work_order', {
        p_request: request.id,
        p_priority: priority,
        p_assigned_to: assignee || null,
        p_due_date: dueDate || null,
      })
      if (rpcError) throw rpcError
      toast.success('Work order created from the request')
      onConverted()
      onClose()
      if (woId) router.push(`/dashboard/work-orders/${woId}`)
    } catch (err) {
      setError(friendlyError(err, 'Could not convert the request'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={request !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Convert to work order</DialogTitle>
          <DialogDescription>
            {request ? `${request.request_number} · ${request.title}` : ''}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Priority" htmlFor="convert-priority">
              <select
                id="convert-priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value as Priority)}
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
            <Field label="Due date" htmlFor="convert-due">
              <Input
                id="convert-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                disabled={busy}
              />
            </Field>
          </div>
          <Field label="Assign to" htmlFor="convert-assignee">
            <select
              id="convert-assignee"
              value={assignee}
              onChange={(event) => setAssignee(event.target.value)}
              className={selectClassName}
              disabled={busy}
            >
              <option value="">Unassigned — pick up from the queue</option>
              {members
                .filter((member) => member.role !== 'viewer')
                .map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.full_name || member.email}
                  </option>
                ))}
            </select>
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
              {busy ? 'Creating…' : 'Create work order'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
