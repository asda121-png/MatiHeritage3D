-- Rename the non-admin profile role from 'player' to 'user'.
alter table public.profiles
  drop constraint if exists profiles_role_check;

update public.profiles
set role = 'user'
where role = 'player';

alter table public.profiles
  alter column role set default 'user';

alter table public.profiles
  add constraint profiles_role_check check (role in ('user', 'admin'));
