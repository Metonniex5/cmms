-- 07 · Live sync: stream org-scoped tables to the dashboard over Supabase Realtime.
-- Applied to the project as migration `enable_realtime_org_tables`.
-- Replica identity full lets DELETE events carry org_id so the client can filter
-- by organization; existing RLS policies still gate what each subscriber receives.

do $$
declare
  t text;
  tables text[] := array[
    'work_orders',
    'work_requests',
    'pm_schedules',
    'assets',
    'inventory',
    'inventory_transactions',
    'maintenance_history',
    'work_order_tasks',
    'work_order_comments',
    'work_order_activity',
    'users'
  ];
begin
  foreach t in array tables loop
    execute format('alter table public.%I replica identity full', t);
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
