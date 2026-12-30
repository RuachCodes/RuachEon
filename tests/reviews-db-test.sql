-- Staging database only, after phase 10. No gateway calls; all fixtures roll back.
begin;
do $$
declare iid uuid; rid text; second_ref text; result jsonb; i integer; mode text; num numeric; msg text; testname text:='ReviewFixture'||replace(gen_random_uuid()::text,'-',''); reviewid uuid;
begin
 for i in 1..5 loop
  iid:=gen_random_uuid();rid:='rch-'||replace(gen_random_uuid()::text,'-','');
  mode:=case when i=1 then 'test' else 'live' end;
  num:=case when i=3 then 3 else 4.5 end;
  msg:=case when i=4 then 'I will kill you' when i=5 then 'I paid NGN 300' else 'Wonderful service' end;
  insert into public.ruach_invoices(id,invoice_number,content) values(iid,'REVIEW-TEST-'||iid,'{"stage":"issued","currency":"NGN","autoGateway":"paystack","business":"Ruacheon","client":"Test Client","clientEmail":"test@example.com","project":"Website design","items":[{"description":"Design","qty":"1","rate":"1000"}],"discount":"0","tax":"0","paid":"0"}'::jsonb);
  insert into public.ruach_invoice_attempts(reference,invoice_id,provider,currency,mode,expected_minor) values(rid,iid,'paystack','NGN',mode,30000);
  if public.ruach_review_eligibility(iid,rid) is not null then raise exception 'Unpaid checkout eligible'; end if;
  result:=public.ruach_invoice_settle(rid,'paystack',mode,rid,'NGN',30000,current_date);
  if result->>'status'<>'verified' then raise exception 'Payment fixture failed'; end if;
  result:=public.ruach_review_submit(iid,rid,'company',testname||i,num,msg);
  if i=1 then
   if result->>'result'<>'ineligible' then raise exception 'Test payment eligible'; end if;
   continue;
  end if;
  if result->>'result'<>'submitted' then raise exception 'Review submission failed: %',result; end if;
  if (public.ruach_review_submit(iid,rid,'company',testname||i,5,'Duplicate')->>'result')<>'duplicate' then raise exception 'Duplicate allowed'; end if;
  select id into strict reviewid from public.ruach_reviews where invoice_id=iid;
  if exists(select 1 from public.ruach_public_reviews(100) where display_name=testname||i) then raise exception 'Unapproved review leaked'; end if;
  if i=2 then
   second_ref:='rch-'||replace(gen_random_uuid()::text,'-','');
   insert into public.ruach_invoice_attempts(reference,invoice_id,provider,currency,mode,expected_minor) values(second_ref,iid,'paystack','NGN','live',70000);
   perform public.ruach_invoice_settle(second_ref,'paystack','live',second_ref,'NGN',70000,current_date);
   if (public.ruach_review_submit(iid,second_ref,'company',testname||i,5,'Duplicate')->>'result')<>'duplicate' then raise exception 'Different receipt bypasses duplicate'; end if;
   update public.ruach_reviews set status='approved' where id=reviewid;
   if not exists(select 1 from public.ruach_public_reviews(100) where display_name=testname||i and service='Website design') then raise exception 'Approved review not public'; end if;
   update public.ruach_reviews set status='rejected' where id=reviewid;
   if exists(select 1 from public.ruach_public_reviews(100) where display_name=testname||i) then raise exception 'Unpublished review leaked'; end if;
  else
   begin
    update public.ruach_reviews set status='approved' where id=reviewid;
    raise exception 'Ineligible review approved';
   exception when check_violation then null;
   end;
  end if;
 end loop;
 if has_table_privilege('anon','public.ruach_reviews','SELECT') or has_table_privilege('authenticated','public.ruach_reviews','INSERT') or has_column_privilege('authenticated','public.ruach_reviews','comment','UPDATE') or has_function_privilege('anon','public.ruach_review_submit(uuid,text,text,text,numeric,text)','EXECUTE') then raise exception 'Review permissions too broad'; end if;
 raise notice 'Review eligibility, duplicates, rating floor, flags, publication, unpublication and privilege checks passed';
end $$;
rollback;
