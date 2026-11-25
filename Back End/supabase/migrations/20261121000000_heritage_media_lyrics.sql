-- Allow audio recordings to store optional lyrics metadata.
alter table public.heritage_media
  add column if not exists lyrics jsonb;
