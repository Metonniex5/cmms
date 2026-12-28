'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import type { User, Organization } from '@/lib/supabase'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function SettingsPage() {
  const { user } = useAuth()
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [teamMembers, setTeamMembers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [showInviteForm, setShowInviteForm] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('technician')

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return

      try {
        // Fetch organization
        const { data: orgData } = await supabase
          .from('organizations')
          .select('*')
          .eq('id', user.organization_id)
          .single()

        // Fetch team members
        const { data: membersData } = await supabase
          .from('users')
          .select('*')
          .eq('organization_id', user.organization_id)
          .order('created_at', { ascending: false })

        setOrganization(orgData)
        setTeamMembers(membersData || [])
      } catch (error) {
        console.error('Error fetching settings:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [user])

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    // Mock implementation - in production, this would send an invite email
    alert(`Invite sent to ${inviteEmail} as ${inviteRole}`)
    setInviteEmail('')
    setShowInviteForm(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading settings...</p>
      </div>
    )
  }

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground">Manage your organization and team</p>
      </div>

      {/* Organization Info */}
      <Card className="p-6">
        <h2 className="text-xl font-bold text-foreground mb-4">Organization</h2>
        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground mb-1">Organization Name</p>
            <p className="text-lg font-semibold text-foreground">{organization?.name}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground mb-1">Created</p>
            <p className="text-foreground">{organization?.created_at ? new Date(organization.created_at).toLocaleDateString() : 'N/A'}</p>
          </div>
        </div>
      </Card>

      {/* Team Members */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-foreground">Team Members</h2>
          <Button onClick={() => setShowInviteForm(!showInviteForm)} variant="outline">
            {showInviteForm ? 'Cancel' : 'Invite Member'}
          </Button>
        </div>

        {showInviteForm && (
          <form onSubmit={handleInvite} className="mb-6 p-4 bg-muted rounded-lg space-y-3">
            <Input
              type="email"
              placeholder="Email address"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground"
            >
              <option value="admin">Admin</option>
              <option value="supervisor">Supervisor</option>
              <option value="technician">Technician</option>
              <option value="viewer">Viewer</option>
            </select>
            <Button type="submit" className="w-full">Send Invite</Button>
          </form>
        )}

        <div className="space-y-3">
          {teamMembers.map((member) => (
            <div key={member.id} className="flex items-center justify-between p-4 border border-border rounded-lg">
              <div>
                <p className="font-semibold text-foreground">{member.name}</p>
                <p className="text-sm text-muted-foreground">{member.email}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 bg-primary/10 text-primary text-xs font-semibold rounded-full">
                  {member.role}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Account Info */}
      <Card className="p-6">
        <h2 className="text-xl font-bold text-foreground mb-4">Your Account</h2>
        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground mb-1">Name</p>
            <p className="text-lg font-semibold text-foreground">{user?.name}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground mb-1">Email</p>
            <p className="text-foreground">{user?.email}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground mb-1">Role</p>
            <p className="text-foreground capitalize">{user?.role}</p>
          </div>
        </div>
      </Card>
    </div>
  )
}
