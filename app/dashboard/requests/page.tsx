'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { Inbox, Plus } from 'lucide-react'
import { LayoutGroup, motion } from 'motion/react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Asset, User, WorkRequest } from '@/lib/supabase'
import { useOrgQuery } from '@/lib/hooks'
import { friendlyError } from '@/lib/errors'
import { OPEN_NEW_REQUEST_EVENT, consumePendingNewRequest } from '@/lib/command-events'
import { REQUEST_STATUS_LABELS, canManage, formatRelative, personName } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PriorityBadge, RequestStatusBadge } from '@/components/shared/badges'
import { EmptyState, ErrorNotice, PageHeader, PageLoading } from '@/components/shared/page-header'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { NewRequestDialog } from '@/components/requests/new-request-dialog'
import { ConvertRequestDialog } from '@/components/requests/convert-request-dialog'
import { SPRING_SNAPPY, Stagger, StaggerItem } from '@/components/motion/primitives'
import { cn } from '@/lib/utils'

type RequestRow = WorkRequest & {
  asset: { name: string } | null
  requester: { full_name: string | null; email: string } | null
  work_order: { id: string; wo_number: string } | null
}

type RequestData = {
  requests: RequestRow[]
  members: { id: string; full_name: string | null; email: string; role: string }[]
  assets: Pick<Asset, 'id' | 'name' | 'asset_number'>[]
}

async function loadRequests(user: User): Promise<RequestData> {
  const [requestsRes, membersRes, assetsRes] = await Promise.all([
    supabase
      .from('work_requests')
      .select(
        '*, asset:assets(name), requester:users!requested_by(full_name, email), work_order:work_orders(id, wo_number)',
      )
      .eq('org_id', user.org_id)
      .order('created_at', { ascending: false }),
    supabase
      .from('users')
      .select('id, full_name, email, role')
      .eq('org_id', user.org_id)
      .eq('status', 'active')
      .order('full_name'),
    supabase.from('assets').select('id, name, asset_number').eq('org_id', user.org_id).order('name'),
  ])
  if (requestsRes.error) throw new Error(requestsRes.error.message)
  return {
    requests: (requestsRes.data ?? []) as RequestRow[],
    members: (membersRes.data ?? []) as RequestData['members'],
    assets: (assetsRes.data ?? []) as RequestData['assets'],
  }
}

const tabs: { value: 'all' | WorkRequest['status']; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending review' },
  { value: 'converted', label: 'Converted' },
  { value: 'declined', label: 'Declined' },
]

export default function RequestsPage() {
  const { data, error, isLoading, user, mutate } = useOrgQuery('work-requests', loadRequests)
  const [status, setStatus] = useState<'all' | WorkRequest['status'] | null>(null)
  const [creating, setCreating] = useState(false)
  const [converting, setConverting] = useState<RequestRow | null>(null)

  const isManager = canManage(user?.role)
  const activeStatus = status ?? (isManager ? 'pending' : 'all')
  const rows = useMemo(() => data?.requests ?? [], [data])
  const tabGroupId = useId()

  useEffect(() => {
    const openRequest = () => {
      if (consumePendingNewRequest()) setCreating(true)
    }
    openRequest()
    window.addEventListener(OPEN_NEW_REQUEST_EVENT, openRequest)
    return () => window.removeEventListener(OPEN_NEW_REQUEST_EVENT, openRequest)
  }, [])

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: rows.length }
    for (const request of rows) {
      map[request.status] = (map[request.status] ?? 0) + 1
    }
    return map
  }, [rows])

  const filtered = activeStatus === 'all' ? rows : rows.filter((request) => request.status === activeStatus)

  const decline = async (request: RequestRow) => {
    try {
      const { error: updateError } = await supabase
        .from('work_requests')
        .update({ status: 'declined', reviewed_by: user?.id, reviewed_at: new Date().toISOString() })
        .eq('id', request.id)
      if (updateError) throw updateError
      toast.success(`${request.request_number} declined`)
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not decline the request'))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Intake"
        title="Work requests"
        description="Anyone on the team can report a problem. Supervisors review requests and convert the real ones into work orders."
        actions={
          <Button onClick={() => setCreating(true)} disabled={!user}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New request
          </Button>
        }
      />

      {error && <ErrorNotice message={error.message} />}

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter requests">
        <LayoutGroup id={tabGroupId}>
          {tabs.map((tab) => {
            const active = activeStatus === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(tab.value)}
                className={cn(
                  'relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'text-primary-foreground'
                    : 'border border-border bg-card/60 text-muted-foreground hover:border-primary/30 hover:text-foreground',
                )}
              >
                {active && (
                  <motion.span
                    layoutId={`${tabGroupId}-pill`}
                    className="absolute inset-0 rounded-lg bg-primary"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={cn(
                    'relative z-10 tabular-nums',
                    active ? 'text-primary-foreground/75' : 'text-muted-foreground/70',
                  )}
                >
                  {counts[tab.value] ?? 0}
                </span>
              </button>
            )
          })}
        </LayoutGroup>
      </div>

      {isLoading ? (
        <PageLoading label="Loading requests…" />
      ) : rows.length === 0 ? (
        <Card className="py-0">
          <EmptyState
            icon={Inbox}
            title="No requests yet"
            description="When someone spots a problem, they can submit a request here instead of tracking you down."
            action={
              <Button onClick={() => setCreating(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Submit a request
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-0">
          <EmptyState
            icon={Inbox}
            title={activeStatus === 'pending' ? 'Inbox zero — no requests waiting' : `No ${REQUEST_STATUS_LABELS[activeStatus as WorkRequest['status']].toLowerCase()} requests`}
            description={
              activeStatus === 'pending'
                ? 'New requests from the team will show up here for review.'
                : 'Try another tab to see the rest of the requests.'
            }
          />
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Stagger key={activeStatus} instant className="divide-y divide-border/70">
            {filtered.map((request) => (
              <StaggerItem
                as="li"
                key={request.id}
                className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-secondary/30 md:flex-row md:items-start md:justify-between md:px-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      {request.request_number}
                    </span>
                    <RequestStatusBadge status={request.status} />
                    <PriorityBadge priority={request.priority} />
                  </div>
                  <p className="mt-1.5 text-[15px] font-medium text-foreground">{request.title}</p>
                  {request.description && (
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {request.description}
                    </p>
                  )}
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {personName(request.requester, 'Teammate')} · {request.asset?.name || request.location || 'No asset'}
                    <span className="mx-1.5 text-border">/</span>
                    {formatRelative(request.created_at)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {request.status === 'converted' && request.work_order ? (
                    <Link href={`/dashboard/work-orders/${request.work_order.id}`}>
                      <Button size="sm" variant="outline">
                        View {request.work_order.wo_number}
                      </Button>
                    </Link>
                  ) : request.status === 'pending' && isManager ? (
                    <>
                      <Button size="sm" onClick={() => setConverting(request)}>
                        Convert to work order
                      </Button>
                      <ConfirmButton
                        trigger={
                          <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive">
                            Decline
                          </Button>
                        }
                        title={`Decline ${request.request_number}?`}
                        description="The requester will still see that it was reviewed and declined."
                        confirmLabel="Decline request"
                        destructive
                        onConfirm={() => decline(request)}
                      />
                    </>
                  ) : request.status === 'declined' ? (
                    <span className="text-xs text-muted-foreground">
                      Reviewed {request.reviewed_at ? formatRelative(request.reviewed_at) : ''}
                    </span>
                  ) : request.status === 'pending' ? (
                    <span className="text-xs text-muted-foreground">Waiting for a supervisor</span>
                  ) : null}
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </Card>
      )}

      {user && (
        <>
          <NewRequestDialog
            open={creating}
            onOpenChange={setCreating}
            assets={data?.assets ?? []}
            orgId={user.org_id}
            userId={user.id}
            onCreated={() => {
              setStatus(isManager ? 'all' : 'all')
              mutate()
            }}
          />
          <ConvertRequestDialog
            request={converting}
            onClose={() => setConverting(null)}
            members={data?.members ?? []}
            onConverted={() => mutate()}
          />
        </>
      )}
    </div>
  )
}
