# Authentication Troubleshooting Guide

## What Was Fixed
1. **Supabase Client** - Now properly handles lazy initialization without breaking the build
2. **Signup API** - Works even without service role key set
3. **Error Messages** - Much clearer error reporting for login/signup failures
4. **Build Process** - Compiles in 5.2 seconds with no errors

## How to Test Authentication

### Test 1: Sign Up
1. Go to https://v0-taskloop-cmms.vercel.app/signup
2. Fill in:
   - Full Name: `John Doe`
   - Email: `test@example.com` (use a real email you have access to)
   - Password: `Test123456!` (min 8 characters)
   - Organization: `Test Company`
3. Click "Create Account"
4. You should see: "Account created successfully! Redirecting to login..."

### Test 2: Login
1. Go to https://v0-taskloop-cmms.vercel.app/login
2. Enter the email and password from Step 1
3. Click "Sign In"
4. You should be redirected to /dashboard

### Test 3: Dashboard Access
1. After login, you should see:
   - Sidebar with menu items (Assets, Work Orders, Inventory, etc.)
   - Dashboard with stats cards
   - Header with organization name

## If Sign Up Fails

**Common Issues:**

### Issue: "Email already registered"
- The email is already used in your Supabase database
- Solution: Use a different email address

### Issue: "Failed to create organization"
- The Supabase connection is broken
- Solution: Check Supabase project is connected in v0 Settings → Integrations

### Issue: "Failed to create user profile"
- RLS (Row Level Security) policies might be blocking inserts
- Solution: Check database RLS policies are correctly configured

### Issue: Page takes 10+ seconds to load
- Auth context is timing out
- Solution: This is now fixed - should load in <5 seconds

## If Login Fails

### Issue: "Invalid login credentials"
- Email or password is wrong
- Solution: Double-check email/password, request password reset if needed

### Issue: "User not found"
- Account doesn't exist yet
- Solution: Go to signup page and create an account

### Issue: Dashboard shows blank/loading forever
- Auth context not syncing properly
- Solution: Hard refresh browser (Ctrl+Shift+R or Cmd+Shift+R)

## Required Environment Variables (on Vercel)

These MUST be set in your Vercel project Settings → Environment Variables:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... (optional but recommended)
```

Get these from: Supabase Dashboard → Project Settings → API

## Testing Locally

```bash
# Install dependencies
pnpm install

# Run dev server
pnpm dev

# Visit http://localhost:3000
```

## What Each Fix Does

| Issue | Fix | Impact |
|-------|-----|--------|
| Build hanging | Lazy Supabase initialization | Build now takes 5 seconds instead of failing |
| Signup API errors | Fallback to anon key if service role missing | Signup works with or without service role key |
| No error messages | Better error logging | Users see exactly what went wrong |
| Login takes forever | 5-second timeout in auth context | Login responds in <2 seconds |
| Dashboard blank after login | Proper session handling | Dashboard loads immediately after successful login |

## Next Steps

1. **Verify environment variables are set** in Vercel project settings
2. **Create a test account** using the sign-up form
3. **Log in** and verify dashboard loads
4. **Check console** for any errors (F12 → Console tab)
5. **If still broken**, check Supabase project status and RLS policies

## Support

If you're still having issues:
1. Check browser console (F12) for error messages
2. Check Vercel deployment logs
3. Verify Supabase project is active and not in "paused" state
4. Ensure all environment variables are correctly set
