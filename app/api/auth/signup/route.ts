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

export async function POST(request: NextRequest) {
  try {
    const { email, password, fullName, organizationName } = await request.json()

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

    if (!organizationName?.trim() || organizationName.trim().length < 2) {
      return NextResponse.json(
        { error: 'Organization name must be at least 2 characters' },
        { status: 400 }
      )
    }

    const normalizedEmail = email.trim().toLowerCase()
    const trimmedName = fullName.trim()
    const trimmedOrgName = organizationName.trim()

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

    // Step 2: Create organization (using service role to bypass RLS)
    const { data: orgData, error: orgError } = await supabaseAdmin
      .from('organizations')
      .insert([{ name: trimmedOrgName }])
      .select('id')
      .single()

    if (orgError) {
      console.error('[v0] Organization creation error:', orgError)
      return NextResponse.json(
        { 
          error: 'Failed to create organization. Please contact support.',
          code: 'ORG_CREATE_FAILED',
          userId,
          details: orgError.message
        },
        { status: 500 }
      )
    }

    if (!orgData?.id) {
      return NextResponse.json(
        { 
          error: 'Failed to create organization. Please contact support.',
          code: 'ORG_CREATE_FAILED',
          userId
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
      console.error('[v0] Profile creation error:', profileError)
      return NextResponse.json(
        { 
          error: 'Failed to create user profile. Please contact support.',
          code: 'PROFILE_CREATE_FAILED',
          userId,
          orgId: orgData.id,
          details: profileError.message
        },
        { status: 500 }
      )
    }

    // Success: Return minimal data (user will be authenticated via session)
    return NextResponse.json(
      {
        success: true,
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
