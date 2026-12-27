-- Phase 4: hosted Paystack payment links, not transaction processing.
-- Safe to run again. Does not change existing invoice data or other modules.
begin;
create table if not exists public.ruach_payment_settings (
  id integer primary key check(id = 1),
  paystack_enabled boolean not null default false
);
insert into public.ruach_payment_settings(id) values(1) on conflict(id) do nothing;
alter table public.ruach_payment_settings enable row level security;
revoke all on public.ruach_payment_settings from anon, authenticated;
grant select on public.ruach_payment_settings to anon, authenticated;
grant update on public.ruach_payment_settings to authenticated;
drop policy if exists "payment settings public read" on public.ruach_payment_settings;
create policy "payment settings public read" on public.ruach_payment_settings for select to anon,authenticated using (true);
drop policy if exists "payment settings admin update" on public.ruach_payment_settings;
create policy "payment settings admin update" on public.ruach_payment_settings for update to authenticated
using (exists(select 1 from public.ruach_admins where user_id=auth.uid()))
with check (exists(select 1 from public.ruach_admins where user_id=auth.uid()));
create table if not exists public.ruach_payment_links (
 id uuid primary key,
 title text not null check (char_length(btrim(title)) between 1 and 100),
 description text not null default '' check (char_length(description)<=500),
 provider text not null default 'paystack' check(provider='paystack'),
 mode text not null check(mode in ('fixed','custom')),
 currency text not null check(currency in ('NGN','USD','GBP','EUR','CAD','AUD','GHS','ZAR','KES','AED')),
 amount_minor bigint,
 url text not null check (url ~ '^https://paystack[.]com/pay/[A-Za-z0-9_-]+/?$' and char_length(url)<=500),
 enabled boolean not null default false,
 show_on_site boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check ((mode='fixed' and amount_minor is not null and amount_minor between 1 and 100000000000) or (mode='custom' and amount_minor is null))
);
alter table public.ruach_payment_links enable row level security;
revoke all on public.ruach_payment_links from anon, authenticated;
grant select on public.ruach_payment_links to anon,authenticated;
grant insert,update,delete on public.ruach_payment_links to authenticated;
drop policy if exists "payment links public read" on public.ruach_payment_links;
create policy "payment links public read" on public.ruach_payment_links for select to anon,authenticated
using (enabled and show_on_site and exists(select 1 from public.ruach_payment_settings where id=1 and paystack_enabled));
drop policy if exists "payment links admin manage" on public.ruach_payment_links;
create policy "payment links admin manage" on public.ruach_payment_links for all to authenticated
using (exists(select 1 from public.ruach_admins where user_id=auth.uid()))
with check (exists(select 1 from public.ruach_admins where user_id=auth.uid()));
commit;
