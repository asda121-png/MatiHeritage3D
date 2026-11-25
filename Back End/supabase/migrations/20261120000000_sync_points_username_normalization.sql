-- Fix profiles/leaderboard username mismatch:
-- sync_heritage_points cleans usernames (lowercase + strip non [a-z0-9._-])
-- but matched profiles with lower(username) only, so usernames containing
-- spaces or symbols never synced heritage_points to profiles.
-- Result: leaderboard_entries had points while profiles stayed 0.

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
  clean_username text;
  clean_display text;
  next_points integer;
  row_out public.leaderboard_entries;
  profile_username text;
begin
  clean_username := lower(regexp_replace(coalesce(p_username, ''), '[^a-z0-9._-]', '', 'g'));
  if clean_username = '' or length(clean_username) < 2 then
    raise exception 'invalid username';
  end if;

  next_points := greatest(0, coalesce(p_points, 0));
  clean_display := nullif(trim(coalesce(p_display_name, '')), '');
  if clean_display is null then
    clean_display := clean_username;
  end if;

  -- Match profiles using the same normalization as the leaderboard username
  -- so names with spaces/symbols still resolve to the player's profile.
  select username into profile_username
  from public.profiles
  where lower(regexp_replace(username, '[^a-z0-9._-]', '', 'g')) = clean_username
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

  -- Keep Auth profiles in sync when the player has a matching username.
  update public.profiles
  set heritage_points = greatest(heritage_points, next_points)
  where lower(regexp_replace(username, '[^a-z0-9._-]', '', 'g')) = clean_username;

  return row_out;
end;
$$;

revoke all on function public.sync_heritage_points(text, integer, text) from public;
grant execute on function public.sync_heritage_points(text, integer, text) to anon, authenticated;

-- One-time backfill: copy leaderboard points into profiles for rows that
-- were missed because of the normalization mismatch.
update public.profiles p
set heritage_points = greatest(p.heritage_points, l.heritage_points)
from public.leaderboard_entries l
where lower(regexp_replace(p.username, '[^a-z0-9._-]', '', 'g'))
    = lower(regexp_replace(l.username, '[^a-z0-9._-]', '', 'g'))
  and l.heritage_points > coalesce(p.heritage_points, 0);
