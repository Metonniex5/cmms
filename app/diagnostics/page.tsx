'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function DiagnosticsPage() {
  const [results, setResults] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const runDiagnostics = async () => {
      const tests: Record<string, string> = {}

      // Test 1: Environment Variables
      try {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL
        const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        tests['Env: SUPABASE_URL'] = url ? '✅ Set' : '❌ Missing'
        tests['Env: SUPABASE_KEY'] = key ? '✅ Set' : '❌ Missing'
      } catch (e) {
        tests['Environment Variables'] = '❌ Error reading'
      }

      // Test 2: Supabase Connection
      try {
        const { data, error } = await supabase.auth.getSession()
        if (error) {
          tests['Supabase Connection'] = `❌ ${error.message}`
        } else {
          tests['Supabase Connection'] = '✅ Connected'
          tests['Current Session'] = data.session ? '✅ Active' : '⚪ No session'
        }
      } catch (e) {
        tests['Supabase Connection'] = `❌ ${e instanceof Error ? e.message : 'Error'}`
      }

      // Test 3: Database Tables
      try {
        const { count, error } = await supabase
          .from('organizations')
          .select('*', { count: 'exact', head: true })

        if (error) {
          tests['Table: organizations'] = `❌ ${error.message}`
        } else {
          tests['Table: organizations'] = `✅ Accessible (${count} records)`
        }
      } catch (e) {
        tests['Table: organizations'] = `❌ ${e instanceof Error ? e.message : 'Error'}`
      }

      try {
        const { count, error } = await supabase
          .from('users')
          .select('*', { count: 'exact', head: true })

        if (error) {
          tests['Table: users'] = `❌ ${error.message}`
        } else {
          tests['Table: users'] = `✅ Accessible (${count} records)`
        }
      } catch (e) {
        tests['Table: users'] = `❌ ${e instanceof Error ? e.message : 'Error'}`
      }

      // Test 4: API Route
      try {
        const response = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'diagnostic@test.com',
            password: 'Test123456!',
            fullName: 'Diagnostic Test',
            organizationName: 'Test Org',
          }),
        })
        tests['API: /auth/signup'] = response.ok ? '✅ Responds' : `⚠️ ${response.status}`
      } catch (e) {
        tests['API: /auth/signup'] = `❌ ${e instanceof Error ? e.message : 'Error'}`
      }

      setResults(tests)
      setLoading(false)
    }

    runDiagnostics()
  }, [])

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">TaskLoop Diagnostics</h1>
        <p className="text-muted-foreground mb-8">System health check</p>

        {loading ? (
          <div className="text-center py-12">
            <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Running diagnostics...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(results).map(([test, result]) => (
              <div key={test} className="flex justify-between items-center p-4 border rounded-lg bg-card">
                <span className="font-medium">{test}</span>
                <span className="text-sm font-mono">{result}</span>
              </div>
            ))}

            <div className="mt-8 p-4 bg-muted rounded-lg">
              <h2 className="font-bold mb-2">What This Means:</h2>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>✅ = Working correctly</li>
                <li>⚠️ = Might be an issue</li>
                <li>❌ = Problem detected</li>
                <li>⚪ = Not applicable (ok)</li>
              </ul>
            </div>

            <div className="mt-8">
              <a
                href="/signup"
                className="inline-block px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90"
              >
                Go to Sign Up
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
