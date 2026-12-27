-- Ruacheon phase 5. Additive; existing invoice data is preserved.
begin;
create table if not exists public.ruach_clients (
 id uuid primary key,
 name text not null check (char_length(btrim(name)) between 1 and 180),
 kind text not null default 'individual' check (kind in ('individual','company')),
 email text not null default '' check (char_length(email)<=180),
 phone text not null default '' check (char_length(phone)<=100),
 address text not null default '' check (char_length(address)<=2000),
 contact_person text not null default '' check (char_length(contact_person)<=180),
 notes text not null default '' check (char_length(notes)<=2000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.ruach_clients enable row level security;
revoke all on public.ruach_clients from public, anon, authenticated;
grant select, insert, update on public.ruach_clients to authenticated;
drop policy if exists "ruach admins manage clients" on public.ruach_clients;
create policy "ruach admins manage clients" on public.ruach_clients
 for all to authenticated
 using (exists (select 1 from public.ruach_admins where user_id=auth.uid()))
 with check (exists (select 1 from public.ruach_admins where user_id=auth.uid()));
alter table public.ruach_invoices add column if not exists client_id uuid references public.ruach_clients(id) on delete restrict;
create index if not exists ruach_invoices_client_idx on public.ruach_invoices(client_id);
commit;
