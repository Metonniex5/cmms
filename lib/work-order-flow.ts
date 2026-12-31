import type { User, WorkOrder, WorkOrderStatus } from './supabase'
import { canExecute, canManage } from './format'

export type BoardActionId = 'claim' | 'start' | 'hold' | 'resume' | 'complete' | 'reopen'

export type BoardAction = {
  id: BoardActionId
  label: string
  /** Column the card lands in after the action. */
  to: WorkOrderStatus
  /** Field patch for direct updates; omitted when the action needs the completion dialog. */
  patch?: (wo: WorkOrder, user: User) => Partial<WorkOrder>
}

export type BoardColumn = {
  status: Exclude<WorkOrderStatus, 'cancelled'>
  label: string
  accent: string
  empty: string
}

export const BOARD_COLUMNS: BoardColumn[] = [
  { status: 'open', label: 'Open', accent: 'bg-primary', empty: 'Nothing waiting' },
  { status: 'in_progress', label: 'In progress', accent: 'bg-warning', empty: 'No active work' },
  { status: 'on_hold', label: 'On hold', accent: 'bg-muted-foreground/60', empty: 'Nothing paused' },
  { status: 'completed', label: 'Completed', accent: 'bg-success', empty: 'No completed work in view' },
]

/**
 * Mirrors the lifecycle rules enforced on the work order detail page, so a
 * board drag can only do what the buttons there would allow. RLS is the final
 * gate: these checks just keep the UI honest and explain blocked moves.
 */
export function boardActionsFor(
  wo: Pick<WorkOrder, 'status' | 'assigned_to'>,
  user: Pick<User, 'id' | 'role'>,
): BoardAction[] {
  const manager = canManage(user.role)
  const execute = canExecute(user.role, user.id, wo.assigned_to)
  const actions: BoardAction[] = []

  switch (wo.status) {
    case 'open':
      if (user.role === 'technician' && !wo.assigned_to) {
        actions.push({
          id: 'claim',
          label: 'Claim & start',
          to: 'in_progress',
          patch: (_wo, actor) => ({ assigned_to: actor.id, status: 'in_progress' }),
        })
      } else if (execute && (wo.assigned_to || manager)) {
        actions.push({ id: 'start', label: 'Start work', to: 'in_progress', patch: () => ({ status: 'in_progress' }) })
      }
      break
    case 'in_progress':
      if (execute) {
        actions.push({ id: 'hold', label: 'Put on hold', to: 'on_hold', patch: () => ({ status: 'on_hold' }) })
        actions.push({ id: 'complete', label: 'Complete…', to: 'completed' })
      }
      break
    case 'on_hold':
      if (execute) {
        actions.push({ id: 'resume', label: 'Resume work', to: 'in_progress', patch: () => ({ status: 'in_progress' }) })
        actions.push({ id: 'complete', label: 'Complete…', to: 'completed' })
      }
      break
    case 'completed':
      if (manager) {
        actions.push({
          id: 'reopen',
          label: 'Reopen work order',
          to: 'in_progress',
          patch: () => ({ status: 'in_progress', completed_date: null, completed_by: null }),
        })
      }
      break
    default:
      break
  }

  return actions
}

/** Human explanation for a drop that the lifecycle rules do not allow. */
export function blockedMoveReason(wo: Pick<WorkOrder, 'status'>, target: WorkOrderStatus): string {
  if (target === 'completed' && wo.status === 'open') return 'Start the job first, then mark it complete.'
  if (target === 'open') return 'Work orders do not move back to Open. Use On hold to pause a job.'
  if (target === 'cancelled') return 'Cancel a work order from its detail page.'
  if (wo.status === 'completed') return 'Only a manager can reopen a completed work order.'
  return 'Your role or assignment does not allow that move on this work order.'
}
