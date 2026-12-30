'use client'

import { useState } from 'react'
import { Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { WorkOrderComment } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { formatRelative, initials } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

type CommentRow = WorkOrderComment & {
  author?: { full_name?: string | null; email?: string | null } | null
}

export function WorkOrderComments({
  comments,
  workOrderId,
  orgId,
  userId,
  onChanged,
}: {
  comments: CommentRow[]
  workOrderId: string
  orgId: string
  userId: string
  onChanged: () => void
}) {
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const text = body.trim()
    if (!text) return
    setBusy(true)
    try {
      const { error } = await supabase.from('work_order_comments').insert({
        work_order_id: workOrderId,
        org_id: orgId,
        author_id: userId,
        body: text,
      })
      if (error) throw error
      setBody('')
      onChanged()
    } catch (error) {
      toast.error(friendlyError(error, 'Could not post the comment'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    try {
      const { error } = await supabase.from('work_order_comments').delete().eq('id', id)
      if (error) throw error
      onChanged()
    } catch (error) {
      toast.error(friendlyError(error, 'Could not delete the comment'))
    }
  }

  return (
    <div>
      {comments.length === 0 ? (
        <p className="px-5 py-5 text-sm text-muted-foreground">No updates yet. Post a note for the team.</p>
      ) : (
        <ul className="divide-y divide-border">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3 px-5 py-3.5">
              <span
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground"
                aria-hidden="true"
              >
                {initials(comment.author?.full_name, comment.author?.email)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium text-foreground">
                    {comment.author?.full_name || comment.author?.email || 'Teammate'}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-[11px] text-muted-foreground">{formatRelative(comment.created_at)}</span>
                    {comment.author_id === userId && (
                      <button
                        type="button"
                        onClick={() => remove(comment.id)}
                        aria-label="Delete comment"
                        className="rounded p-1 text-muted-foreground/40 transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                  {comment.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="space-y-2 border-t border-border bg-muted/40 px-5 py-4">
        <label htmlFor="work-order-comment" className="sr-only">
          Post an update
        </label>
        <Textarea
          id="work-order-comment"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Post an update for the team…"
          rows={2}
          disabled={busy}
          className="bg-card"
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={busy || !body.trim()}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? 'Posting…' : 'Post update'}
          </Button>
        </div>
      </form>
    </div>
  )
}
