'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signUpWithEmail } from '@/lib/auth'
import { loginHref, safeNextPath } from '@/lib/redirect'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/shared/form'
import { BrandMark } from '@/components/navigation/sidebar'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [nextPath, setNextPath] = useState<string | null>(null)
  const router = useRouter()
  const submitTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined)
  const lastSubmitTimeRef = useRef<number>(0)

  useEffect(() => {
    setNextPath(safeNextPath(new URLSearchParams(window.location.search).get('next')))
  }, [])

  const joining = joinCode.trim().length > 0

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
    if (!joining && !organizationName.trim()) {
      setError('Enter a workspace name, or a join code to join an existing team')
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
      await signUpWithEmail(email, password, name, organizationName, joining ? joinCode : undefined)
      setSuccess(
        joining
          ? 'Account created and joined the team! Redirecting to sign in…'
          : 'Account created successfully! Redirecting to sign in…',
      )

      if (submitTimeoutRef.current) {
        clearTimeout(submitTimeoutRef.current)
      }

      submitTimeoutRef.current = setTimeout(() => {
        router.push(loginHref(nextPath))
      }, 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <BrandMark onDark={false} />
        </div>

        <Card className="gap-0 p-6">
          <h1 className="text-xl font-semibold text-foreground">Create your account</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Start a new workspace for your site, or join your team with a join code from your admin.
          </p>

          <form onSubmit={handleSignup} className="mt-6 space-y-4">
            <Field label="Full name" htmlFor="signup-name">
              <Input
                id="signup-name"
                type="text"
                autoComplete="name"
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
              />
            </Field>

            <Field label="Email" htmlFor="signup-email">
              <Input
                id="signup-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </Field>

            <Field label="Workspace name" htmlFor="signup-org" hint={joining ? 'Not needed when joining an existing team.' : undefined}>
              <Input
                id="signup-org"
                type="text"
                placeholder="Acme Manufacturing"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                disabled={loading || joining}
              />
            </Field>

            <Field
              label="Join code (optional)"
              htmlFor="signup-code"
              hint="Joining an existing team? Enter the 8-character code from your admin and you will join as a technician."
            >
              <Input
                id="signup-code"
                type="text"
                placeholder="e.g. 7K2M9QX4"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={8}
                autoCapitalize="characters"
                spellCheck={false}
                className="font-mono uppercase tracking-widest"
                disabled={loading}
              />
            </Field>

            <Field label="Password" htmlFor="signup-password" hint="At least 8 characters, with an uppercase letter and a number.">
              <Input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </Field>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="rounded-md border border-success/25 bg-success/10 p-3 text-sm text-success"
              >
                {success}
              </div>
            )}

            <Button className="w-full" disabled={loading} type="submit" aria-busy={loading}>
              {loading ? 'Creating account…' : joining ? 'Create account & join team' : 'Create account'}
            </Button>
          </form>

          <div className="mt-6 border-t border-border pt-4 text-center text-sm text-muted-foreground">
            <span>Already have an account? </span>
            <Link href={loginHref(nextPath)} className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}
