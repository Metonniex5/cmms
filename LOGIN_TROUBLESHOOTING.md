# Login & Post-Login Issues - Troubleshooting Guide

## Problem: After logging in, the platform doesn't proceed to the dashboard

This guide helps diagnose and fix issues where users can successfully authenticate but don't reach the dashboard.

## Root Causes Fixed

### 1. **Race Condition in Auth State** ✅ FIXED
**What was happening:**
- User clicks "Sign In" → `signInWithEmail()` completes → `router.push('/dashboard')` executes immediately
- Dashboard loads and checks `useAuth()` hook
- But the AuthProvider hasn't had time to subscribe to auth changes and fetch the user profile
- User sees loading spinner, then gets redirected back to login

**The Fix:**
- Added 500ms delay in login handler to allow AuthContext to update
- Improved AuthContext subscription handling to emit user data faster
- Better error handling in profile fetch

### 2. **Database Field Name Mismatches** ✅ FIXED
**What was happening:**
- Type definitions said `organization_id` but database column is `org_id`
- Type definitions said `name` but database column is `full_name`
- Components trying to access `user.organization_id` were getting `undefined`
- Dashboard queries were silently failing due to wrong field names

**The Fix:**
- Updated User type to correctly map `org_id` from database
- Added `organization_id` as an alias for backwards compatibility
- AuthContext now automatically adds the alias when setting user state
- Header now uses `full_name` with `email` as fallback

### 3. **Missing Error Handling** ✅ FIXED
- AuthContext now gracefully handles profile fetch failures
- Better error logging with `[v0]` prefix for console identification
- Specific error messages for different failure scenarios

## Verification Steps

### Step 1: Check Browser Console
Open DevTools (F12) → Console tab and look for messages starting with `[v0]`:

```
[v0] Auth check error: ...
[v0] Profile fetch error: ...
[v0] Error fetching profile on auth change: ...
```

If you see these, it means your Supabase connection has issues. Check:
- Environment variables are set correctly
- Database tables exist and have proper columns
- RLS policies allow reading from `users` table

### Step 2: Verify Environment Variables
Make sure your `.env.local` has:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

### Step 3: Test the Auth Flow
1. **Fresh signup:**
   - Visit `/signup`
   - Create account with all fields
   - You should be redirected to `/login`
   - Should see "Account created successfully!" message

2. **Login:**
   - Enter the credentials you just created
   - Wait for "Signing in..." state to complete
   - Should redirect to `/dashboard` automatically
   - Should see "Welcome back {name}" header

3. **Dashboard load:**
   - Once on dashboard, check Network tab to see if data is loading
   - If data doesn't load, check RLS policies

### Step 4: Database Verification
Run these queries in Supabase SQL Editor to verify tables exist:

```sql
-- Check users table
SELECT id, email, full_name, org_id FROM users LIMIT 5;

-- Check organizations table  
SELECT id, name FROM organizations LIMIT 5;

-- Check RLS policies are enabled
SELECT schemaname, tablename FROM pg_tables 
WHERE tablename IN ('users', 'organizations', 'assets', 'work_orders', 'inventory')
ORDER BY tablename;
```

## Common Issues & Solutions

### Issue: "Failed to create account" during signup
**Cause:** Usually RLS policy or service role key issue

**Solution:**
1. Check `SUPABASE_SERVICE_ROLE_KEY` is set in `.env.local`
2. Verify RLS policies in database (Settings → Policies in Supabase)
3. Make sure signup migration scripts were executed

### Issue: Login succeeds but page stays on login
**Cause:** Auth state not updating properly

**Solution:**
1. Hard refresh browser (Ctrl+Shift+R)
2. Clear browser cache and cookies for your domain
3. Check console for `[v0]` errors
4. Verify user profile was created in database

### Issue: Dashboard shows but no data loads
**Cause:** RLS policies blocking queries or wrong organization_id

**Solution:**
1. Verify user's `org_id` matches organization `id` in database
2. Check RLS policies allow `SELECT` from assets, work_orders, etc.
3. Check Network tab to see query errors

### Issue: "useAuth must be used within AuthProvider"
**Cause:** Component not wrapped by AuthProvider

**Solution:**
- Verify `app/layout.tsx` has `<AuthProvider>` wrapping `{children}`
- Check no component tries to use `useAuth()` before it's wrapped

## Debug Mode

To enable detailed logging, temporarily add debug logs back:

In `lib/auth-context.tsx`, uncomment these lines:
```typescript
console.log('[v0] Auth state change event:', event, 'has session:', !!session)
console.log('[v0] Profile loaded successfully:', profile.id)
console.log('[v0] User signed out')
console.log('[v0] Auth check error:', error)
```

In `app/dashboard/layout.tsx`, add:
```typescript
console.log('[v0] Dashboard layout - loading:', loading, 'user:', user?.id)
console.log('[v0] No user found, redirecting to login')
```

## Testing Checklist

- [ ] Environment variables are set in `.env.local`
- [ ] Database migrations have been executed
- [ ] Can create account successfully via signup
- [ ] Login redirects to dashboard without errors
- [ ] Dashboard shows user name and loads data
- [ ] Can navigate between pages
- [ ] Sign out works and redirects to login
- [ ] Hard refresh on dashboard stays logged in
- [ ] Close and reopen browser stays logged in

## Still Having Issues?

If none of the above helps:

1. **Check the console** - Copy all errors with `[v0]` prefix
2. **Test API connectivity** - Visit `/auth-diagnostic` to run tests
3. **Verify database state** - Check what's actually in your database tables
4. **Check RLS policies** - Make sure they're not too restrictive
5. **Contact support** - Include console errors and what you've tried

## Architecture Overview

```
Login Page
    ↓
signInWithEmail() → Supabase Auth
    ↓ (success)
Wait 500ms (allows AuthContext to update)
    ↓
router.push('/dashboard')
    ↓
Dashboard Layout
    ├─ useAuth() hook
    │   ├─ Checks AuthContext (user from profile fetch)
    │   └─ Returns { user, loading }
    └─ If loading = true → Show spinner
       If user = null → Redirect to login
       If user exists → Render dashboard

AuthProvider (in layout.tsx)
├─ On mount: Check if user is already logged in (cached session)
├─ Subscribe to auth state changes
├─ When auth changes:
│   ├─ Fetch user profile from database
│   ├─ Add organization_id alias (org_id → organization_id)
│   └─ Update context state
└─ All child components can use useAuth()
```

## Key Fixes in This Version

1. **500ms delay after login** - Ensures AuthContext has time to update
2. **Better error handling** - Catches and logs profile fetch errors
3. **Field name mapping** - `org_id` in DB → `organization_id` in code
4. **Alias support** - User type supports both `org_id` and `organization_id`
5. **Graceful fallbacks** - If profile fetch fails, still allow basic auth
6. **Better logging** - `[v0]` prefix makes debug messages easy to spot
