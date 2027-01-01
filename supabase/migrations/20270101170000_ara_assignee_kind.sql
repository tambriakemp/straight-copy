-- Ara as a task assignee.
--
-- On its own, deliberately: Postgres will not let a new enum value be USED in
-- the transaction that added it, so nothing that depends on 'ara' may share
-- this file. The trigger in the next migration compares assignee_kind::text
-- for the same reason — it never has to name the enum value at all.
ALTER TYPE public.project_task_assignee_kind ADD VALUE IF NOT EXISTS 'ara';
