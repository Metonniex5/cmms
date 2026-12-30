import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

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

// Returns the signed-in user's profile, creating the organization and profile
// row for accounts that authenticated but never finished signup. Identity comes
// from the verified access token, never from the request body.
export async function GET(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token)
  const authUser = authData?.user

  if (authError || !authUser) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
  }

  const { data: existing, error: existingError } = await supabaseAdmin
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle()

  if (existingError) {
    console.error('[v0] Profile lookup failed:', existingError.message)
    return NextResponse.json({ error: 'Could not load your profile' }, { status: 500 })
  }

  if (existing) {
    if (existing.status === 'inactive') {
      return NextResponse.json({ error: 'This account has been deactivated.' }, { status: 403 })
    }
    return NextResponse.json({ profile: existing })
  }

  const metadata = (authUser.user_metadata || {}) as Record<string, string | undefined>
  const fallbackName = authUser.email?.split('@')[0] || 'User'
  const orgName = metadata.organization_name?.trim() || `${fallbackName} Organization`
  const fullName = metadata.full_name?.trim() || fallbackName

  const { data: org, error: orgError } = await supabaseAdmin
    .from('organizations')
    .insert([{ name: orgName }])
    .select('id')
    .single()

  if (orgError || !org) {
    console.error('[v0] Workspace creation failed:', orgError?.message)
    return NextResponse.json({ error: 'Could not prepare your workspace' }, { status: 500 })
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('users')
    .insert([{
      id: authUser.id,
      email: authUser.email,
      full_name: fullName,
      org_id: org.id,
      role: 'admin',
    }])
    .select('*')
    .single()

  if (profileError || !profile) {
    console.error('[v0] Profile repair failed:', profileError?.message)
    return NextResponse.json({ error: 'Could not prepare your workspace' }, { status: 500 })
  }

  return NextResponse.json({ profile })
}
