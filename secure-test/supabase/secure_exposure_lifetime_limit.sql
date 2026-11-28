-- Applied only to Glemfri Sykdomslære Sikker Test Supabase project.
-- Test accounts can receive max 50 distinct content keys per UTC day,
-- and max 250 distinct content keys in total across account lifetime.
-- Previously served content remains reviewable at no additional lifetime cost.
create or replace function public.secure_claim_exposure(
 p_user uuid,p_content_key text,p_limit integer default 50
) returns boolean
language plpgsql security invoker set search_path = public, pg_temp as $$
declare daily_count integer;
declare lifetime_count integer;
declare today date := (now() at time zone 'UTC')::date;
begin
 if p_user is null or p_content_key is null
  or length(p_content_key) not between 1 and 200
  or p_limit not between 1 and 50 then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended('secure_exposure:'||p_user::text,0));
 if exists(select 1 from public.secure_content_exposures
   where user_id=p_user and shown_on=today and content_key=p_content_key)
 then return true; end if;
 select count(*)::integer into daily_count
   from public.secure_content_exposures where user_id=p_user and shown_on=today;
 if daily_count>=p_limit then return false; end if;
 if not exists(select 1 from public.secure_content_exposures
   where user_id=p_user and content_key=p_content_key)
 then
   select count(distinct content_key)::integer into lifetime_count
     from public.secure_content_exposures where user_id=p_user;
   if lifetime_count>=250 then return false; end if;
 end if;
 insert into public.secure_content_exposures(user_id,content_key,shown_on)
 values(p_user,p_content_key,today);
 return true;
end $$;
revoke all on function public.secure_claim_exposure(uuid,text,integer)
 from public,anon,authenticated;
grant execute on function public.secure_claim_exposure(uuid,text,integer)
 to service_role;