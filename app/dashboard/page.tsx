'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

interface DashboardStats {
  totalAssets: number
  activeWorkOrders: number
  completedWorkOrders: number
  pendingInventory: number
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [stats, setStats] = useState<DashboardStats>({
    totalAssets: 0,
    activeWorkOrders: 0,
    completedWorkOrders: 0,
    pendingInventory: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchStats = async () => {
      if (!user) return

      try {
        // Make all queries in parallel for better performance
        const [assetsRes, workOrdersRes, inventoryRes] = await Promise.all([
          supabase
            .from('assets')
            .select('id', { count: 'exact', head: true })
            .eq('org_id', user.org_id),
          supabase
            .from('work_orders')
            .select('id, status')
            .eq('org_id', user.org_id),
          supabase
            .from('inventory')
            .select('id', { count: 'exact', head: true })
            .eq('org_id', user.org_id)
        ])

        const assetsCount = assetsRes.count || 0
        const workOrders = workOrdersRes.data || []
        const active = workOrders.filter(wo => ['open', 'in_progress'].includes(wo.status)).length
        const completed = workOrders.filter(wo => wo.status === 'completed').length
        const inventoryCount = inventoryRes.count || 0

        setStats({
          totalAssets: assetsCount,
          activeWorkOrders: active,
          completedWorkOrders: completed,
          pendingInventory: inventoryCount,
        })
      } catch (error) {
        console.error('[v0] Error fetching stats:', error)
        // Set default stats on error so UI isn't blocked
        setStats({
          totalAssets: 0,
          activeWorkOrders: 0,
          completedWorkOrders: 0,
          pendingInventory: 0,
        })
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [user])

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-foreground mb-2">Dashboard</h1>
        <p className="text-muted-foreground">Monitor your maintenance operations</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-muted-foreground text-sm">Total Assets</p>
              <p className="text-3xl font-bold text-foreground mt-2">{stats.totalAssets}</p>
            </div>
            <div className="text-4xl">🏭</div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-muted-foreground text-sm">Active Work Orders</p>
              <p className="text-3xl font-bold text-foreground mt-2">{stats.activeWorkOrders}</p>
            </div>
            <div className="text-4xl">⚡</div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-muted-foreground text-sm">Completed This Month</p>
              <p className="text-3xl font-bold text-foreground mt-2">{stats.completedWorkOrders}</p>
            </div>
            <div className="text-4xl">✅</div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-muted-foreground text-sm">Inventory Items</p>
              <p className="text-3xl font-bold text-foreground mt-2">{stats.pendingInventory}</p>
            </div>
            <div className="text-4xl">📦</div>
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="p-6">
        <h2 className="text-xl font-bold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link href="/dashboard/assets/new">
            <Button className="w-full" variant="outline">
              Add Asset
            </Button>
          </Link>
          <Link href="/dashboard/work-orders/new">
            <Button className="w-full" variant="outline">
              New Work Order
            </Button>
          </Link>
          <Link href="/dashboard/inventory">
            <Button className="w-full" variant="outline">
              Manage Inventory
            </Button>
          </Link>
          <Link href="/dashboard/reports">
            <Button className="w-full" variant="outline">
              View Reports
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  )
}
