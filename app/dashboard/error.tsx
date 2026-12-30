'use client'

import { useEffect } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader, SectionCard } from '@/components/shared/page-header'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[v0] Dashboard screen error:', error)
  }, [error])

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        eyebrow="Unexpected error"
        title="This screen could not load"
        description="The rest of your workspace is still available from the sidebar."
      />
      <SectionCard title="What happened">
        <div className="space-y-4 px-5 py-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/20">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Something broke while loading this view. Retrying usually fixes a temporary connection problem.
              </p>
              {error.digest && (
                <p className="mt-1.5 font-mono text-xs text-muted-foreground">Reference: {error.digest}</p>
              )}
            </div>
          </div>
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      </SectionCard>
    </div>
  )
}
