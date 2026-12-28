-- Calendar events — the table the Meetings page reads.
--
-- This is the piece the Meetings page has been waiting on. A connected
-- calendar on its own shows nothing: something has to read the provider
-- and write the events down, and this is where they land.
--
-- ONE table, not two. The mock's attendee stack needs a name, an email
-- and a response per person and nothing else — no joins, no per-attendee
-- history, nothing anybody queries across meetings. A second table for
-- that is a join on every render to hold three fields, so attendees are
-- jsonb. If attendee-level work ever arrives (who attends most, who
-- never replies) it gets its own table then, with a reason.
--
-- Deliberately NOT called `meetings`. These are calendar events: some are
-- flights, some are blocked focus time, some are Christmas Day. A meeting
-- is a thing with a transcript and a summary, and when recording lands it
-- gets its own table that points at one of these rows. Naming this one
-- `meetings` now would make that table have to be called something worse.
--
-- Idempotent throughout: this database takes migrations from this repo
-- AND from Lovable's agent, so anything here may already have run.

-- Which Zoho data centre the connection lives in. The browser has always
-- known this (it builds the consent URL with it) and kept it in
-- localStorage; the sync runs server-side and cannot see that, and an
-- event fetch against the wrong data centre returns an authentication
-- error that reads like a bad token.
alter table public.oauth_connections
  add column if not exists region text;

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null references public.oauth_connections (provider) on delete cascade,
  -- The provider's own id for the event. Paired with provider below as
  -- the natural key, which is what makes the sync an upsert: re-syncing
  -- a window updates what moved instead of duplicating the lot.
  external_id text not null,
  calendar_id text,
  title text,
  description text,
  location text,
  -- Where "Join" goes. Pulled out of the provider's own online-meeting
  -- field where it has one, and otherwise found in the location or the
  -- body, because half of Bree's calls are Zoom links pasted into a
  -- plain event by the client.
  join_url text,
  starts_at timestamptz,
  ends_at timestamptz,
  all_day boolean not null default false,
  organizer_name text,
  organizer_email text,
  -- [{ name, email, status }]
  attendees jsonb not null default '[]'::jsonb,
  -- The provider's status: confirmed | tentative | cancelled.
  status text,
  -- Set by hand or by a later matcher. Null is the normal state and the
  -- page does not depend on it — an unlinked meeting still shows.
  client_id uuid references public.clients (id) on delete set null,
  client_project_id uuid references public.client_projects (id) on delete set null,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, external_id)
);

-- Every read this page makes is a time window, in both directions from
-- today. One index on the start covers the day, the week, the month and
-- the recent list.
create index if not exists calendar_events_starts_at_idx
  on public.calendar_events (starts_at desc);

create index if not exists calendar_events_client_idx
  on public.calendar_events (client_id) where client_id is not null;

alter table public.calendar_events enable row level security;

-- The admin reads them. Writes are the sync's job and the sync is the
-- service role, so there is no admin write policy: an event this app
-- invented would be a line on the schedule with nothing behind it in the
-- calendar it claims to come from.
drop policy if exists "admin read calendar_events" on public.calendar_events;
create policy "admin read calendar_events" on public.calendar_events for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "service role calendar_events" on public.calendar_events;
create policy "service role calendar_events" on public.calendar_events for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
