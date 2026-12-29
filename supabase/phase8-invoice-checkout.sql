-- Apply after phase7-dual-payments.sql. No existing invoices are deleted.
begin;
create table if not exists public.ruach_invoice_attempts (
 reference text primary key,
 invoice_id uuid not null references public.ruach_invoices(id) on delete restrict,
 provider text not null check(provider in ('paystack','flutterwave')),
 currency text not null,
 mode text not null check(mode in ('test','live')),
 expected_minor bigint not null check(expected_minor between 1 and 100000000000),
 status text not null default 'pending' check(status in ('pending','verified','review')),
 gateway_transaction text,
 received_minor bigint,
 received_currency text,
 applied_minor bigint,
 review_reason text,
 created_at timestamptz not null default now(),
 verified_at timestamptz,
 unique(provider,mode,gateway_transaction)
);
alter table public.ruach_invoice_attempts add column if not exists received_currency text;
create index if not exists ruach_invoice_attempts_invoice_idx on public.ruach_invoice_attempts(invoice_id,created_at desc);
alter table public.ruach_invoice_attempts enable row level security;
revoke all on public.ruach_invoice_attempts from public,anon,authenticated;
grant select on public.ruach_invoice_attempts to authenticated,service_role;
drop policy if exists "admins read invoice attempts" on public.ruach_invoice_attempts;
create policy "admins read invoice attempts" on public.ruach_invoice_attempts for select to authenticated using(exists(select 1 from public.ruach_admins where user_id=auth.uid()));
grant select,update on public.ruach_invoices to service_role;

-- Same arithmetic as invoice editor: cents, integer quantity, tax rounded half up.
create or replace function public.ruach_invoice_amounts(v jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog,public as $$
declare subtotal numeric; tax numeric; d numeric; base numeric; total numeric; paid numeric;
begin
 select coalesce(sum((i->>'qty')::numeric * (i->>'rate')::numeric * 100),0) into subtotal from jsonb_array_elements(v->'items') i;
 d:=coalesce(nullif(v->>'discount','')::numeric,0)*100;
 base:=subtotal-d;
 tax:=round(base*coalesce(nullif(v->>'tax','')::numeric,0)/100);
 total:=base+tax;
 if jsonb_typeof(v->'paymentRecords')='array' then
  select coalesce(sum((p->>'amount')::numeric),0) into paid from jsonb_array_elements(v->'paymentRecords') p;
 else paid:=coalesce(nullif(v->>'paid','')::numeric,0)*100; end if;
 if total<0 or base<0 or paid<0 or paid>total or total>100000000000 or total<>trunc(total) or paid<>trunc(paid) then raise exception 'Invalid invoice amounts'; end if;
 return jsonb_build_object('total',total::bigint,'paid',paid::bigint,'balance',(total-paid)::bigint);
end $$;

-- Read/initialize through a server-only RPC; invoice UUID is an unlisted bearer link.
create or replace function public.ruach_invoice_reserve(p_invoice uuid,p_reference text,p_amount bigint,p_mode text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare inv public.ruach_invoices%rowtype; a jsonb; provider text; settings public.ruach_payment_settings%rowtype;
begin
 select * into inv from public.ruach_invoices where id=p_invoice for update;
 if not found or coalesce(inv.content->>'stage','') not in ('issued','sent') then raise exception 'Invoice unavailable'; end if;
 provider:=inv.content->>'autoGateway';
 if provider is null or provider not in ('paystack','flutterwave') then raise exception 'Checkout unavailable'; end if;
 select * into settings from public.ruach_payment_settings where id=1;
 if not found or (provider='paystack' and not settings.paystack_enabled) or (provider='flutterwave' and not settings.flutterwave_enabled) then raise exception 'Checkout unavailable'; end if;
 a:=public.ruach_invoice_amounts(inv.content);
 if p_amount is null or p_amount<1 or p_amount>(a->>'balance')::bigint or p_mode not in ('test','live') then raise exception 'Amount exceeds outstanding balance'; end if;
 if coalesce(inv.content->>'clientEmail','') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'Client email required'; end if;
 if inv.content->>'currency' not in ('NGN','USD','GBP','EUR','CAD','AUD','GHS','ZAR','KES','AED') then raise exception 'Unsupported currency'; end if;
 insert into public.ruach_invoice_attempts(reference,invoice_id,provider,currency,mode,expected_minor) values(p_reference,p_invoice,provider,inv.content->>'currency',p_mode,p_amount);
 return jsonb_build_object('provider',provider,'currency',inv.content->>'currency','email',inv.content->>'clientEmail','amount',p_amount);
end $$;

-- Atomic, idempotent settlement; unapplied excess or mismatches remain reviewable.
create or replace function public.ruach_invoice_settle(p_reference text,p_provider text,p_mode text,p_transaction text,p_currency text,p_received bigint,p_date date) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare t public.ruach_invoice_attempts%rowtype; inv public.ruach_invoices%rowtype; v jsonb; a jsonb; records jsonb; applied bigint:=0; reason text; paid bigint;
begin
 select * into t from public.ruach_invoice_attempts where reference=p_reference for update;
 if not found or t.provider<>p_provider or t.mode<>p_mode then raise exception 'Unknown transaction'; end if;
 if t.status in ('verified','review') then return jsonb_build_object('status',t.status,'applied',t.applied_minor); end if;
 if p_received is null or p_received<1 or p_transaction is null or p_transaction='' then raise exception 'Invalid transaction'; end if;
 select * into inv from public.ruach_invoices where id=t.invoice_id for update;
 v:=inv.content;
 if p_currency is distinct from t.currency or p_received<>t.expected_minor then reason:='Verified amount or currency differs from checkout request';
 elsif v->>'currency' is distinct from t.currency or coalesce(v->>'stage','') not in ('issued','sent') then reason:='Invoice currency or stage changed';
 else
  begin
   a:=public.ruach_invoice_amounts(v);
   applied:=least(p_received,(a->>'balance')::bigint);
   if applied<p_received then reason:='Excess payment — review unapplied amount'; end if;
   if applied>0 then
    if jsonb_typeof(v->'paymentRecords')='array' then records:=v->'paymentRecords';
    elsif (a->>'paid')::bigint>0 then records:=jsonb_build_array(jsonb_build_object('id','legacy','amount',(a->>'paid')::bigint,'date','','method','Previously recorded','reference','Opening amount — historical date unknown'));
    else records:='[]'::jsonb; end if;
    records:=records||jsonb_build_array(jsonb_build_object('id',t.reference,'amount',applied,'date',p_date::text,'method','Verified online payment','reference',t.reference,'verified',true));
    paid:=(a->>'paid')::bigint+applied;
    v:=jsonb_set(jsonb_set(v,'{paymentRecords}',records),'{paid}',to_jsonb((paid::numeric/100)::numeric(15,2)::text));
    update public.ruach_invoices set content=v,updated_at=clock_timestamp() where id=inv.id;
   end if;
  exception when data_exception or raise_exception or check_violation then applied:=0; reason:='Invoice amounts require review'; end;
 end if;
 update public.ruach_invoice_attempts set status=case when reason is null then 'verified' else 'review' end,gateway_transaction=p_transaction,received_minor=p_received,received_currency=p_currency,applied_minor=applied,review_reason=reason,verified_at=clock_timestamp() where reference=t.reference;
 return jsonb_build_object('status',case when reason is null then 'verified' else 'review' end,'applied',applied);
end $$;

-- Preserve settled receipts against stale admin editing or accidental removal.
create or replace function public.ruach_protect_verified_receipts() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare r jsonb; a jsonb;
begin
 if tg_op='DELETE' then
  if exists(select 1 from public.ruach_invoice_attempts where invoice_id=old.id) then raise exception 'Invoice has checkout transactions'; end if;
  return old;
 end if;
 for r in select e from jsonb_array_elements(case when jsonb_typeof(old.content->'paymentRecords')='array' then old.content->'paymentRecords' else '[]'::jsonb end) e where e->>'verified'='true' loop
  if new.content->>'currency' is distinct from old.content->>'currency' or not (coalesce(new.content->'paymentRecords','[]'::jsonb) @> jsonb_build_array(r)) then raise exception 'Verified receipts cannot be removed or changed'; end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(case when jsonb_typeof(new.content->'paymentRecords')='array' then new.content->'paymentRecords' else '[]'::jsonb end) e where e->>'verified'='true') then
  a:=public.ruach_invoice_amounts(new.content);
  if coalesce(nullif(new.content->>'paid','')::numeric,0)*100<>(a->>'paid')::bigint then raise exception 'Receipt totals do not match'; end if;
 end if;
 return new;
end $$;
drop trigger if exists ruach_verified_receipts_guard on public.ruach_invoices;
create trigger ruach_verified_receipts_guard before update or delete on public.ruach_invoices for each row execute function public.ruach_protect_verified_receipts();
revoke all on function public.ruach_invoice_amounts(jsonb), public.ruach_invoice_reserve(uuid,text,bigint,text),public.ruach_invoice_settle(text,text,text,text,text,bigint,date) from public,anon,authenticated;
grant execute on function public.ruach_invoice_amounts(jsonb), public.ruach_invoice_reserve(uuid,text,bigint,text),public.ruach_invoice_settle(text,text,text,text,text,bigint,date) to service_role;
commit;
