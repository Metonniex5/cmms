'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, KeyRound, RefreshCw, UserCheck, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Organization, Role, User } from '@/lib/supabase'
import { setMemberAccess } from '@/lib/auth'
import { useOrgQuery } from '@/lib/hooks'
import { friendlyError } from '@/lib/errors'
import { ROLE_LABELS, canManage, formatDate, initials } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorNotice, PageHeader, PageLoading, SectionCard } from '@/components/shared/page-header'
import { Field, selectClassName } from '@/components/shared/form'
import { ConfirmButton } from '@/components/shared/confirm-button'
import { Stagger, StaggerItem } from '@/components/motion/primitives'

type OrgProfile = Pick<
  Organization,
  'id' | 'name' | 'email' | 'phone' | 'address' | 'city' | 'state' | 'zip' | 'created_at'
>

type Member = Pick<User, 'id' | 'full_name' | 'email' | 'role' | 'phone' | 'department' | 'status' | 'created_at'>

type SettingsData = {
  organization: OrgProfile | null
  members: Member[]
  joinCode: string | null
}

const roles: Role[] = ['admin', 'supervisor', 'technician', 'viewer']

async function loadSettings(user: User): Promise<SettingsData> {
  const [orgRes, membersRes, codeRes] = await Promise.all([
    supabase
      .from('organizations')
      .select('id, name, email, phone, address, city, state, zip, created_at')
      .eq('id', user.org_id)
      .maybeSingle(),
    supabase
      .from('users')
      .select('id, full_name, email, role, phone, department, status, created_at')
      .eq('org_id', user.org_id)
      .order('created_at', { ascending: true }),
    canManage(user.role) ? supabase.rpc('get_join_code') : Promise.resolve({ data: null, error: null }),
  ])
  if (orgRes.error) throw new Error(orgRes.error.message)
  if (membersRes.error) throw new Error(membersRes.error.message)
  return {
    organization: (orgRes.data ?? null) as OrgProfile | null,
    members: (membersRes.data ?? []) as Member[],
    joinCode: (codeRes.data as string | null) ?? null,
  }
}

export default function SettingsPage() {
  const { data, error, isLoading, user, mutate } = useOrgQuery('settings', loadSettings)
  const [orgForm, setOrgForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zip: '',
  })
  const [profileForm, setProfileForm] = useState({ full_name: '', phone: '', department: '' })
  const [savingOrg, setSavingOrg] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (data?.organization) {
      setOrgForm({
        name: data.organization.name || '',
        email: data.organization.email || '',
        phone: data.organization.phone || '',
        address: data.organization.address || '',
        city: data.organization.city || '',
        state: data.organization.state || '',
        zip: data.organization.zip || '',
      })
    }
  }, [data?.organization])

  useEffect(() => {
    if (user) {
      setProfileForm({
        full_name: user.full_name || '',
        phone: user.phone || '',
        department: user.department || '',
      })
    }
  }, [user])

  if (isLoading && !data) return <PageLoading label="Loading settings…" />
  if (!data || !user) return null

  const isAdmin = user.role === 'admin'
  const isManager = canManage(user.role)
  const { organization, members, joinCode } = data

  const saveOrg = async (event: React.FormEvent) => {
    event.preventDefault()
    if (orgForm.name.trim().length < 2) {
      toast.error('Workspace name must be at least 2 characters')
      return
    }
    setSavingOrg(true)
    try {
      const { error: updateError } = await supabase
        .from('organizations')
        .update({
          name: orgForm.name.trim(),
          email: orgForm.email.trim() || null,
          phone: orgForm.phone.trim() || null,
          address: orgForm.address.trim() || null,
          city: orgForm.city.trim() || null,
          state: orgForm.state.trim() || null,
          zip: orgForm.zip.trim() || null,
        })
        .eq('id', organization!.id)
      if (updateError) throw updateError
      toast.success('Workspace details saved')
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not save the workspace details'))
    } finally {
      setSavingOrg(false)
    }
  }

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    setSavingProfile(true)
    try {
      const { error: rpcError } = await supabase.rpc('update_my_profile', {
        p_full_name: profileForm.full_name.trim(),
        p_phone: profileForm.phone.trim() || null,
        p_department: profileForm.department.trim() || null,
      })
      if (rpcError) throw rpcError
      toast.success('Profile updated')
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not update your profile'))
    } finally {
      setSavingProfile(false)
    }
  }

  const changeRole = async (member: Member, role: Role) => {
    setBusyId(member.id)
    try {
      const { error: updateError } = await supabase.from('users').update({ role }).eq('id', member.id)
      if (updateError) throw updateError
      toast.success(`${member.full_name || member.email} is now ${ROLE_LABELS[role].toLowerCase()}`)
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not change the role'))
    } finally {
      setBusyId(null)
    }
  }

  const changeAccess = async (member: Member, action: 'deactivate' | 'reactivate') => {
    setBusyId(member.id)
    try {
      await setMemberAccess(member.id, action)
      const who = member.full_name || member.email
      toast.success(action === 'deactivate' ? `${who} can no longer sign in` : `${who} can sign in again`)
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not update team access'))
    } finally {
      setBusyId(null)
    }
  }

  const copyCode = async () => {
    if (!joinCode) return
    try {
      await navigator.clipboard.writeText(joinCode)
      setCopied(true)
      toast.success('Join code copied')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy — select the code and copy it manually')
    }
  }

  const rotateCode = async () => {
    setBusyId('join-code')
    try {
      const { error: rpcError } = await supabase.rpc('rotate_join_code')
      if (rpcError) throw rpcError
      toast.success('Join code reset — the old code no longer works')
      await mutate()
    } catch (err) {
      toast.error(friendlyError(err, 'Could not reset the join code'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Workspace details, team roles, and how new technicians join your team."
      />

      {error && <ErrorNotice message={error.message} />}

      <SectionCard title="Workspace" description="Shown on reports and shared with your team.">
        {isAdmin ? (
          <form onSubmit={saveOrg} className="space-y-4 px-5 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Workspace name" htmlFor="org-name">
                <Input
                  id="org-name"
                  value={orgForm.name}
                  onChange={(event) => setOrgForm((prev) => ({ ...prev, name: event.target.value }))}
                  disabled={savingOrg}
                  required
                />
              </Field>
              <Field label="Contact email" htmlFor="org-email">
                <Input
                  id="org-email"
                  type="email"
                  value={orgForm.email}
                  onChange={(event) => setOrgForm((prev) => ({ ...prev, email: event.target.value }))}
                  disabled={savingOrg}
                />
              </Field>
              <Field label="Phone" htmlFor="org-phone">
                <Input
                  id="org-phone"
                  value={orgForm.phone}
                  onChange={(event) => setOrgForm((prev) => ({ ...prev, phone: event.target.value }))}
                  disabled={savingOrg}
                />
              </Field>
              <Field label="Address" htmlFor="org-address">
                <Input
                  id="org-address"
                  value={orgForm.address}
                  onChange={(event) => setOrgForm((prev) => ({ ...prev, address: event.target.value }))}
                  disabled={savingOrg}
                />
              </Field>
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <Field label="City" htmlFor="org-city">
                  <Input
                    id="org-city"
                    value={orgForm.city}
                    onChange={(event) => setOrgForm((prev) => ({ ...prev, city: event.target.value }))}
                    disabled={savingOrg}
                  />
                </Field>
                <Field label="State" htmlFor="org-state">
                  <Input
                    id="org-state"
                    value={orgForm.state}
                    onChange={(event) => setOrgForm((prev) => ({ ...prev, state: event.target.value }))}
                    disabled={savingOrg}
                  />
                </Field>
                <Field label="ZIP" htmlFor="org-zip">
                  <Input
                    id="org-zip"
                    value={orgForm.zip}
                    onChange={(event) => setOrgForm((prev) => ({ ...prev, zip: event.target.value }))}
                    disabled={savingOrg}
                  />
                </Field>
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={savingOrg}>
                {savingOrg ? 'Saving…' : 'Save workspace'}
              </Button>
            </div>
          </form>
        ) : (
          <dl className="grid gap-3 px-5 py-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Workspace name</dt>
              <dd className="mt-0.5 font-medium text-foreground">{organization?.name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Created</dt>
              <dd className="mt-0.5 text-foreground">{organization?.created_at ? formatDate(organization.created_at) : '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Contact email</dt>
              <dd className="mt-0.5 text-foreground">{organization?.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Phone</dt>
              <dd className="mt-0.5 text-foreground">{organization?.phone || '—'}</dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {isManager && joinCode && (
        <SectionCard
          title="Add teammates"
          description="Technicians join your workspace by creating an account with this join code."
        >
          <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-mono text-2xl font-semibold tracking-[0.18em] text-foreground" aria-label="Workspace join code">
                  {joinCode}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  New accounts using this code join as technicians.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={copyCode}>
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy code'}
              </Button>
              {isAdmin && (
                <ConfirmButton
                  trigger={
                    <Button variant="ghost" size="sm" disabled={busyId === 'join-code'}>
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Reset code
                    </Button>
                  }
                  title="Reset the join code?"
                  description="The current code stops working immediately. Anyone who still needs to join will need the new code."
                  confirmLabel="Reset code"
                  destructive
                  onConfirm={rotateCode}
                />
              )}
            </div>
          </div>
        </SectionCard>
      )}

      <SectionCard
        title="Team members"
        description={`${members.length} ${members.length === 1 ? 'person' : 'people'} in this workspace.`}
      >
        <Stagger instant className="divide-y divide-border/70">
          {members.map((member) => {
            const isSelf = member.id === user.id
            const inactive = member.status === 'inactive'
            return (
              <StaggerItem key={member.id} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground"
                    aria-hidden="true"
                  >
                    {initials(member.full_name, member.email)}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 truncate text-sm font-medium text-foreground">
                      <span className={inactive ? 'text-muted-foreground line-through decoration-muted-foreground/50' : undefined}>
                        {member.full_name || member.email}
                      </span>
                      {isSelf && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
                      {inactive && (
                        <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Deactivated
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {member.email}
                      {member.department ? ` · ${member.department}` : ''}
                    </p>
                  </div>
                </div>

                {isAdmin && !isSelf ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <label htmlFor={`role-${member.id}`} className="text-xs text-muted-foreground">
                      Role
                    </label>
                    <select
                      id={`role-${member.id}`}
                      value={member.role}
                      onChange={(event) => changeRole(member, event.target.value as Role)}
                      disabled={busyId === member.id}
                      className={`${selectClassName} h-8 w-36 text-sm`}
                    >
                      {roles.map((role) => (
                        <option key={role} value={role}>
                          {ROLE_LABELS[role]}
                        </option>
                      ))}
                    </select>
                    {inactive ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => changeAccess(member, 'reactivate')}
                        disabled={busyId === member.id}
                      >
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Reactivate
                      </Button>
                    ) : (
                      <ConfirmButton
                        trigger={
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-destructive"
                            disabled={busyId === member.id}
                          >
                            <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                            Deactivate
                          </Button>
                        }
                        title="Deactivate this teammate?"
                        description={`${member.full_name || member.email} will be signed out and blocked from signing in or seeing workspace data. Their history stays intact and you can reactivate them at any time.`}
                        confirmLabel="Deactivate"
                        destructive
                        onConfirm={() => changeAccess(member, 'deactivate')}
                      />
                    )}
                  </div>
                ) : (
                  <span className="inline-flex shrink-0 items-center self-start rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary sm:self-center">
                    {ROLE_LABELS[member.role]}
                  </span>
                )}
              </StaggerItem>
            )
          })}
        </Stagger>
        <div className="border-t border-border px-5 py-3 text-xs leading-relaxed text-muted-foreground">
          Admins manage the workspace and roles. Supervisors plan and assign work. Technicians execute assigned work
          orders, log parts, and complete jobs. Viewers can follow progress and comment.
        </div>
      </SectionCard>

      <SectionCard title="Your account" description="Your name and contact details on work orders and comments.">
        <form onSubmit={saveProfile} className="space-y-4 px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Full name" htmlFor="profile-name">
              <Input
                id="profile-name"
                value={profileForm.full_name}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, full_name: event.target.value }))}
                disabled={savingProfile}
                required
              />
            </Field>
            <Field label="Phone" htmlFor="profile-phone">
              <Input
                id="profile-phone"
                value={profileForm.phone}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, phone: event.target.value }))}
                disabled={savingProfile}
              />
            </Field>
            <Field label="Department" htmlFor="profile-department">
              <Input
                id="profile-department"
                value={profileForm.department}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, department: event.target.value }))}
                placeholder="e.g. Maintenance"
                disabled={savingProfile}
              />
            </Field>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {user.email} · {ROLE_LABELS[user.role]}
            </p>
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? 'Saving…' : 'Save profile'}
            </Button>
          </div>
        </form>
      </SectionCard>
    </div>
  )
}
