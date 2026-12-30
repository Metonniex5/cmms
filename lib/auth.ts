import { supabase } from './supabase'

// Validation utilities
function validateEmail(email: string): void {
  if (!email || email.trim().length === 0) {
    throw new Error('Email is required')
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    throw new Error('Please enter a valid email address')
  }
}

function validatePassword(password: string): void {
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters long')
  }
  if (!/[A-Z]/.test(password)) {
    throw new Error('Password must contain at least one uppercase letter')
  }
  if (!/[0-9]/.test(password)) {
    throw new Error('Password must contain at least one number')
  }
}

function validateName(name: string): void {
  if (!name || name.trim().length < 2) {
    throw new Error('Full name must be at least 2 characters')
  }
  if (name.trim().length > 100) {
    throw new Error('Full name must be less than 100 characters')
  }
}

function validateOrganizationName(orgName: string): void {
  if (!orgName || orgName.trim().length < 2) {
    throw new Error('Organization name must be at least 2 characters')
  }
  if (orgName.trim().length > 100) {
    throw new Error('Organization name must be less than 100 characters')
  }
}

export async function getCurrentUser() {
  try {
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return null
    
    // Get user profile from database
    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single()
    
    if (profileError) return null
    return profile
  } catch (error) {
    console.error('Error getting current user:', error)
    return null
  }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function signInWithEmail(email: string, password: string) {
  validateEmail(email)
  
  if (!password) {
    throw new Error('Password is required')
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  
  if (error) {
    if (error.message.includes('Invalid login credentials')) {
      throw new Error('Invalid email or password')
    }
    if (error.message.includes('rate_limit')) {
      throw new Error('Too many login attempts. Please try again in a few minutes.')
    }
    throw new Error(error.message || 'Failed to sign in')
  }
  
  return data
}

export async function signUpWithEmail(
  email: string,
  password: string,
  name: string,
  organizationName: string,
  joinCode?: string
) {
  // Validate all inputs before making any API calls
  validateEmail(email)
  validatePassword(password)
  validateName(name)
  const normalizedJoinCode = (joinCode || '').trim().toUpperCase()
  if (!normalizedJoinCode) {
    validateOrganizationName(organizationName)
  }

  email = email.trim().toLowerCase()
  name = name.trim()
  organizationName = organizationName.trim()

  try {
    // Call the server-side signup API endpoint
    // This uses service role credentials to bypass RLS policies
    let retries = 0
    const maxRetries = 2

    while (retries <= maxRetries) {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
          fullName: name,
          organizationName,
          joinCode: normalizedJoinCode || undefined,
        }),
      })

      const data = await response.json()

      // Handle rate limiting with exponential backoff
      if (!response.ok) {
        if (response.status === 429 && retries < maxRetries) {
          retries++
          // Exponential backoff: 1000ms, 2000ms
          await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, retries - 1)))
          continue
        }

        // Handle specific error cases
        if (data.error) {
          throw new Error(data.error)
        }

        throw new Error(`Failed to create account (${response.status})`)
      }

      if (!data.success) {
        throw new Error(data.error || 'Failed to create account')
      }

      // Return auth data - user is now registered
      return {
        user: {
          id: data.user.id,
          email: data.user.email,
          email_confirmed_at: null,
        },
      }
    }

    throw new Error('Failed to create account after multiple attempts')
  } catch (error) {
    if (error instanceof Error) {
      throw error
    }
    throw new Error('An unexpected error occurred. Please try again.')
  }
}
