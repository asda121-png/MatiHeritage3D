-- Leaderboard integrity:
-- 1. Admin accounts can never hold heritage points.
-- 2. Deleting a profile removes its leaderboard_entries row.
-- 3. One-time cleanup of existing admin points and orphaned rows.

-- 1) Block point accumulation for admin profiles -------------------------

create or replace function public.prevent_admin_heritage_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.profiles
    where lower(username) = lower(new.username)
      and role = 'admin'
  ) then
    new.heritage_points := 0;
  end if;
  return new;
end;
$$;

drop trigger if exists leaderboard_no_admin_points on public.leaderboard_entries;
create trigger leaderboard_no_admin_points
before insert or update on public.leaderboard_entries
for each row execute function public.prevent_admin_heritage_points();

-- Also guard the profiles table itself
create or replace function public.prevent_admin_profile_points()
returns trigger
language plpgsql
as $$
begin
  if new.role = 'admin' and new.heritage_points is distinct from 0 then
    new.heritage_points := 0;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_no_admin_points on public.profiles;
create trigger profiles_no_admin_points
before insert or update on public.profiles
for each row execute function public.prevent_admin_profile_points();

-- 2) Remove leaderboard row when its profile is deleted -----------------

create or replace function public.cleanup_leaderboard_on_profile_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.leaderboard_entries
  where lower(username) = lower(old.username);
  return old;
end;
$$;

drop trigger if exists profiles_cleanup_leaderboard on public.profiles;
create trigger profiles_cleanup_leaderboard
after delete on public.profiles
for each row execute function public.cleanup_leaderboard_on_profile_delete();

-- 3) One-time cleanup ----------------------------------------------------

update public.profiles
set heritage_points = 0
where role = 'admin' and heritage_points <> 0;

delete from public.leaderboard_entries
where username in (
  select username from public.profiles where role = 'admin'
);

delete from public.leaderboard_entries l
where not exists (
  select 1 from public.profiles p
  where lower(p.username) = lower(l.username)
);
