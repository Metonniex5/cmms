import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseKey)

export type Role = 'admin' | 'supervisor' | 'technician' | 'viewer'
export type Priority = 'low' | 'medium' | 'high' | 'critical'
export type WorkOrderStatus = 'open' | 'in_progress' | 'on_hold' | 'completed' | 'cancelled'
export type WorkType = 'corrective' | 'preventive' | 'inspection' | 'improvement'
export type RequestStatus = 'pending' | 'approved' | 'converted' | 'declined'

export type User = {
  id: string
  email: string
  org_id: string
  organization_id?: string
  role: Role
  full_name: string | null
  phone?: string | null
  department?: string | null
  status?: string
  created_at: string
}

export type Organization = {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  zip?: string | null
  created_at: string
}

export type Asset = {
  id: string
  org_id: string
  parent_id: string | null
  asset_number: string
  name: string
  category: string | null
  location: string | null
  equipment_type: string | null
  manufacturer: string | null
  model: string | null
  serial_number: string | null
  status: 'active' | 'inactive' | 'retired'
  criticality: Priority
  purchase_date: string | null
  purchase_cost: number | null
  last_service_date: string | null
  next_service_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export type WorkOrder = {
  id: string
  org_id: string
  wo_number: string
  asset_id: string | null
  title: string
  description: string | null
  status: WorkOrderStatus
  priority: Priority
  assigned_to: string | null
  created_by: string
  created_date: string | null
  due_date: string | null
  completed_date: string | null
  completed_by: string | null
  started_at: string | null
  estimated_hours: number | null
  actual_hours: number | null
  labor_cost: number | null
  parts_cost: number | null
  notes: string | null
  category: string | null
  source: 'manual' | 'pm' | 'request'
  work_type: WorkType
  pm_schedule_id: string | null
  request_id: string | null
  created_at: string
  updated_at: string
}

export type WorkOrderTask = {
  id: string
  work_order_id: string
  org_id: string
  title: string
  position: number
  is_done: boolean
  completed_by: string | null
  completed_at: string | null
  created_at: string
}

export type WorkOrderComment = {
  id: string
  work_order_id: string
  org_id: string
  author_id: string
  body: string
  created_at: string
}

export type WorkOrderActivity = {
  id: string
  work_order_id: string
  org_id: string
  actor_id: string | null
  event_type: string
  detail: string | null
  created_at: string
}

export type WorkOrderItem = {
  id: string
  work_order_id: string
  inventory_item_id: string | null
  quantity_used: number
  unit_cost: number | null
  notes: string | null
  created_at: string
}

export type WorkRequest = {
  id: string
  org_id: string
  request_number: string
  title: string
  description: string | null
  asset_id: string | null
  location: string | null
  priority: Priority
  status: RequestStatus
  requested_by: string
  triage_notes: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  work_order_id: string | null
  created_at: string
  updated_at: string
}

export type PmSchedule = {
  id: string
  org_id: string
  title: string
  description: string | null
  asset_id: string | null
  assigned_to: string | null
  priority: Priority
  frequency_interval: number
  frequency_unit: 'days' | 'weeks' | 'months'
  next_due_date: string
  last_generated_date: string | null
  estimated_hours: number | null
  checklist: { title: string }[]
  is_active: boolean
  created_by: string
  created_at: string
  updated_at: string
}

export type InventoryItem = {
  id: string
  org_id: string
  name: string
  part_number: string
  supplier_sku: string | null
  quantity_on_hand: number
  unit_cost: number | null
  location: string | null
  category: string | null
  reorder_level: number | null
  reorder_quantity: number | null
  supplier: string | null
  created_at: string
  updated_at: string
}

export type InventoryTransaction = {
  id: string
  org_id: string
  inventory_item_id: string
  work_order_id: string | null
  change: number
  transaction_type: 'receipt' | 'usage' | 'adjustment' | 'return'
  note: string | null
  created_by: string | null
  created_at: string
}

export type MaintenanceHistoryEntry = {
  id: string
  org_id: string
  asset_id: string
  work_order_id: string | null
  maintenance_date: string
  maintenance_type: string | null
  cost: number | null
  technician_id: string | null
  notes: string | null
  created_at: string
}
