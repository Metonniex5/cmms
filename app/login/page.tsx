'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { signInWithEmail } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const lastSubmitTimeRef = useRef<number>(0)

  const validateForm = (): boolean => {
    setError('')

    if (!email.trim()) {
      setError('Email is required')
      return false
    }
    if (!password) {
      setError('Password is required')
      return false
    }

    return true
  }

  const handleLogin = async (e: React.FormEvent) => {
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

    setLoading(true)
    setError('')

    try {
      await signInWithEmail(email, password)
      
      // Wait a brief moment for the auth context to update
      // This prevents a race condition where the dashboard checks auth before it's ready
      await new Promise(resolve => setTimeout(resolve, 800))
      
      // Redirect to dashboard
      router.push('/dashboard')
    } catch (err) {
      console.error('[v0] Login error:', err)
      const errorMsg = err instanceof Error ? err.message : 'Failed to sign in'
      setError(errorMsg)
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <div className="p-8">
          <div className="text-center mb-8">
            <Image 
              src="/taskloop-logo.png" 
              alt="TaskLoop Logo" 
              width={250} 
              height={100}
              priority
              className="w-full h-auto mb-4 invert"
            />
            <p className="text-muted-foreground">Task Management Platform</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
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
              <label className="block text-sm font-medium mb-2">Password</label>
              <Input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                aria-label="Password"
              />
            </div>

            {error && (
              <div 
                role="alert"
                className="p-3 bg-destructive/10 border border-destructive/30 rounded-md text-destructive text-sm animate-in fade-in"
              >
                {error}
              </div>
            )}

            <Button 
              className="w-full" 
              disabled={loading} 
              type="submit"
              aria-busy={loading}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-border">
            <p className="text-center text-sm text-muted-foreground mb-3">
              Don&apos;t have an account?
            </p>
            <Button variant="outline" className="w-full" onClick={() => router.push('/signup')}>
              Create Account
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
