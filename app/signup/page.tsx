'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { signUpWithEmail } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const router = useRouter()
  const submitTimeoutRef = useRef<NodeJS.Timeout>()
  const lastSubmitTimeRef = useRef<number>(0)

  const validateForm = (): boolean => {
    setError('')

    if (!name.trim()) {
      setError('Full name is required')
      return false
    }
    if (!email.trim()) {
      setError('Email is required')
      return false
    }
    if (!organizationName.trim()) {
      setError('Organization name is required')
      return false
    }
    if (!password) {
      setError('Password is required')
      return false
    }

    return true
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Prevent spam submissions
    const now = Date.now()
    if (now - lastSubmitTimeRef.current < 1000) {
      return
    }
    lastSubmitTimeRef.current = now

    if (!validateForm()) {
      return
    }

    setError('')
    setSuccess('')
    setLoading(true)

    try {
      await signUpWithEmail(email, password, name, organizationName)
      setSuccess('Account created successfully! Redirecting to login...')
      
      // Clear timeout if it exists
      if (submitTimeoutRef.current) {
        clearTimeout(submitTimeoutRef.current)
      }
      
      // Redirect after a short delay to show success message
      submitTimeoutRef.current = setTimeout(() => {
        router.push('/login')
      }, 2000)
    } catch (err) {
      console.error('[v0] Signup error:', err)
      const errorMsg = err instanceof Error ? err.message : 'Failed to create account'
      setError(errorMsg)
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <div className="p-8">
          <div className="text-center mb-8">
            <Image 
              src="/taskloop-logo.png" 
              alt="TaskLoop Logo" 
              width={250} 
              height={100}
              priority
              className="w-full h-auto mb-4"
            />
            <p className="text-muted-foreground">Create Your Account</p>
          </div>

          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Full Name</label>
              <Input
                type="text"
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
                aria-label="Full name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Email</label>
              <Input
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                aria-label="Email address"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Organization Name</label>
              <Input
                type="text"
                placeholder="Acme Corp"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                disabled={loading}
                aria-label="Organization name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Password</label>
              <Input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                aria-label="Password"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Min 8 chars, uppercase, number required
              </p>
            </div>

            {error && (
              <div 
                role="alert"
                className="p-3 bg-destructive/10 border border-destructive/30 rounded-md text-destructive text-sm animate-in fade-in"
              >
                {error}
              </div>
            )}

            {success && (
              <div 
                role="status"
                className="p-3 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm animate-in fade-in"
              >
                {success}
              </div>
            )}

            <Button 
              className="w-full" 
              disabled={loading} 
              type="submit"
              aria-busy={loading}
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-border">
            <p className="text-center text-sm text-muted-foreground mb-3">
              Already have an account?
            </p>
            <Button variant="outline" className="w-full" onClick={() => router.push('/login')}>
              Sign In
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
