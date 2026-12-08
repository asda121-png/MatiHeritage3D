create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role
    and coalesce(auth.role(), '') in ('anon', 'authenticated')
  then
    raise exception 'Profile roles can only be changed by trusted server operations';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
before update of role on public.profiles
for each row
execute function public.prevent_profile_role_escalation();
