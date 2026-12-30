'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Asset } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { PRIORITIES, PRIORITY_LABELS } from '@/lib/format'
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

export function NewRequestDialog({
  open,
  onOpenChange,
  assets,
  orgId,
  userId,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  assets: Pick<Asset, 'id' | 'name' | 'asset_number'>[]
  orgId: string
  userId: string
  onCreated: () => void
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assetId, setAssetId] = useState('')
  const [location, setLocation] = useState('')
  const [priority, setPriority] = useState('medium')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setTitle('')
      setDescription('')
      setAssetId('')
      setLocation('')
      setPriority('medium')
      setError('')
    }
  }, [open])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (title.trim().length < 3) {
      setError('Describe the problem in a few words.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { error: insertError } = await supabase.from('work_requests').insert({
        org_id: orgId,
        request_number: '',
        title: title.trim(),
        description: description.trim() || null,
        asset_id: assetId || null,
        location: location.trim() || null,
        priority,
        status: 'pending',
        requested_by: userId,
      })
      if (insertError) throw insertError
      toast.success('Request submitted for review')
      onOpenChange(false)
      onCreated()
    } catch (err) {
      setError(friendlyError(err, 'Could not submit the request'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Report a problem</DialogTitle>
          <DialogDescription>
            Tell the maintenance team what you noticed. A supervisor will review it and turn it into a work order if needed.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="What is wrong?" htmlFor="request-title">
            <Input
              id="request-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Cooler in the warehouse is not cooling"
              required
              disabled={busy}
            />
          </Field>
          <Field label="Details" htmlFor="request-description">
            <Textarea
              id="request-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="When did it start? Is anything leaking, noisy, or unsafe?"
              rows={3}
              disabled={busy}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Equipment (optional)" htmlFor="request-asset">
              <select
                id="request-asset"
                value={assetId}
                onChange={(event) => setAssetId(event.target.value)}
                className={selectClassName}
                disabled={busy}
              >
                <option value="">Not sure</option>
                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name} ({asset.asset_number})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="How urgent?" htmlFor="request-priority">
              <select
                id="request-priority"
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
          </div>
          <Field label="Location (optional)" htmlFor="request-location">
            <Input
              id="request-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="e.g. Building B, loading dock"
              disabled={busy}
            />
          </Field>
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
              {busy ? 'Submitting…' : 'Submit request'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
