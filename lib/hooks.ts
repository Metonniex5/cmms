'use client'

import useSWR from 'swr'
import { useAuth } from './auth-context'
import type { User } from './supabase'

/**
 * SWR wrapper for org-scoped reads. The cache key includes the org and user id,
 * so switching accounts never shows another user's cached view.
 */
export function useOrgQuery<T>(
  key: string | null,
  loader: (user: User) => Promise<T>,
  options?: { keepPreviousData?: boolean },
) {
  const { user, loading } = useAuth()

  const swr = useSWR<T>(
    user && key ? `${key}:${user.org_id}:${user.id}` : null,
    () => loader(user as User),
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 1500,
      keepPreviousData: options?.keepPreviousData ?? true,
    },
  )

  return {
    data: swr.data,
    error: (swr.error as Error | null) || null,
    isLoading: loading || swr.isLoading,
    isValidating: swr.isValidating,
    user,
    mutate: swr.mutate,
  }
}

export function throwIf(error: { message?: string } | null | undefined, fallback: string) {
  if (error) throw new Error(error.message || fallback)
}
