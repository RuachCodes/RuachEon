-- Run after phase4-payments.sql and phase4-paystack-domain-fix.sql.
-- Preserves all existing payment links and settings. Run together with the updated website.
begin;
alter table public.ruach_payment_settings add column if not exists flutterwave_enabled boolean not null default false;
alter table public.ruach_payment_links drop constraint if exists ruach_payment_links_provider_check;
alter table public.ruach_payment_links add constraint ruach_payment_links_provider_check check (provider in ('paystack','flutterwave'));
alter table public.ruach_payment_links drop constraint if exists ruach_payment_links_url_check;
alter table public.ruach_payment_links add constraint ruach_payment_links_url_check check (
 char_length(url)<=500 and (
 (provider='paystack' and url ~ '^https://paystack[.](com|shop)/pay/[A-Za-z0-9_-]+/?$') or
 (provider='flutterwave' and url ~ '^https://(www[.])?flutterwave[.]com/pay/[A-Za-z0-9_-]+/?$')
 ));
-- Only administrators may read provider settings and raw payment links.
-- The public website now uses the server-side /api/payment endpoint.
drop policy if exists "payment settings public read" on public.ruach_payment_settings;
drop policy if exists "payment settings admin read" on public.ruach_payment_settings;
create policy "payment settings admin read" on public.ruach_payment_settings for select to authenticated
using (exists(select 1 from public.ruach_admins where user_id=auth.uid()));
drop policy if exists "payment links public read" on public.ruach_payment_links;
revoke all on public.ruach_payment_settings, public.ruach_payment_links from anon;
grant select, update on public.ruach_payment_settings to authenticated;
grant select, insert, update, delete on public.ruach_payment_links to authenticated;
grant select on public.ruach_payment_settings, public.ruach_payment_links to service_role;
commit;
