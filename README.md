# TaskLoop — Maintenance Operations (CMMS)

TaskLoop is a maintenance operations platform for maintenance teams: work orders, work
requests, preventive maintenance schedules, assets with QR labels, spare-parts inventory,
and live reliability reporting — all scoped to a workspace (organization).

## Modules

| Area | Route | What it does |
| --- | --- | --- |
| Overview | `/dashboard` | Backlog, throughput, workload, and items needing attention |
| Work orders | `/dashboard/work-orders` | Lifecycle `open → in_progress → on_hold → completed/cancelled`, checklist, parts, comments, activity log, time & cost |
| Requests | `/dashboard/requests` | Anyone can submit; admins/supervisors convert to a work order or decline |
| Preventive | `/dashboard/pm` | Recurring schedules with checklist templates; due schedules raise work orders automatically |
| Assets | `/dashboard/assets` | Equipment records, hierarchy, service history, costs, printable QR labels |
| Parts inventory | `/dashboard/inventory` | Stock levels, reorder alerts, receipts/adjustments, usage ledger |
| Reports | `/dashboard/reports` | KPIs, six-month trends, work mix, asset spend, team load |
| Settings | `/dashboard/settings` | Workspace profile, team roles, join code, member deactivation |

Authentication lives at `/login`, `/signup`, `/forgot-password`, and `/reset-password`.

## Stack

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS v4 (design tokens in `app/globals.css`), shadcn/ui primitives, `motion`
- Supabase (Postgres, Row Level Security, Auth) accessed from the browser with the anon key
- SWR for client data (`lib/hooks.ts`), `sonner` for toasts, `recharts` for charts

## Getting started

```bash
pnpm install
pnpm dev
```

Environment variables (provided by the connected Supabase integration in v0/Vercel):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key (RLS enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only: signup, profile repair, team access, cron |
| `CRON_SECRET` | Optional. Protects `/api/cron/pm` when called outside Vercel Cron |

## Production checklist

1. **Auth redirect URLs** — in Supabase → Authentication → URL Configuration, add
   `https://<your-domain>/reset-password` (and `http://localhost:3000/reset-password` for
   local development) to the Redirect URLs allow-list so password reset emails return to
   the app. Set the Site URL to your production domain — it is also where the signup
   confirmation link lands. New accounts must confirm their email before their first
   sign-in; the signup and login screens guide people to check their inbox.
2. **Custom SMTP for auth emails** — Supabase's built-in email sender is heavily rate
   limited (a few messages per hour). Production signups and password resets need a
   custom SMTP server configured in Authentication → Emails, otherwise confirmation and
   reset emails fail with "email rate limit exceeded".
3. **Leaked password protection** — enable Authentication → Providers → Email → "Prevent
   use of compromised passwords" (Supabase security advisor flags this).
3. **Cron** — `vercel.json` schedules `/api/cron/pm` daily at 06:00 UTC to generate work
   orders for due preventive schedules. Set `CRON_SECRET` in Vercel to also require
   `Authorization: Bearer <CRON_SECRET>`.
4. **Build** — `pnpm build` type-checks the project (no ignored build errors) and enforces
   the CSP and security headers from `next.config.mjs`.

## Database

The Postgres schema, RLS policies, triggers, and RPCs are in `scripts/` (`01`–`06`). All
tables are organization-scoped through `current_org_id()` / `current_user_role()` in RLS
policies; direct writes to `work_order_items` and organization join codes are only
possible through `SECURITY DEFINER` RPCs that re-check the caller's role. Deactivated
members (`users.status = 'inactive'`) are ignored by the RLS helpers and RPCs and are
banned in Supabase Auth (`scripts/06-active-member-access.sql`).

## Roles

- **Admin** — workspace settings, team roles, deactivation, join code, full access
- **Supervisor** — plan, assign, edit, complete, and cancel work; manage PM, assets, stock
- **Technician** — claim and execute assigned work orders, log parts, comment
- **Viewer** — read and comment

## Commands

```bash
pnpm dev      # development server
pnpm build    # production build (type-checks)
pnpm start    # serve the production build
```

See `AUTH_SETUP.md`, `AUTH_PRODUCTION_READY.md`, and `SETUP_CHECKLIST.md` for deeper auth
and setup notes.
