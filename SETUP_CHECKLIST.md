# IronKeep CMMS - Setup Checklist

Complete these steps to get your authentication system working:

## Step 1: Get Supabase Credentials ⚙️

- [ ] Create/open Supabase project
- [ ] Go to Settings → API
- [ ] Copy **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- [ ] Copy **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Copy **service_role secret** → `SUPABASE_SERVICE_ROLE_KEY` (⚠️ Keep secret!)

## Step 2: Create .env.local 📝

In project root, create `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...xxxxx
SUPABASE_SERVICE_ROLE_KEY=eyJ...xxxxx
```

⚠️ **Do NOT:**
- Commit `.env.local` to git
- Share `SUPABASE_SERVICE_ROLE_KEY` publicly
- Copy from `.env.example` directly

## Step 3: Run Database Migrations 🗄️

In Supabase SQL editor (click "SQL" on left), run these **IN ORDER**:

### Migration 1: Schema
```
-- Paste content from: /scripts/01-create-schema.sql
-- Click "Run"
```

### Migration 2: RLS Policies
```
-- Paste content from: /scripts/02-rls-policies.sql
-- Click "Run"
```

### Migration 3: Signup Fix
```
-- Paste content from: /scripts/03-fix-rls-signup.sql
-- Click "Run"
```

All 3 must complete successfully (no errors).

## Step 4: Start Dev Server 🚀

```bash
npm run dev
```

You should see: `ready - started server on 0.0.0.0:3000`

## Step 5: Test Signup ✅

1. Open http://localhost:3000/signup
2. Fill in:
   - Full Name: `Test User`
   - Email: `test@example.com`
   - Organization: `Test Org`
   - Password: `TestPassword123` (uppercase + number required)
3. Click "Create Account"
4. You should see "Account created successfully!"

## Step 6: Test Login 🔐

1. Open http://localhost:3000/login
2. Use same email & password from signup
3. Click "Sign In"
4. You should be redirected to `/dashboard`

## Step 7: Verify in Supabase 🔍

In Supabase dashboard:
- [ ] Go to "organizations" table → You see your org
- [ ] Go to "users" table → You see your user (role: admin)
- [ ] Check that org_id matches

## Troubleshooting 🐛

### ❌ "Profile setup failed"
- [ ] Check `.env.local` has all 3 keys
- [ ] Verify `SUPABASE_SERVICE_ROLE_KEY` is the LONG secret key
- [ ] Restart dev server (stop and `npm run dev`)
- [ ] Try signup again

### ❌ "Rate limit exceeded"
- [ ] Wait 5-10 minutes
- [ ] System will retry automatically
- [ ] Then try again

### ❌ "Connection error" or blank screen
- [ ] Check `.env.local` exists in project root
- [ ] Verify all 3 env vars are set
- [ ] Restart dev server
- [ ] Check browser console (F12)

### ❌ "Database error"
- [ ] Run all 3 migrations again
- [ ] Check for SQL error messages
- [ ] Visit `/auth-diagnostic` to test

### ✅ Everything works?
- [ ] Celebrate! 🎉
- [ ] Try creating a second account
- [ ] Log out and log back in
- [ ] Build your features!

## Using Diagnostics 🔧

If something breaks, visit: **http://localhost:3000/auth-diagnostic**

This checks:
- Supabase URL configured
- Anon key configured
- Service role key set
- API endpoint working
- Database schema ready

## Next Steps 📋

After signup/login work:

1. **Customize roles**: Edit `/app/dashboard/settings/page.tsx`
2. **Add email confirmation**: Supabase Settings → Auth → Confirm email
3. **Deploy to Vercel**: 
   - Push to GitHub
   - Create Vercel project
   - Add 3 env vars
   - Deploy!
4. **Enable more features**: Inventory, Reports, Analytics

## Quick Reference 📚

| Page | URL |
|------|-----|
| Signup | http://localhost:3000/signup |
| Login | http://localhost:3000/login |
| Dashboard | http://localhost:3000/dashboard |
| Diagnostics | http://localhost:3000/auth-diagnostic |

| File | Purpose |
|------|---------|
| `/app/signup/page.tsx` | Signup form |
| `/app/login/page.tsx` | Login form |
| `/lib/auth.ts` | Auth functions |
| `/app/api/auth/signup/route.ts` | Server API |
| `AUTH_QUICK_START.md` | 5-min setup |
| `AUTH_SETUP.md` | Full guide |

## Common Mistakes ❌

- [ ] Forgetting `.env.local` - ❌ Variables in `.env.example` don't work
- [ ] Using anon key instead of service role - ❌ Signup will fail with RLS error
- [ ] Not restarting dev server after env change - ❌ New variables won't load
- [ ] Skipping migrations - ❌ Database tables won't exist
- [ ] Running migrations in wrong order - ❌ Dependencies fail

## Success Indicators ✅

You'll know it's working when:
- ✅ Signup form loads at `/signup`
- ✅ No red errors in browser console
- ✅ Form accepts input
- ✅ "Create Account" button works
- ✅ Success message appears
- ✅ Can log in with created credentials
- ✅ Dashboard loads after login
- ✅ `/auth-diagnostic` shows all green checks

## Support 🆘

If stuck:
1. Check this checklist (did you miss a step?)
2. Run `/auth-diagnostic` (shows what's broken)
3. Read `AUTH_SETUP.md` (detailed explanations)
4. Check browser console `F12` (error details)
5. Check server logs (terminal output)

---

**You're ready to build! 🚀**
