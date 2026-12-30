'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function generateAssetNumber() {
  return `AST-${Date.now().toString(36).toUpperCase()}`
}

export default function NewAssetPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [formData, setFormData] = useState({
    asset_number: generateAssetNumber(),
    name: '',
    serial_number: '',
    equipment_type: '',
    location: '',
    purchase_date: '',
    notes: '',
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      setError('You need to be signed in to create an asset.')
      return
    }

    setError('')
    setLoading(true)

    try {
      const { error: insertError } = await supabase
        .from('assets')
        .insert([{
          org_id: user.org_id,
          asset_number: formData.asset_number.trim(),
          name: formData.name.trim(),
          serial_number: formData.serial_number.trim(),
          equipment_type: formData.equipment_type.trim(),
          location: formData.location.trim(),
          purchase_date: formData.purchase_date || null,
          notes: formData.notes.trim() || null,
          status: 'active',
          criticality: 'medium',
        }])

      if (insertError) throw insertError
      router.push('/dashboard/assets')
    } catch (err) {
      setError(friendlyError(err, 'Failed to create asset'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Add New Asset</h1>
        <p className="text-muted-foreground">Create a new asset in your inventory</p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="asset_number" className="block text-sm font-medium mb-2">Asset Number</label>
              <Input
                id="asset_number"
                name="asset_number"
                placeholder="e.g., AST-0001"
                value={formData.asset_number}
                onChange={handleChange}
                required
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="name" className="block text-sm font-medium mb-2">Asset Name</label>
              <Input
                id="name"
                name="name"
                placeholder="e.g., Industrial Pump #1"
                value={formData.name}
                onChange={handleChange}
                required
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="serial_number" className="block text-sm font-medium mb-2">Serial Number</label>
              <Input
                id="serial_number"
                name="serial_number"
                placeholder="e.g., IP-2024-001"
                value={formData.serial_number}
                onChange={handleChange}
                required
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="equipment_type" className="block text-sm font-medium mb-2">Equipment Type</label>
              <Input
                id="equipment_type"
                name="equipment_type"
                placeholder="e.g., Pump, Motor, Compressor"
                value={formData.equipment_type}
                onChange={handleChange}
                required
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="location" className="block text-sm font-medium mb-2">Location</label>
              <Input
                id="location"
                name="location"
                placeholder="e.g., Building A, Floor 2"
                value={formData.location}
                onChange={handleChange}
                required
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="purchase_date" className="block text-sm font-medium mb-2">Purchase Date</label>
              <Input
                id="purchase_date"
                type="date"
                name="purchase_date"
                value={formData.purchase_date}
                onChange={handleChange}
                disabled={loading}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="notes" className="block text-sm font-medium mb-2">Notes</label>
              <textarea
                id="notes"
                name="notes"
                placeholder="Additional information about this asset..."
                value={formData.notes}
                onChange={handleChange}
                disabled={loading}
                rows={4}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="p-3 bg-destructive/10 border border-destructive/30 rounded-md text-destructive text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Creating...' : 'Create Asset'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
