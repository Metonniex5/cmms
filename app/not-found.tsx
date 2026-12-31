import Link from 'next/link'
import { ArrowLeft, Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div className="bg-grid-fade pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="relative w-full max-w-md rounded-2xl border border-border/80 bg-card p-6 shadow-lg">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/20">
          <Compass className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mt-4 font-mono text-xs font-semibold text-muted-foreground">404</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-foreground">
          This page does not exist
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The link may be out of date, or the item may have been removed. Head back to your workspace to keep
          going.
        </p>
        <div className="mt-6">
          <Link href="/dashboard">
            <Button className="w-full">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
