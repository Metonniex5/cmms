'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Loader2, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { updatePassword } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/shared/form'
import { AuthFrame } from '@/components/auth/auth-frame'

type LinkState = 'checking' | 'ready' | 'invalid'

export default function ResetPasswordPage() {
  const router = useRouter()
  const [linkState, setLinkState] = useState<LinkState>('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let settled = false
    let fallbackTimer: number | undefined

    const markReady = () => {
      if (!active || settled) return
      settled = true
      window.clearTimeout(fallbackTimer)
      setLinkState('ready')
    }
    const markInvalid = () => {
      if (!active || settled) return
      settled = true
      window.clearTimeout(fallbackTimer)
      setLinkState('invalid')
    }

    const url = new URL(window.location.href)
    if (url.searchParams.get('error_description') || url.searchParams.get('error_code')) {
      markInvalid()
      return
    }
    const code = url.searchParams.get('code')

    // Implicit links deliver tokens in the hash; supabase-js picks them up and emits PASSWORD_RECOVERY.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) markReady()
    })

    const resolveLink = async () => {
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
        if (exchangeError) markInvalid()
        else markReady()
        return
      }

      const { data } = await supabase.auth.getSession()
      if (data.session) {
        markReady()
        return
      }

      // Give the client a moment to consume a hash-based recovery link before declaring it dead.
      fallbackTimer = window.setTimeout(async () => {
        const { data: retry } = await supabase.auth.getSession()
        if (retry.session) markReady()
        else markInvalid()
      }, 1200)
    }

    resolveLink()

    return () => {
      active = false
      window.clearTimeout(fallbackTimer)
      subscription.unsubscribe()
    }
  }, [])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving) return

    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }

    setSaving(true)
    setError('')
    try {
      await updatePassword(password)
      toast.success('Password updated — you are signed in')
      router.replace('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the password')
      setSaving(false)
    }
  }

  return (
    <AuthFrame>
      <Card className="gap-0 p-6">
        {linkState === 'checking' && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">Verifying your reset link…</p>
          </div>
        )}

        {linkState === 'invalid' && (
          <div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/20">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-foreground">
              This link is no longer valid
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Password reset links expire and can only be used once. Request a fresh link and open it right
              away.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Link href="/forgot-password">
                <Button className="w-full">Request a new link</Button>
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-1.5 py-2 text-sm font-medium text-primary hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to sign in
              </Link>
            </div>
          </div>
        )}

        {linkState === 'ready' && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Account help</p>
            <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground">
              Choose a new password
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Use at least 8 characters with one uppercase letter and one number.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <Field label="New password" htmlFor="reset-password">
                <Input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={saving}
                />
              </Field>

              <Field label="Confirm new password" htmlFor="reset-confirm">
                <Input
                  id="reset-confirm"
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  disabled={saving}
                />
              </Field>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {error}
                </div>
              )}

              <Button className="w-full" disabled={saving} type="submit" aria-busy={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {saving ? 'Saving…' : 'Update password'}
              </Button>
            </form>
          </div>
        )}
      </Card>
    </AuthFrame>
  )
}
