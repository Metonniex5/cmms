export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null
  if (!value.startsWith('/dashboard')) return null
  if (value.includes('\\')) return null
  return value
}

export function loginHref(nextPath?: string | null): string {
  const safe = safeNextPath(nextPath)
  return safe ? `/login?next=${encodeURIComponent(safe)}` : '/login'
}

export function nextQuery(nextPath?: string | null): string {
  const safe = safeNextPath(nextPath)
  return safe ? `?next=${encodeURIComponent(safe)}` : ''
}
