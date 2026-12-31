'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Asset, User } from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import { canManage } from '@/lib/format'
import { ErrorNotice, PageHeader, PageLoading } from '@/components/shared/page-header'
import { AssetForm, assetToFormValues, type AssetPayload } from '@/components/assets/asset-form'

async function loadAsset(user: User, id: string): Promise<Asset | null> {
  const { data, error } = await supabase
    .from('assets')
    .select('*')
    .eq('id', id)
    .eq('org_id', user.org_id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Asset | null) ?? null
}

export default function EditAssetPage() {
  const params = useParams<{ id: string }>()
  const id = typeof params.id === 'string' ? params.id : ''
  const router = useRouter()
  const { data: asset, error, isLoading, user } = useOrgQuery<Asset | null>(
    id ? `asset-edit:${id}` : null,
    (u) => loadAsset(u, id),
  )

  const backLink = (
    <Link
      href={id ? `/dashboard/assets/${id}` : '/dashboard/assets'}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      {id ? 'Asset' : 'Assets'}
    </Link>
  )

  if (isLoading && !asset) return <PageLoading label="Loading asset…" />

  if (error || !asset) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {backLink}
        <ErrorNotice message={error?.message || 'Asset not found.'} />
      </div>
    )
  }

  if (user && !canManage(user.role)) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {backLink}
        <ErrorNotice message="Only admins and supervisors can edit assets." />
      </div>
    )
  }

  const handleUpdate = async (payload: AssetPayload) => {
    const { error: updateError } = await supabase
      .from('assets')
      .update(payload)
      .eq('id', id)
      .eq('org_id', asset.org_id)
    if (updateError) throw updateError
    toast.success('Asset updated')
    router.push(`/dashboard/assets/${id}`)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {backLink}

      <PageHeader
        eyebrow="Assets & parts"
        title={`Edit ${asset.name}`}
        description="Keep the equipment record accurate — schedules, work orders, and reports read from it."
      />

      <AssetForm
        initial={assetToFormValues(asset)}
        submitLabel="Save changes"
        busyLabel="Saving…"
        onSubmit={handleUpdate}
      />
    </div>
  )
}
