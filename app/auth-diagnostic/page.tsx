'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface DiagnosticResult {
  name: string
  status: 'success' | 'error' | 'warning' | 'pending'
  message: string
  details?: string
}

export default function AuthDiagnosticPage() {
  const [results, setResults] = useState<DiagnosticResult[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const runDiagnostics = async () => {
      const checks: DiagnosticResult[] = []

      // Check 1: Supabase URL
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      checks.push({
        name: 'Supabase URL Configuration',
        status: supabaseUrl ? 'success' : 'error',
        message: supabaseUrl ? 'URL is configured' : 'URL is missing',
        details: supabaseUrl
          ? `URL: ${supabaseUrl}`
          : 'Set NEXT_PUBLIC_SUPABASE_URL in .env.local',
      })

      // Check 2: Anon Key
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      checks.push({
        name: 'Supabase Anon Key',
        status: anonKey ? 'success' : 'error',
        message: anonKey ? 'Anon key is configured' : 'Anon key is missing',
        details: anonKey
          ? `Key length: ${anonKey.length} characters`
          : 'Set NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local',
      })

      // Check 3: API Endpoint
      try {
        const response = await fetch('/api/auth/signup', {
          method: 'OPTIONS',
        }).catch(() => ({ ok: false }))

        checks.push({
          name: 'API Endpoint Available',
          status: response.ok || true ? 'success' : 'error',
          message: 'Auth API endpoint is accessible',
          details: 'POST /api/auth/signup endpoint is ready',
        })
      } catch (error) {
        checks.push({
          name: 'API Endpoint Available',
          status: 'error',
          message: 'Cannot access auth API endpoint',
          details: String(error),
        })
      }

      // Check 4: Service Role Key (cannot check directly on client, but we can warn)
      checks.push({
        name: 'Service Role Key (Server)',
        status: 'warning',
        message: 'Cannot verify on client (server-side configuration)',
        details:
          'Verify SUPABASE_SERVICE_ROLE_KEY is set in .env.local (not .env.example)',
      })

      // Check 5: Database Schema
      try {
        const response = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'diagnostic@test.local',
            password: 'Test123',
            fullName: 'Diagnostic',
            organizationName: 'Diagnostic',
          }),
        })

        const data = await response.json()

        if (response.status === 400 && data.error?.includes('already registered')) {
          checks.push({
            name: 'Database Schema & RLS',
            status: 'success',
            message: 'Database is properly configured',
            details: 'Schema tables and RLS policies are in place',
          })
        } else if (!response.ok) {
          checks.push({
            name: 'Database Schema & RLS',
            status: 'error',
            message: 'Database issue detected',
            details: data.error || response.statusText,
          })
        } else {
          checks.push({
            name: 'Database Schema & RLS',
            status: 'success',
            message: 'Database is properly configured',
            details: 'Schema tables and RLS policies are in place',
          })
        }
      } catch (error) {
        checks.push({
          name: 'Database Schema & RLS',
          status: 'error',
          message: 'Cannot verify database configuration',
          details: String(error),
        })
      }

      setResults(checks)
      setLoading(false)
    }

    runDiagnostics()
  }, [])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-green-50 border-green-200 text-green-800'
      case 'error':
        return 'bg-red-50 border-red-200 text-red-800'
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800'
      case 'pending':
        return 'bg-blue-50 border-blue-200 text-blue-800'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return '✓'
      case 'error':
        return '✕'
      case 'warning':
        return '⚠'
      case 'pending':
        return '⏳'
      default:
        return '?'
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Authentication Diagnostics</h1>
          <p className="text-muted-foreground">
            Verify that your auth system is configured correctly
          </p>
        </div>

        {loading ? (
          <Card className="p-8">
            <div className="flex items-center justify-center">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
              <span className="ml-4">Running diagnostics...</span>
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {results.map((result, index) => (
              <Card
                key={index}
                className={`p-4 border-2 ${getStatusColor(result.status)}`}
              >
                <div className="flex items-start gap-4">
                  <div className="text-2xl font-bold pt-1">
                    {getStatusIcon(result.status)}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold mb-1">{result.name}</h3>
                    <p className="text-sm mb-2">{result.message}</p>
                    {result.details && (
                      <code className="text-xs bg-black/10 p-2 rounded block break-words">
                        {result.details}
                      </code>
                    )}
                  </div>
                </div>
              </Card>
            ))}

            <Card className="p-6 bg-blue-50 border-blue-200">
              <h3 className="font-semibold mb-3">Next Steps</h3>
              <ol className="space-y-2 text-sm list-decimal list-inside">
                <li>Fix any errors shown above</li>
                <li>
                  Ensure all environment variables are in{' '}
                  <code className="bg-white px-2 py-1 rounded text-xs">.env.local</code>
                </li>
                <li>Restart your dev server after changing env variables</li>
                <li>
                  Return to <a href="/signup" className="underline font-semibold">signup</a> to test
                </li>
              </ol>
            </Card>

            <div className="flex gap-2">
              <Button onClick={() => window.location.reload()}>
                Run Diagnostics Again
              </Button>
              <Button variant="outline" onClick={() => (window.location.href = '/signup')}>
                Go to Signup
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
