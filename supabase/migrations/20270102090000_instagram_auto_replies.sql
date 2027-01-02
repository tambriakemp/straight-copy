-- Instagram auto-replies: a keyword in a comment or a DM gets an answer.
--
-- Everything hangs off ig_businesses, one row per Instagram account, so
-- flows, people and history never cross from one business to another.
--
-- Idempotent: this database takes migrations from two sources.

create table if not exists public.ig_businesses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort int not null default 0,
  -- The master switch. Off by default: connecting an account must not start
  -- sending messages on its own.
  enabled boolean not null default false,
  ig_user_id text unique,
  username text,
  token_expires_at timestamptz,
  last_event_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

-- Service role only, same split as oauth_tokens: an admin session can hand a
-- token over and can never read one back.
create table if not exists public.ig_tokens (
  business_id uuid primary key references public.ig_businesses (id) on delete cascade,
  access_token text not null,
  refreshed_at timestamptz not null default now()
);

create table if not exists public.ig_flows (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ig_businesses (id) on delete cascade,
  name text not null,
  enabled boolean not null default false,
  on_comment boolean not null default true,
  on_dm boolean not null default true,
  any_comment boolean not null default false,
  keywords text[] not null default '{}',
  public_replies text[] not null default '{}',
  steps jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ig_flows_business on public.ig_flows (business_id);

create table if not exists public.ig_people (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ig_businesses (id) on delete cascade,
  scoped_id text not null,
  username text,
  email text,
  opted_out boolean not null default false,
  flow_id uuid references public.ig_flows (id) on delete set null,
  position jsonb,
  version int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, scoped_id)
);

-- event_key is what stops a redelivered comment getting a second DM.
create table if not exists public.ig_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ig_businesses (id) on delete cascade,
  event_key text not null unique,
  kind text not null check (kind in ('comment', 'dm')),
  scoped_id text,
  username text,
  text text,
  flow_id uuid references public.ig_flows (id) on delete set null,
  outcome text,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists idx_ig_events_business on public.ig_events (business_id, created_at desc);

alter table public.ig_businesses enable row level security;
alter table public.ig_tokens enable row level security;
alter table public.ig_flows enable row level security;
alter table public.ig_people enable row level security;
alter table public.ig_events enable row level security;

drop policy if exists "service role ig_tokens" on public.ig_tokens;
create policy "service role ig_tokens" on public.ig_tokens for all
  using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "admin read ig_businesses" on public.ig_businesses;
create policy "admin read ig_businesses" on public.ig_businesses for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));
drop policy if exists "admin update ig_businesses" on public.ig_businesses;
create policy "admin update ig_businesses" on public.ig_businesses for update
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "admin all ig_flows" on public.ig_flows;
create policy "admin all ig_flows" on public.ig_flows for all
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "admin read ig_people" on public.ig_people;
create policy "admin read ig_people" on public.ig_people for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));
-- So somebody who asks to be removed can be.
drop policy if exists "admin delete ig_people" on public.ig_people;
create policy "admin delete ig_people" on public.ig_people for delete
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "admin read ig_events" on public.ig_events;
create policy "admin read ig_events" on public.ig_events for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

insert into public.ig_businesses (slug, name, sort) values
  ('bree-kemp', 'Bree Kemp', 1),
  ('yolkfolio', 'YolkFolio', 2),
  ('vibe-code-to-cashflow', 'Vibe Code to CashFlow', 3)
on conflict (slug) do nothing;
