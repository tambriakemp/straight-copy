-- The Claude queue also starts when a card ALREADY in Ready for Claude is
-- then assigned to Claude.
--
-- trg_fire_queue_on_ready only watched `status`, and the function returned
-- early whenever the status had not changed. So a card parked in Ready as
-- unassigned and handed to Claude afterwards never woke the queue — it sat
-- there until the cron backstop, or something else, fired a run.
--
-- Only the opening guard changes. Everything after it — the claimed-task
-- check, queue_enabled, repo_url, blocked_by, every queue_fire_log entry and
-- the dispatch message — is the live definition, unchanged. CREATE OR REPLACE
-- keeps the function's owner and grants. trg_fire_ara_on_assigned and its
-- function are not touched.
--
-- Idempotent: this database takes migrations from two sources.

CREATE OR REPLACE FUNCTION public.on_task_ready_for_claude()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  proj public.client_projects%ROWTYPE; has_proj boolean; reject text; blocked boolean;
BEGIN
  IF NEW.status IS DISTINCT FROM 'ready_for_claude' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.assignee_kind IS NOT DISTINCT FROM 'claude'::public.project_task_assignee_kind THEN
      IF OLD.status IS NOT DISTINCT FROM NEW.status
         AND OLD.assignee_kind IS NOT DISTINCT FROM NEW.assignee_kind THEN
        RETURN NEW;
      END IF;
    ELSE
      -- Preserve existing not_queue_work logging only when a non-Claude card first moves into Ready.
      IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
        RETURN NEW;
      END IF;
    END IF;
  END IF;

  IF NEW.assignee_kind IS DISTINCT FROM 'claude'::public.project_task_assignee_kind THEN
    INSERT INTO public.queue_fire_log (client_project_id, task_id, outcome, detail)
    VALUES (NEW.client_project_id, NEW.id, 'not_queue_work',
      'assignee_kind is ' || coalesce(NEW.assignee_kind::text,'null') || ', not claude');
    RETURN NEW;
  END IF;

  IF NEW.claimed_by IS NOT NULL THEN
    INSERT INTO public.queue_fire_log (client_project_id, task_id, outcome, detail)
    VALUES (NEW.client_project_id, NEW.id, 'not_queue_work', 'already claimed by ' || NEW.claimed_by);
    RETURN NEW;
  END IF;

  SELECT * INTO proj FROM public.client_projects WHERE id = NEW.client_project_id;
  has_proj := FOUND;

  reject := CASE
    WHEN NOT has_proj THEN 'project not found'
    WHEN NOT proj.queue_enabled THEN 'queue_enabled is false'
    WHEN proj.repo_url IS NULL OR btrim(proj.repo_url) = '' THEN 'project has no repo_url'
    ELSE NULL END;

  IF reject IS NOT NULL THEN
    INSERT INTO public.queue_fire_log (client_project_id, task_id, outcome, detail)
    VALUES (NEW.client_project_id, NEW.id, 'not_queue_work', reject);
    RETURN NEW;
  END IF;

  SELECT EXISTS (SELECT 1 FROM public.project_tasks b
    WHERE b.id = ANY (NEW.blocked_by) AND b.status <> 'complete') INTO blocked;

  IF blocked THEN
    INSERT INTO public.queue_fire_log (client_project_id, task_id, outcome, detail)
    VALUES (NEW.client_project_id, NEW.id, 'not_queue_work', 'blocked_by contains unfinished tasks');
    RETURN NEW;
  END IF;

  PERFORM public.fire_queue_routine(NEW.client_project_id, NEW.id,
    'Task "' || coalesce(NEW.name,'(unnamed)') || '" is ready for Claude on '
      || coalesce(proj.name,'a project') || '. '
      || 'Work the ready_for_claude queue as usual; this text is only the wake-up reason.');
  RETURN NEW;
END; $function$;

DROP TRIGGER IF EXISTS trg_fire_queue_on_ready ON public.project_tasks;
CREATE TRIGGER trg_fire_queue_on_ready
  AFTER INSERT OR UPDATE OF status, assignee_kind ON public.project_tasks
  FOR EACH ROW EXECUTE FUNCTION public.on_task_ready_for_claude();
