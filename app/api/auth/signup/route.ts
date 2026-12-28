import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

// Helper function to create clients safely
function getSupabaseClients() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required.')
  }

  // Regular client for auth operations (always available)
  const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey)

  // Admin client - use service key if available, otherwise fallback to anon key
  // This allows signup to work even if service role key is not set
  const adminKey = supabaseServiceKey || supabaseAnonKey
  const supabaseAdmin = createClient(supabaseUrl, adminKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  return { supabaseAdmin, supabaseAuth }
}

export async function POST(request: NextRequest) {
  try {
    const { supabaseAdmin, supabaseAuth } = getSupabaseClients()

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
    const message = error instanceof Error ? error.message : 'An unexpected error occurred. Please try again.'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}
