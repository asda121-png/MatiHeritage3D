update public.heritage_sites
set cover = 'data/Built Heritage/Subangan Museum/Photographs/New/images (7).jpg'
where id = 'subangan'
  and cover = 'data/Built Heritage/Provincial Capitol of Davao Oriental/Photographs/New/Capitol White House1.jpg';

update public.heritage_media
set src = 'data/Built Heritage/Provincial Capitol of Davao Oriental/Photographs/Old/Capitol White House1.jpg'
where id = 'capitol-photo-capitol-white-house1-jpg-kju3hk'
  and site_id = 'capitol'
  and src = 'data/Built Heritage/Provincial Capitol of Davao Oriental/Photographs/New/Capitol White House1.jpg';
