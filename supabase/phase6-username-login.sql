-- Additive: lookup is accessible only to the server's service_role.
-- No auth user, password, email, username or existing row is modified.
begin;
create or replace function public.ruach_admin_login_email(login_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when count(*)=1 then min(u.email) else null end
  from auth.users u
  join public.ruach_admins a on a.user_id=u.id
  where length(btrim(login_name)) between 2 and 40
    and lower(btrim(u.raw_user_meta_data->>'username')) = lower(btrim(login_name))
    and u.email is not null;
$$;
revoke all on function public.ruach_admin_login_email(text) from public, anon, authenticated;
grant execute on function public.ruach_admin_login_email(text) to service_role;
commit;
