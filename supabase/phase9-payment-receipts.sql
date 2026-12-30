-- Run after phase 8. New verified transactions only; no historical backfill.
begin;
create table if not exists public.ruach_invoice_receipts (
 id uuid primary key default gen_random_uuid(),
 reference text not null unique references public.ruach_invoice_attempts(reference) on delete restrict,
 invoice_id uuid not null references public.ruach_invoices(id) on delete restrict,
 receipt_number text not null unique,
 mode text not null check (mode in ('test','live')),
 snapshot jsonb not null,
 created_at timestamptz not null default now()
);
alter table public.ruach_invoice_receipts enable row level security;
revoke all on public.ruach_invoice_receipts from public,anon,authenticated,service_role;
grant select on public.ruach_invoice_receipts to service_role;

create or replace function public.ruach_capture_payment_receipt() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare inv public.ruach_invoices%rowtype; v jsonb; a jsonb; items jsonb; subtotal bigint; discount bigint; tax bigint; payment jsonb; rid uuid:=gen_random_uuid(); number text;
begin
 if old.status<>'pending' or new.status<>'verified' then return new; end if;
 select * into strict inv from public.ruach_invoices where id=new.invoice_id;
 v:=inv.content;
 a:=public.ruach_invoice_amounts(v);
 select e into strict payment from jsonb_array_elements(v->'paymentRecords') e where e->>'id'=new.reference and e->>'verified'='true';
 if new.applied_minor is null or new.applied_minor<=0 or new.applied_minor<>new.received_minor or (payment->>'amount')::bigint<>new.applied_minor then raise exception 'Receipt settlement mismatch'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('description',i->>'description','qty',i->>'qty','rate',((i->>'rate')::numeric*100)::bigint,'amount',((i->>'qty')::numeric*(i->>'rate')::numeric*100)::bigint) order by ord),'[]'::jsonb),
 coalesce(sum((i->>'qty')::numeric*(i->>'rate')::numeric*100),0)::bigint
 into items,subtotal from jsonb_array_elements(v->'items') with ordinality as x(i,ord);
 discount:=(coalesce(nullif(v->>'discount','')::numeric,0)*100)::bigint;
 tax:=(a->>'total')::bigint-subtotal+discount;
 number:='REC-'||to_char(new.verified_at at time zone 'UTC','YYYYMMDD')||'-'||upper(left(replace(rid::text,'-',''),12));
 insert into public.ruach_invoice_receipts(id,reference,invoice_id,receipt_number,mode,snapshot)
 values(rid,new.reference,new.invoice_id,number,new.mode,jsonb_build_object(
 'invoice',inv.invoice_number,'currency',new.currency,'paymentDate',payment->>'date',
 'details',jsonb_build_object('business',v->>'business','businessEmail',v->>'businessEmail','businessPhone',v->>'businessPhone','businessAddress',v->>'businessAddress','client',v->>'client','clientEmail',v->>'clientEmail','clientAddress',v->>'clientAddress','project',v->>'project','issued',v->>'issued','due',v->>'due','notes',v->>'notes','tax',v->>'tax','items',items),
 'totals',jsonb_build_object('subtotal',subtotal,'discount',discount,'tax',tax,'total',(a->>'total')::bigint,'previous',(a->>'paid')::bigint-new.applied_minor,'received',new.applied_minor,'paid',(a->>'paid')::bigint,'balance',(a->>'balance')::bigint)));
 return new;
end $$;
revoke all on function public.ruach_capture_payment_receipt() from public,anon,authenticated,service_role;
drop trigger if exists ruach_capture_payment_receipt on public.ruach_invoice_attempts;
create trigger ruach_capture_payment_receipt after update of status on public.ruach_invoice_attempts for each row execute function public.ruach_capture_payment_receipt();
commit;
