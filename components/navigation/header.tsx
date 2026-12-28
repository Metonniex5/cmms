'use client'

import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import type { User } from '@/lib/supabase'

export function Header({ user }: { user: User }) {
  const router = useRouter()

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header className="bg-card border-b border-border px-6 py-4 flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Welcome back</h2>
        <p className="text-sm text-muted-foreground">{user.full_name || user.email}</p>
      </div>

      <Button variant="outline" onClick={handleSignOut}>
        Sign Out
      </Button>
    </header>
  )
}
