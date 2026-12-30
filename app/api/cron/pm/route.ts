import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// Daily job that turns every due preventive schedule into a work order.
// Vercel Cron calls this with CRON_SECRET when configured; the x-vercel-cron
// header is accepted as the fallback signal inside Vercel's scheduler.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const authHeader = request.headers.get('authorization')
  const fromVercelCron =
    request.headers.get('x-vercel-cron') !== null ||
    (request.headers.get('user-agent') || '').includes('vercel-cron')

  const authorized = secret ? authHeader === `Bearer ${secret}` : fromVercelCron
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    { auth: { autoRefreshToken: false, persistSession: false } },
  )

  const { data, error } = await admin.rpc('generate_due_pm_work_orders_all')
  if (error) {
    console.error('[v0] Preventive maintenance cron failed:', error.message)
    return NextResponse.json({ error: 'Preventive generation failed' }, { status: 500 })
  }

  return NextResponse.json({ generated: Number(data ?? 0) })
}
