-- Run after phase 9. Repeatable; never creates reviews for historical/unverified payments.
begin;
create table if not exists public.ruach_reviews (
 id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null unique references public.ruach_invoices(id) on delete restrict,
 receipt_id uuid not null references public.ruach_invoice_receipts(id) on delete restrict,
 display_name text not null check(char_length(display_name) between 1 and 80),
 name_kind text not null check(name_kind in ('person','company')),
 service text not null check(char_length(service) between 1 and 240),
 rating numeric(2,1) not null check(rating between 1 and 5 and rating*2=trunc(rating*2)),
 comment text not null check(char_length(comment) between 3 and 600),
 flag_reason text not null default '' check(flag_reason in ('','privacy','abuse')),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 constraint ruach_review_public_eligible check(status <> 'approved' or (rating >= 3.5 and flag_reason = ''))
);
alter table public.ruach_reviews enable row level security;
revoke all on public.ruach_reviews from public, anon, authenticated, service_role;
grant select on public.ruach_reviews to authenticated;
grant update(status) on public.ruach_reviews to authenticated;
drop policy if exists ruach_reviews_admin_read on public.ruach_reviews;
create policy ruach_reviews_admin_read on public.ruach_reviews for select to authenticated
 using (exists(select 1 from public.ruach_admins where user_id=auth.uid()));
drop policy if exists ruach_reviews_admin_moderate on public.ruach_reviews;
create policy ruach_reviews_admin_moderate on public.ruach_reviews for update to authenticated
 using (exists(select 1 from public.ruach_admins where user_id=auth.uid()))
 with check (exists(select 1 from public.ruach_admins where user_id=auth.uid()));
create index if not exists ruach_reviews_public_idx on public.ruach_reviews(created_at desc) where status='approved';

-- Service comes exclusively from the immutable receipt, never from the browser.
create or replace function public.ruach_review_service(s jsonb) returns text
language sql immutable set search_path=pg_catalog,public as $$
 select left(coalesce(nullif(btrim(s->'details'->>'project'),''),
  (select nullif(string_agg(nullif(btrim(i->>'description'),''), ' · ' order by ord),'')
   from jsonb_array_elements(coalesce(s->'details'->'items','[]'::jsonb)) with ordinality as t(i,ord)),
  'Project service'),240)
$$;
revoke all on function public.ruach_review_service(jsonb) from public,anon,authenticated,service_role;

-- Basic privacy and abuse screening; manual human review is still mandatory.
create or replace function public.ruach_review_flag(v text) returns text
language sql immutable set search_path=pg_catalog,public as $$
 select case
 when v ~* '(https?://|www[.]|[^[:space:]@]+@[^[:space:]@]+[.][[:alpha:]]{2,}|[₦$£€]|\m(NGN|USD|GBP|EUR|CAD|AUD|GHS|ZAR|KES|AED|naira|dollars?|pounds?|euros?|kobo)\M|\m(paid|price|cost|charged|amount|fee|balance)[[:space:]:=]*[0-9]|[0-9][0-9 ()+.-]{6,}[0-9]|\m(paystack|flutterwave)\M)' then 'privacy'
 when v ~* '\m(fuck[[:alpha:]]*|shit[[:alpha:]]*|bitch[[:alpha:]]*|asshole[[:alpha:]]*|kill yourself|kill you|hate you)\M' then 'abuse'
 else '' end
$$;
revoke all on function public.ruach_review_flag(text) from public,anon,authenticated,service_role;

create or replace function public.ruach_review_eligibility(p_invoice uuid,p_reference text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare r public.ruach_invoice_receipts%rowtype;
begin
 select * into r from public.ruach_invoice_receipts where invoice_id=p_invoice and reference=p_reference and mode='live';
 if not found or coalesce((r.snapshot->'totals'->>'received')::bigint,0)<=0 then return null; end if;
 return jsonb_build_object('submitted',exists(select 1 from public.ruach_reviews where invoice_id=p_invoice),'service',public.ruach_review_service(r.snapshot));
end $$;
revoke all on function public.ruach_review_eligibility(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.ruach_review_eligibility(uuid,text) to service_role;

create or replace function public.ruach_review_submit(p_invoice uuid,p_reference text,p_kind text,p_name text,p_rating numeric,p_comment text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare r public.ruach_invoice_receipts%rowtype; svc text; nm text; msg text; inserted uuid;
begin
 select * into r from public.ruach_invoice_receipts where invoice_id=p_invoice and reference=p_reference and mode='live';
 if not found or coalesce((r.snapshot->'totals'->>'received')::bigint,0)<=0 then return jsonb_build_object('result','ineligible'); end if;
 if p_kind is null or p_kind not in ('person','company') or p_name is null or p_comment is null or p_rating is null or p_rating<1 or p_rating>5 or p_rating*2<>trunc(p_rating*2) then
  return jsonb_build_object('result','invalid'); end if;
 nm:=btrim(p_name); msg:=btrim(p_comment);
 if p_kind='person' then nm:=split_part(regexp_replace(nm,'[[:space:]]+',' ','g'),' ',1);
  if nm !~ '^[[:alpha:]][[:alpha:]''’-]*$' then return jsonb_build_object('result','invalid'); end if;
 end if;
 if char_length(nm) not between 1 and 80 or char_length(msg) not between 3 and 600 then return jsonb_build_object('result','invalid'); end if;
 svc:=public.ruach_review_service(r.snapshot);
 insert into public.ruach_reviews(invoice_id,receipt_id,display_name,name_kind,service,rating,comment,flag_reason)
 values(r.invoice_id,r.id,nm,p_kind,svc,p_rating,msg,public.ruach_review_flag(nm||' '||svc||' '||msg))
 on conflict(invoice_id) do nothing returning id into inserted;
 return jsonb_build_object('result',case when inserted is null then 'duplicate' else 'submitted' end);
end $$;
revoke all on function public.ruach_review_submit(uuid,text,text,text,numeric,text) from public,anon,authenticated,service_role;
grant execute on function public.ruach_review_submit(uuid,text,text,text,numeric,text) to service_role;

-- Public projection deliberately omits invoice/receipt IDs, payment values and contact details.
create or replace function public.ruach_public_reviews(p_limit integer default 60) returns table(display_name text,service text,rating numeric,comment text)
language sql stable security definer set search_path=pg_catalog,public as $$
 select r.display_name,r.service,r.rating,r.comment from public.ruach_reviews r
 where r.status='approved' and r.rating>=3.5 and r.flag_reason='' and public.ruach_review_flag(r.display_name||' '||r.service||' '||r.comment)=''
 order by r.created_at desc,r.id limit least(100,greatest(1,coalesce(p_limit,60)))
$$;
revoke all on function public.ruach_public_reviews(integer) from public,anon,authenticated,service_role;
grant execute on function public.ruach_public_reviews(integer) to service_role;
commit;
