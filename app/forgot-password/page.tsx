'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2, MailCheck } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { requestPasswordReset } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/shared/form'
import { AuthFrame } from '@/components/auth/auth-frame'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (loading) return

    if (!email.trim()) {
      setError('Email is required')
      return
    }

    setLoading(true)
    setError('')
    try {
      await requestPasswordReset(email)
      setSentTo(email.trim().toLowerCase())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the reset email')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthFrame>
      <Card className="gap-0 p-6">
        <AnimatePresence mode="wait" initial={false}>
          {sentTo ? (
            <motion.div
              key="sent"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/20">
                <MailCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-foreground">
                Check your inbox
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                If an account exists for{' '}
                <span className="font-medium text-foreground">{sentTo}</span>, we sent a link to reset your
                password. The link expires shortly, so use it soon.
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <Button variant="outline" onClick={() => setSentTo(null)}>
                  Use a different email
                </Button>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-1.5 py-2 text-sm font-medium text-primary hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to sign in
                </Link>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Account help</p>
              <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground">
                Reset your password
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Enter the email you sign in with and we will send you a link to choose a new password.
              </p>

              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                <Field label="Email" htmlFor="forgot-email">
                  <Input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={loading}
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

                <Button className="w-full" disabled={loading} type="submit" aria-busy={loading}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {loading ? 'Sending…' : 'Send reset link'}
                </Button>
              </form>

              <div className="mt-6 border-t border-border/70 pt-4 text-center text-sm text-muted-foreground">
                <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to sign in
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </AuthFrame>
  )
}
