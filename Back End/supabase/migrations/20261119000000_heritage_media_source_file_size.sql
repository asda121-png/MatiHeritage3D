-- Add source_url and file_size to heritage_media
-- Required by _backend/supabase-api.js mediaToRow/mediaFromRow
-- (photo/video metadata: source link + auto file size)

alter table public.heritage_media
  add column if not exists source_url text,
  add column if not exists file_size bigint;
