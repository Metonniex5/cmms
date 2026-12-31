'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import {
  CheckCircle2,
  ExternalLink,
  Factory,
  GripVertical,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  UserCheck,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import type { User, WorkOrder, WorkOrderStatus } from '@/lib/supabase'
import {
  BOARD_COLUMNS,
  blockedMoveReason,
  boardActionsFor,
  type BoardAction,
  type BoardActionId,
} from '@/lib/work-order-flow'
import {
  PRIORITY_RANK,
  firstName,
  formatShortDate,
  initials,
  isClosedStatus,
  personName,
} from '@/lib/format'
import { DueLabel, PriorityBadge } from '@/components/shared/badges'
import { EASE_OUT } from '@/components/motion/primitives'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

export type BoardWorkOrder = WorkOrder & {
  asset: { name: string } | null
  assignee: { full_name: string | null; email: string } | null
}

type DragEventLike = MouseEvent | TouchEvent | PointerEvent

const ACTION_ICONS: Record<BoardActionId, LucideIcon> = {
  claim: UserCheck,
  start: Play,
  hold: Pause,
  resume: Play,
  complete: CheckCircle2,
  reopen: RotateCcw,
}

/**
 * Drag handles are for mice and trackpads. Touch-first devices report a coarse
 * pointer and get the card menu instead, so swiping the board never drags a card.
 */
function usePrecisionPointer() {
  const [precision, setPrecision] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(pointer: coarse)')
    const update = () => setPrecision(!query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return precision
}

function clientPoint(event: DragEventLike) {
  if ('changedTouches' in event) {
    const touch = event.changedTouches[0] ?? event.touches[0]
    return touch ? { x: touch.clientX, y: touch.clientY } : null
  }
  return { x: event.clientX, y: event.clientY }
}

export function WorkOrderBoard({
  rows,
  user,
  onMove,
  onComplete,
}: {
  rows: BoardWorkOrder[]
  user: User
  onMove: (wo: BoardWorkOrder, action: BoardAction) => void | Promise<void>
  onComplete: (wo: BoardWorkOrder) => void
}) {
  const router = useRouter()
  const finePointer = usePrecisionPointer()
  const columnRefs = useRef<Partial<Record<WorkOrderStatus, HTMLElement | null>>>({})
  const [drag, setDrag] = useState<{ id: string; from: WorkOrderStatus; over: WorkOrderStatus | null } | null>(null)

  const grouped = useMemo(() => {
    const map: Record<string, BoardWorkOrder[]> = { open: [], in_progress: [], on_hold: [], completed: [] }
    for (const wo of rows) {
      if (map[wo.status]) map[wo.status].push(wo)
    }
    for (const status of Object.keys(map)) {
      map[status].sort((a, b) => {
        if (status === 'completed') {
          return (b.completed_date || b.updated_at).localeCompare(a.completed_date || a.updated_at)
        }
        const aDue = a.due_date ?? '9999-12-31'
        const bDue = b.due_date ?? '9999-12-31'
        if (aDue !== bDue) return aDue.localeCompare(bDue)
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      })
    }
    return map
  }, [rows])

  const cancelledCount = useMemo(() => rows.filter((wo) => wo.status === 'cancelled').length, [rows])

  const hitTest = (x: number, y: number): WorkOrderStatus | null => {
    const pad = 8
    for (const column of BOARD_COLUMNS) {
      const el = columnRefs.current[column.status]
      if (!el) continue
      const rect = el.getBoundingClientRect()
      if (x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad) {
        return column.status
      }
    }
    return null
  }

  const handleDrag = (event: DragEventLike) => {
    const point = clientPoint(event)
    if (!point) return
    const over = hitTest(point.x, point.y)
    setDrag((current) => (current && current.over === over ? current : current ? { ...current, over } : current))
  }

  const handleDragEnd = (wo: BoardWorkOrder, event: DragEventLike) => {
    const point = clientPoint(event)
    const target = point ? hitTest(point.x, point.y) : null
    setDrag(null)
    if (!target || target === wo.status) return

    const action = boardActionsFor(wo, user).find((candidate) => candidate.to === target)
    if (!action) {
      toast.message("That move isn't available", { description: blockedMoveReason(wo, target) })
      return
    }
    if (action.id === 'complete') {
      onComplete(wo)
      return
    }
    void onMove(wo, action)
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
          {finePointer
            ? 'Drag a card by its handle to change status, or use the card menu.'
            : 'Use the card menu to change status.'}
        </span>
        {cancelledCount > 0 && <span>{cancelledCount} cancelled · shown in List view</span>}
      </div>

      <div
        className={cn(
          'scrollbar-slim -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:px-0 lg:grid lg:grid-cols-4 lg:overflow-visible',
          drag && 'select-none',
        )}
      >
        {BOARD_COLUMNS.map((column) => {
          const items = grouped[column.status] ?? []
          const isOver = drag?.over === column.status && drag.from !== column.status

          return (
            <section
              key={column.status}
              aria-label={`${column.label} — ${items.length} work orders`}
              ref={(el) => {
                columnRefs.current[column.status] = el
              }}
              className={cn(
                'flex min-h-[24rem] w-[17.5rem] shrink-0 snap-start flex-col rounded-2xl border bg-card/30 p-2 transition-[border-color,background-color,box-shadow] duration-200 lg:w-auto',
                isOver ? 'border-primary/60 bg-primary/[0.06] ring-glow' : 'border-border/70',
              )}
            >
              <header className="flex items-center justify-between px-1.5 pb-2 pt-1">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      column.accent,
                      column.status === 'in_progress' && 'animate-pulse',
                    )}
                    aria-hidden="true"
                  />
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    {column.label}
                  </h3>
                </div>
                <span className="min-w-6 rounded-md border border-border bg-card px-1.5 py-0.5 text-center font-mono text-[11px] tabular-nums text-muted-foreground">
                  {items.length}
                </span>
              </header>

              <div className="flex flex-1 flex-col gap-2">
                <AnimatePresence mode="popLayout" initial={false}>
                  {items.map((wo) => (
                    <BoardCard
                      key={wo.id}
                      wo={wo}
                      user={user}
                      isDragging={drag?.id === wo.id}
                      canDrag={finePointer}
                      onOpen={() => router.push(`/dashboard/work-orders/${wo.id}`)}
                      onMove={onMove}
                      onComplete={onComplete}
                      onDragStart={() => setDrag({ id: wo.id, from: wo.status, over: null })}
                      onDrag={handleDrag}
                      onDragEnd={(event) => handleDragEnd(wo, event)}
                    />
                  ))}
                </AnimatePresence>

                {items.length === 0 && (
                  <div
                    className={cn(
                      'flex flex-1 items-center justify-center rounded-xl border border-dashed px-3 py-6 text-center text-xs transition-colors',
                      isOver
                        ? 'border-primary/60 bg-primary/5 text-primary'
                        : 'border-border/70 text-muted-foreground/70',
                    )}
                  >
                    {isOver ? `Release to move to ${column.label}` : column.empty}
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function BoardCard({
  wo,
  user,
  canDrag,
  isDragging,
  onOpen,
  onMove,
  onComplete,
  onDragStart,
  onDrag,
  onDragEnd,
}: {
  wo: BoardWorkOrder
  user: User
  canDrag: boolean
  isDragging: boolean
  onOpen: () => void
  onMove: (wo: BoardWorkOrder, action: BoardAction) => void | Promise<void>
  onComplete: (wo: BoardWorkOrder) => void
  onDragStart: () => void
  onDrag: (event: DragEventLike) => void
  onDragEnd: (event: DragEventLike) => void
}) {
  const dragControls = useDragControls()
  const actions = boardActionsFor(wo, user)
  const draggable = canDrag && actions.length > 0

  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.97, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      drag={draggable}
      dragControls={dragControls}
      dragListener={false}
      dragSnapToOrigin
      dragMomentum={false}
      dragElastic={0.08}
      whileDrag={{ scale: 1.03, zIndex: 50, boxShadow: '0 24px 48px -16px rgb(0 0 0 / 0.45)' }}
      onDragStart={onDragStart}
      onDrag={(event) => onDrag(event)}
      onDragEnd={(event) => onDragEnd(event)}
      className={cn(
        'group relative rounded-xl border bg-card p-3 card-surface transition-colors',
        isDragging ? 'z-10 border-primary/60' : 'border-border/80 hover:border-primary/40',
      )}
    >
      <div className="flex items-center gap-1.5">
        {draggable && (
          <button
            type="button"
            aria-label={`Drag ${wo.wo_number} to change its status`}
            title="Drag to change status"
            onPointerDown={(event) => {
              event.preventDefault()
              dragControls.start(event)
            }}
            className="-ml-1.5 flex h-6 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
          >
            <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        <span className="font-mono text-[11px] font-semibold tracking-tight text-muted-foreground">{wo.wo_number}</span>

        <div className="ml-auto flex items-center gap-1">
          <PriorityBadge priority={wo.priority} className="px-1.5 py-0 text-[10px]" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Actions for ${wo.wo_number}`}
                className="-mr-1 flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-secondary"
              >
                <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="font-mono text-[11px] font-medium text-muted-foreground">
                {wo.wo_number}
              </DropdownMenuLabel>
              <DropdownMenuItem onSelect={onOpen}>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Open work order
              </DropdownMenuItem>
              {actions.length > 0 && <DropdownMenuSeparator />}
              {actions.map((action) => {
                const Icon = ACTION_ICONS[action.id]
                return (
                  <DropdownMenuItem
                    key={action.id}
                    onSelect={() => {
                      if (action.id === 'complete') onComplete(wo)
                      else void onMove(wo, action)
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {action.label}
                  </DropdownMenuItem>
                )
              })}
              {actions.length === 0 && (
                <DropdownMenuItem disabled>No status changes available</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="mt-2 block w-full rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="line-clamp-2 text-sm font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
          {wo.title}
        </span>
      </button>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1">
          <Factory className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{wo.asset?.name || 'No asset'}</span>
        </span>
        {wo.assignee ? (
          <span className="inline-flex shrink-0 items-center gap-1" title={personName(wo.assignee)}>
            <span
              className="flex h-5 w-5 items-center justify-center rounded-md bg-secondary text-[9px] font-semibold text-secondary-foreground ring-1 ring-border"
              aria-hidden="true"
            >
              {initials(wo.assignee.full_name, wo.assignee.email)}
            </span>
            <span className="max-w-20 truncate">{firstName(wo.assignee.full_name, wo.assignee.email)}</span>
          </span>
        ) : (
          <span className="shrink-0 text-muted-foreground/70">Unassigned</span>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2">
        {!isClosedStatus(wo.status) ? (
          <DueLabel wo={wo} className="text-[11px]" />
        ) : (
          <span className="text-[11px] text-muted-foreground">Closed {formatShortDate(wo.completed_date)}</span>
        )}
        {wo.source === 'pm' && (
          <span className="rounded border border-border bg-muted px-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            PM
          </span>
        )}
      </div>
    </motion.article>
  )
}
