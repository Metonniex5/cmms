import type { Asset, InventoryItem, PmSchedule, WorkOrder, WorkOrderActivity } from '@/lib/supabase'

export type DashWorkOrder = Pick<
  WorkOrder,
  | 'id'
  | 'wo_number'
  | 'title'
  | 'status'
  | 'priority'
  | 'due_date'
  | 'assigned_to'
  | 'created_at'
  | 'completed_date'
  | 'source'
> & {
  asset: { name: string } | null
  assignee: { full_name: string | null; email: string } | null
}

export type DashPm = Pick<PmSchedule, 'id' | 'title' | 'next_due_date' | 'asset_id'> & {
  asset: { name: string } | null
}

export type DashActivity = WorkOrderActivity & {
  actor: { full_name: string | null; email: string } | null
  work_order: { id: string; wo_number: string; title: string } | null
}

export type DashLowStock = Pick<
  InventoryItem,
  'id' | 'name' | 'part_number' | 'quantity_on_hand' | 'reorder_level' | 'location'
>

export type DashboardData = {
  workOrders: DashWorkOrder[]
  pmDue: DashPm[]
  lowStock: DashLowStock[]
  recentActivity: DashActivity[]
  pendingRequests: number
  assets: Pick<Asset, 'id' | 'name' | 'asset_number'>[]
  counts: { assets: number; inventory: number; pm: number }
}

export type ThroughputPoint = { label: string; completed: number }
