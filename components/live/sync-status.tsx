'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CloudOff, RefreshCw, WifiOff } from 'lucide-react'
import { useLiveSync } from '@/lib/live'
import { formatRelative } from '@/lib/format'
import { EASE_OUT, LiveDot } from '@/components/motion/primitives'
import { cn } from '@/lib/utils'

export function SyncStatusPill() {
  const { status, lastSyncAt, refresh } = useLiveSync()
  const [spinning, setSpinning] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const handleRefresh = () => {
    refresh()
    setSpinning(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setSpinning(false), 900)
  }

  const label =
    status === 'live' ? 'Live' : status === 'offline' ? 'Offline' : status === 'degraded' ? 'Sync paused' : 'Connecting'

  const hint =
    status === 'live'
      ? lastSyncAt
        ? `Live sync connected · last update ${formatRelative(lastSyncAt.toISOString())}`
        : 'Live sync connected'
      : status === 'offline'
        ? 'You are offline. Click to retry when you reconnect.'
        : status === 'degraded'
          ? 'Live sync is paused. Click to refresh now.'
          : 'Connecting to live sync…'

  return (
    <button
      type="button"
      onClick={handleRefresh}
      title={hint}
      aria-label={hint}
      className="hidden h-7 items-center gap-2 rounded-full border border-border bg-card/60 px-2.5 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:border-primary/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
    >
      {status === 'live' ? (
        <LiveDot tone="success" />
      ) : (
        <span
          className={cn(
            'h-2 w-2 rounded-full',
            status === 'offline' ? 'bg-destructive' : 'bg-warning',
            status === 'connecting' && 'animate-pulse',
          )}
          aria-hidden="true"
        />
      )}
      <span className="inline-flex h-4 items-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={label}
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="inline-block whitespace-nowrap"
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </span>
      <RefreshCw
        className={cn('h-3 w-3 text-muted-foreground/60 transition-transform', spinning && 'animate-spin')}
        aria-hidden="true"
      />
    </button>
  )
}

export function SyncBanner() {
  const { status, refresh } = useLiveSync()
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (status === 'live' || status === 'offline') setDismissed(false)
  }, [status])

  const offline = status === 'offline'
  const visible = offline || (status === 'degraded' && !dismissed)

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          key="sync-banner"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
          className="shrink-0 overflow-hidden"
        >
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs font-medium text-accent-foreground dark:text-warning"
          >
            {offline ? (
              <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="text-center">
              {offline
                ? "You're offline — showing cached data. Changes are paused until you reconnect."
                : 'Live sync is paused — data may be out of date.'}
            </span>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1 rounded-md border border-warning/40 px-1.5 py-0.5 text-[11px] font-semibold outline-none transition-colors hover:bg-warning/15 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Refresh
            </button>
            {!offline && (
              <button
                type="button"
                onClick={() => setDismissed(true)}
                className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                Dismiss
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
