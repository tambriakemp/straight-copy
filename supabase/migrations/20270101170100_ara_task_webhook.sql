-- Waking Ara when a task is hers.
--
-- Separate from the Claude queue on purpose. on_task_ready_for_claude and
-- fire_queue_routine are untouched: they still fire only for
-- assignee_kind = 'claude', and still log `not_queue_work` for anything else.
--
-- Also separate from the OLDER Ara webhook. app_secrets.ara_webhook_url and
-- app_secrets.ara_webhook_key (Settings -> Keys) belong to the agent-stuck
-- webhook and are not read, written or renamed here. This one lives in Vault
-- under the names ara_webhook_url / ara_webhook_token, so no browser can read
-- the token back.
--
-- Idempotent throughout: this database takes migrations from two sources.

-- ------------------------------------------------------------ the POST

CREATE OR REPLACE FUNCTION public.fire_ara_webhook(
  p_client_project_id uuid,
  p_task_id uuid,
  p_name text,
  p_status text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  hook_url   text;
  hook_token text;
BEGIN
  SELECT decrypted_secret INTO hook_url
    FROM vault.decrypted_secrets WHERE name = 'ara_webhook_url' LIMIT 1;
  SELECT decrypted_secret INTO hook_token
    FROM vault.decrypted_secrets WHERE name = 'ara_webhook_token' LIMIT 1;

  IF hook_url IS NULL OR hook_token IS NULL THEN
    -- Names only. A secret's value never reaches this table.
    INSERT INTO public.queue_fire_log (client_project_id, task_id, outcome, detail)
    VALUES (p_client_project_id, p_task_id, 'ara_no_secret',
      'vault secret not set: ' || concat_ws(', ',
        CASE WHEN hook_url   IS NULL THEN 'ara_webhook_url'   END,
        CASE WHEN hook_token IS NULL THEN 'ara_webhook_token' END));
    RETURN;
  END IF;

  BEGIN
    PERFORM net.http_post(
      url := hook_url,
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || hook_token),
      body := jsonb_build_object(
        'task_id',           p_task_id,
        'client_project_id', p_client_project_id,
        'name',              p_name,
        'status',            p_status));
    INSERT INTO public.queue_fire_log (client_project_id, task_id, outcome, detail)
    VALUES (p_client_project_id, p_task_id, 'ara_fired',
      coalesce(p_status, '') || ': ' || coalesce(p_name, '(unnamed)'));
  EXCEPTION WHEN OTHERS THEN
    -- Fire-and-forget. A failed POST must never roll back the task edit that
    -- caused it.
    INSERT INTO public.queue_fire_log (client_project_id, task_id, outcome, detail)
    VALUES (p_client_project_id, p_task_id, 'ara_error', sqlerrm);
  END;
END $$;

-- PUBLIC as well: functions are executable by everyone by default, so revoking
-- from anon and authenticated alone would change nothing.
REVOKE ALL ON FUNCTION public.fire_ara_webhook(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fire_ara_webhook(uuid, uuid, text, text) TO service_role;

-- ------------------------------------------------------------ the trigger

CREATE OR REPLACE FUNCTION public.on_task_assigned_to_ara()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- ::text everywhere, so this never names the enum value 'ara' itself.
  IF NEW.assignee_kind::text = 'ara'
     AND NEW.status::text IN ('ready_for_claude', 'in_progress')
     AND (TG_OP = 'INSERT'
          OR OLD.assignee_kind::text IS DISTINCT FROM 'ara'
          OR OLD.status::text NOT IN ('ready_for_claude', 'in_progress'))
  THEN
    -- Editing the description, or moving between ready and in progress while
    -- already Ara's, is not an arrival and does not fire. Leaving and coming
    -- back is, and does.
    PERFORM public.fire_ara_webhook(NEW.client_project_id, NEW.id, NEW.name, NEW.status::text);
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.on_task_assigned_to_ara() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_fire_ara_on_assigned ON public.project_tasks;
CREATE TRIGGER trg_fire_ara_on_assigned
  AFTER INSERT OR UPDATE OF status, assignee_kind ON public.project_tasks
  FOR EACH ROW EXECUTE FUNCTION public.on_task_assigned_to_ara();

-- ------------------------------------------------------------ the URL

-- The URL is not a secret, so it is seeded here. The token is, so it is not:
-- it is entered once in Settings -> Keys and goes straight into Vault.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'ara_webhook_url') THEN
    PERFORM vault.create_secret(
      'https://api2.cursor.sh/automations/webhook/6629f1ce-6d8e-5860-a25d-6c7858a2762b',
      'ara_webhook_url');
  END IF;
END $$;

-- ------------------------------------------------------------ settings

-- Write-only. There is no function that returns the token, and there must
-- never be one: the browser may learn THAT it is set, nothing more.
CREATE OR REPLACE FUNCTION public.set_ara_webhook_token(p_value text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sid uuid;
  v   text := btrim(coalesce(p_value, ''));
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;
  IF v = '' THEN
    RAISE EXCEPTION 'The token is empty' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO sid FROM vault.secrets WHERE name = 'ara_webhook_token' LIMIT 1;
  IF sid IS NULL THEN
    PERFORM vault.create_secret(v, 'ara_webhook_token');
  ELSE
    PERFORM vault.update_secret(sid, v);
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.ara_webhook_token_is_set()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;
  RETURN EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'ara_webhook_token');
END $$;

CREATE OR REPLACE FUNCTION public.ara_webhook_url_is_set()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;
  RETURN EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'ara_webhook_url');
END $$;

REVOKE ALL ON FUNCTION public.set_ara_webhook_token(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ara_webhook_token_is_set() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ara_webhook_url_is_set() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_ara_webhook_token(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ara_webhook_token_is_set() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ara_webhook_url_is_set() TO authenticated, service_role;
