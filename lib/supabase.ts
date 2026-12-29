import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseKey)

// Types
export type User = {
  id: string
  email: string
  org_id: string
  organization_id?: string  // Alias for backwards compatibility
  role: 'admin' | 'supervisor' | 'technician' | 'viewer'
  full_name: string
  created_at: string
}

export type Organization = {
  id: string
  name: string
  created_at: string
}

export type Asset = {
  id: string
  org_id: string
  asset_number: string
  name: string
  category: string | null
  location: string
  equipment_type: string
  manufacturer: string | null
  model: string | null
  serial_number: string
  status: 'active' | 'inactive' | 'retired'
  criticality: 'low' | 'medium' | 'high' | 'critical'
  purchase_date: string | null
  purchase_cost: number | null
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
  description: string
  status: 'open' | 'in_progress' | 'completed' | 'cancelled'
  priority: 'low' | 'medium' | 'high' | 'critical'
  assigned_to: string | null
  created_by: string
  due_date: string | null
  created_at: string
  updated_at: string
}

export type InventoryItem = {
  id: string
  org_id: string
  name: string
  part_number: string
  supplier_sku: string
  quantity_on_hand: number
  unit_cost: number
  location: string
  category?: string
  reorder_level?: number
  reorder_quantity?: number
  supplier?: string
  created_at: string
  updated_at: string
}
