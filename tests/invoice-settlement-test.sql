-- Run ONLY on a staging Supabase project after phase8. All test data is rolled back.
begin;
do $$
declare i uuid:=gen_random_uuid(); r1 text:='rch-'||replace(gen_random_uuid()::text,'-',''); r2 text:='rch-'||replace(gen_random_uuid()::text,'-',''); r3 text:='rch-'||replace(gen_random_uuid()::text,'-',''); v jsonb; a jsonb;
begin
 update public.ruach_payment_settings set paystack_enabled=true where id=1;
 insert into public.ruach_invoices(id,invoice_number,content) values(i,'TEST-'||i::text,jsonb_build_object('items',jsonb_build_array(jsonb_build_object('qty','1','rate','150000')),'discount','0','tax','0','paid','50000','currency','NGN','stage','issued','clientEmail','test@example.com','autoGateway','paystack'));
 perform public.ruach_invoice_reserve(i,r1,4000000,'test');
 perform public.ruach_invoice_reserve(i,r2,6000000,'test');
 perform public.ruach_invoice_reserve(i,r3,2000000,'test');
 perform public.ruach_invoice_settle(r1,'paystack','test','test-'||r1,'NGN',4000000,current_date);
 perform public.ruach_invoice_settle(r1,'paystack','test','test-'||r1,'NGN',4000000,current_date);
 select content into v from public.ruach_invoices where id=i;
 a:=public.ruach_invoice_amounts(v);
 if (a->>'balance')::bigint<>6000000 or jsonb_array_length(v->'paymentRecords')<>2 then raise exception 'Historical payment or duplicate reconciliation failed'; end if;
 perform public.ruach_invoice_settle(r2,'paystack','test','test-'||r2,'NGN',6000000,current_date);
 a:=public.ruach_invoice_settle(r3,'paystack','test','test-'||r3,'NGN',2000000,current_date);
 if a->>'status'<>'review' or (a->>'applied')::bigint<>0 then raise exception 'Excess payment should be flagged'; end if;
 select content into v from public.ruach_invoices where id=i;
 a:=public.ruach_invoice_amounts(v);
 if (a->>'balance')::bigint<>0 or (a->>'paid')::bigint<>15000000 then raise exception 'Full settlement failed'; end if;
 begin
  update public.ruach_invoices set content=jsonb_set(v,'{paymentRecords}','[]') where id=i;
  raise exception 'Guard did not reject update' using errcode='XX000';
 exception when raise_exception then null; end;
end $$;
rollback;
