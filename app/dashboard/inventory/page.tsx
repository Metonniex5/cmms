'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import type { InventoryItem } from '@/lib/supabase'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Link from 'next/link'

export default function InventoryPage() {
  const { user } = useAuth()
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    part_number: '',
    supplier_sku: '',
    quantity_on_hand: '0',
    unit_cost: '0',
    location: '',
    category: '',
    reorder_level: '10',
  })
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchInventory = async () => {
      if (!user) return

      try {
        const { data, error } = await supabase
          .from('inventory')
          .select('*')
          .eq('org_id', user.org_id)
          .order('name', { ascending: true })

        if (error) throw error
        setInventory(data || [])
      } catch (error) {
        console.error('Error fetching inventory:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchInventory()
  }, [user])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    setError('')

    try {
      if (!formData.name.trim()) {
        setError('Item name is required')
        return
      }

      if (!formData.part_number.trim()) {
        setError('Part number is required')
        return
      }

      const insertData = {
        org_id: user.org_id,
        name: formData.name.trim(),
        part_number: formData.part_number.trim(),
        supplier_sku: formData.supplier_sku.trim(),
        quantity_on_hand: parseInt(formData.quantity_on_hand) || 0,
        unit_cost: parseFloat(formData.unit_cost) || 0,
        location: formData.location.trim(),
        category: formData.category.trim() || 'General',
        reorder_level: parseInt(formData.reorder_level) || 10,
      }

      console.log('[v0] Inserting inventory item:', insertData)

      const { error: insertError } = await supabase
        .from('inventory')
        .insert([insertData])

      if (insertError) {
        console.log('[v0] Inventory insert error:', insertError)
        throw insertError
      }

      // Refresh inventory
      const { data } = await supabase
        .from('inventory')
        .select('*')
        .eq('org_id', user.org_id)
        .order('name', { ascending: true })
      
      setInventory(data || [])
      setFormData({ name: '', part_number: '', supplier_sku: '', quantity_on_hand: '0', unit_cost: '0', location: '', category: '', reorder_level: '10' })
      setShowForm(false)
    } catch (err) {
      console.log('[v0] Inventory error:', err)
      setError(err instanceof Error ? err.message : 'Failed to add inventory item')
    }
  }

  const totalValue = inventory.reduce((sum, item) => sum + (item.quantity_on_hand * item.unit_cost), 0)

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Inventory</h1>
          <p className="text-muted-foreground">Manage spare parts and supplies</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'Add Item'}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-6">
          <p className="text-muted-foreground text-sm">Total Items</p>
          <p className="text-3xl font-bold text-foreground mt-2">{inventory.length}</p>
        </Card>
        <Card className="p-6">
          <p className="text-muted-foreground text-sm">Total Units</p>
          <p className="text-3xl font-bold text-foreground mt-2">{inventory.reduce((sum, i) => sum + i.quantity_on_hand, 0)}</p>
        </Card>
        <Card className="p-6">
          <p className="text-muted-foreground text-sm">Total Value</p>
          <p className="text-3xl font-bold text-foreground mt-2">${totalValue.toFixed(2)}</p>
        </Card>
      </div>

      {/* Add Form */}
      {showForm && (
        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                name="name"
                placeholder="Item name"
                value={formData.name}
                onChange={handleChange}
                required
              />
              <Input
                name="part_number"
                placeholder="Part number"
                value={formData.part_number}
                onChange={handleChange}
                required
              />
              <Input
                name="supplier_sku"
                placeholder="Supplier SKU"
                value={formData.supplier_sku}
                onChange={handleChange}
                required
              />
              <Input
                name="category"
                placeholder="Category"
                value={formData.category}
                onChange={handleChange}
              />
              <Input
                name="quantity_on_hand"
                type="number"
                placeholder="Quantity on hand"
                value={formData.quantity_on_hand}
                onChange={handleChange}
                required
              />
              <Input
                name="reorder_level"
                type="number"
                placeholder="Reorder level"
                value={formData.reorder_level}
                onChange={handleChange}
              />
              <Input
                name="unit_cost"
                type="number"
                step="0.01"
                placeholder="Unit cost"
                value={formData.unit_cost}
                onChange={handleChange}
                required
              />
              <Input
                name="location"
                placeholder="Location"
                value={formData.location}
                onChange={handleChange}
                required
              />
            </div>

            {error && (
              <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-md text-destructive text-sm">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full">Add to Inventory</Button>
          </form>
        </Card>
      )}

      {/* Inventory List */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading inventory...</p>
        </div>
      ) : inventory.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-muted-foreground mb-4">No inventory items yet.</p>
          <Button onClick={() => setShowForm(true)}>Add First Item</Button>
        </Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left p-4 font-semibold">Item</th>
                <th className="text-left p-4 font-semibold">Part Number</th>
                <th className="text-left p-4 font-semibold">Supplier SKU</th>
                <th className="text-right p-4 font-semibold">Qty On Hand</th>
                <th className="text-right p-4 font-semibold">Unit Cost</th>
                <th className="text-right p-4 font-semibold">Total Value</th>
                <th className="text-left p-4 font-semibold">Location</th>
                <th className="text-left p-4 font-semibold">Category</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => (
                <tr key={item.id} className="border-b border-border hover:bg-muted/50">
                  <td className="p-4">{item.name}</td>
                  <td className="p-4 text-muted-foreground">{item.part_number}</td>
                  <td className="p-4 text-muted-foreground">{item.supplier_sku}</td>
                  <td className="p-4 text-right font-medium">{item.quantity_on_hand}</td>
                  <td className="p-4 text-right">${item.unit_cost.toFixed(2)}</td>
                  <td className="p-4 text-right font-semibold">${(item.quantity_on_hand * item.unit_cost).toFixed(2)}</td>
                  <td className="p-4 text-muted-foreground">{item.location}</td>
                  <td className="p-4 text-muted-foreground">{item.category || 'General'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
