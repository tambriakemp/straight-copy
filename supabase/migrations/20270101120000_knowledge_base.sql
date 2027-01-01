-- The knowledge base — OneDrive indexed, never written to.
--
-- That rule is the whole design. A wiki was deleted from this repo in
-- December because nobody wrote to it: it was a second place to put
-- things, so keeping it current was a separate chore nobody did. Here
-- there is nothing to keep in step. Bree writes in the folder she already
-- writes in and this reads, which is why it has a chance of staying true.
--
-- So kb_documents is a MIRROR, like calendar_events: the indexer owns
-- every column, rewrites it on every pass, and removes rows for files
-- that have left the drive. Nothing of hers is kept here, and there is no
-- admin write policy — a row this app invented would be a document that
-- no drive has.
--
-- The shape of the drive decides how this is built. 95 GB in the folder,
-- of which 92.6 is 05 Clients and 67 is Past alone — but the DOCUMENTS
-- weigh about 18 MB. So content is pulled for the text formats and every
-- other file is indexed by its metadata alone: you can find the video in
-- the map, you just cannot search inside it.
--
-- Idempotent throughout: this database takes migrations from this repo
-- AND from Lovable's agent, so anything here may already have run.

create table if not exists public.kb_documents (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'microsoft_onedrive',
  -- Graph's own id for the item. Paired with provider as the natural
  -- key, which is what makes the indexer an upsert: a re-index updates
  -- what moved rather than duplicating the drive.
  item_id text not null,
  drive_id text,
  -- The path as a person would say it: /03 Brand/Brand Guide and Voice.
  -- Relative to the indexed root, so moving the root does not rewrite
  -- every row.
  path text not null,
  parent_path text,
  name text not null,
  ext text,
  mime text,
  size_bytes bigint,
  is_folder boolean not null default false,
  -- Straight back out to the real file. Every row on the page links here,
  -- because OneDrive is the source of truth and this page is a finding
  -- aid, not a reader.
  web_url text,
  modified_at timestamptz,
  -- Extracted text, null for anything that is not words. Capped by the
  -- indexer — a 4 MB transcript helps nobody in a search result.
  content text,
  -- Why a file has no content, when it has none: 'binary', 'too_large',
  -- 'unsupported', 'download_failed'. Without this an unsearchable file
  -- looks identical to an empty one.
  skip_reason text,
  indexed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, item_id)
);

create index if not exists kb_documents_path_idx on public.kb_documents (path);
create index if not exists kb_documents_parent_idx on public.kb_documents (parent_path);
create index if not exists kb_documents_modified_idx on public.kb_documents (modified_at desc);

-- Full text search over name and content. A generated column rather than
-- a trigger: one less thing that can be out of step with the row it
-- describes.
alter table public.kb_documents
  add column if not exists search tsvector
  generated always as (
    to_tsvector('english', coalesce(name, '') || ' ' || coalesce(path, '') || ' ' || coalesce(content, ''))
  ) stored;

create index if not exists kb_documents_search_idx on public.kb_documents using gin (search);

-- What refers to what. Written by the indexer, never by hand.
--
-- A separate table rather than an array on the document, because the map
-- reads edges and the library reads documents, and joining a 400-row
-- table to itself on an array is how a simple page gets slow.
create table if not exists public.kb_links (
  source_id uuid not null references public.kb_documents (id) on delete cascade,
  target_id uuid not null references public.kb_documents (id) on delete cascade,
  -- 'contains' (a folder holds it) | 'mentions' (the text names it)
  kind text not null default 'mentions',
  weight integer not null default 1,
  created_at timestamptz not null default now(),
  primary key (source_id, target_id, kind)
);

create index if not exists kb_links_target_idx on public.kb_links (target_id);

alter table public.kb_documents enable row level security;
alter table public.kb_links enable row level security;

drop policy if exists "admin read kb_documents" on public.kb_documents;
create policy "admin read kb_documents" on public.kb_documents for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "service role kb_documents" on public.kb_documents;
create policy "service role kb_documents" on public.kb_documents for all
  using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

drop policy if exists "admin read kb_links" on public.kb_links;
create policy "admin read kb_links" on public.kb_links for select
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

drop policy if exists "service role kb_links" on public.kb_links;
create policy "service role kb_links" on public.kb_links for all
  using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- The connection row, on the same plumbing as the calendars. Seeded only
-- now, with the thing that needs it — a row for a feature that does not
-- exist is a connection Bree can start and nothing will finish.
insert into public.oauth_connections (provider, account_label, status)
values ('microsoft_onedrive', 'OneDrive', 'disconnected')
on conflict (provider) do nothing;
