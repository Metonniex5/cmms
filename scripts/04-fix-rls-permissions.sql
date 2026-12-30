-- Fix RLS policies to be more permissive for authenticated users
-- Allow authenticated users to perform operations on their organization's data

-- Drop existing policies
DROP POLICY IF EXISTS "inventory_insert" ON inventory;
DROP POLICY IF EXISTS "inventory_read" ON inventory;
DROP POLICY IF EXISTS "inventory_update" ON inventory;

-- Create more permissive policies
CREATE POLICY "inventory_read" ON inventory FOR SELECT
  USING (auth.uid() IS NOT NULL 
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "inventory_insert" ON inventory FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "inventory_update" ON inventory FOR UPDATE
  USING (auth.uid() IS NOT NULL
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

-- Similar fixes for assets
DROP POLICY IF EXISTS "assets_insert" ON assets;
DROP POLICY IF EXISTS "assets_read" ON assets;
DROP POLICY IF EXISTS "assets_update" ON assets;

CREATE POLICY "assets_read" ON assets FOR SELECT
  USING (auth.uid() IS NOT NULL 
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "assets_insert" ON assets FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "assets_update" ON assets FOR UPDATE
  USING (auth.uid() IS NOT NULL
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

-- Similar fixes for work_orders
DROP POLICY IF EXISTS "work_orders_insert" ON work_orders;
DROP POLICY IF EXISTS "work_orders_read" ON work_orders;
DROP POLICY IF EXISTS "work_orders_update" ON work_orders;

CREATE POLICY "work_orders_read" ON work_orders FOR SELECT
  USING (auth.uid() IS NOT NULL 
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "work_orders_insert" ON work_orders FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "work_orders_update" ON work_orders FOR UPDATE
  USING (auth.uid() IS NOT NULL
    AND org_id = (SELECT org_id FROM users WHERE id = auth.uid()));
