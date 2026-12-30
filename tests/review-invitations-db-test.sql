-- Run on a disposable staging DB with an existing admin after phases 10 and 11.
-- No real money is charged. Rollback removes all fixtures.
begin;
do $$
declare aid uuid; iid uuid; token uuid; res jsonb; ref text; i int; v jsonb;
begin
 select user_id into aid from public.ruach_admins limit 1;
 if aid is null then raise exception 'Set up a staging admin first'; end if;
 perform set_config('request.jwt.claim.sub',aid::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',aid::text,'role','authenticated')::text,true);
 for i in 1..4 loop
  iid:=gen_random_uuid();ref:='rch-'||replace(gen_random_uuid()::text,'-','');
  v:='{"stage":"issued","currency":"NGN","autoGateway":"paystack","business":"Ruacheon","client":"Test Client","clientEmail":"test@example.com","project":"Website design","items":[{"description":"Design","qty":"1","rate":"1000"}],"discount":"0","tax":"0","paid":"0"}'::jsonb;
  if i in (2,3) then v:=jsonb_set(v,'{paid}','"300"'); end if;
  insert into public.ruach_invoices(id,invoice_number,content) values(iid,'REVIEW-INVITE-TEST-'||iid,v);
  if i=4 then
   insert into public.ruach_invoice_attempts(reference,invoice_id,provider,currency,mode,expected_minor) values(ref,iid,'paystack','NGN','test',30000);
   perform public.ruach_invoice_settle(ref,'paystack','test',ref,'NGN',30000,current_date);
  end if;
  res:=public.ruach_review_admin_invite(iid,true);
  if i in (1,4) then
   if res->>'result'<>'ineligible' then raise exception 'Unpaid/test invoice allowed'; end if;
   continue;
  end if;
  if res->>'result'<>'ready' then raise exception 'Historical payment invitation failed'; end if;
  token:=(res->>'token')::uuid;
  if (public.ruach_review_invite_info(token)->>'service')<>'Website design' then raise exception 'Service not loaded'; end if;
  if i=2 then
   res:=public.ruach_review_invite_submit(token,'person','Ada Smith',4.5,'Good service');
   if res->>'result'<>'submitted' then raise exception 'Customer submission failed'; end if;
   res:=public.ruach_review_admin_record(iid,'person','Ada',4.5,'Duplicate',true);
   if res->>'result'<>'duplicate' then raise exception 'Admin bypassed one-review rule'; end if;
  else
   res:=public.ruach_review_admin_record(iid,'person','Ada',4.5,'Good service',false);
   if res->>'result'<>'invalid' then raise exception 'Missing consent was allowed'; end if;
   res:=public.ruach_review_admin_record(iid,'person','Ada',4.5,'Good service',true);
   if res->>'result'<>'submitted' then raise exception 'Admin transcription failed'; end if;
   res:=public.ruach_review_invite_submit(token,'person','Ada',5,'Duplicate');
   if res->>'result'<>'duplicate' then raise exception 'Invitation bypassed one-review rule'; end if;
  end if;
  if not exists(select 1 from public.ruach_reviews where invoice_id=iid and payment_evidence='recorded' and status='pending' and submission_source=case when i=2 then 'customer' else 'admin' end) then raise exception 'Incorrect provenance'; end if;
 end loop;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 perform set_config('request.jwt.claims','{}',true);
 begin
  perform public.ruach_review_admin_invite(iid,true);
  raise exception 'Non-admin permitted';
 exception when insufficient_privilege then null;
 end;
 if has_function_privilege('anon','public.ruach_review_admin_record(uuid,text,text,numeric,text,boolean)','EXECUTE') or has_table_privilege('authenticated','public.ruach_review_invites','SELECT') then raise exception 'Invitation access too broad'; end if;
 raise notice 'Historical reviews, duplicate exclusion, provenance and access checks passed';
end $$;
rollback;
