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
        // Fetch assets count
        const { count: assetsCount } = await supabase
          .from('assets')
          .select('*', { count: 'exact', head: true })
          .eq('organization_id', user.organization_id)

        // Fetch work orders
        const { data: workOrders } = await supabase
          .from('work_orders')
          .select('status')
          .eq('organization_id', user.organization_id)

        const active = workOrders?.filter(wo => ['open', 'in_progress'].includes(wo.status)).length || 0
        const completed = workOrders?.filter(wo => wo.status === 'completed').length || 0

        // Fetch inventory count
        const { count: inventoryCount } = await supabase
          .from('inventory')
          .select('*', { count: 'exact', head: true })
          .eq('organization_id', user.organization_id)

        setStats({
          totalAssets: assetsCount || 0,
          activeWorkOrders: active,
          completedWorkOrders: completed,
          pendingInventory: inventoryCount || 0,
        })
      } catch (error) {
        console.error('Error fetching stats:', error)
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
