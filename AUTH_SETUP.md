# Project IronKeep - Authentication Setup Guide

## Overview

The authentication system uses Supabase with a secure, production-ready signup flow:

1. **Client-side validation** - Input validation before API calls
2. **Server-side processing** - Secure signup via `/api/auth/signup` endpoint
3. **Service role credentials** - Server uses service role to bypass RLS during signup
4. **RLS enforcement** - Row-level security ensures data isolation after creation

## Required Configuration

### 1. Supabase Project Setup

You need:
- **NEXT_PUBLIC_SUPABASE_URL**: Your Supabase project URL
- **NEXT_PUBLIC_SUPABASE_ANON_KEY**: Public anonymous key for client-side operations
- **SUPABASE_SERVICE_ROLE_KEY**: Service role key for server-side operations (CRITICAL - keep secret)

### 2. Get Your Credentials

1. Go to your Supabase project dashboard
2. Click "Settings" → "API"
3. Copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role secret` key → `SUPABASE_SERVICE_ROLE_KEY` (⚠️ Keep this secret!)

### 3. Set Environment Variables

Create `.env.local` in the project root:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

### 4. Database Setup

Run the migration scripts in this order:

```sql
-- Script 1: Create schema
-- scripts/01-create-schema.sql

-- Script 2: Set up RLS policies
-- scripts/02-rls-policies.sql

-- Script 3: Fix signup flow
-- scripts/03-fix-rls-signup.sql
```

All scripts should be executed in your Supabase SQL editor.

## How Authentication Works

### Signup Flow

1. User enters: Full Name, Email, Organization Name, Password
2. **Client validation**: Name, email, organization, and password strength checked
3. **Spam prevention**: 1-second debounce on form submissions
4. **Server endpoint** (`/api/auth/signup`):
   - Validates all inputs again (server-side validation)
   - Creates auth user via `supabaseAuth.auth.signUp()`
   - Creates organization (using service role to bypass RLS)
   - Creates user profile (using service role to bypass RLS)
   - Returns success with user ID and email

5. User redirected to login to verify email (Supabase sends confirmation email)

### Login Flow

1. User enters: Email, Password
2. **Client validation**: Email and password presence checked
3. **Server processing**: `supabaseAuth.auth.signInWithPassword()`
4. On success: Redirected to `/dashboard`

## Troubleshooting

### "Account created but profile setup failed"

**Problem**: Service role key missing or invalid

**Solution**:
1. Verify `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`
2. Check that it's the service role secret (NOT the public key)
3. Restart dev server after updating `.env`

### "Too many signup attempts. Please try again in a few minutes"

**Problem**: Rate limiting triggered

**Solution**:
- The system retries with exponential backoff automatically
- Wait 5-10 minutes before trying again
- Check if multiple signup attempts were made rapidly

### "This email is already registered"

**Problem**: User already has an account

**Solution**: User should click "Sign In" to log in instead

### Form shows validation errors

**Requirement**:
- Full Name: 2-100 characters
- Email: Valid email format
- Organization: 2-100 characters
- Password: 8+ characters, uppercase letter, and number

## Production Deployment

### Vercel Deployment

1. Push code to GitHub
2. Create Vercel project from GitHub repository
3. Add environment variables in Vercel settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (marked as secret)

4. Deploy!

### Security Best Practices

✅ **Implemented**:
- Service role key only stored on server (never exposed to client)
- RLS policies enforce data isolation
- Input validation on client and server
- Rate limiting protection
- Password requirements enforced
- Spam submission prevention

⚠️ **Additional Recommendations**:
1. Enable "Confirm email" in Supabase Auth settings (security → email confirmations)
2. Set email rate limits in Supabase Auth
3. Monitor auth logs in Supabase dashboard
4. Regularly rotate service role key

## API Routes

### POST /api/auth/signup

Creates a new account with organization.

**Request**:
```json
{
  "email": "user@example.com",
  "password": "Password123",
  "fullName": "John Doe",
  "organizationName": "Acme Corp"
}
```

**Success Response** (201):
```json
{
  "success": true,
  "message": "Account created successfully",
  "user": {
    "id": "user-uuid",
    "email": "user@example.com"
  }
}
```

**Error Response** (400/429/500):
```json
{
  "error": "Error message describing the issue",
  "code": "ERROR_CODE",
  "details": "Technical details if available"
}
```

## Testing the Auth System

### Manual Testing

1. **Signup**:
   - Go to `/signup`
   - Enter test data
   - Verify success message
   - Check that organization was created (via Supabase dashboard)

2. **Login**:
   - Go to `/login`
   - Use the email/password from signup
   - Should redirect to `/dashboard`

3. **Error Cases**:
   - Try invalid email format
   - Try password without uppercase
   - Try empty fields
   - Use already-registered email

## Support

For issues:
1. Check `.env.local` has all three variables
2. Verify service role key (looks like `eyJ...` very long string)
3. Check Supabase SQL editor for migration errors
4. Review browser console for client-side errors
5. Check server logs for server-side errors

