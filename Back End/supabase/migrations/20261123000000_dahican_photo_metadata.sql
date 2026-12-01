with metadata(id, title, caption, credit, year, source_url) as (
  values
    (
      'media-import-dahican-shoreline-36386a017ec59a5a7c1e328e',
      'DAVAO ORIENTAL | Mati City Tour: Tourist Spots and Day Tour Itinerary',
      null,
      'www.rjdexplorer.com',
      '2026-10-03',
      'https://www.rjdexplorer.com/mati-city-tour-davao-oriental/'
    ),
    (
      'media-import-dahican-shoreline-8a1a75b48805b466c3888711',
      'Walking Along Dahican''s Long Shoreline',
      null,
      'www.rjdexplorer.com',
      '2026-10-02',
      'https://www.rjdexplorer.com/mati-city-tour-davao-oriental/'
    ),
    (
      'media-import-dahican-shoreline-f12c36ba3cc72cb60d677d51',
      'Enjoy the beach of Dahican',
      null,
      'www.rjdexplorer.com',
      '2026-10-02',
      'https://meanttogo.com/mati-travel-guide-things-to-do-sample-itinerary-budget/'
    ),
    (
      'media-import-dahican-shoreline-0efd6dc512fae9850934c0a2',
      'Enjoy the beach of Dahican',
      null,
      'rudedolfo.blogspot.com/',
      '2014-04-25',
      'https://rudedolfo.blogspot.com/2014/04/i-love-mati.html'
    ),
    (
      'media-import-dahican-shoreline-f2e7493e3cbf52b19e49edbd',
      'Renowned skimboarder Sonny "Aporbo" Bayogyog in action',
      null,
      'rudedolfo.blogspot.com/',
      '2014-04-25',
      'https://rudedolfo.blogspot.com/2014/04/i-love-mati.html'
    ),
    (
      'media-import-dahican-shoreline-8db58598c82adf52ae7bdd4f',
      'Bayogyog running to skim, at the background is the home of the Amihan Boys, a group of local skimboarders',
      null,
      'rudedolfo.blogspot.com/',
      '2014-04-25',
      'https://rudedolfo.blogspot.com/2014/04/i-love-mati.html'
    ),
    (
      'media-import-dahican-shoreline-64096014f2ff6f10d617c404',
      'Big Waves of Dahican.',
      'Big Waves of Dahican.

🗓️ 2011
📍 Dahican Beach, Barangay Dahican, City of Mati, Davao Oriental, Philippines

#beach #dahican #waves #cityofmati #maticity #davaooriental #mindanao #philippines #matiarchive',
      'matiarchive',
      '2011',
      'https://www.instagram.com/p/CrxSiyOv_TX/'
    ),
    (
      'media-import-dahican-shoreline-389d0b8df370c7bb13296ea8',
      'Dahican Beach',
      'Dahican Beach

🗓️ 1990s
📍 Barangay Dahican, City of Mati, Davao Oriental, Philippines

#dahican #dahicanbeach #beach #maticity #matidavaooriental #cityofmati #davaooriental #mindanao #philippines #retrospective #history #matiarchive #pacific #tropical #rural #1990s',
      'matiarchive',
      '1990s',
      'https://www.instagram.com/p/CrKTnnsBfWM/'
    ),
    (
      'media-import-dahican-shoreline-3b813fa563473eaf36f3f548',
      'Dahican Beach',
      'Before the influx of tourists, resorts, and tourism establishments, this is what the mostly undeveloped Dahican Beach looks like as seen in this photo from 2003.

#cityofmati #maticity #maticitydavaooriental #matidavaooriental #mati #davaooriental #mindanao #philippines #dahican #dahicanbeach #beach #rustic #pacific #beachfront #tourism #whitesand #throwback #matiarchive',
      'matiarchive',
      '2003',
      'https://www.instagram.com/p/CVFnwg_PZ5S/'
    ),
    (
      'media-import-dahican-shoreline-766e67f411b194e97be142c8',
      '6th Annual Skimboarding Competition',
      'The participants getting ready for the 6th Annual Skimboarding Competition on October 31, 2015 at Amihan sa Dahican area, Barangay Dahican. It''s one of the activities of the Sambuokan Festival 2015.

#cityofmati #maticity #maticitydavaooriental #matidavaooriental #davaooriental #mindanao #philippines #dahican #beach #skimboarding #skimboard #competition #matiarchive #skim #2015',
      'matiarchive',
      '2015',
      'https://www.instagram.com/p/CRrSXIZjpeb/'
    ),
    (
      'media-import-dahican-shoreline-de3b7ee394a9b612a547b306',
      'Skydiving',
      'The Dahican Beach served as the landing area for skydivers last November 22, 2015.

#matidavaooriental #cityofmati #mati #maticitydavaooriental #davaooriental #mindanao #philippines #skydiving #parachute #parachuting #dahican #beach #dahicanbeach #tourism #matiarchive #itsmorefuninthephilippines',
      'matiarchive',
      '2015-11-22',
      'https://www.instagram.com/p/CLtPlMEDJ3F/'
    ),
    (
      'media-import-dahican-shoreline-ac4c88876b7d8ed3d0ef9c20',
      'Dahican Beach',
      'Before the crowds and the influx of resorts, a quiet portion of Dahican Beach as pictured in 2011.

#maticity #dahican #dahicanbeach #beach #maticitydavaooriental #makeitmati #cityofmati #davaooriental #mindanao #philippines #tourism #pacificocean #pacific #matiarchive #touristspot #touristdestination #beachfront #nature #matidavaooriental',
      'matiarchive',
      '2011',
      'https://www.instagram.com/p/CKO02uaDNo4/'
    ),
    (
      'media-import-dahican-shoreline-0950a8d95b0df3a494d22577',
      'Dahican Beach',
      '"The Dahican white beach if tapped for tourism spot can be a surfer''s and beachcomber''s paradise."
- Dahican Beach (1970)

Perfect description of what Dahican Beach is today

#dahican #beach #cityofmati #davaooriental #mindanao #philippines #matiarchive #history #tourism #tourismph #makeitmati #mesmerizingmati #matimovement',
      'matiarchive',
      '1970',
      'https://www.instagram.com/p/CKO02uaDNo4/'
    )
)
update public.heritage_media as media
set
  title = metadata.title,
  caption = metadata.caption,
  credit = metadata.credit,
  year = metadata.year,
  source_url = metadata.source_url
from metadata
where media.id = metadata.id
  and media.site_id = 'dahican-shoreline'
  and media.type = 'photo';
