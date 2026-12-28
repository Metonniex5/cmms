# Authentication Quick Start (5 Minutes)

## 1. Get Supabase Credentials (2 min)

1. Open your Supabase project dashboard
2. Go to **Settings** → **API**
3. Copy these three values:

```
NEXT_PUBLIC_SUPABASE_URL = https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY = eyJ...xxxxx
SUPABASE_SERVICE_ROLE_KEY = eyJ...xxxxx (longer key marked "secret")
```

## 2. Set Environment Variables (1 min)

Create `.env.local` in project root:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...xxxxx
SUPABASE_SERVICE_ROLE_KEY=eyJ...xxxxx
```

## 3. Run Database Migrations (1 min)

In Supabase SQL editor, run these scripts:
1. `scripts/01-create-schema.sql`
2. `scripts/02-rls-policies.sql`
3. `scripts/03-fix-rls-signup.sql`

## 4. Test (1 min)

```bash
# Restart dev server
npm run dev

# Visit http://localhost:3000/signup
# Create a test account

# Or run diagnostics
# http://localhost:3000/auth-diagnostic
```

## ✅ That's it!

- **Signup**: `/signup`
- **Login**: `/login`
- **Diagnostics**: `/auth-diagnostic` (if something breaks)

## Common Issues

| Issue | Fix |
|-------|-----|
| "Profile setup failed" | Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` and restart dev server |
| "Rate limit exceeded" | Wait 5-10 minutes, the system will retry automatically |
| Blank error message | Check browser console and run `/auth-diagnostic` |
| Database error | Run all 3 migration scripts in Supabase |

## Key Points

✅ **What this provides:**
- Email/password authentication
- Organization-based data isolation
- User role management (Admin/Supervisor/Technician/Viewer)
- Row-level security (RLS) for data safety
- Input validation on client and server
- Rate limiting protection
- Professional error handling

🔒 **Security**:
- Service role key stays on server (never exposed to browser)
- Passwords are hashed by Supabase
- RLS policies enforce data access control
- Email confirmation can be enabled (optional)

## What's Happening Behind the Scenes

```
User fills form → Client validation → Server API → Service role bypass RLS
→ Create auth user → Create organization → Create user profile → Success!
```

The trick: Service role key allows the server to bypass RLS only during signup, 
then after that, RLS policies protect data automatically.

## Next Steps

1. Deploy to Vercel (add env vars in project settings)
2. Enable email confirmation in Supabase (Settings → Auth → Email)
3. Customize user roles in `/dashboard/settings`
4. Build your features!

