-- Custom fields on tasks.
--
-- Bree asked for these with one condition that decides the whole shape:
-- a field is either on EVERY project or on ONE. Not per-task, which is a
-- property with extra steps, and not free-for-all, because a board where
-- anyone can invent a field is a board where the same thing is called
-- three names.
--
-- So `scope` is the point of this table. 'global' fields appear on every
-- task in the agency; 'project' fields appear only on tasks in their own
-- project. The partial unique indexes below are what stop a global and a
-- project field colliding on one key, which would make a value ambiguous.
--
-- Values go in their own table rather than a jsonb column on
-- project_tasks, and that is deliberate on this project specifically:
-- project_tasks is written through the `project-tasks` edge function,
-- which only Lovable can deploy. A new column there means the PATCH has
-- to learn about it, which means a deploy, which means the feature is
-- only half-landed when it merges. A table of its own is read and written
-- straight from the browser under its own policies.
--
-- Idempotent throughout: this database takes migrations from this repo
-- AND from Lovable's agent, so anything here may already have run.

create table if not exists public.task_field_defs (
  id uuid primary key default gen_random_uuid(),
  -- 'global' | 'project'
  scope text not null default 'project',
  -- Null for a global field. Required for a project one — enforced by the
  -- check below rather than by nullability, so the rule is visible.
  client_project_id uuid references public.client_projects (id) on delete cascade,
  -- Stable, machine-side. The label is what changes when Bree renames a
  -- field, and a value must not move when she does.
  key text not null,
  label text not null,
  -- 'text' | 'select' | 'number' | 'percent' | 'boolean' | 'date'
  kind text not null default 'text',
  -- For 'select': ["Build", "Review", "Live"]
  options jsonb not null default '[]'::jsonb,
  help text,
  order_index integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint task_field_defs_scope_ck check (
    (scope = 'global' and client_project_id is null)
    or (scope = 'project' and client_project_id is not null)
  )
);

-- One key per scope. Two partial indexes rather than one constraint,
-- because a null client_project_id does not collide with itself in a
-- plain unique index — so without the first of these, "Billable" could be
-- created globally twice and nothing would complain.
create unique index if not exists task_field_defs_global_key_idx
  on public.task_field_defs (key) where scope = 'global';
create unique index if not exists task_field_defs_project_key_idx
  on public.task_field_defs (client_project_id, key) where scope = 'project';

create table if not exists public.task_field_values (
  task_id uuid not null references public.project_tasks (id) on delete cascade,
  field_id uuid not null references public.task_field_defs (id) on delete cascade,
  -- jsonb so one column holds a string, a number, a date or a boolean
  -- without the table knowing which — the field def already says.
  value jsonb,
  updated_at timestamptz not null default now(),
  primary key (task_id, field_id)
);

create index if not exists task_field_values_field_idx
  on public.task_field_values (field_id);

alter table public.task_field_defs enable row level security;
alter table public.task_field_values enable row level security;

drop policy if exists "admin all task_field_defs" on public.task_field_defs;
create policy "admin all task_field_defs" on public.task_field_defs for all
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "admin all task_field_values" on public.task_field_values;
create policy "admin all task_field_values" on public.task_field_values for all
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

-- Agents run as the service role and bypass RLS, but table-access.ts is
-- the gate that decides what they may read. These are listed there as
-- read-only; the policies below are what the service role needs to see
-- them at all.
drop policy if exists "service role task_field_defs" on public.task_field_defs;
create policy "service role task_field_defs" on public.task_field_defs for all
  using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "service role task_field_values" on public.task_field_values;
create policy "service role task_field_values" on public.task_field_values for all
  using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- The two the mock shows on every task. Seeded rather than left to be
-- created by hand, because an empty Fields section on the first task Bree
-- opens reads as a broken feature rather than an empty one.
insert into public.task_field_defs (scope, key, label, kind, options, order_index)
values
  ('global', 'phase', 'Project phase', 'select',
   '["Discovery","Build","Review","Live"]'::jsonb, 10),
  ('global', 'progress', 'Progress', 'percent', '[]'::jsonb, 20)
on conflict do nothing;
