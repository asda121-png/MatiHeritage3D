create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_username text;
  clean_username text;
  raw_display text;
begin
  raw_username := coalesce(
    nullif(new.raw_user_meta_data->>'username', ''),
    split_part(new.email, '@', 1)
  );
  clean_username := regexp_replace(
    raw_username,
    '[^A-Za-z0-9._-]',
    '',
    'g'
  );

  if clean_username = '' or length(clean_username) < 2 then
    clean_username := 'user' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  raw_display := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    clean_username
  );

  insert into public.profiles (id, username, display_name, email)
  values (
    new.id,
    clean_username,
    raw_display,
    lower(trim(new.email))
  )
  on conflict (id) do nothing;

  return new;
end;
$$;
