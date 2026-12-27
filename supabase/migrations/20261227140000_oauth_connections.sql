-- OAuth connections — Zoho Calendar, Outlook Calendar, and whatever comes
-- next on the same plumbing.
--
-- Named for the mechanism rather than the feature on purpose. Bree asked
-- for calendars first and OneDrive second, and OneDrive is the SAME
-- provider as Outlook: one Microsoft app registration, a different scope.
-- Calling these calendar_* would have meant a second migration to rename
-- them a day later, and every migration here is one she applies by hand.
--
-- TWO tables on purpose, split along a security line rather than a
-- modelling one.
--
--   oauth_connections  metadata. Which provider, whose account, is it
--                         working, when did it last sync, what went wrong.
--                         The admin reads AND writes this: she starts a
--                         connection and she disconnects one.
--
--   oauth_tokens       the access and refresh tokens. SERVICE ROLE
--                         ONLY — the browser cannot read these at all.
--
-- app_secrets would have been the obvious home for the tokens, and it is
-- the wrong one: that table is deliberately admin-readable so Bree can
-- paste and rotate keys from the dashboard. A refresh token is not a key
-- she pastes, it is a long-lived credential to her calendar and mailbox
-- that the app obtained on her behalf, and a compromised admin session
-- should not be able to read it back out. Same reasoning the briefs
-- migration gives for keeping briefs write-only from the browser.
--
-- Idempotent throughout: this database takes migrations from this repo
-- AND from Lovable's agent, so anything here may already have run.

create table if not exists public.oauth_connections (
  id uuid primary key default gen_random_uuid(),
  -- 'zoho_calendar' | 'microsoft_calendar'. Text rather than an enum:
  -- adding Google later should not need a migration to alter a type.
  --
  -- `unique` inline, not a separate unique index. oauth_tokens has a
  -- foreign key onto this column, and Postgres documents a reference as
  -- needing a unique CONSTRAINT; a bare unique index is a gamble that
  -- would show up as a failure halfway through the migration, leaving
  -- oauth_connections created and oauth_tokens not.
  provider text not null unique,
  -- Which account the tokens belong to, as the provider reports it.
  -- Null until the callback comes back and tells us.
  account_email text,
  account_label text,
  -- 'disconnected' | 'pending' | 'connected' | 'error'
  status text not null default 'disconnected',
  scopes text[] not null default '{}',
  -- The one-time value tying a consent redirect to this row, so a
  -- callback arriving with someone else's state is rejected.
  oauth_state text,
  oauth_state_expires_at timestamptz,
  connected_at timestamptz,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per provider, from the inline `unique` above. Connecting a
-- second Outlook account is a feature nobody has asked for, and that
-- constraint is what makes "connect" an upsert rather than a source of
-- duplicate half-finished rows.

create table if not exists public.oauth_tokens (
  provider text primary key references public.oauth_connections (provider)
    on delete cascade,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.oauth_connections enable row level security;
alter table public.oauth_tokens enable row level security;

-- Metadata: the admin reads and writes it.
drop policy if exists "admin read oauth_connections" on public.oauth_connections;
create policy "admin read oauth_connections" on public.oauth_connections for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "admin write oauth_connections" on public.oauth_connections;
create policy "admin write oauth_connections" on public.oauth_connections for all
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

-- Tokens: nobody but the service role. No admin policy at all, which with
-- RLS on means every browser select returns zero rows rather than being
-- refused — so a mistake here is a connection that looks broken, not one
-- that quietly leaks.
drop policy if exists "service role oauth_tokens" on public.oauth_tokens;
create policy "service role oauth_tokens" on public.oauth_tokens for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- Seed the two calendar providers so the Connections tab has rows to
-- render before anything is connected. microsoft_onedrive is NOT seeded
-- here: it lands with the Graphify job that needs it, and a row for a
-- feature that does not exist yet is a connection Bree can start and
-- nothing will finish.
insert into public.oauth_connections (provider, account_label, status)
values
  ('zoho_calendar', 'Zoho Calendar', 'disconnected'),
  ('microsoft_calendar', 'Outlook Calendar', 'disconnected')
on conflict (provider) do nothing;
