'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import type { WorkOrder } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

interface WorkOrderWithDetails extends WorkOrder {
  asset_name?: string
  assigned_name?: string
}

export default function WorkOrdersPage() {
  const { user } = useAuth()
  const [workOrders, setWorkOrders] = useState<WorkOrderWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | 'open' | 'in_progress' | 'completed'>('all')

  useEffect(() => {
    const fetchWorkOrders = async () => {
      if (!user) return

      try {
        const { data, error: fetchError } = await supabase
          .from('work_orders')
          .select(`
            *,
            assets(name),
            assigned:users(full_name, email)
          `)
          .eq('org_id', user.org_id)
          .order('created_at', { ascending: false })

        if (fetchError) throw fetchError

        const enriched = (data || []).map((wo: any) => ({
          ...wo,
          asset_name: wo.assets?.name || 'Unknown Asset',
          assigned_name: wo.assigned?.full_name || wo.assigned?.email || 'Unassigned',
        }))

        setWorkOrders(enriched)
      } catch (err) {
        setError(friendlyError(err, 'Failed to load work orders'))
      } finally {
        setLoading(false)
      }
    }

    fetchWorkOrders()
  }, [user])

  const filteredOrders = filter === 'all'
    ? workOrders
    : workOrders.filter(wo => wo.status === filter)

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      critical: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
      high: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
      medium: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      low: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
    }
    return colors[priority] || colors.low
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      open: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      in_progress: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
      completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      cancelled: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300',
    }
    return colors[status] || colors.open
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Work Orders</h1>
          <p className="text-muted-foreground">Track and manage maintenance tasks</p>
        </div>
        <Link href="/dashboard/work-orders/new">
          <Button>Create Work Order</Button>
        </Link>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-destructive/10 border border-destructive/30 rounded-md text-destructive text-sm">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2">
        {(['all', 'open', 'in_progress', 'completed'] as const).map((status) => (
          <Button
            key={status}
            variant={filter === status ? 'default' : 'outline'}
            onClick={() => setFilter(status)}
          >
            {status === 'all' ? 'All' : status.replace('_', ' ').charAt(0).toUpperCase() + status.replace('_', ' ').slice(1)}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading work orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-muted-foreground mb-4">No work orders found.</p>
          <Link href="/dashboard/work-orders/new">
            <Button>Create First Work Order</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredOrders.map((wo) => (
            <Card key={wo.id} className="p-6">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-lg font-semibold text-foreground">{wo.title}</h3>
                  <span className={`px-2 py-1 text-xs font-medium rounded ${getPriorityColor(wo.priority)}`}>
                    {wo.priority}
                  </span>
                  <span className={`px-2 py-1 text-xs font-medium rounded ${getStatusColor(wo.status)}`}>
                    {wo.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mb-1">{wo.wo_number}</p>
                {wo.description && (
                  <p className="text-sm text-muted-foreground mb-3">{wo.description}</p>
                )}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Asset</p>
                    <p className="font-medium text-foreground">{wo.asset_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Assigned To</p>
                    <p className="font-medium text-foreground">{wo.assigned_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Due Date</p>
                    <p className="font-medium text-foreground">
                      {wo.due_date ? new Date(wo.due_date).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Created</p>
                    <p className="font-medium text-foreground">{new Date(wo.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
