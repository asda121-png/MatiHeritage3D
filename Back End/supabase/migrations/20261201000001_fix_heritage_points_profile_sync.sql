create or replace function public.sync_heritage_points(
  p_username text,
  p_points integer,
  p_display_name text default null
)
returns public.leaderboard_entries
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_username text;
  clean_username text;
  clean_display text;
  next_points integer;
  row_out public.leaderboard_entries;
  profile_username text;
begin
  normalized_username := lower(regexp_replace(coalesce(p_username, ''), '[^a-z0-9._-]', '', 'g'));
  if normalized_username = '' or length(normalized_username) < 2 then
    raise exception 'invalid username';
  end if;

  next_points := greatest(0, coalesce(p_points, 0));
  clean_display := nullif(trim(coalesce(p_display_name, '')), '');
  if clean_display is null then
    clean_display := normalized_username;
  end if;

  clean_username := normalized_username;
  select username into profile_username
  from public.profiles
  where lower(regexp_replace(username, '[^a-z0-9._-]', '', 'g')) = normalized_username
  limit 1;

  if profile_username is not null then
    clean_username := profile_username;
  end if;

  insert into public.leaderboard_entries (username, display_name, heritage_points)
  values (clean_username, clean_display, next_points)
  on conflict (username) do update
    set
      display_name = excluded.display_name,
      heritage_points = greatest(
        public.leaderboard_entries.heritage_points,
        excluded.heritage_points
      ),
      updated_at = now()
  returning * into row_out;

  update public.profiles
  set heritage_points = greatest(heritage_points, next_points)
  where lower(regexp_replace(username, '[^a-z0-9._-]', '', 'g')) = normalized_username;

  return row_out;
end;
$$;

revoke all on function public.sync_heritage_points(text, integer, text) from public;
grant execute on function public.sync_heritage_points(text, integer, text) to anon, authenticated;

update public.profiles as profile
set heritage_points = greatest(profile.heritage_points, entry.heritage_points)
from public.leaderboard_entries as entry
where lower(regexp_replace(profile.username, '[^a-z0-9._-]', '', 'g'))
    = lower(regexp_replace(entry.username, '[^a-z0-9._-]', '', 'g'))
  and entry.heritage_points > profile.heritage_points;
