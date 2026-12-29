export function getErrorMessage(error: unknown, fallback: string): string {
  if (!error) return fallback
  if (typeof error === 'string') return error

  const candidate = error as { message?: unknown; details?: unknown; hint?: unknown }
  if (typeof candidate.message === 'string' && candidate.message.trim()) return candidate.message
  if (typeof candidate.details === 'string' && candidate.details.trim()) return candidate.details
  if (typeof candidate.hint === 'string' && candidate.hint.trim()) return candidate.hint

  return fallback
}

export function friendlyError(error: unknown, fallback: string): string {
  const message = getErrorMessage(error, fallback)

  if (/duplicate key/i.test(message)) {
    return 'An entry with that number already exists. Use a different number.'
  }
  if (/row-level security/i.test(message)) {
    return 'Your account is not allowed to perform this action.'
  }
  if (/invalid input syntax for type uuid/i.test(message)) {
    return 'One of the selected references is invalid. Please re-select and try again.'
  }

  return message
}
