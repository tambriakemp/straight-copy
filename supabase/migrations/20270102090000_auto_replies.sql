-- Auto-replies: a keyword in a comment or a DM gets an answer, on Instagram,
-- Facebook, Threads, YouTube and TikTok.
--
-- Everything hangs off ar_businesses, so replies, people and history never
-- cross from one business to another. Each has one ar_accounts row per
-- platform, there from the start and filled in when it is connected.
--
-- Idempotent: this database takes migrations from two sources.

create table if not exists public.ar_businesses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.ar_accounts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ar_businesses (id) on delete cascade,
  platform text not null check (platform in ('instagram', 'facebook', 'threads', 'youtube', 'tiktok')),
  -- Off by default: connecting an account must not start answering people on
  -- its own.
  enabled boolean not null default false,
  external_id text,
  username text,
  token_expires_at timestamptz,
  -- Comments are read on a timer. Ones from before poll_from, when the account
  -- was switched on, are left alone.
  poll_from timestamptz,
  last_polled_at timestamptz,
  last_event_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (business_id, platform),
  unique (platform, external_id)
);

-- Service role only, same split as oauth_tokens: an admin session can hand a
-- token over and can never read one back.
create table if not exists public.ar_tokens (
  account_id uuid primary key references public.ar_accounts (id) on delete cascade,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  refreshed_at timestamptz not null default now()
);

create table if not exists public.ar_flows (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ar_businesses (id) on delete cascade,
  name text not null,
  enabled boolean not null default false,
  platforms text[] not null default '{}',
  on_comment boolean not null default true,
  on_dm boolean not null default true,
  any_comment boolean not null default false,
  keywords text[] not null default '{}',
  public_replies text[] not null default '{}',
  -- The whole answer on platforms that have no DMs.
  comment_replies text[] not null default '{}',
  steps jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ar_flows_business on public.ar_flows (business_id);

create table if not exists public.ar_people (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ar_businesses (id) on delete cascade,
  account_id uuid not null references public.ar_accounts (id) on delete cascade,
  -- Where DMs go, and the id their comments carry. Facebook uses two.
  scoped_id text not null,
  commenter_id text,
  username text,
  email text,
  opted_out boolean not null default false,
  flow_id uuid references public.ar_flows (id) on delete set null,
  position jsonb,
  version int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, scoped_id)
);

create index if not exists idx_ar_people_commenter on public.ar_people (account_id, commenter_id);

-- event_key is what stops a comment seen twice getting two answers.
create table if not exists public.ar_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ar_businesses (id) on delete cascade,
  account_id uuid not null references public.ar_accounts (id) on delete cascade,
  event_key text not null unique,
  kind text not null check (kind in ('comment', 'dm')),
  commenter_id text,
  username text,
  text text,
  flow_id uuid references public.ar_flows (id) on delete set null,
  outcome text,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists idx_ar_events_business on public.ar_events (business_id, created_at desc);
create index if not exists idx_ar_events_commenter on public.ar_events (account_id, commenter_id, flow_id);

alter table public.ar_businesses enable row level security;
alter table public.ar_accounts enable row level security;
alter table public.ar_tokens enable row level security;
alter table public.ar_flows enable row level security;
alter table public.ar_people enable row level security;
alter table public.ar_events enable row level security;

drop policy if exists "service role ar_tokens" on public.ar_tokens;
create policy "service role ar_tokens" on public.ar_tokens for all
  using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "admin read ar_businesses" on public.ar_businesses;
create policy "admin read ar_businesses" on public.ar_businesses for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));
drop policy if exists "admin read ar_accounts" on public.ar_accounts;
create policy "admin read ar_accounts" on public.ar_accounts for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));
drop policy if exists "admin update ar_accounts" on public.ar_accounts;
create policy "admin update ar_accounts" on public.ar_accounts for update
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "admin all ar_flows" on public.ar_flows;
create policy "admin all ar_flows" on public.ar_flows for all
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "admin read ar_people" on public.ar_people;
create policy "admin read ar_people" on public.ar_people for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));
-- So somebody who asks to be removed can be.
drop policy if exists "admin delete ar_people" on public.ar_people;
create policy "admin delete ar_people" on public.ar_people for delete
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "admin read ar_events" on public.ar_events;
create policy "admin read ar_events" on public.ar_events for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

insert into public.ar_businesses (slug, name, sort) values
  ('bree-kemp', 'Bree Kemp', 1),
  ('yolkfolio', 'YolkFolio', 2),
  ('vibe-code-to-cashflow', 'Vibe Code to CashFlow', 3)
on conflict (slug) do nothing;

insert into public.ar_accounts (business_id, platform)
select b.id, p from public.ar_businesses b
cross join unnest(array['instagram', 'facebook', 'threads', 'youtube', 'tiktok']) as p
on conflict (business_id, platform) do nothing;

-- The timer. Same Vault secret as the other fire_* dispatchers, so there is
-- nothing new to set up. To stop it: SELECT cron.unschedule('replies-poll');
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE OR REPLACE FUNCTION public.fire_replies_poll()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  secret text;
BEGIN
  -- Nothing switched on, nothing to look at.
  IF NOT EXISTS (
    SELECT 1 FROM public.ar_accounts
    WHERE enabled AND external_id IS NOT NULL
  ) THEN
    RETURN;
  END IF;

  SELECT decrypted_secret INTO secret
  FROM vault.decrypted_secrets WHERE name = 'agent_dispatch_secret' LIMIT 1;
  IF secret IS NULL THEN
    RAISE NOTICE 'fire_replies_poll skipped: vault secret agent_dispatch_secret is not set';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := 'https://zjxvcgcuukgqawczanud.supabase.co/functions/v1/replies-poll',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-agent-secret', secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'fire_replies_poll failed: %', sqlerrm;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.fire_replies_poll() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  PERFORM cron.unschedule('replies-poll');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

SELECT cron.schedule('replies-poll', '*/5 * * * *', $$SELECT public.fire_replies_poll();$$);
