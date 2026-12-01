-- Remove the orphan lowercase leaderboard row for the existing PRIME profile.
-- Leave the profile and its 150 heritage points unchanged.
delete from public.leaderboard_entries as entry
where entry.username = 'prime'
  and not exists (
    select 1
    from public.profiles as profile
    where profile.username = entry.username
  )
  and exists (
    select 1
    from public.profiles as profile
    where profile.username = 'PRIME'
  );
