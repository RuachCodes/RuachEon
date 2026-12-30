-- Run after phase 10. Existing reviews and their unique invoice constraint are retained.
begin;
alter table public.ruach_reviews alter column receipt_id drop not null;
alter table public.ruach_reviews add column if not exists payment_evidence text not null default 'verified' check(payment_evidence in ('verified','recorded'));
alter table public.ruach_reviews add column if not exists submission_source text not null default 'customer' check(submission_source in ('customer','admin'));
create table if not exists public.ruach_review_invites (
 invoice_id uuid primary key references public.ruach_invoices(id) on delete cascade,
 token uuid not null unique default gen_random_uuid(),
 created_at timestamptz not null default now()
);
alter table public.ruach_review_invites enable row level security;
revoke all on public.ruach_review_invites from public,anon,authenticated,service_role;

-- Test-only settlements never qualify. Historical manual payments are distinguished from gateway verification.
create or replace function public.ruach_review_payment_evidence(p_invoice uuid) returns text
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare v jsonb; paid bigint; recorded numeric;
begin
 select content into v from public.ruach_invoices where id=p_invoice;
 if not found or coalesce(v->>'stage','') not in ('issued','sent') then return null; end if;
 paid:=(public.ruach_invoice_amounts(v)->>'paid')::bigint;
 if paid<=0 then return null; end if;
 if exists(select 1 from public.ruach_invoice_attempts where invoice_id=p_invoice and mode='live' and status='verified' and applied_minor>0) then return 'verified'; end if;
 if jsonb_typeof(v->'paymentRecords')='array' then
  select coalesce(sum((p->>'amount')::numeric),0) into recorded from jsonb_array_elements(v->'paymentRecords') p
  where coalesce(p->>'verified','false')='false'
   and (p->>'amount')::numeric>0
   and not exists(select 1 from public.ruach_invoice_attempts a where a.invoice_id=p_invoice and a.reference=p->>'id');
 else recorded:=paid; end if;
 if recorded>0 then return 'recorded'; end if;
 return null;
exception when others then return null;
end $$;
revoke all on function public.ruach_review_payment_evidence(uuid) from public,anon,authenticated,service_role;

create or replace function public.ruach_review_admin_invite(p_invoice uuid,p_confirm boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare invite_token uuid; evidence text;
begin
 if not exists(select 1 from public.ruach_admins where user_id=auth.uid()) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_confirm is distinct from true then return jsonb_build_object('result','invalid'); end if;
 perform 1 from public.ruach_invoices where id=p_invoice for update;
 evidence:=public.ruach_review_payment_evidence(p_invoice);
 if evidence is null then return jsonb_build_object('result','ineligible'); end if;
 if exists(select 1 from public.ruach_reviews where invoice_id=p_invoice) then return jsonb_build_object('result','duplicate'); end if;
 insert into public.ruach_review_invites(invoice_id) values(p_invoice) on conflict(invoice_id) do nothing;
 select token into invite_token from public.ruach_review_invites where invoice_id=p_invoice;
 return jsonb_build_object('result','ready','token',invite_token);
end $$;
revoke all on function public.ruach_review_admin_invite(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.ruach_review_admin_invite(uuid,boolean) to authenticated;

-- No invoice ID, contact information, or values are returned to the bearer of a review invitation.
create or replace function public.ruach_review_invite_info(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare iid uuid; v jsonb; svc text;
begin
 select invoice_id into iid from public.ruach_review_invites where token=p_token;
 if not found or public.ruach_review_payment_evidence(iid) is null then return null; end if;
 select content into v from public.ruach_invoices where id=iid;
 select public.ruach_review_service(snapshot) into svc from public.ruach_invoice_receipts where invoice_id=iid and mode='live' order by created_at desc,id limit 1;
 return jsonb_build_object('submitted',exists(select 1 from public.ruach_reviews where invoice_id=iid),'service',coalesce(svc,public.ruach_review_service(jsonb_build_object('details',v))));
end $$;
revoke all on function public.ruach_review_invite_info(uuid) from public,anon,authenticated,service_role;
grant execute on function public.ruach_review_invite_info(uuid) to service_role;

-- Internal shared insert for the invitation and authorized admin transcription paths.
create or replace function public.ruach_review_insert_recorded(p_invoice uuid,p_kind text,p_name text,p_rating numeric,p_comment text,p_source text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare v jsonb; svc text; nm text; msg text; inserted uuid; evidence text; rid uuid;
begin
 select content into v from public.ruach_invoices where id=p_invoice for update;
 evidence:=public.ruach_review_payment_evidence(p_invoice);
 if evidence is null then return jsonb_build_object('result','ineligible'); end if;
 if exists(select 1 from public.ruach_reviews where invoice_id=p_invoice) then return jsonb_build_object('result','duplicate'); end if;
 if p_kind is null or p_kind not in ('person','company') or p_name is null or p_comment is null or p_rating is null or p_rating<1 or p_rating>5 or p_rating*2<>trunc(p_rating*2) or p_source not in ('customer','admin') then return jsonb_build_object('result','invalid'); end if;
 nm:=btrim(p_name); msg:=btrim(p_comment);
 if p_kind='person' then
  nm:=split_part(regexp_replace(nm,'[[:space:]]+',' ','g'),' ',1);
  if nm !~ '^[[:alpha:]][[:alpha:]''’-]*$' then return jsonb_build_object('result','invalid'); end if;
 end if;
 if char_length(nm) not between 1 and 80 or char_length(msg) not between 3 and 600 then return jsonb_build_object('result','invalid'); end if;
 select id,public.ruach_review_service(snapshot) into rid,svc from public.ruach_invoice_receipts where invoice_id=p_invoice and mode='live' order by created_at desc,id limit 1;
 svc:=coalesce(svc,public.ruach_review_service(jsonb_build_object('details',v)));
 insert into public.ruach_reviews(invoice_id,receipt_id,display_name,name_kind,service,rating,comment,flag_reason,payment_evidence,submission_source)
 values(p_invoice,rid,nm,p_kind,svc,p_rating,msg,public.ruach_review_flag(nm||' '||svc||' '||msg),evidence,p_source)
 on conflict(invoice_id) do nothing returning id into inserted;
 return jsonb_build_object('result',case when inserted is null then 'duplicate' else 'submitted' end);
end $$;
revoke all on function public.ruach_review_insert_recorded(uuid,text,text,numeric,text,text) from public,anon,authenticated,service_role;

create or replace function public.ruach_review_invite_submit(p_token uuid,p_kind text,p_name text,p_rating numeric,p_comment text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare iid uuid;
begin
 select invoice_id into iid from public.ruach_review_invites where token=p_token;
 if not found then return jsonb_build_object('result','ineligible'); end if;
 return public.ruach_review_insert_recorded(iid,p_kind,p_name,p_rating,p_comment,'customer');
end $$;
revoke all on function public.ruach_review_invite_submit(uuid,text,text,numeric,text) from public,anon,authenticated,service_role;
grant execute on function public.ruach_review_invite_submit(uuid,text,text,numeric,text) to service_role;

create or replace function public.ruach_review_admin_record(p_invoice uuid,p_kind text,p_name text,p_rating numeric,p_comment text,p_confirm boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not exists(select 1 from public.ruach_admins where user_id=auth.uid()) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_confirm is distinct from true then return jsonb_build_object('result','invalid'); end if;
 return public.ruach_review_insert_recorded(p_invoice,p_kind,p_name,p_rating,p_comment,'admin');
end $$;
revoke all on function public.ruach_review_admin_record(uuid,text,text,numeric,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.ruach_review_admin_record(uuid,text,text,numeric,text,boolean) to authenticated;

-- Old clients only see original verified customer-submitted reviews. New clients show provenance.
create or replace function public.ruach_public_reviews(p_limit integer default 60) returns table(display_name text,service text,rating numeric,comment text)
language sql stable security definer set search_path=pg_catalog,public as $$
 select r.display_name,r.service,r.rating,r.comment from public.ruach_reviews r
 where r.status='approved' and r.rating>=3.5 and r.flag_reason='' and public.ruach_review_flag(r.display_name||' '||r.service||' '||r.comment)=''
 and r.payment_evidence='verified' and r.submission_source='customer'
 order by r.created_at desc,r.id limit least(100,greatest(1,coalesce(p_limit,60)))
$$;
create or replace function public.ruach_public_reviews_v2(p_limit integer default 60) returns table(display_name text,service text,rating numeric,comment text,payment_evidence text,submission_source text)
language sql stable security definer set search_path=pg_catalog,public as $$
 select r.display_name,r.service,r.rating,r.comment,r.payment_evidence,r.submission_source from public.ruach_reviews r
 where r.status='approved' and r.rating>=3.5 and r.flag_reason='' and public.ruach_review_flag(r.display_name||' '||r.service||' '||r.comment)=''
 and (r.payment_evidence='verified' or public.ruach_review_payment_evidence(r.invoice_id) is not null)
 order by r.created_at desc,r.id limit least(100,greatest(1,coalesce(p_limit,60)))
$$;
revoke all on function public.ruach_public_reviews_v2(integer) from public,anon,authenticated,service_role;
grant execute on function public.ruach_public_reviews_v2(integer) to service_role;
commit;
