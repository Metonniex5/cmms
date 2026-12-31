'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { signInWithEmail } from '@/lib/auth'
import { nextQuery, safeNextPath } from '@/lib/redirect'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/shared/form'
import { AuthFrame } from '@/components/auth/auth-frame'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [nextPath, setNextPath] = useState<string | null>(null)
  const router = useRouter()
  const lastSubmitTimeRef = useRef<number>(0)

  useEffect(() => {
    setNextPath(safeNextPath(new URLSearchParams(window.location.search).get('next')))
  }, [])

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
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Return to the page that sent the user here (for example a scanned asset label).
      router.push(nextPath ?? '/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign in')
      setLoading(false)
    }
  }

  return (
    <AuthFrame>
      <Card className="gap-0 p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Welcome back</p>
        <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground">Sign in</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {nextPath
            ? 'Sign in to open the asset you scanned.'
            : 'Run the shift from here — work orders, requests, and parts.'}
        </p>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <Field label="Email" htmlFor="login-email">
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </Field>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="login-password" className="block text-xs font-medium text-muted-foreground">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>

          <AnimatePresence initial={false}>
            {error && (
              <motion.div
                key="login-error"
                role="alert"
                initial={{ opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <Button className="w-full" disabled={loading} type="submit" aria-busy={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <div className="mt-6 border-t border-border/70 pt-4 text-center text-sm text-muted-foreground">
          <span>New to TaskLoop? </span>
          <Link href={`/signup${nextQuery(nextPath)}`} className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </div>
      </Card>
    </AuthFrame>
  )
}
