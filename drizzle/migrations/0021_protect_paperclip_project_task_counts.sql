REVOKE ALL ON TABLE public.paperclip_project_task_counts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.paperclip_project_task_counts TO authenticated;
GRANT ALL ON TABLE public.paperclip_project_task_counts TO service_role;
ALTER TABLE public.paperclip_project_task_counts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read Paperclip project task counts" ON public.paperclip_project_task_counts;
CREATE POLICY "Admins read Paperclip project task counts"
ON public.paperclip_project_task_counts FOR SELECT TO authenticated
USING (public.is_admin(auth.uid()));

-- Regression checks exercise the real table under each application role.
DO $tests$
DECLARE
  expected_count bigint;
  actual_count bigint;
  admin_id uuid;
  non_admin_id uuid;
BEGIN
  SELECT count(*) INTO expected_count FROM public.paperclip_project_task_counts;
  SELECT user_id INTO admin_id FROM public.admin_users LIMIT 1;
  LOOP
    non_admin_id := gen_random_uuid();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = non_admin_id);
  END LOOP;

  EXECUTE 'SET LOCAL ROLE anon';
  BEGIN
    PERFORM 1 FROM public.paperclip_project_task_counts LIMIT 1;
    RAISE EXCEPTION 'Anonymous reads must be denied';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  EXECUTE 'RESET ROLE';

  PERFORM set_config('request.jwt.claim.sub', non_admin_id::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO actual_count FROM public.paperclip_project_task_counts;
  IF actual_count <> 0 THEN
    RAISE EXCEPTION 'Non-admin users must not read task counts';
  END IF;
  IF has_table_privilege(current_user, 'public.paperclip_project_task_counts', 'INSERT')
    OR has_table_privilege(current_user, 'public.paperclip_project_task_counts', 'UPDATE')
    OR has_table_privilege(current_user, 'public.paperclip_project_task_counts', 'DELETE') THEN
    RAISE EXCEPTION 'Browser users must not change synced task counts';
  END IF;
  EXECUTE 'RESET ROLE';

  IF admin_id IS NOT NULL THEN
    PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    SELECT count(*) INTO actual_count FROM public.paperclip_project_task_counts;
    IF actual_count <> expected_count THEN
      RAISE EXCEPTION 'Administrators must retain read access to all task counts';
    END IF;
    EXECUTE 'RESET ROLE';
  END IF;

  EXECUTE 'SET LOCAL ROLE service_role';
  SELECT count(*) INTO actual_count FROM public.paperclip_project_task_counts;
  IF actual_count <> expected_count THEN
    RAISE EXCEPTION 'Background sync must retain access to all task counts';
  END IF;
  IF NOT has_table_privilege(current_user, 'public.paperclip_project_task_counts', 'INSERT')
    OR NOT has_table_privilege(current_user, 'public.paperclip_project_task_counts', 'UPDATE')
    OR NOT has_table_privilege(current_user, 'public.paperclip_project_task_counts', 'DELETE') THEN
    RAISE EXCEPTION 'Background sync must retain write privileges';
  END IF;
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claim.sub', '', true);
END;
$tests$;