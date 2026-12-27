-- Run after phase4-payments.sql. Preserve all records and RLS policies.
begin;
alter table public.ruach_payment_links
  drop constraint if exists ruach_payment_links_url_check;
alter table public.ruach_payment_links
  add constraint ruach_payment_links_url_check
  check (url ~ '^https://paystack[.](com|shop)/pay/[A-Za-z0-9_-]+/?$' and char_length(url)<=500);
commit;
