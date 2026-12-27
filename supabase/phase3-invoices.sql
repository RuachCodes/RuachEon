-- Ruacheon phase 3: private invoice history. Run after phases 1 and 2.
-- This adds a table only, without updating existing data or policies.
begin;
create table if not exists public.ruach_invoices (
  id uuid primary key,
  invoice_number text not null unique check (char_length(invoice_number) between 1 and 60),
  content jsonb not null check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 150000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ruach_invoices enable row level security;
revoke all on public.ruach_invoices from anon, authenticated;
grant select, insert, update, delete on public.ruach_invoices to authenticated;
drop policy if exists "ruach admins manage invoices" on public.ruach_invoices;
create policy "ruach admins manage invoices" on public.ruach_invoices
  for all to authenticated
  using (exists (select 1 from public.ruach_admins where user_id = auth.uid()))
  with check (exists (select 1 from public.ruach_admins where user_id = auth.uid()));
create index if not exists ruach_invoices_updated_idx on public.ruach_invoices (updated_at desc, id desc);
commit;
