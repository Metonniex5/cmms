import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

// ~100 years — long enough to be effectively permanent until an admin reactivates the account.
const DEACTIVATED_BAN_DURATION = '876000h'

type AccessAction = 'deactivate' | 'reactivate'

// Deactivating a teammate must revoke both sign-in (auth ban) and data access
// (RLS helpers ignore inactive profiles). Identity comes from the caller's
// verified access token; the request body only names the target and action.
export async function POST(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token)
  const callerAuth = authData?.user
  if (authError || !callerAuth) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
  }

  const { data: caller, error: callerError } = await supabaseAdmin
    .from('users')
    .select('id, org_id, role, status')
    .eq('id', callerAuth.id)
    .maybeSingle()

  if (callerError) {
    console.error('[v0] Team access caller lookup failed:', callerError.message)
    return NextResponse.json({ error: 'Could not verify your access' }, { status: 500 })
  }

  if (!caller || caller.role !== 'admin' || caller.status !== 'active') {
    return NextResponse.json({ error: 'Only workspace admins can change team access.' }, { status: 403 })
  }

  let body: { userId?: unknown; action?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const userId = typeof body.userId === 'string' ? body.userId : ''
  const action: AccessAction | null =
    body.action === 'deactivate' || body.action === 'reactivate' ? body.action : null

  if (!userId || !action) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  if (userId === caller.id) {
    return NextResponse.json(
      { error: 'You cannot change your own access. Ask another admin to do it.' },
      { status: 400 },
    )
  }

  const { data: target, error: targetError } = await supabaseAdmin
    .from('users')
    .select('id, org_id, role, status')
    .eq('id', userId)
    .eq('org_id', caller.org_id)
    .maybeSingle()

  if (targetError) {
    console.error('[v0] Team access target lookup failed:', targetError.message)
    return NextResponse.json({ error: 'Could not load that teammate' }, { status: 500 })
  }

  if (!target) {
    return NextResponse.json({ error: 'That person is not a member of your workspace.' }, { status: 404 })
  }

  const nextStatus = action === 'deactivate' ? 'inactive' : 'active'

  if (target.status !== nextStatus) {
    if (action === 'deactivate' && target.role === 'admin') {
      const { count, error: countError } = await supabaseAdmin
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('org_id', caller.org_id)
        .eq('role', 'admin')
        .eq('status', 'active')

      if (countError) {
        console.error('[v0] Active admin count failed:', countError.message)
        return NextResponse.json({ error: 'Could not verify the admin team' }, { status: 500 })
      }

      if ((count ?? 0) <= 1) {
        return NextResponse.json(
          { error: 'Keep at least one active admin in the workspace.' },
          { status: 400 },
        )
      }
    }

    const { error: banError } = await supabaseAdmin.auth.admin.updateUserById(target.id, {
      ban_duration: action === 'deactivate' ? DEACTIVATED_BAN_DURATION : 'none',
    })

    if (banError) {
      console.error('[v0] Team access ban update failed:', banError.message)
      return NextResponse.json(
        { error: 'Could not update sign-in access. Please try again.' },
        { status: 500 },
      )
    }

    const { error: statusError } = await supabaseAdmin
      .from('users')
      .update({ status: nextStatus })
      .eq('id', target.id)
      .eq('org_id', caller.org_id)

    if (statusError) {
      console.error('[v0] Team access status update failed:', statusError.message)
      return NextResponse.json({ error: 'Could not update team access. Please try again.' }, { status: 500 })
    }
  }

  return NextResponse.json({ ok: true, status: nextStatus })
}
