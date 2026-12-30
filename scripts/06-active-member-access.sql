-- Deactivating a team member must revoke data access immediately.
-- Applied to the Supabase project on 2026-12-30 via the three migration blocks below.

-- 1. RLS helpers ignore inactive profiles, so every org-scoped policy returns nothing for them.
CREATE OR REPLACE FUNCTION public.current_org_id()
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT org_id FROM public.users WHERE id = auth.uid() AND status = 'active'
$function$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT role FROM public.users WHERE id = auth.uid() AND status = 'active'
$function$;

-- 2. RLS helpers only need to run for signed-in users (clears the Supabase
--    "public can execute SECURITY DEFINER function" advisor).
REVOKE EXECUTE ON FUNCTION public.current_org_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_org_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

-- 3. SECURITY DEFINER RPCs read the caller's role straight from public.users.
--    They now also require status = 'active', so a deactivated member with an
--    unexpired access token cannot use adjust_inventory_stock, complete_work_order,
--    use_part_on_work_order, convert_request_to_work_order, generate_due_pm_work_orders,
--    get_join_code, rotate_join_code, or update_my_profile.
DO $$
DECLARE
  r record;
  v_def text;
  v_new text;
BEGIN
  FOR r IN
    SELECT p.proname, pg_get_functiondef(p.oid) AS def
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND (
        pg_get_functiondef(p.oid) LIKE '%select org_id, role into v_org, v_role from public.users where id = v_uid;%'
        OR pg_get_functiondef(p.oid) LIKE '%select org_id, role into v_org, v_role from public.users where id = auth.uid();%'
        OR p.proname = 'update_my_profile'
      )
  LOOP
    v_def := r.def;
    v_new := replace(
      v_def,
      'select org_id, role into v_org, v_role from public.users where id = v_uid;',
      'select org_id, role into v_org, v_role from public.users where id = v_uid and status = ''active'';'
    );
    v_new := replace(
      v_new,
      'select org_id, role into v_org, v_role from public.users where id = auth.uid();',
      'select org_id, role into v_org, v_role from public.users where id = auth.uid() and status = ''active'';'
    );
    IF r.proname = 'update_my_profile' THEN
      v_new := replace(v_new, '   where id = v_uid;', '   where id = v_uid and status = ''active'';');
    END IF;
    IF v_new = v_def THEN
      RAISE EXCEPTION 'No active-status guard applied to %', r.proname;
    END IF;
    EXECUTE v_new;
  END LOOP;
END $$;
