-- Meeting notes — the transcript, the summary, and what to do about it.
--
-- Separate from calendar_events on purpose, and the split is not tidiness.
-- calendar_events is a MIRROR: the sync owns every column, rewrites it on
-- every pass and deletes rows the provider stops returning. Anything of
-- Bree's kept in that table would be one cancelled invite away from gone.
-- This table is hers. The sync never writes to it and — see the matching
-- change in calendar-sync — never prunes an event that has a row here.
--
-- One row per meeting, keyed BY the event rather than with an id of its
-- own, because there is no such thing as two sets of notes for one
-- meeting and a surrogate key would let there be.
--
-- summary is jsonb rather than columns. Its shape is the Plaud-style one
-- Bree asked for — themed sections whose heading states the finding, each
-- with a framing line and labelled bullets, plus a bento of key points —
-- and that shape will move as we see real transcripts. A dozen columns
-- modelling a document is a migration every time the document changes.
--
-- Idempotent throughout: this database takes migrations from this repo
-- AND from Lovable's agent, so anything here may already have run.

create table if not exists public.meeting_notes (
  event_id uuid primary key
    references public.calendar_events (id) on delete cascade,

  -- What was said. Pasted, uploaded, or pulled from a recorder later.
  transcript text,
  -- 'paste' | 'upload' | 'plaud' | 'zoom'. Text, not an enum: a new
  -- source should not need a migration to alter a type.
  transcript_source text,
  transcript_added_at timestamptz,

  -- { headline, sections: [{ heading, framing, bullets: [{label, text}] }],
  --   key_points: [{ title, detail, tag }] }
  summary jsonb,
  summary_model text,
  summarised_at timestamptz,
  summary_error text,

  -- [{ id, text, owner, due, task_id }]. task_id is set once the item
  -- has been pushed to project_tasks, which is what stops the same
  -- action item landing on the board twice.
  action_items jsonb not null default '[]'::jsonb,

  -- Bree's own notes, which survive a re-summarise. The model's output
  -- is replaceable; this is not.
  notes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists meeting_notes_summarised_idx
  on public.meeting_notes (summarised_at desc) where summarised_at is not null;

alter table public.meeting_notes enable row level security;

-- The admin reads and writes these: she pastes the transcript, edits the
-- notes, ticks the action items off. The summariser runs as the service
-- role and is covered by the same policy set below.
drop policy if exists "admin all meeting_notes" on public.meeting_notes;
create policy "admin all meeting_notes" on public.meeting_notes for all
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "service role meeting_notes" on public.meeting_notes;
create policy "service role meeting_notes" on public.meeting_notes for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- Linking a meeting to a client is something Bree does by hand on the
-- meeting page, so the admin needs to be able to write those two columns
-- on an otherwise read-only mirror. Narrow on purpose: an update policy
-- rather than `for all`, so the browser still cannot invent a meeting
-- that no calendar has.
drop policy if exists "admin link calendar_events" on public.calendar_events;
create policy "admin link calendar_events" on public.calendar_events for update
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));
