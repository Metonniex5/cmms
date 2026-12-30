-- ROOT CAUSE FIX
-- Every policy on every table looked up the caller's org with
--   (SELECT org_id FROM users WHERE id = auth.uid())
-- and the policy on `users` did the same thing on `users` itself.
-- PostgreSQL evaluates those subqueries under the RLS of `users`, so it hits
--   "infinite recursion detected in policy for relation users"
-- which broke the profile fetch (leaving user.org_id undefined) and every
-- read/write on inventory, assets and work_orders.
--
-- Fix: read org_id / role through SECURITY DEFINER helpers that are evaluated
-- as the function owner, so they do not re-enter RLS. Then rewrite every
-- policy in terms of those helpers.

-- 1. Helper functions -------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_org_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT org_id FROM public.users WHERE id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE id = auth.uid()
$$;

REVOKE ALL ON FUNCTION public.current_org_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_org_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;

-- 2. Drop every existing policy on the app tables ---------------------------

DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'organizations', 'users', 'assets', 'inventory', 'work_orders',
        'work_order_items', 'maintenance_history', 'asset_logs'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

-- 3. organizations ----------------------------------------------------------

CREATE POLICY organizations_select_own ON organizations
  FOR SELECT TO authenticated
  USING (id = public.current_org_id());

CREATE POLICY organizations_update_own ON organizations
  FOR UPDATE TO authenticated
  USING (id = public.current_org_id() AND public.current_user_role() = 'admin')
  WITH CHECK (id = public.current_org_id());

-- 4. users ------------------------------------------------------------------

CREATE POLICY users_select_org ON users
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR org_id = public.current_org_id());

CREATE POLICY users_insert_admin ON users
  FOR INSERT TO authenticated
  WITH CHECK (org_id = public.current_org_id() AND public.current_user_role() = 'admin');

CREATE POLICY users_update_self_or_admin ON users
  FOR UPDATE TO authenticated
  USING (
    id = auth.uid()
    OR (org_id = public.current_org_id() AND public.current_user_role() = 'admin')
  );

CREATE POLICY users_delete_admin ON users
  FOR DELETE TO authenticated
  USING (org_id = public.current_org_id() AND public.current_user_role() = 'admin');

-- 5. assets -----------------------------------------------------------------

CREATE POLICY assets_select_org ON assets
  FOR SELECT TO authenticated
  USING (org_id = public.current_org_id());

CREATE POLICY assets_insert_org ON assets
  FOR INSERT TO authenticated
  WITH CHECK (
    org_id = public.current_org_id()
    AND public.current_user_role() IN ('admin', 'supervisor')
  );

CREATE POLICY assets_update_org ON assets
  FOR UPDATE TO authenticated
  USING (
    org_id = public.current_org_id()
    AND public.current_user_role() IN ('admin', 'supervisor')
  );

CREATE POLICY assets_delete_org ON assets
  FOR DELETE TO authenticated
  USING (org_id = public.current_org_id() AND public.current_user_role() = 'admin');

-- 6. inventory --------------------------------------------------------------

CREATE POLICY inventory_select_org ON inventory
  FOR SELECT TO authenticated
  USING (org_id = public.current_org_id());

CREATE POLICY inventory_insert_org ON inventory
  FOR INSERT TO authenticated
  WITH CHECK (
    org_id = public.current_org_id()
    AND public.current_user_role() IN ('admin', 'supervisor')
  );

CREATE POLICY inventory_update_org ON inventory
  FOR UPDATE TO authenticated
  USING (
    org_id = public.current_org_id()
    AND public.current_user_role() IN ('admin', 'supervisor')
  );

CREATE POLICY inventory_delete_org ON inventory
  FOR DELETE TO authenticated
  USING (org_id = public.current_org_id() AND public.current_user_role() = 'admin');

-- 7. work_orders ------------------------------------------------------------

CREATE POLICY work_orders_select_org ON work_orders
  FOR SELECT TO authenticated
  USING (org_id = public.current_org_id());

CREATE POLICY work_orders_insert_org ON work_orders
  FOR INSERT TO authenticated
  WITH CHECK (
    org_id = public.current_org_id()
    AND public.current_user_role() IN ('admin', 'supervisor')
  );

CREATE POLICY work_orders_update_org ON work_orders
  FOR UPDATE TO authenticated
  USING (
    org_id = public.current_org_id()
    AND (
      public.current_user_role() IN ('admin', 'supervisor')
      OR assigned_to = auth.uid()
    )
  );

CREATE POLICY work_orders_delete_org ON work_orders
  FOR DELETE TO authenticated
  USING (org_id = public.current_org_id() AND public.current_user_role() = 'admin');

-- 8. work_order_items -------------------------------------------------------

CREATE POLICY work_order_items_select_org ON work_order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM work_orders w
      WHERE w.id = work_order_items.work_order_id
        AND w.org_id = public.current_org_id()
    )
  );

CREATE POLICY work_order_items_insert_org ON work_order_items
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM work_orders w
      WHERE w.id = work_order_items.work_order_id
        AND w.org_id = public.current_org_id()
    )
  );

CREATE POLICY work_order_items_update_org ON work_order_items
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM work_orders w
      WHERE w.id = work_order_items.work_order_id
        AND w.org_id = public.current_org_id()
    )
  );

CREATE POLICY work_order_items_delete_org ON work_order_items
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM work_orders w
      WHERE w.id = work_order_items.work_order_id
        AND w.org_id = public.current_org_id()
    )
  );

-- 9. maintenance_history ----------------------------------------------------

CREATE POLICY maintenance_history_select_org ON maintenance_history
  FOR SELECT TO authenticated
  USING (org_id = public.current_org_id());

CREATE POLICY maintenance_history_insert_org ON maintenance_history
  FOR INSERT TO authenticated
  WITH CHECK (
    org_id = public.current_org_id()
    AND public.current_user_role() IN ('admin', 'supervisor')
  );

-- 10. asset_logs ------------------------------------------------------------

CREATE POLICY asset_logs_select_org ON asset_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM assets a
      WHERE a.id = asset_logs.asset_id
        AND a.org_id = public.current_org_id()
    )
  );

CREATE POLICY asset_logs_insert_org ON asset_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM assets a
      WHERE a.id = asset_logs.asset_id
        AND a.org_id = public.current_org_id()
    )
  );

-- 11. Verify ----------------------------------------------------------------
-- SELECT tablename, policyname FROM pg_policies
--   WHERE schemaname = 'public' ORDER BY tablename, policyname;
