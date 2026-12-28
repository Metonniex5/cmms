'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import type { Asset } from '@/lib/supabase'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function AssetsPage() {
  const { user } = useAuth()
  const [assets, setAssets] = useState<Asset[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAssets = async () => {
      if (!user) return

      try {
        const { data, error } = await supabase
          .from('assets')
          .select('*')
          .eq('org_id', user.org_id)
          .order('created_at', { ascending: false })

        if (error) throw error
        setAssets(data || [])
      } catch (error) {
        console.error('Error fetching assets:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchAssets()
  }, [user])

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      active: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      inactive: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300',
      maintenance: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      retired: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    }
    return styles[status] || styles.inactive
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Assets</h1>
          <p className="text-muted-foreground">Manage your equipment and machinery</p>
        </div>
        <Link href="/dashboard/assets/new">
          <Button>Add New Asset</Button>
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading assets...</p>
        </div>
      ) : assets.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-muted-foreground mb-4">No assets yet. Create your first asset to get started.</p>
          <Link href="/dashboard/assets/new">
            <Button>Create First Asset</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid gap-4">
          {assets.map((asset) => (
            <Card key={asset.id} className="p-6 hover:shadow-md transition-shadow">
              <Link href={`/dashboard/assets/${asset.id}`}>
                <div className="flex items-start justify-between cursor-pointer">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-foreground">{asset.name}</h3>
                      <span className={`px-2 py-1 text-xs font-medium rounded ${getStatusBadge(asset.status)}`}>
                        {asset.status}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">{asset.equipment_type || asset.category}</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Serial Number</p>
                        <p className="font-medium text-foreground text-xs">{asset.serial_number}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Location</p>
                        <p className="font-medium text-foreground text-xs">{asset.location}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Manufacturer</p>
                        <p className="font-medium text-foreground text-xs">{asset.manufacturer || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Purchase Date</p>
                        <p className="font-medium text-foreground text-xs">{asset.purchase_date ? new Date(asset.purchase_date).toLocaleDateString() : 'N/A'}</p>
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" className="ml-4">View →</Button>
                </div>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
