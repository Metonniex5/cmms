import { createClient } from '@supabase/supabase-js'

// Client singleton for client-side
let supabaseInstance: ReturnType<typeof createClient> | null = null

export const getSupabaseClient = () => {
  if (typeof window === 'undefined') {
    // Server-side: always create a fresh client
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    
    if (!url || !key) {
      throw new Error('Missing Supabase environment variables')
    }
    
    return createClient(url, key)
  }
  
  // Client-side: use singleton
  if (!supabaseInstance) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    
    if (!url || !key) {
      throw new Error('Missing Supabase environment variables')
    }
    
    supabaseInstance = createClient(url, key)
  }
  
  return supabaseInstance
}

// Simple singleton export - DO NOT call during build
let cachedClient: ReturnType<typeof createClient> | undefined

export function initSupabase() {
  if (!cachedClient) {
    cachedClient = getSupabaseClient()
  }
  return cachedClient
}

// For backwards compatibility
export const supabase = {
  get auth() {
    return getSupabaseClient().auth
  },
  get from() {
    return getSupabaseClient().from.bind(getSupabaseClient())
  },
} as any

// Types
export type User = {
  id: string
  email: string
  org_id: string
  organization_id?: string  // Alias for backwards compatibility
  role?: 'admin' | 'supervisor' | 'technician' | 'viewer'
  full_name?: string
  name?: string  // Alias for full_name for backwards compatibility
  phone?: string
  department?: string
  status?: string
  created_at?: string
  updated_at?: string
}

export type Organization = {
  id: string
  name: string
  created_at: string
}

export type Asset = {
  id: string
  org_id: string
  organization_id?: string  // Alias for backwards compatibility
  name: string
  asset_number?: string
  serial_number: string
  equipment_type?: string
  category?: string
  manufacturer?: string
  model?: string
  location: string
  status: 'active' | 'inactive' | 'maintenance' | 'retired'
  purchase_date: string
  purchase_cost?: number
  criticality?: string
  last_service_date?: string | null
  next_service_date?: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export type WorkOrder = {
  id: string
  organization_id: string
  asset_id: string
  title: string
  description: string
  status: 'open' | 'in_progress' | 'completed' | 'cancelled'
  priority: 'low' | 'medium' | 'high' | 'critical'
  assigned_to: string | null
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
