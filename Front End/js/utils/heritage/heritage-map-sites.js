/** Built & natural heritage map catalog — shared by visitor portal and admin */
const HERITAGE_MAP_COLORS = {
  built: "#ca8a04",
  natural: "#003f88",
};

const HERITAGE_GEOFENCE_DEFAULTS = {
  built: 50,
  natural: 100,
};

function heritageGeofenceRadius(site) {
  const configured = Number(site?.geofenceRadiusMeters);
  if (Number.isFinite(configured) && configured > 0) return configured;
  return HERITAGE_GEOFENCE_DEFAULTS[site?.category] || 50;
}

const HERITAGE_BARANGAY_NAMES = {
  central: "Central",
  dahican: "Dahican",
  badas: "Badas",
  bobon: "Bobon",
  sainz: "Sainz",
  "don-martin-marundan": "Don Martin Marundan",
  "pujada-bay": "Pujada Bay",
  tamisan: "Tamisan",
};

const HERITAGE_COORDINATE_OVERRIDES = {
  noventa: { lat: 6.866765, lng: 126.325185 },
  waniban: { lat: 6.8322894, lng: 126.2740039 },
  "oak-island": { lat: 6.7738539, lng: 126.283268 },
  "pujada-island": { lat: 6.7876834, lng: 126.2676343 },
  "pujada-bay": { lat: 6.8537128, lng: 126.2417618 },
};

/** Same records as index.html map — built & natural only */
const HERITAGE_MAP_SITES = [
  {
    id: "pylon",
    name: "Pylon Monument",
    category: "built",
    barangay: "Central",
    lat: 6.952258,
    lng: 126.216889,
    official: true,
    desc: "The Pylon Monument serves as a prominent gateway structure erected in memory of Mayor Luis G. Rabat, one of Mati's influential leaders. Standing as a symbolic entrance to the city, this monument commemorates the legacy of public service and dedication to community development that Mayor Rabat exemplified during his tenure. The monument represents the city's respect for its leaders and serves as a reminder of the values of governance and civic responsibility that continue to guide Mati's progress.",
    image:
      "assets/data/Built Heritage/Pylon Monument/Photographs/Old/Pylon.jpg",
  },
  {
    id: "centennial",
    name: "Centennial Clock and Pathway of Leaders",
    category: "built",
    barangay: "Central",
    lat: 6.9521319,
    lng: 126.2167824,
    official: true,
    desc: 'The Centennial Park and Pathway of Leaders, located within the City Hall Compound of Mati on Nazareno Street, Barangay Central, is a significant cultural landmark officially recognized under Resolution No. 61, Series of 2019. Conceptualized by the late Mayor Francisco G. Rabat and completed in 2003, the site serves to commemorate the 110th founding anniversary of the City of Mati while honoring the lineage of leadership that has shaped the community. The architectural centerpiece is a 25-foot clock tower featuring an arched entranceway inscribed with the year "1903" and flanked by full-bodied statues of city founders Hon. Juan Nazareno and Hon. Prudencio Garcia. The Pathway of Leaders is a concrete promenade lined with the bust statues of former elected and appointed mayors, integrated into a landscaped environment that also features a monument to the national hero, Jose Rizal. As a public heritage site, it stands as a testament to the city\'s historical journey, preserved in excellent condition for the inspiration and education of its citizens.',
    image:
      "assets/data/Built Heritage/Centennial Clock and Pathway of Leaders/Photographs/New/1000067853.jpg",
  },
  {
    id: "city-hall",
    name: "City Hall",
    category: "built",
    barangay: "Central",
    lat: 6.9519495,
    lng: 126.2162107,
    official: true,
    desc: "The City Hall of Mati serves as the seat of the City Government of Mati, located on Nazareno Street in Barangay Central. This administrative building houses the various departments and offices that manage the city's governance, public services, and development initiatives. As the center of local government operations, it represents the institutional foundation of Mati's civic administration and serves as the primary venue for official functions, public hearings, and governmental proceedings that shape the city's policies and programs.",
    image: "assets/data/Built Heritage/City Hall/Photographs/Old/City Hall.jpg",
  },
  {
    id: "mfgr",
    name: "MFGR Park & Baywalk",
    category: "built",
    barangay: "Central",
    lat: 6.9501027,
    lng: 126.2168461,
    geofenceRadiusMeters: 150,
    official: true,
    desc: "Mayor Francisco G. Rabat Park and Baywalk is a scenic waterfront destination overlooking Pujada Bay, named in honor of the late mayor who contributed significantly to Mati's development. The features a beautifully landscaped park area with walking paths, benches, and viewing areas where visitors can enjoy panoramic views of the bay, especially during sunset. The baywalk provides a leisurely promenade along the shoreline, making it a popular spot for exercise, relaxation, and community gatherings. This recreational space exemplifies the city's commitment to providing public amenities that enhance quality of life while showcasing the natural beauty of Mati's coastal environment.",
    image:
      "assets/data/Built Heritage/MFGR Park and Baywalk/Map/map_baywalk.jpg",
  },
  {
    id: "subangan",
    name: "Subangan Museum",
    category: "built",
    barangay: "Central",
    lat: 6.94425,
    lng: 126.248333,
    official: true,
    desc: "Subangan Museum is the provincial museum of Davao Oriental, serving as a cultural repository that showcases the rich heritage and natural history of the province. The museum features the famous skeletal remains of Davor, a 43-foot whale that became an iconic symbol of marine conservation in the region. Beyond its natural history exhibits, Subangan Museum houses extensive collections highlighting Mandaya indigenous culture, traditional artifacts, and the historical narrative of Davao Oriental. The museum serves as an educational institution and tourist attraction, providing visitors with insights into the province's diverse cultural tapestry and ecological treasures.",
    image:
      "assets/data/Built Heritage/Provincial Capitol of Davao Oriental/Photographs/New/Capitol White House1.jpg",
  },
  {
    id: "capitol",
    name: "Provincial Capitol of Davao Oriental",
    category: "built",
    barangay: "Central",
    lat: 6.9483186,
    lng: 126.2271687,
    official: false,
    desc: "The Provincial Capitol of Davao Oriental serves as the administrative center of the provincial government, located within Mati City. This government complex houses the offices of the provincial governor, provincial board members, and various department heads who oversee the governance and development of Davao Oriental. The capitol building represents the seat of provincial power and is where important policy decisions, legislative sessions, and administrative functions take place. As a government center, it plays a crucial role in delivering public services and implementing programs that benefit the province's constituents across its municipalities.",
    image:
      "assets/data/Built Heritage/Provincial Capitol of Davao Oriental/Photographs/Old/Capitol White House.jpg",
  },
  {
    id: "old-mansion",
    name: "Provincial Capitol Old Mansion",
    category: "built",
    barangay: "Central",
    lat: 6.9488077,
    lng: 126.22639,
    official: false,
    desc: "The Provincial Capitol Old Mansion is a historic structure linked to the governance history of Davao Oriental. This heritage building represents an earlier era of provincial administration and stands as an architectural reminder of the region's political evolution. The mansion's historical significance lies in its connection to the early governance structures that shaped Davao Oriental before the construction of the modern capitol complex. As a preserved heritage structure, it offers insights into the architectural styles and administrative practices of the past, contributing to the understanding of the province's institutional development.",
    image:
      "assets/data/Built Heritage/Provincial Capitol Old Mansion/Photographs/Old/Capitol Old Mansion.jpg",
  },
  {
    id: "gabaldon",
    name: "Gabaldon Structure (RRMCES-1)",
    category: "built",
    barangay: "sainz",
    lat: 6.955,
    lng: 126.219444,
    official: true,
    desc: "Heritage Gabaldon school building of Roxas Memorial Colleges.",
    image:
      "assets/data/Built Heritage/Gabaldon Structure of RRMCES-1/Photographs/Old/Central Gabaldon.jpg",
  },
  {
    id: "noventa",
    name: "Noventa Ancestral House",
    category: "built",
    barangay: "Bobon",
    lat: 6.866765,
    lng: 126.325185,
    official: true,
    desc: "Preserved ancestral house in Barangay Bobon.",
    image:
      "assets/data/Built Heritage/Noventa Ancestral House/Photographs/2023-09-12 11-22.jpg",
  },
  {
    id: "ompo",
    name: "OMPO sa Tampat sa Baguidan",
    category: "built",
    barangay: "Bobon",
    lat: 6.84,
    lng: 126.33,
    official: true,
    desc: "Indigenous graveyard and cultural landmark in Barangay Bobon.",
    image:
      "assets/data/Built Heritage/OMPO sa Tampat sa Baguidan/Photographs/Old/J2048x1536-00654.jpg",
  },
  {
    id: "menzi",
    name: "Menzi Visitors Information Center",
    category: "built",
    barangay: "Dahican",
    lat: 6.927318,
    lng: 126.281047,
    official: true,
    desc: "Visitor center and campsite along Dahican shoreline.",
    image:
      "assets/data/Built Heritage/Menzi Visitors Information Center/Photographs/New/J6000x4000-00293.jpg",
  },
  {
    id: "dahican-shoreline",
    name: "Dahican Shoreline",
    category: "natural",
    barangay: "Dahican",
    lat: 6.9243488,
    lng: 126.2808986,
    official: false,
    desc: "Seven-kilometer stretch of white sand and turquoise waters — sea turtle sanctuary and hub for skimboarding and surfing.",
    image:
      "assets/data/Built Heritage/Menzi Visitors Information Center/Photographs/New/J6000x4000-00289.jpg",
  },
  {
    id: "guang-guang",
    name: "Guang-guang Mangrove Nature Reserve Park",
    category: "natural",
    barangay: "Dahican",
    lat: 6.9154687,
    lng: 126.2617709,
    official: false,
    desc: "201-hectare mangrove sanctuary in Barangay Dahican with boardwalks and an Environmental and Ecotourism Center.",
    image:
      "assets/data/Natural Heritage/Guang-guang Mangrove Nature Reserve Park/Photographs/d.jpg",
  },
  {
    id: "mamacao",
    name: "Mamacao Tree",
    category: "natural",
    barangay: "Bobon",
    lat: 6.865,
    lng: 126.3227778,
    official: true,
    desc: "Living heritage tree (Dracontomelon dao) in Purok Mamacaw, Barangay Bobon — a resilient symbol of Mati's natural and cultural history.",
    image:
      "assets/data/Natural Heritage/Mamacao Tree/Photographs/J2048x1536-00472.jpg",
  },
  {
    id: "oak-island",
    name: "Oak Island",
    category: "natural",
    barangay: "Lawigan",
    lat: 6.7738539,
    lng: 126.283268,
    official: false,
    desc: "Vanishing white-sand bar in Pujada Bay that emerges at low tide — a premier snorkeling and island-hopping destination.",
    image: "assets/data/Natural Heritage/Oak Island/Photographs/Oak-Island.jpg",
  },
  {
    id: "pujada-bay",
    name: "Pujada Bay",
    category: "natural",
    barangay: "Central",
    lat: 6.8537128,
    lng: 126.2417618,
    official: false,
    desc: "Majestic cove with turquoise waters, coral reefs, seagrass beds, and mangrove forests linking Mount Hamiguitan to the Pacific.",
    image:
      "assets/data/Natural Heritage/Oak Island/Photographs/Oak & Pujada island.JPG",
  },
  {
    id: "pujada-island",
    name: "Pujada Island",
    category: "natural",
    barangay: "Lawigan",
    lat: 6.7876834,
    lng: 126.2676343,
    official: false,
    desc: "157-hectare protected island at the mouth of Pujada Bay with lush forests, white-sand coves, and vibrant coral reefs.",
    image:
      "assets/data/Natural Heritage/Pujada Island/Photographs/pujada island 1.jpg",
  },
  {
    id: "taytay-daga",
    name: "Taytay Daga (Sleeping Dinosaur)",
    category: "natural",
    barangay: "Badas",
    lat: 6.886209,
    lng: 126.184072,
    official: true,
    desc: "579-hectare landform in Sitio Baso, Barangay Badas, resembling a dinosaur resting on Pujada Bay — protected under Resolution No. 61, Series of 2019.",
    image:
      "assets/data/Natural Heritage/Taytay Daga (Sleeping Dinosaur)/Photographs/Sleeping.jpg",
  },
  {
    id: "waniban",
    name: "Waniban Island",
    category: "natural",
    barangay: "Tamisan",
    lat: 6.8322894,
    lng: 126.2740039,
    official: false,
    desc: "Four-hectare white-sand islet in Pujada Bay — part of Mati's Tri-Island hopping circuit, a short boat ride from Barangay Tamisan.",
    image: "assets/data/GALLERY/Waniban-island.jpg",
  },
];

const HERITAGE_COORDINATES_BY_ID = Object.fromEntries(
  HERITAGE_MAP_SITES.map((site) => [site.id, { lat: site.lat, lng: site.lng }]),
);

function heritageBarangayLabel(id) {
  return HERITAGE_BARANGAY_NAMES[id] || id;
}

function createHeritagePhotoIcon(site, size = 36) {
  const siteName = String(site.name || "Heritage site")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

  return L.divIcon({
    className: "heritage-marker-wrap",
    html: `<svg class="heritage-photo-marker ${site.category}" style="width:${size}px;height:${size * 1.2}px" viewBox="0 0 24 30" role="img" aria-label="${siteName}"><path d="M12 29s-9.5-9.1-9.5-17A9.5 9.5 0 1 1 21.5 12C21.5 19.9 12 29 12 29Z"></path><circle cx="12" cy="12" r="3.25" fill="#fff"></circle></svg>
          <span class="heritage-marker-label">${siteName}</span>`,
    iconSize: [size, size * 1.2],
    iconAnchor: [size / 2, size * 1.2],
    popupAnchor: [0, -size * 1.2],
  });
}

function buildHeritageMapPopup(site, options = {}) {
  const color = HERITAGE_MAP_COLORS[site.category] || "#475569";
  const label =
    site.category === "built" ? "Built Heritage" : "Natural Heritage";
  const imgSrc = site.image ? encodeURI(site.image) : "";
  const adminBtn =
    options.admin && site.id
      ? `<button type="button" class="map-popup-admin-btn" data-map-site="${site.id}">Manage site</button>`
      : "";

  return `
    <div>
      ${imgSrc ? `<img class="map-popup-photo" src="${imgSrc}" alt="${site.name}" />` : ""}
      <span class="map-popup-cat" style="background:${color}22;color:${color}">${label}</span>
      <div class="map-popup-title">${site.name}</div>
      <div class="map-popup-desc" style="font-size:0.7rem;color:#94a3b8;margin-bottom:0.35rem">Brgy. ${heritageBarangayLabel(site.barangay)} · Mati City</div>
      ${adminBtn}
    </div>
  `;
}

function isMapCategory(category) {
  return category === "built" || category === "natural";
}

function adminSiteToMapSite(site) {
  if (!isMapCategory(site.category)) return null;
  const lat = Number(site.lat);
  const lng = Number(site.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    id: site.id,
    name: site.name,
    category: site.category,
    categoryLabel: site.categoryLabel || "",
    heritageCategory: site.heritageCategory || "",
    ownership: site.ownership || "",
    location: site.location || "",
    barangay: site.barangay || "central",
    lat,
    lng,
    desc: site.description || "",
    image: site.cover || "",
    official: false,
  };
}

function mergeMapSite(base, admin) {
  if (!isMapCategory(admin.category) && admin.category) return null;
  const lat =
    admin.lat != null && admin.lat !== "" ? Number(admin.lat) : base.lat;
  const lng =
    admin.lng != null && admin.lng !== "" ? Number(admin.lng) : base.lng;
  return {
    ...base,
    name: admin.name || base.name,
    category: isMapCategory(admin.category) ? admin.category : base.category,
    categoryLabel: admin.categoryLabel || base.categoryLabel || "",
    heritageCategory: admin.heritageCategory || base.heritageCategory || "",
    ownership: admin.ownership || base.ownership || "",
    location: admin.location || base.location || "",
    lat,
    lng,
    desc:
      admin.description && admin.description.trim() !== ""
        ? admin.description
        : base.desc,
    image: admin.cover || base.image,
  };
}

function getHeritageMapDisplaySites() {
  const byId = new Map(
    HERITAGE_MAP_SITES.map((site) => [site.id, { ...site }]),
  );

  if (typeof MatiAdminStore !== "undefined") {
    const adminSites = MatiAdminStore.getAllSites();

    // Only apply admin store logic if it has data loaded
    if (adminSites && adminSites.length > 0) {
      const activeIds = new Set(adminSites.map((s) => s.id));

      HERITAGE_MAP_SITES.forEach((base) => {
        // The visitor portal loads the built admin catalog, but not GALLERY_SITES.
        // Keep static natural map records when that catalog is unavailable.
        if (!activeIds.has(base.id) && base.category === "built") {
          byId.delete(base.id);
        }
      });

      adminSites.forEach((adminSite) => {
        if (!isMapCategory(adminSite.category)) return;

        if (byId.has(adminSite.id)) {
          const merged = mergeMapSite(byId.get(adminSite.id), adminSite);
          if (merged) byId.set(adminSite.id, merged);
        } else {
          const added = adminSiteToMapSite(adminSite);
          if (added) byId.set(adminSite.id, added);
        }
      });
    }
  }

  return [...byId.values()]
    .map((site) => {
      const override = HERITAGE_COORDINATE_OVERRIDES[site.id];
      return override ? { ...site, ...override } : site;
    })
    .filter(
      (site) =>
        !String(site.id || "").startsWith("draft-") &&
        isMapCategory(site.category) &&
        Number.isFinite(site.lat) &&
        Number.isFinite(site.lng),
    );
}
