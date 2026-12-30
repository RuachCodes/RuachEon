-- Run only on a disposable/staging database after phases 8 and 9.
-- All generated rows roll back. No live provider calls.
begin;
do $$
declare iid uuid:=gen_random_uuid(); r1 text:='rch-'||replace(gen_random_uuid()::text,'-',''); r2 text:='rch-'||replace(gen_random_uuid()::text,'-',''); rec1 jsonb; rec2 jsonb; result jsonb;
begin
 insert into public.ruach_invoices(id,invoice_number,content) values(iid,'RECEIPT-TEST-'||iid, '{"stage":"issued","currency":"NGN","autoGateway":"flutterwave","business":"Ruacheon","client":"Test Client","clientEmail":"test@example.com","project":"Test project","items":[{"description":"Test service","qty":"2","rate":"500"}],"discount":"0","tax":"0","paid":"100"}'::jsonb);
 insert into public.ruach_invoice_attempts(reference,invoice_id,provider,currency,mode,expected_minor) values(r1,iid,'flutterwave','NGN','test',30000),(r2,iid,'paystack','NGN','test',60000);
 result:=public.ruach_invoice_settle(r1,'flutterwave','test',r1,'NGN',30000,current_date);
 if result->>'status'<>'verified' then raise exception 'First payment not verified'; end if;
 select snapshot into strict rec1 from public.ruach_invoice_receipts where reference=r1;
 if rec1->'totals'<> '{"subtotal":100000,"discount":0,"tax":0,"total":100000,"previous":10000,"received":30000,"paid":40000,"balance":60000}'::jsonb then raise exception 'Partial receipt totals incorrect: %',rec1; end if;
 perform public.ruach_invoice_settle(r1,'flutterwave','test',r1,'NGN',30000,current_date);
 result:=public.ruach_invoice_settle(r2,'paystack','test',r2,'NGN',60000,current_date);
 if result->>'status'<>'verified' then raise exception 'Second payment not verified'; end if;
 select snapshot into strict rec2 from public.ruach_invoice_receipts where reference=r2;
 if (rec2->'totals'->>'balance')::bigint<>0 or (rec2->'totals'->>'previous')::bigint<>40000 then raise exception 'Final balance incorrect'; end if;
 update public.ruach_invoices set content=jsonb_set(content,'{project}','"Edited after payment"') where id=iid;
 if (select snapshot from public.ruach_invoice_receipts where reference=r1) is distinct from rec1 then raise exception 'Old receipt changed'; end if;
 if (select count(*) from public.ruach_invoice_receipts where invoice_id=iid)<>2 then raise exception 'Duplicate/missing receipt'; end if;
 if has_table_privilege('anon','public.ruach_invoice_receipts','SELECT') or has_table_privilege('authenticated','public.ruach_invoice_receipts','SELECT') then raise exception 'Receipt table exposed'; end if;
 raise notice 'Partial, full, duplicate, frozen snapshot, and privacy checks passed';
end $$;
rollback;
