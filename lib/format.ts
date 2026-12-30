import { differenceInCalendarDays, format, formatDistanceToNowStrict } from 'date-fns'
import type { Priority, RequestStatus, Role, WorkOrderStatus, WorkType } from './supabase'

export const WO_STATUSES: WorkOrderStatus[] = ['open', 'in_progress', 'on_hold', 'completed', 'cancelled']

export const STATUS_LABELS: Record<WorkOrderStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  on_hold: 'On hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical']

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}

export const PRIORITY_RANK: Record<Priority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

export const WORK_TYPES: WorkType[] = ['corrective', 'preventive', 'inspection', 'improvement']

export const WORK_TYPE_LABELS: Record<WorkType, string> = {
  corrective: 'Corrective repair',
  preventive: 'Preventive maintenance',
  inspection: 'Inspection',
  improvement: 'Improvement',
}

export const SOURCE_LABELS: Record<string, string> = {
  manual: 'Created directly',
  pm: 'Preventive schedule',
  request: 'Work request',
}

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  pending: 'Pending review',
  approved: 'Approved',
  converted: 'Converted',
  declined: 'Declined',
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  supervisor: 'Supervisor',
  technician: 'Technician',
  viewer: 'Viewer',
}

export const FREQUENCY_UNITS: { value: 'days' | 'weeks' | 'months'; label: string; plural: string }[] = [
  { value: 'days', label: 'day', plural: 'days' },
  { value: 'weeks', label: 'week', plural: 'weeks' },
  { value: 'months', label: 'month', plural: 'months' },
]

const TIMESTAMP_PATTERN = /[zZ]|[+-]\d\d:?\d\d$/

/** Parses a Supabase timestamp (stored without a zone) as UTC and a date-only value as local. */
export function parseTimestamp(value: string | null | undefined): Date | null {
  if (!value) return null
  const normalized = TIMESTAMP_PATTERN.test(value) ? value : `${value.replace(' ', 'T')}Z`
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

export function toDateInputValue(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function formatDate(value: string | null | undefined, fallback = '—'): string {
  const date = value && value.length <= 10 ? parseDateOnly(value) : parseTimestamp(value)
  return date ? format(date, 'MMM d, yyyy') : fallback
}

export function formatShortDate(value: string | null | undefined, fallback = '—'): string {
  const date = value && value.length <= 10 ? parseDateOnly(value) : parseTimestamp(value)
  return date ? format(date, 'MMM d') : fallback
}

export function formatDateTime(value: string | null | undefined, fallback = '—'): string {
  const date = parseTimestamp(value)
  return date ? format(date, 'MMM d, yyyy · h:mm a') : fallback
}

export function formatRelative(value: string | null | undefined, fallback = '—'): string {
  const date = parseTimestamp(value)
  return date ? formatDistanceToNowStrict(date, { addSuffix: true }) : fallback
}

export function formatCurrency(value: number | null | undefined, options?: { compact?: boolean }): string {
  const amount = Number(value ?? 0)
  if (options?.compact && Math.abs(amount) >= 1000) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount)
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  const hours = Number(value)
  return `${Number.isInteger(hours) ? hours : hours.toFixed(2).replace(/0$/, '')} h`
}

export function formatNumber(value: number | null | undefined): string {
  return new Intl.NumberFormat('en-US').format(Number(value ?? 0))
}

export function isClosedStatus(status: string): boolean {
  return status === 'completed' || status === 'cancelled'
}

export function isOverdue(wo: { due_date: string | null; status: string }): boolean {
  if (!wo.due_date || isClosedStatus(wo.status)) return false
  return differenceInCalendarDays(parseDateOnly(wo.due_date) || new Date(), new Date()) < 0
}

export function daysUntilDate(value: string | null | undefined): number | null {
  const date = parseDateOnly(value)
  return date ? differenceInCalendarDays(date, new Date()) : null
}

export function dueMeta(wo: { due_date: string | null; status: string }): { text: string; tone: 'danger' | 'warning' | 'muted' | 'success' } | null {
  if (!wo.due_date) return null
  const due = parseDateOnly(wo.due_date)
  if (!due) return null
  if (wo.status === 'completed') return { text: `Closed ${formatShortDate(wo.due_date)}`, tone: 'muted' }
  if (wo.status === 'cancelled') return null
  const days = differenceInCalendarDays(due, new Date())
  if (days < 0) return { text: days === -1 ? 'Due yesterday' : `Overdue ${Math.abs(days)}d`, tone: 'danger' }
  if (days === 0) return { text: 'Due today', tone: 'warning' }
  if (days === 1) return { text: 'Due tomorrow', tone: 'warning' }
  if (days <= 7) return { text: `Due in ${days}d`, tone: 'warning' }
  return { text: `Due ${formatShortDate(wo.due_date)}`, tone: 'muted' }
}

export function initials(name?: string | null, email?: string | null): string {
  const source = (name || email || '?').trim()
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return source.slice(0, 2).toUpperCase()
}

export function frequencyLabel(interval: number, unit: 'days' | 'weeks' | 'months'): string {
  const entry = FREQUENCY_UNITS.find((u) => u.value === unit) || FREQUENCY_UNITS[2]
  if (interval === 1) return unit === 'days' ? 'Every day' : `Every ${entry.label}`
  return `Every ${interval} ${entry.plural}`
}

export function firstName(name?: string | null, email?: string | null): string {
  const source = (name || email || '').trim()
  if (!source) return 'there'
  return source.split(/[\s@]/)[0]
}

export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}

type PersonRef = { full_name?: string | null; email?: string | null } | null | undefined

export function personName(person: PersonRef, fallback = 'Unassigned'): string {
  if (!person) return fallback
  return person.full_name || person.email || fallback
}

export function canManage(role?: Role | null): boolean {
  return role === 'admin' || role === 'supervisor'
}

export function canExecute(role: Role | null | undefined, userId: string | undefined, assignedTo: string | null | undefined): boolean {
  if (!role) return false
  return canManage(role) || (role === 'technician' && !!userId && assignedTo === userId)
}
