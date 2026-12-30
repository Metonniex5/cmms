'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import type { Asset } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function AssetsPage() {
  const { user } = useAuth()
  const [assets, setAssets] = useState<Asset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchAssets = async () => {
      if (!user) return

      try {
        const { data, error: fetchError } = await supabase
          .from('assets')
          .select('*')
          .eq('org_id', user.org_id)
          .order('created_at', { ascending: false })

        if (fetchError) throw fetchError
        setAssets(data || [])
      } catch (err) {
        setError(friendlyError(err, 'Failed to load assets'))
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

      {error && (
        <div role="alert" className="p-3 bg-destructive/10 border border-destructive/30 rounded-md text-destructive text-sm">
          {error}
        </div>
      )}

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
            <Card key={asset.id} className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold text-foreground">{asset.name}</h3>
                    <span className={`px-2 py-1 text-xs font-medium rounded ${getStatusBadge(asset.status)}`}>
                      {asset.status}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {asset.asset_number} · {asset.equipment_type}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Serial Number</p>
                      <p className="font-medium text-foreground">{asset.serial_number}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Location</p>
                      <p className="font-medium text-foreground">{asset.location}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Purchase Date</p>
                      <p className="font-medium text-foreground">
                        {asset.purchase_date ? new Date(asset.purchase_date).toLocaleDateString() : 'N/A'}
                      </p>
                    </div>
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
