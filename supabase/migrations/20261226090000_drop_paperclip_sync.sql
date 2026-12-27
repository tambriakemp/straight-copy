-- The Paperclip sync layer is retired.
--
-- Nothing in the app reads any of this any more: the count overlay, the
-- pending-items feed and the two hourly sync functions are all gone, and
-- task counts now come from project_tasks alone. These are the last
-- remnants — two mirror tables and a link column.
--
-- WHY THE MIRROR HAD TO GO, not just "we changed tools": a project's
-- progress bar read from project_tasks until the project was linked AND
-- its mirrored row had at least one task, and from the mirror after that.
-- Two sources for one number, with a rule deciding which won, meant the
-- same project could legitimately show two different percentages on two
-- different pages. One table cannot disagree with itself.
--
-- No export, by Bree's decision on 26 December: she is starting the board
-- fresh and carrying over what she wants by hand. Nothing here is a loss
-- she has not already accepted — both tables are derived data, every row
-- synced from the external board and none of it authored in this CRM.
--
-- This does NOT touch project_tasks. The board's own tasks, epics,
-- comments, attachments and activity are untouched by this migration;
-- what goes is the mirror that used to sit beside them.
--
-- NOT dropped here: `paperclip_board_api_key` in app_secrets. The CRE-413
-- rebuild pipeline (create-rebuild-issue, sync-rebuild-status) still files
-- a '[Rebuild] …' issue for Camille when a prospect preview is rejected,
-- and still polls it. That is the one live tie left, and it goes when
-- those rebuilds have somewhere else to land — not before, or rejected
-- previews stop reaching anybody.
--
-- Idempotent: this database takes migrations from this repo and from
-- Lovable's agent, so assume it may already have been applied.

-- ---------- 1. stop the hourly syncs ----------
-- First, so nothing writes to the tables between here and the drop below.
-- cron.unschedule throws on a job that is not there, so each is guarded:
-- this has to be safe to run twice.
do $$
begin
  perform cron.unschedule('sync-paperclip-pending');
exception when others then
  raise notice 'sync-paperclip-pending was not scheduled';
end $$;

do $$
begin
  perform cron.unschedule('sync-paperclip-project-tasks');
exception when others then
  raise notice 'sync-paperclip-project-tasks was not scheduled';
end $$;

drop function if exists public.fire_sync_paperclip_pending();
drop function if exists public.fire_sync_paperclip_project_tasks();

-- NOT dropped: the `paperclip_pending_sync_secret` Vault entry. Despite
-- the name it holds the CLAUDE_WEBHOOK_SECRET value, and the CRE-413
-- rebuild triggers (fire_create_rebuild_issue, fire_sync_rebuild_status)
-- read the same entry. Dropping it would silently stop rejected prospect
-- previews from reaching Camille — the failure mode is a RAISE NOTICE
-- nobody reads, not an error.

-- ---------- 2. the mirror tables ----------
drop table if exists public.paperclip_pending_items;
drop table if exists public.paperclip_project_task_counts;

-- ---------- 3. the link column ----------
-- Dropped last, because the two tables above keyed off it. CASCADE is not
-- needed and is deliberately not used: if anything still depends on this
-- column, the migration should fail loudly rather than quietly removing
-- whatever that is.
alter table public.client_projects
  drop column if exists paperclip_project_id;
