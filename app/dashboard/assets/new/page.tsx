'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import { canManage } from '@/lib/format'
import { ErrorNotice, PageHeader } from '@/components/shared/page-header'
import { AssetForm, emptyAssetForm, type AssetPayload } from '@/components/assets/asset-form'

export default function NewAssetPage() {
  const { user } = useAuth()
  const router = useRouter()

  const handleCreate = async (payload: AssetPayload) => {
    if (!user) return
    const { data: created, error: insertError } = await supabase
      .from('assets')
      .insert({ ...payload, org_id: user.org_id })
      .select('id')
      .single()
    if (insertError) throw insertError
    toast.success('Asset added')
    router.push(`/dashboard/assets/${created.id}`)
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

      <AssetForm
        initial={emptyAssetForm()}
        submitLabel="Add asset"
        busyLabel="Adding…"
        onSubmit={handleCreate}
      />
    </div>
  )
}
