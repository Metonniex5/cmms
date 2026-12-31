'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useSWRConfig } from 'swr'
import { supabase } from './supabase'
import { useAuth } from './auth-context'

export type LiveStatus = 'connecting' | 'live' | 'degraded' | 'offline'

type ChannelHealth = 'connecting' | 'live' | 'degraded'

type LiveContextValue = {
  status: LiveStatus
  lastSyncAt: Date | null
  refresh: () => void
}

/**
 * Tables streamed over Supabase Realtime. RLS still decides which rows a user
 * receives, and every change only triggers a debounced revalidation of the
 * caller's org-scoped SWR cache.
 */
const LIVE_TABLES = [
  'work_orders',
  'work_requests',
  'pm_schedules',
  'assets',
  'inventory',
  'inventory_transactions',
  'maintenance_history',
  'work_order_tasks',
  'work_order_comments',
  'work_order_activity',
  'users',
] as const

const LiveContext = createContext<LiveContextValue>({
  status: 'connecting',
  lastSyncAt: null,
  refresh: () => {},
})

export function useLiveSync() {
  return useContext(LiveContext)
}

export function LiveSyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { mutate } = useSWRConfig()
  const [health, setHealth] = useState<ChannelHealth>('connecting')
  const [online, setOnline] = useState(true)
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null)

  const orgId = user?.org_id
  const userId = user?.id
  // Every useOrgQuery cache key ends with `:${orgId}:${userId}`, so a suffix
  // match revalidates exactly this member's workspace views.
  const cacheSuffix = orgId && userId ? `:${orgId}:${userId}` : null
  const suffixRef = useRef(cacheSuffix)
  suffixRef.current = cacheSuffix

  const revalidateOrg = useCallback(() => {
    const suffix = suffixRef.current
    if (!suffix) return
    void mutate((key) => typeof key === 'string' && key.endsWith(suffix), undefined, { revalidate: true })
  }, [mutate])

  const refresh = useCallback(() => {
    revalidateOrg()
    setLastSyncAt(new Date())
  }, [revalidateOrg])

  useEffect(() => {
    setOnline(window.navigator.onLine)
    const goOnline = () => {
      setOnline(true)
      refresh()
    }
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [refresh])

  useEffect(() => {
    if (!orgId) return
    let disposed = false
    let flushTimer: ReturnType<typeof setTimeout> | null = null

    // Bursts of writes (e.g. completing a work order logs activity + history)
    // coalesce into one revalidation instead of a refetch per row.
    const scheduleSync = () => {
      if (flushTimer) clearTimeout(flushTimer)
      flushTimer = setTimeout(() => {
        flushTimer = null
        revalidateOrg()
        setLastSyncAt(new Date())
      }, 320)
    }

    const channel = supabase.channel(`taskloop-live:${orgId}`)
    for (const table of LIVE_TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `org_id=eq.${orgId}` },
        scheduleSync,
      )
    }

    setHealth('connecting')
    channel.subscribe((status) => {
      if (disposed) return
      if (status === 'SUBSCRIBED') setHealth('live')
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setHealth('degraded')
      else if (status === 'CLOSED') setHealth('connecting')
    })

    return () => {
      disposed = true
      if (flushTimer) clearTimeout(flushTimer)
      void supabase.removeChannel(channel)
    }
  }, [orgId, revalidateOrg])

  const status: LiveStatus = online ? health : 'offline'
  const value = useMemo(() => ({ status, lastSyncAt, refresh }), [status, lastSyncAt, refresh])

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>
}
