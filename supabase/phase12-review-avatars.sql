-- Run after phases 10 and 11. Existing reviews keep their status, provenance and content.
begin;
alter table public.ruach_reviews add column if not exists avatar_id smallint not null
 default ((floor(random()*12)+1)::smallint) check(avatar_id between 1 and 12);

-- Wrap existing validated submissions atomically. Only newly inserted rows can be customized.
create or replace function public.ruach_review_submit_v2(p_invoice uuid,p_reference text,p_kind text,p_name text,p_rating numeric,p_comment text,p_avatar integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare result jsonb;
begin
 if p_avatar is not null and p_avatar not between 1 and 12 then return jsonb_build_object('result','invalid'); end if;
 result:=public.ruach_review_submit(p_invoice,p_reference,p_kind,p_name,p_rating,p_comment);
 if result->>'result'='submitted' and p_avatar is not null then
  update public.ruach_reviews set avatar_id=p_avatar where invoice_id=p_invoice;
 end if;
 return result;
end $$;
revoke all on function public.ruach_review_submit_v2(uuid,text,text,text,numeric,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.ruach_review_submit_v2(uuid,text,text,text,numeric,text,integer) to service_role;

create or replace function public.ruach_review_invite_submit_v2(p_token uuid,p_kind text,p_name text,p_rating numeric,p_comment text,p_avatar integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare result jsonb;
begin
 if p_avatar is not null and p_avatar not between 1 and 12 then return jsonb_build_object('result','invalid'); end if;
 result:=public.ruach_review_invite_submit(p_token,p_kind,p_name,p_rating,p_comment);
 if result->>'result'='submitted' and p_avatar is not null then
  update public.ruach_reviews set avatar_id=p_avatar where invoice_id=(select invoice_id from public.ruach_review_invites where token=p_token);
 end if;
 return result;
end $$;
revoke all on function public.ruach_review_invite_submit_v2(uuid,text,text,numeric,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.ruach_review_invite_submit_v2(uuid,text,text,numeric,text,integer) to service_role;

-- Exact same public eligibility and privacy rules, with only the preset avatar ID added.
create or replace function public.ruach_public_reviews_v3(p_limit integer default 60)
returns table(display_name text,service text,rating numeric,comment text,payment_evidence text,submission_source text,avatar_id smallint)
language sql stable security definer set search_path=pg_catalog,public as $$
 select r.display_name,r.service,r.rating,r.comment,r.payment_evidence,r.submission_source,r.avatar_id from public.ruach_reviews r
 where r.status='approved' and r.rating>=3.5 and r.flag_reason='' and public.ruach_review_flag(r.display_name||' '||r.service||' '||r.comment)=''
 and (r.payment_evidence='verified' or public.ruach_review_payment_evidence(r.invoice_id) is not null)
 order by r.created_at desc,r.id limit least(100,greatest(1,coalesce(p_limit,60)))
$$;
revoke all on function public.ruach_public_reviews_v3(integer) from public,anon,authenticated,service_role;
grant execute on function public.ruach_public_reviews_v3(integer) to service_role;
commit;
