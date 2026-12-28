-- Fix RLS Policies to Allow Signup
-- These policies allow users to create organizations and their first user profile during signup

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "organizations_insert" ON organizations;
DROP POLICY IF EXISTS "users_insert" ON users;

-- Allow anyone authenticated to create an organization during signup
CREATE POLICY "organizations_insert_signup" ON organizations FOR INSERT
  WITH CHECK (true);

-- Allow the auth user to insert their own profile
-- This uses a service role bypass during signup, handled in the application
CREATE POLICY "users_insert_self" ON users FOR INSERT
  WITH CHECK (
    id = auth.uid()
    OR (
      -- Allow insert if this is the first user in the organization
      org_id IN (
        SELECT id FROM organizations 
        WHERE (SELECT COUNT(*) FROM users WHERE org_id = organizations.id) = 0
      )
    )
  );
