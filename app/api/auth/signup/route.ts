import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

// Create a Supabase client with service role (admin) credentials for server-side operations
// This allows us to bypass RLS policies for the signup flow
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

// Regular client for auth operations
const supabaseAuth = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
)

const JOIN_CODE_PATTERN = /^[A-Z0-9]{8}$/

export async function POST(request: NextRequest) {
  try {
    const { email, password, fullName, organizationName, joinCode } = await request.json()

    const normalizedJoinCode = typeof joinCode === 'string' ? joinCode.trim().toUpperCase() : ''

    // Validation
    if (!email?.trim()) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      )
    }

    if (!password || password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters' },
        { status: 400 }
      )
    }

    if (!fullName?.trim() || fullName.trim().length < 2) {
      return NextResponse.json(
        { error: 'Full name must be at least 2 characters' },
        { status: 400 }
      )
    }

    if (!normalizedJoinCode && (!organizationName?.trim() || organizationName.trim().length < 2)) {
      return NextResponse.json(
        { error: 'Organization name must be at least 2 characters' },
        { status: 400 }
      )
    }

    // When a join code is supplied, resolve the existing workspace BEFORE creating the account
    let joinedOrg: { id: string; name: string } | null = null
    if (normalizedJoinCode) {
      if (!JOIN_CODE_PATTERN.test(normalizedJoinCode)) {
        return NextResponse.json(
          { error: 'That join code does not look right. Check it with your workspace admin.' },
          { status: 400 }
        )
      }
      const { data: org, error: orgLookupError } = await supabaseAdmin
        .from('organizations')
        .select('id, name')
        .eq('join_code', normalizedJoinCode)
        .maybeSingle()

      if (orgLookupError) {
        console.error('[v0] Join code lookup failed:', orgLookupError.message)
        return NextResponse.json(
          { error: 'Could not verify the join code. Please try again.' },
          { status: 500 }
        )
      }
      if (!org) {
        return NextResponse.json(
          { error: 'No workspace matches that join code. Check the code with your workspace admin.' },
          { status: 400 }
        )
      }
      joinedOrg = org
    }

    const normalizedEmail = email.trim().toLowerCase()
    const trimmedName = fullName.trim()
    const trimmedOrgName = joinedOrg ? joinedOrg.name : organizationName.trim()

    // Step 1: Create auth user
    const { data: authData, error: authError } = await supabaseAuth.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          full_name: trimmedName,
          organization_name: trimmedOrgName,
        },
      },
    })

    if (authError) {
      if (authError.message?.includes('already registered')) {
        return NextResponse.json(
          { error: 'This email is already registered. Please sign in instead.' },
          { status: 400 }
        )
      }
      if (authError.message?.includes('rate_limit')) {
        return NextResponse.json(
          { error: 'Too many signup attempts. Please try again in a few minutes.' },
          { status: 429 }
        )
      }
      return NextResponse.json(
        { error: authError.message || 'Failed to create account' },
        { status: 400 }
      )
    }

    if (!authData?.user?.id) {
      return NextResponse.json(
        { error: 'Failed to create account. Please try again.' },
        { status: 400 }
      )
    }

    const userId = authData.user.id

    // Joining an existing team: link the profile to that organization as a technician
    if (joinedOrg) {
      const { error: profileError } = await supabaseAdmin
        .from('users')
        .insert([{
          id: userId,
          email: normalizedEmail,
          full_name: trimmedName,
          org_id: joinedOrg.id,
          role: 'technician',
        }])

      if (profileError) {
        console.error('[v0] Join profile creation error:', profileError.message)
        return NextResponse.json(
          { error: 'Account created, but joining the team failed. Please contact your workspace admin.' },
          { status: 500 }
        )
      }

      return NextResponse.json(
        {
          success: true,
          joined: true,
          confirmationRequired: !authData.session,
          message: `Joined ${joinedOrg.name}`,
          user: { id: userId, email: normalizedEmail },
        },
        { status: 201 }
      )
    }

    // Step 2: Create organization (using service role to bypass RLS)
    const { data: orgData, error: orgError } = await supabaseAdmin
      .from('organizations')
      .insert([{ name: trimmedOrgName }])
      .select('id')
      .single()

    if (orgError) {
      console.error('[v0] Organization creation error:', orgError.message)
      return NextResponse.json(
        {
          error: 'Failed to create organization. Please contact support.',
          code: 'ORG_CREATE_FAILED',
          userId,
        },
        { status: 500 }
      )
    }

    if (!orgData?.id) {
      return NextResponse.json(
        {
          error: 'Failed to create organization. Please contact support.',
          code: 'ORG_CREATE_FAILED',
          userId,
        },
        { status: 500 }
      )
    }

    // Step 3: Create user profile (using service role to bypass RLS)
    const { error: profileError } = await supabaseAdmin
      .from('users')
      .insert([{
        id: userId,
        email: normalizedEmail,
        full_name: trimmedName,
        org_id: orgData.id,
        role: 'admin',
      }])

    if (profileError) {
      console.error('[v0] Profile creation error:', profileError.message)
      return NextResponse.json(
        {
          error: 'Failed to create user profile. Please contact support.',
          code: 'PROFILE_CREATE_FAILED',
          userId,
          orgId: orgData.id,
        },
        { status: 500 }
      )
    }

    // Success: Return minimal data (user will be authenticated via session)
    return NextResponse.json(
      {
        success: true,
        confirmationRequired: !authData.session,
        message: 'Account created successfully',
        user: {
          id: userId,
          email: normalizedEmail,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('[v0] Signup error:', error)
    return NextResponse.json(
      { error: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    )
  }
}
