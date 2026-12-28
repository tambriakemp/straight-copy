create table if not exists public.payment_connections (
  provider text primary key,
  status text not null default 'disconnected',
  account_label text,
  live_mode boolean,
  connected_at timestamptz,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.payment_connections to authenticated;
grant all on public.payment_connections to service_role;
alter table public.payment_connections enable row level security;
drop policy if exists "admin read payment_connections" on public.payment_connections;
create policy "admin read payment_connections" on public.payment_connections for select to authenticated
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

create table if not exists public.payment_credentials (
  provider text primary key references public.payment_connections (provider) on delete cascade,
  secret text not null,
  updated_at timestamptz not null default now()
);
grant all on public.payment_credentials to service_role;
alter table public.payment_credentials enable row level security;
drop policy if exists "service role payment_credentials" on public.payment_credentials;
create policy "service role payment_credentials" on public.payment_credentials for all to service_role
  using (true) with check (true);

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  external_id text not null,
  processor_ref text,
  checkout_id text,
  amount_cents integer not null default 0,
  refunded_cents integer not null default 0,
  currency text not null default 'usd',
  status text not null default 'succeeded',
  live_mode boolean not null default true,
  paid_at timestamptz,
  customer_ref text,
  customer_email text,
  customer_name text,
  description text,
  client_id uuid references public.clients (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, external_id)
);
create index if not exists payment_transactions_client_id_idx on public.payment_transactions (client_id);
create index if not exists payment_transactions_paid_at_idx on public.payment_transactions (paid_at desc);
grant select on public.payment_transactions to authenticated;
grant all on public.payment_transactions to service_role;
alter table public.payment_transactions enable row level security;
drop policy if exists "admin read payment_transactions" on public.payment_transactions;
create policy "admin read payment_transactions" on public.payment_transactions for select to authenticated
  using (exists (select 1 from public.admin_users au where au.user_id = auth.uid()));

insert into public.payment_connections (provider, status) values ('stripe', 'disconnected'), ('surecart', 'disconnected')
on conflict (provider) do nothing;