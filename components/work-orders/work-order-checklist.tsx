'use client'

import { useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { WorkOrderTask } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function WorkOrderChecklist({
  tasks,
  canEdit,
  closed,
  workOrderId,
  orgId,
  userId,
  onChanged,
}: {
  tasks: WorkOrderTask[]
  canEdit: boolean
  closed: boolean
  workOrderId: string
  orgId: string
  userId: string
  onChanged: () => void
}) {
  const [newTask, setNewTask] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const doneCount = tasks.filter((task) => task.is_done).length

  const toggleTask = async (task: WorkOrderTask) => {
    setBusyId(task.id)
    try {
      const { error } = await supabase
        .from('work_order_tasks')
        .update({
          is_done: !task.is_done,
          completed_by: task.is_done ? null : userId,
          completed_at: task.is_done ? null : new Date().toISOString(),
        })
        .eq('id', task.id)
      if (error) throw error
      onChanged()
    } catch (error) {
      toast.error(friendlyError(error, 'Could not update the step'))
    } finally {
      setBusyId(null)
    }
  }

  const addTask = async (event: React.FormEvent) => {
    event.preventDefault()
    const title = newTask.trim()
    if (!title) return
    setAdding(true)
    try {
      const nextPosition = tasks.reduce((max, task) => Math.max(max, task.position), -1) + 1
      const { error } = await supabase.from('work_order_tasks').insert({
        work_order_id: workOrderId,
        org_id: orgId,
        title,
        position: nextPosition,
      })
      if (error) throw error
      setNewTask('')
      onChanged()
    } catch (error) {
      toast.error(friendlyError(error, 'Could not add the step'))
    } finally {
      setAdding(false)
    }
  }

  const removeTask = async (task: WorkOrderTask) => {
    setBusyId(task.id)
    try {
      const { error } = await supabase.from('work_order_tasks').delete().eq('id', task.id)
      if (error) throw error
      onChanged()
    } catch (error) {
      toast.error(friendlyError(error, 'Could not remove the step'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      {tasks.length > 0 && (
        <div className="flex items-center justify-between border-b border-border px-5 py-2.5 text-xs text-muted-foreground">
          <span>
            {doneCount} of {tasks.length} steps done
          </span>
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div
              className="h-full rounded-full bg-success transition-all"
              style={{ width: `${tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0}%` }}
            />
          </div>
        </div>
      )}

      {tasks.length > 0 && (
        <ul className="divide-y divide-border">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-center gap-3 px-5 py-2.5">
              <button
                type="button"
                onClick={() => toggleTask(task)}
                disabled={!canEdit || busyId === task.id}
                aria-pressed={task.is_done}
                aria-label={task.is_done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
                className={cn(
                  'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition-colors disabled:opacity-60',
                  task.is_done
                    ? 'border-success bg-success text-success-foreground'
                    : 'border-input bg-background hover:border-primary',
                )}
              >
                {task.is_done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
              </button>
              <span
                className={cn(
                  'min-w-0 flex-1 text-sm leading-snug',
                  task.is_done ? 'text-muted-foreground line-through' : 'text-foreground',
                )}
              >
                {task.title}
              </span>
              {canEdit && !closed && (
                <button
                  type="button"
                  onClick={() => removeTask(task)}
                  disabled={busyId === task.id}
                  aria-label={`Remove step "${task.title}"`}
                  className="rounded p-1 text-muted-foreground/40 transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && !closed && (
        <form onSubmit={addTask} className="flex items-center gap-2 border-t border-border px-5 py-3">
          <label htmlFor="new-task" className="sr-only">
            Add a checklist step
          </label>
          <Input
            id="new-task"
            value={newTask}
            onChange={(event) => setNewTask(event.target.value)}
            placeholder="Add a step, e.g. Check belt tension"
            disabled={adding}
            className="h-8"
          />
          <Button type="submit" size="sm" variant="outline" disabled={adding || !newTask.trim()}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </Button>
        </form>
      )}
    </div>
  )
}
