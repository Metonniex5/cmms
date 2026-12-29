'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import type { Asset, User } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function generateWorkOrderNumber() {
  return `WO-${Date.now().toString(36).toUpperCase()}`
}

export default function NewWorkOrderPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [assets, setAssets] = useState<Asset[]>([])
  const [technicians, setTechnicians] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [formData, setFormData] = useState({
    wo_number: generateWorkOrderNumber(),
    title: '',
    description: '',
    asset_id: '',
    priority: 'medium',
    assigned_to: '',
    due_date: '',
  })

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return

      const [assetsResult, techResult] = await Promise.all([
        supabase.from('assets').select('*').eq('org_id', user.org_id).order('name'),
        supabase.from('users').select('*').eq('org_id', user.org_id).order('full_name'),
      ])

      if (assetsResult.error) console.error('[v0] Asset lookup failed:', assetsResult.error.message)
      if (techResult.error) console.error('[v0] Member lookup failed:', techResult.error.message)

      setAssets(assetsResult.data || [])
      setTechnicians(techResult.data || [])
    }

    fetchData()
  }, [user])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      setError('You need to be signed in to create a work order.')
      return
    }

    setError('')
    setLoading(true)

    try {
      const { error: insertError } = await supabase
        .from('work_orders')
        .insert([{
          org_id: user.org_id,
          wo_number: formData.wo_number.trim(),
          title: formData.title.trim(),
          description: formData.description.trim() || null,
          asset_id: formData.asset_id || null,
          assigned_to: formData.assigned_to || null,
          due_date: formData.due_date || null,
          priority: formData.priority,
          status: 'open',
          created_by: user.id,
        }])

      if (insertError) throw insertError
      router.push('/dashboard/work-orders')
    } catch (err) {
      setError(friendlyError(err, 'Failed to create work order'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Create Work Order</h1>
        <p className="text-muted-foreground">Create a new maintenance task</p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wo_number" className="block text-sm font-medium mb-2">Work Order Number</label>
              <Input
                id="wo_number"
                name="wo_number"
                placeholder="e.g., WO-0001"
                value={formData.wo_number}
                onChange={handleChange}
                required
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="title" className="block text-sm font-medium mb-2">Title</label>
              <Input
                id="title"
                name="title"
                placeholder="e.g., Pump maintenance"
                value={formData.title}
                onChange={handleChange}
                required
                disabled={loading}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="description" className="block text-sm font-medium mb-2">Description</label>
              <textarea
                id="description"
                name="description"
                placeholder="Describe the work to be done..."
                value={formData.description}
                onChange={handleChange}
                disabled={loading}
                rows={4}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label htmlFor="asset_id" className="block text-sm font-medium mb-2">Asset</label>
              <select
                id="asset_id"
                name="asset_id"
                value={formData.asset_id}
                onChange={handleChange}
                disabled={loading}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">No asset selected</option>
                {assets.map(asset => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="priority" className="block text-sm font-medium mb-2">Priority</label>
              <select
                id="priority"
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                disabled={loading}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>

            <div>
              <label htmlFor="assigned_to" className="block text-sm font-medium mb-2">Assign To</label>
              <select
                id="assigned_to"
                name="assigned_to"
                value={formData.assigned_to}
                onChange={handleChange}
                disabled={loading}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Unassigned</option>
                {technicians.map(tech => (
                  <option key={tech.id} value={tech.id}>
                    {tech.full_name || tech.email}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="due_date" className="block text-sm font-medium mb-2">Due Date</label>
              <Input
                id="due_date"
                type="date"
                name="due_date"
                value={formData.due_date}
                onChange={handleChange}
                disabled={loading}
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
              {loading ? 'Creating...' : 'Create Work Order'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
