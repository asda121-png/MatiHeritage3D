/**
 * Standalone barangay-level heritage distribution map.
 * Renders Mati City's 26 barangay boundaries (PSGC 2026-3q,
 * faeldon/philippines-json-maps, MIT), with western edges aligned to OSM
 * relation 1507186, as a flat SVG choropleth — no basemap, markers, or Leaflet.
 */
const MatiBarangayDistribution = (() => {
  const GEOJSON_GLOBAL = "MATI_BARANGAY_GEOJSON";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const CITYWIDE = "__citywide__";
  const UNASSIGNED = "__unassigned__";

  // Map units per degree — chosen so the larger span is ~1400 units,
  // keeping label sizes stable regardless of the dynamic viewBox.
  const MAP_UNITS = 1600;
  const VIEW_PAD = 30;

  // OpenStreetMap Pujada Bay relation 12905641 label point.
  const PUJADA_BAY_CENTER = { lng: 126.2417618, lat: 6.8537128 };
  // Pseudo-zone slugs used by HERITAGE_MAP_SITES that are not official
  // barangays. "pujada-bay" intentionally resolves to null so coordinates
  // decide via point-in-polygon.
  const SLUG_TO_BARANGAY = {
    central: "Central",
    dahican: "Dahican",
    badas: "Badas",
    bobon: "Bobon",
    sainz: "Sainz",
    "don-martin-marundan": "Don Martin Marundan",
    tamisan: "Tamisan",
    "pujada-bay": null,
    lawigan: "Lawigan",
    Lawigan: "Lawigan",
    dahican: "Dahican",
    Dahican: "Dahican",
    bobon: "Bobon",
    Bobon: "Bobon",
    badas: "Badas",
    Badas: "Badas",
  };

  // Every barangay is labelled the same way: its name and site count, level
  // and at one size (viewBox units), inside its own boundary.
  const LABEL_SIZE = 13;
  const BAY_LABEL_SIZE = 14;

  // Per-barangay nudges for labels that crossed a boundary (viewBox units).
  const LABEL_TWEAKS = {
    "Don Salvador Lopez, Sr.": { dx: -8, dy: -16 },
    Sainz: { dx: 12 },
    Central: { dy: 16 },
    "Don Martin Marundan": { dx: -4, dy: 8 },
    Macambol: { dx: 8, dy: -8 },
  };


  // Choropleth in the map page's palette (map-page.css: --mint #eef3fb up to
  // --forest #00509d). Hover and selection use its gold (--amber) in CSS.
  const COUNT_CLASSES = [
    { max: 0, fill: "#eef3fb" },
    { max: 1, fill: "#c7d9f1" },
    { max: 2, fill: "#93b6e6" },
    { max: 3, fill: "#4a7fd4" },
    { max: Infinity, fill: "#00509d" },
  ];
  const BORDER_COLOR = "#8aa9cf";

  // Keep the official geometry; hide its Ivy Islet part and disable Pujada hover.
  const HIDDEN_DISTRIBUTION_PARTS = { Macambol: new Set([0]) };
  const NON_INTERACTIVE_DISTRIBUTION_PARTS = { Macambol: new Set([1]) };
  const EMPTY_PART_SET = new Set();
  // The PSGC Taguibo polygon leaves a gap to the OSM city boundary.
  const TAGUIBO_OSM_BOUNDARY_EXTENSION = [
    [126.18342304026262, 7.0506856469562385],
    [126.1613702, 7.0376479],
    [126.1527442, 7.0314721],
    [126.14804323197275, 7.0262794488850915],
    [126.1554754890001, 7.025448394000022],
    [126.16551426, 7.028131108000025],
  ];
  const SANGHAY_OSM_BOUNDARY_START = [126.14804323197278, 7.026279448885131];
  const SANGHAY_OSM_BOUNDARY_CITY_START = [126.1469579, 7.0250806];
  const SANGHAY_LIBUDON_JUNCTION = [126.124903, 6.9530365];
  const LIBUDON_DANAO_JUNCTION = [126.1124226, 6.9359138];
  const DANAO_OSM_BOUNDARY_POINTS = [
    [126.10899185971795, 6.9269985167742165],
    [126.11195269092819, 6.918958744973558],
  ];

  let geo = null; // { items, index }
  let stats = new Map();
  let citywideCount = 0;
  let unassignedCount = 0;
  let totalRecords = 0;
  let renderSeq = 0;
  let selectedName = null;
  let activeView = { w: 1400, h: 1000 };

  function slugify(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function extendTaguiboToCityBoundary(rings) {
    const outer = rings[0];
    if (!Array.isArray(outer)) return rings;
    const edgeIndex = outer.findIndex(
      (point, index) =>
        Math.abs(point[0] - 126.18418734200009) < 1e-7 &&
        Math.abs(point[1] - 7.051648218000025) < 1e-7 &&
        Math.abs(outer[index + 1]?.[0] - 126.16551426) < 1e-7 &&
        Math.abs(outer[index + 1]?.[1] - 7.028131108000025) < 1e-7,
    );
    if (edgeIndex < 0) {
      console.warn(
        "Taguibo geometry no longer matches the OSM boundary correction.",
      );
      return rings;
    }

    return [
      [
        ...outer.slice(0, edgeIndex + 1),
        ...TAGUIBO_OSM_BOUNDARY_EXTENSION,
        ...outer.slice(edgeIndex + 2),
      ],
      ...rings.slice(1),
    ];
  }

  function snapWesternBoundaryJunctions(rings) {
    const snaps = [
      {
        from: [126.126011775, 6.952864332],
        to: SANGHAY_LIBUDON_JUNCTION,
      },
      {
        from: [126.1125711, 6.9357411],
        to: LIBUDON_DANAO_JUNCTION,
      },
    ];
    return rings.map((ring) =>
      ring.map((point) => {
        const snap = snaps.find(
          ({ from }) =>
            Math.abs(point[0] - from[0]) < 1e-7 &&
            Math.abs(point[1] - from[1]) < 1e-7,
        );
        return snap ? snap.to : point;
      }),
    );
  }

  function findCoordinateIndex(ring, coordinate) {
    return ring.findIndex(
      (point) =>
        Math.abs(point[0] - coordinate[0]) < 1e-7 &&
        Math.abs(point[1] - coordinate[1]) < 1e-7,
    );
  }

  function correctSanghayBoundary(rings) {
    const outer = rings[0];
    const cityRing = window.MATI_CITY_GEOJSON?.coordinates?.[0];
    const junctionIndex = findCoordinateIndex(
      outer,
      SANGHAY_LIBUDON_JUNCTION,
    );
    const cityStartIndex = cityRing
      ? findCoordinateIndex(cityRing, SANGHAY_OSM_BOUNDARY_CITY_START)
      : -1;
    const cityJunctionIndex = cityRing
      ? findCoordinateIndex(cityRing, SANGHAY_LIBUDON_JUNCTION)
      : -1;
    if (
      !Array.isArray(cityRing) ||
      junctionIndex < 0 ||
      cityStartIndex < 0 ||
      cityJunctionIndex <= cityStartIndex
    ) {
      console.warn("Sanghay geometry no longer matches the OSM boundary correction.");
      return rings;
    }

    return [
      [
        ...outer.slice(0, 3),
        SANGHAY_OSM_BOUNDARY_START,
        ...cityRing.slice(cityStartIndex, cityJunctionIndex + 1),
        ...outer.slice(junctionIndex + 1),
      ],
      ...rings.slice(1),
    ];
  }

  function correctLibudonBoundary(rings) {
    const outer = rings[0];
    const cityRing = window.MATI_CITY_GEOJSON?.coordinates?.[0];
    const startIndex = findCoordinateIndex(outer, SANGHAY_LIBUDON_JUNCTION);
    const endIndex = findCoordinateIndex(outer, LIBUDON_DANAO_JUNCTION);
    const cityStartIndex = cityRing
      ? findCoordinateIndex(cityRing, SANGHAY_LIBUDON_JUNCTION)
      : -1;
    const cityEndIndex = cityRing
      ? findCoordinateIndex(cityRing, LIBUDON_DANAO_JUNCTION)
      : -1;
    if (
      !Array.isArray(cityRing) ||
      startIndex < 0 ||
      endIndex <= startIndex ||
      cityStartIndex < 0 ||
      cityEndIndex <= cityStartIndex
    ) {
      console.warn("Libudon geometry no longer matches the OSM boundary correction.");
      return rings;
    }

    return [
      [
        ...outer.slice(0, startIndex + 1),
        ...cityRing.slice(
          cityStartIndex + 1,
          cityEndIndex + 1,
        ),
        ...outer.slice(endIndex + 1),
      ],
      ...rings.slice(1),
    ];
  }

  function correctDanaoBoundary(rings) {
    const outer = rings[0];
    const cityRing = window.MATI_CITY_GEOJSON?.coordinates?.[0];
    const sharedIndex = findCoordinateIndex(outer, LIBUDON_DANAO_JUNCTION);
    const citySharedIndex = cityRing
      ? findCoordinateIndex(cityRing, LIBUDON_DANAO_JUNCTION)
      : -1;
    const nextIndex = findCoordinateIndex(outer, [
      126.1146803,
      6.9183112,
    ]);
    if (
      !Array.isArray(cityRing) ||
      sharedIndex < 0 ||
      citySharedIndex < 0 ||
      nextIndex <= sharedIndex
    ) {
      console.warn("Danao geometry no longer matches the OSM boundary correction.");
      return rings;
    }

    return [
      [
        ...outer.slice(0, sharedIndex + 1),
        ...cityRing.slice(citySharedIndex + 1),
        ...DANAO_OSM_BOUNDARY_POINTS,
        ...outer.slice(nextIndex),
      ],
      ...rings.slice(1),
    ];
  }

  function correctBarangayBoundary(name, rings) {
    if (name === "Taguibo") return extendTaguiboToCityBoundary(rings);
    if (!["Sanghay", "Libudon", "Danao"].includes(name)) return rings;
    const snapped = snapWesternBoundaryJunctions(rings);
    if (name === "Sanghay") return correctSanghayBoundary(snapped);
    if (name === "Libudon") return correctLibudonBoundary(snapped);
    if (name === "Danao") return correctDanaoBoundary(snapped);
    return snapped;
  }

  function normalizeKey(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "");
  }

  function parseGeoJSON() {
    const geojson = window[GEOJSON_GLOBAL];
    if (!geojson || !Array.isArray(geojson.features)) return null;

    const items = [];
    const index = new Map();

    geojson.features.forEach((feature) => {
      const props = feature.properties || {};
      const name = String(props.adm4_en || props.NAME || "").trim();
      if (!name) return;

      const geometry = feature.geometry || {};
      const isMulti = geometry.type === "MultiPolygon";
      if (geometry.type !== "Polygon" && !isMulti) return;
      if (!Array.isArray(geometry.coordinates)) return;
      const rings = !isMulti
        ? correctBarangayBoundary(name, geometry.coordinates)
        : geometry.coordinates;
      const item = {
        name,
        slug: slugify(name),
        psgc: props.adm4_psgc != null ? String(props.adm4_psgc) : "",
        type: isMulti ? "MultiPolygon" : "Polygon",
        isIsland: props.geo_level === "Island",
        labelOnly: props.display_label_only === true,
        // Polygon: rings = [outer, ...holes]; MultiPolygon: rings = [poly, ...]
        rings,
      };
      items.push(item);
      if (!item.isIsland) {
        index.set(normalizeKey(name), name);
        index.set(slugify(name), name);
      }
    });

    Object.entries(SLUG_TO_BARANGAY).forEach(([slug, official]) => {
      index.set(slug, official);
    });

    return items.length ? { items, index } : null;
  }

  function ensureData() {
    if (geo) return true;
    geo = parseGeoJSON();
    return Boolean(geo);
  }

  function normalizeDeclared(value) {
    if (!ensureData()) return null;
    const raw = String(value || "").trim();
    if (!raw) return null;

    if (/all\s+barangays|citywide|entire\s+city|whole\s+city/i.test(raw)) {
      return CITYWIDE;
    }

    const tagged = raw.match(/(?:brgy\.?|barangay)\s+([a-z][a-z0-9 .'’-]*)/i);
    if (tagged) {
      const candidate = tagged[1].split(",")[0].trim();
      const hit = geo.index.get(normalizeKey(candidate));
      if (hit) return hit;
    }

    const direct = geo.index.get(normalizeKey(raw));
    if (direct) return direct;

    const slugHit = geo.index.get(slugify(raw));
    if (slugHit) return slugHit;

    return null;
  }

  function ringContains(ring, lng, lat) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0];
      const yi = ring[i][1];
      const xj = ring[j][0];
      const yj = ring[j][1];
      const intersect =
        yi > lat !== yj > lat &&
        lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function polygonContains(item, lng, lat) {
    const polys =
      item.type === "Polygon" ? [item.rings] : item.rings;
    return polys.some((poly) => {
      const outer = poly[0];
      if (!outer || !ringContains(outer, lng, lat)) return false;
      return !poly.slice(1).some((hole) => ringContains(hole, lng, lat));
    });
  }

  function pointInPolygon(lng, lat) {
    if (!ensureData()) return null;
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
    for (const item of geo.items) {
      if (!item.isIsland && polygonContains(item, lng, lat)) return item.name;
    }
    return null;
  }

  function siteCategory(site) {
    const category = String(site?.category || "").toLowerCase();
    if (category === "built" || category === "natural") return category;
    return "intangible";
  }

  function siteLatLng(site) {
    const lat = Number(site?.lat);
    const lng = Number(site?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat === 0 && lng === 0) return null;
    return { lat, lng };
  }

  function emptyCounts() {
    return { total: 0, built: 0, intangible: 0, natural: 0 };
  }

  function bump(counts, category) {
    counts.total += 1;
    if (category === "built") counts.built += 1;
    else if (category === "natural") counts.natural += 1;
    else counts.intangible += 1;
  }

  function attributeRecord(record) {
    const candidates = [record.declared, record.location, record.barangay];
    for (const candidate of candidates) {
      const declared = normalizeDeclared(candidate);
      if (declared) return declared;
    }

    const coords = siteLatLng(record);
    if (coords) {
      const hit = pointInPolygon(coords.lng, coords.lat);
      if (hit) return hit;
    }

    // Coordinate-less intangible practices are inherently citywide.
    if (siteCategory(record) === "intangible") return CITYWIDE;
    return UNASSIGNED;
  }

  function computeStats(records) {
    if (!ensureData()) return;
    const next = new Map(geo.items.map((item) => [item.name, emptyCounts()]));
    let citywide = 0;
    let unassigned = 0;

    (records || []).forEach((record) => {
      const target = attributeRecord(record);
      if (target === CITYWIDE) {
        citywide += 1;
        return;
      }
      if (target === UNASSIGNED || !next.has(target)) {
        unassigned += 1;
        return;
      }
      bump(next.get(target), siteCategory(record));
    });

    stats = next;
    citywideCount = citywide;
    unassignedCount = unassigned;
    totalRecords =
      citywide +
      unassigned +
      [...next.values()].reduce((sum, counts) => sum + counts.total, 0);
  }

  function countClass(total) {
    for (const entry of COUNT_CLASSES) {
      if (total <= entry.max) return entry;
    }
    return COUNT_CLASSES[COUNT_CLASSES.length - 1];
  }

  async function loadRecords({ force = false } = {}) {
    if (
      typeof MatiHeritageData === "undefined" ||
      typeof MatiHeritageData.getMapSites !== "function"
    ) {
      return [];
    }

    const [mapSites, intangible] = await Promise.all([
      MatiHeritageData.getMapSites({ force }),
      typeof MatiHeritageData.loadSitesByCategory === "function"
        ? MatiHeritageData.loadSitesByCategory("intangible", { force })
        : Promise.resolve([]),
    ]);

    const records = (mapSites || []).map((site) => ({
      id: site.id,
      name: site.name,
      category: site.category,
      lat: site.lat,
      lng: site.lng,
      declared: site.barangay,
      location: site.barangay,
    }));

    (intangible || []).forEach((site) => {
      records.push({
        id: site.id,
        name: site.name,
        category: "intangible",
        lat: site.lat,
        lng: site.lng,
        declared: site.barangay || "",
        location: site.location || "",
      });
    });

    return records;
  }

  // ── SVG geometry helpers ────────────────────────────────────────────────

  function ringArea(ring) {
    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      area += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
    }
    return Math.abs(area / 2);
  }

  function itemArea(item) {
    const polys = item.type === "Polygon" ? [item.rings] : item.rings;
    return polys.reduce((sum, poly) => sum + ringArea(poly[0]), 0);
  }

  function ringCentroid(ring) {
    let cx = 0;
    let cy = 0;
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
      a += cross;
      cx += (ring[j][0] + ring[i][0]) * cross;
      cy += (ring[j][1] + ring[i][1]) * cross;
    }
    a /= 2;
    if (Math.abs(a) < 1e-12) {
      const n = ring.length;
      return {
        x: ring.reduce((s, p) => s + p[0], 0) / n,
        y: ring.reduce((s, p) => s + p[1], 0) / n,
      };
    }
    return { x: cx / (6 * a), y: cy / (6 * a) };
  }

  /** Largest polygon's outer ring → centroid; fall back to a grid point inside. */
  function labelPoint(item) {
    const polys =
      item.type === "Polygon" ? [item.rings] : item.rings;
    const largest = polys.reduce((best, poly) =>
      ringArea(poly[0]) > ringArea(best[0]) ? poly : best,
    );
    const outer = largest[0];
    const c = ringCentroid(outer);

    const lngs = outer.map((p) => p[0]);
    const lats = outer.map((p) => p[1]);
    const minX = Math.min(...lngs);
    const maxX = Math.max(...lngs);
    const minY = Math.min(...lats);
    const maxY = Math.max(...lats);

    const inside = (x, y) => ringContains(outer, x, y);
    if (inside(c.x, c.y)) return c;

    // Concave polygon: scan a coarse interior grid, pick inside point nearest centroid.
    let best = null;
    let bestDist = Infinity;
    const steps = 14;
    for (let i = 1; i < steps; i++) {
      for (let j = 1; j < steps; j++) {
        const x = minX + ((maxX - minX) * i) / steps;
        const y = minY + ((maxY - minY) * j) / steps;
        if (!inside(x, y)) continue;
        const d = (x - c.x) ** 2 + (y - c.y) ** 2;
        if (d < bestDist) {
          bestDist = d;
          best = { x, y };
        }
      }
    }
    return best || c;
  }

  function itemBounds(item) {
    const polys = item.type === "Polygon" ? [item.rings] : item.rings;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    polys.forEach((poly) =>
      poly.forEach((ring) =>
        ring.forEach(([x, y]) => {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }),
      ),
    );
    return { minX, minY, maxX, maxY };
  }

  // ── Rendering ───────────────────────────────────────────────────────────

  function computeProjection() {
    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    geo.items.forEach((item) => {
      const b = itemBounds(item);
      if (b.minX < minLng) minLng = b.minX;
      if (b.maxX > maxLng) maxLng = b.maxX;
      if (b.minY < minLat) minLat = b.minY;
      if (b.maxY > maxLat) maxLat = b.maxY;
    });
    const lngSpan = Math.max(maxLng - minLng, 1e-6);
    const latSpan = Math.max(maxLat - minLat, 1e-6);
    const longitudeScale = Math.cos(
      (((minLat + maxLat) / 2) * Math.PI) / 180,
    );
    const projectedLngSpan = lngSpan * longitudeScale;
    const unit = MAP_UNITS / Math.max(projectedLngSpan, latSpan);
    const w = projectedLngSpan * unit;
    const h = latSpan * unit;
    return {
      viewBox: `${-VIEW_PAD} ${-VIEW_PAD} ${w + VIEW_PAD * 2} ${h + VIEW_PAD * 2}`,
      viewW: w + VIEW_PAD * 2,
      viewH: h + VIEW_PAD * 2,
      unit,
      project(lng, lat) {
        return [
          (lng - minLng) * longitudeScale * unit,
          (maxLat - lat) * unit,
        ];
      },
    };
  }

  function ringPath(ring, project) {
    return ring
      .map(([lng, lat], i) => {
        const [x, y] = project(lng, lat);
        return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ") + " Z";
  }

  function polygonPathData(polygon, project) {
    return polygon.map((ring) => ringPath(ring, project)).join(" ");
  }

  function wrapName(name, maxChars) {
    const words = String(name).split(/\s+/);
    const lines = [];
    let current = "";
    words.forEach((word) => {
      const next = current ? `${current} ${word}` : word;
      if (next.length <= maxChars || !current) {
        current = next;
      } else {
        lines.push(current);
        current = word;
      }
    });
    if (current) lines.push(current);
    return lines.slice(0, 3);
  }

  /**
   * Place every barangay's name level, at one size, inside its own boundary
   * as far as room allows and as near its centre as possible. Smallest
   * barangays choose first; a label never overlaps another label or the
   * reserved boxes.
   * jobs: [{ name, count, polys, cx, cy, area }] in viewBox units.
   * Returns Map name -> { x, y, nameLines }.
   */
  function placeBarangayLabels(jobs, reserved, size) {
    const lineHeight = size * 1.15;
    const placed = [...reserved];
    const result = new Map();
    const overlaps = (box) =>
      placed.some(
        (other) =>
          box.x1 < other.x2 + 3 &&
          box.x2 > other.x1 - 3 &&
          box.y1 < other.y2 + 5 &&
          box.y2 > other.y1 - 5,
      );
    [...jobs]
      .sort((a, b) => a.area - b.area)
      .forEach((job) => {
        const nameLines = wrapName(job.name, 12);
        const lines = [...nameLines, job.count];
        const widths = lines.map((line) => line.length * size * 0.54 + 3);
        const half = Math.max(...widths) / 2;
        const blockH = lines.length * lineHeight;
        const inside = (x, y) =>
          job.polys.some(
            (poly) =>
              ringContains(poly[0], x, y) &&
              !poly.slice(1).some((hole) => ringContains(hole, x, y)),
          );
        const insideShare = (x, y) => {
          let hits = 0;
          let total = 0;
          widths.forEach((w, i) => {
            const top = y - blockH / 2 + i * lineHeight + 2;
            const bottom = top + lineHeight - 4;
            [-0.5, 0, 0.5].forEach((t) =>
              [top, bottom].forEach((py) => {
                total += 1;
                if (inside(x + t * w, py)) hits += 1;
              }),
            );
          });
          return hits / total;
        };
        let best = null;
        let fallback = null;
        for (let r = 0; r <= 120; r += 3) {
          const steps = r === 0 ? 1 : Math.max(12, Math.round(Math.PI * r));
          for (let k = 0; k < steps; k++) {
            const angle = (k / steps) * Math.PI * 2;
            const x = job.cx + r * Math.cos(angle);
            const y = job.cy + r * Math.sin(angle);
            if (!inside(x, y)) continue;
            const score = insideShare(x, y) * 100 - r * 0.25;
            const box = {
              x1: x - half,
              x2: x + half,
              y1: y - blockH / 2,
              y2: y + blockH / 2,
            };
            if (!fallback || score > fallback.score) {
              fallback = { x, y, box, score };
            }
            if (!overlaps(box) && (!best || score > best.score)) {
              best = { x, y, box, score };
            }
          }
        }
        const spot = best || fallback || {
          x: job.cx,
          y: job.cy,
          box: {
            x1: job.cx - half,
            x2: job.cx + half,
            y1: job.cy - blockH / 2,
            y2: job.cy + blockH / 2,
          },
        };
        placed.push(spot.box);
        result.set(job.name, { x: spot.x, y: spot.y, nameLines });
      });
    return result;
  }

  function makeText(parent, x, y, content, attrs) {
    const text = document.createElementNS(SVG_NS, "text");
    text.setAttribute("x", x.toFixed(2));
    text.setAttribute("y", y.toFixed(2));
    text.setAttribute("text-anchor", "middle");
    Object.entries(attrs).forEach(([k, v]) => text.setAttribute(k, v));
    text.textContent = content;
    parent.appendChild(text);
    return text;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  let pinnedTooltip = null; // { name, counts, px, py }

  function showTooltip(name, counts, x, y) {
    const tooltip = document.getElementById("barangay-distribution-tooltip");
    const wrap = document.getElementById("barangay-distribution-map");
    if (!tooltip || !wrap) return;
    tooltip.innerHTML = `
      <strong>${escapeHtml(name)}</strong>
      <span>${counts.total} heritage ${counts.total === 1 ? "record" : "records"}</span>
      <em>Built ${counts.built} · Natural ${counts.natural}</em>`;
    tooltip.hidden = false;
    const wrapRect = wrap.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();
    let left = x - wrapRect.left + 14;
    let top = y - wrapRect.top - tipRect.height - 10;
    if (top < 4) top = y - wrapRect.top + 18;
    if (left + tipRect.width > wrapRect.width - 4) {
      left = x - wrapRect.left - tipRect.width - 14;
    }
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function hideTooltip() {
    const tooltip = document.getElementById("barangay-distribution-tooltip");
    if (pinnedTooltip) {
      showTooltip(
        pinnedTooltip.name,
        pinnedTooltip.counts,
        pinnedTooltip.px,
        pinnedTooltip.py,
      );
      return;
    }
    if (tooltip) tooltip.hidden = true;
  }

  function clearSelection(svg) {
    selectedName = null;
    pinnedTooltip = null;
    svg
      .querySelectorAll(".barangay-distribution__feature")
      .forEach((el) => el.classList.remove("is-selected"));
    hideTooltip();
  }

  /** Convert SVG viewBox coords to client px using the rendered svg rect. */
  function svgPointToClient(svgX, svgY) {
    const wrap = document.getElementById("barangay-distribution-map");
    const svgEl = wrap?.querySelector("svg");
    if (!svgEl) return null;
    const r = svgEl.getBoundingClientRect();
    return {
      px: r.left + (svgX / activeView.w) * r.width,
      py: r.top + (svgY / activeView.h) * r.height,
    };
  }

  function draw() {
    const container = document.getElementById("barangay-distribution-map");
    if (!container || !ensureData()) {
      if (container) {
        container.innerHTML =
          '<p class="barangay-distribution__empty">Barangay boundary data is unavailable.</p>';
      }
      return;
    }

    container.replaceChildren();
    pinnedTooltip = null;
    hideTooltip();

    const projection = computeProjection();
    const { project } = projection;
    activeView = { w: projection.viewW, h: projection.viewH };
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", projection.viewBox);
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.setAttribute("role", "img");
    svg.setAttribute(
      "aria-label",
      "Heritage records by barangay in Mati City",
    );
    svg.classList.add("barangay-distribution__svg");

    // Barangay polygons are drawn as-is. Clipping them to the OSM city
    // boundary left spikes, double borders and unbordered gap strips wherever
    // the two datasets disagree, so the shapes are no longer clipped.

    // Sort so larger polygons render first (labels stay on top).
    const ordered = [...geo.items].sort(
      (a, b) => itemArea(b) - itemArea(a),
    );
    // Dawan and Don Martin Marundan render last so neighboring
    // polygons don't cover their labels.
    const renderLast = new Set(["Dawan", "Don Martin Marundan"]);
    ordered.sort(
      (a, b) => Number(renderLast.has(a.name)) - Number(renderLast.has(b.name)),
    );

    // The active barangay's outline is redrawn on a top layer so neighbours
    // never cover it. Shapes stay in place (moving a hovered element makes
    // the browser drop its hover state and the highlight flicker).
    const outlinesByName = new Map();
    const highlightLayer = document.createElementNS(SVG_NS, "g");
    highlightLayer.setAttribute("class", "barangay-distribution__highlight");
    highlightLayer.setAttribute("pointer-events", "none");
    // Leader lines and labels live on their own layers above every shape,
    // so a neighbouring barangay never covers a name or a line covers text.
    const linesLayer = document.createElementNS(SVG_NS, "g");
    linesLayer.setAttribute("class", "barangay-distribution__lines");
    linesLayer.setAttribute("pointer-events", "none");
    const labelsLayer = document.createElementNS(SVG_NS, "g");
    labelsLayer.setAttribute("class", "barangay-distribution__labels");
    labelsLayer.setAttribute("pointer-events", "none");
    const overlayGroup = (layer, name) => {
      const group = document.createElementNS(SVG_NS, "g");
      group.setAttribute("class", "barangay-distribution__overlay");
      group.dataset.barangay = name;
      layer.appendChild(group);
      return group;
    };

    const showHighlight = (name) => {
      highlightLayer.replaceChildren(
        ...(outlinesByName.get(name) || []).map((d) => {
          const outline = document.createElementNS(SVG_NS, "path");
          outline.setAttribute("d", d);
          outline.setAttribute("fill-rule", "evenodd");
          outline.setAttribute("vector-effect", "non-scaling-stroke");
          return outline;
        }),
      );
      svg
        .querySelectorAll(".barangay-distribution__overlay")
        .forEach((el) =>
          el.classList.toggle("is-active", el.dataset.barangay === name),
        );
    };

    const labelJobs = [];

    ordered.forEach((item) => {
      const counts = stats.get(item.name) || emptyCounts();
      const cls = countClass(counts.total);
      const g = document.createElementNS(SVG_NS, "g");
      g.classList.add("barangay-distribution__feature");
      g.dataset.barangay = item.name;
      if (selectedName === item.name) g.classList.add("is-selected");

      const polygons = item.type === "Polygon" ? [item.rings] : item.rings;
      const hiddenParts = HIDDEN_DISTRIBUTION_PARTS[item.name] || EMPTY_PART_SET;
      const nonInteractiveParts =
        NON_INTERACTIVE_DISTRIBUTION_PARTS[item.name] || EMPTY_PART_SET;
      const interactivePaths = [];

      if (!item.labelOnly || item.isIsland) {
        polygons.forEach((polygon, index) => {
          if (hiddenParts.has(index)) return;
          const path = document.createElementNS(SVG_NS, "path");
          path.setAttribute("d", polygonPathData(polygon, project));
          path.setAttribute("fill-rule", "evenodd");
          path.setAttribute("fill", item.isIsland ? "#dce8f6" : cls.fill);
          path.setAttribute("stroke", item.isIsland ? "#00509d" : BORDER_COLOR);
          path.setAttribute("stroke-width", item.isIsland ? "2" : "1.4");
          path.setAttribute("stroke-linejoin", "round");
          path.setAttribute("vector-effect", "non-scaling-stroke");
          path.setAttribute("class", "barangay-distribution__polygon");
          if (item.isIsland || nonInteractiveParts.has(index)) {
            path.style.cursor = "default";
          } else {
            interactivePaths.push(path);
          }
          g.appendChild(path);
        });
      }

      // Calculate label position for tooltips
      const lp = labelPoint(item);
      const tweak = LABEL_TWEAKS[item.name] || {};
      const [px, py] = project(lp.x, lp.y);
      const lx = px + (tweak.dx || 0);
      const ly = py + (tweak.dy || 0);

      const isIsland = item.isIsland;

      if (item.labelOnly && !item.isIsland) {
        const lineGroup = overlayGroup(linesLayer, item.name);
        const leader = document.createElementNS(SVG_NS, "line");
        leader.setAttribute("x1", px.toFixed(2));
        leader.setAttribute("y1", py.toFixed(2));
        leader.setAttribute("x2", (lx + 11).toFixed(2));
        leader.setAttribute("y2", (ly - 4).toFixed(2));
        leader.setAttribute("class", "barangay-distribution__callout-line");
        leader.setAttribute("vector-effect", "non-scaling-stroke");
        lineGroup.appendChild(leader);

        const marker = document.createElementNS(SVG_NS, "circle");
        marker.setAttribute("cx", px.toFixed(2));
        marker.setAttribute("cy", py.toFixed(2));
        marker.setAttribute("r", "3");
        marker.setAttribute("class", "barangay-distribution__callout-dot");
        lineGroup.appendChild(marker);

        makeText(overlayGroup(labelsLayer, item.name), lx + 13, ly - 3, item.name, {
          class: "barangay-distribution__label barangay-distribution__place",
          "font-size": "12",
          "text-anchor": "start",
        });
      } else if (!isIsland) {
        // Collected here, placed after the loop once every shape is known.
        const projectedPolys = polygons
          .filter((_, index) => !hiddenParts.has(index))
          .map((poly) =>
            poly.map((ring) => ring.map(([lng, lat]) => project(lng, lat))),
          );
        labelJobs.push({
          name: item.name,
          count: String(counts.total),
          polys: projectedPolys,
          cx: lx,
          cy: ly,
          area: projectedPolys.reduce((sum, poly) => sum + ringArea(poly[0]), 0),
        });
      }

      if (isIsland) g.classList.add("is-island");
      svg.appendChild(g);
      if (!isIsland) {
        outlinesByName.set(
          item.name,
          interactivePaths.map((path) => path.getAttribute("d")),
        );
      }

      interactivePaths.forEach((path) => {
        path.addEventListener("mouseenter", () => showHighlight(item.name));
        path.addEventListener("mousemove", (event) => {
          showTooltip(item.name, counts, event.clientX, event.clientY);
        });
        path.addEventListener("mouseleave", () => {
          showHighlight(selectedName);
          hideTooltip();
        });
        path.addEventListener("click", (event) => {
          if (selectedName === item.name) {
            clearSelection(svg);
            return;
          }
          selectedName = item.name;
          svg.querySelectorAll(".barangay-distribution__feature").forEach((el) => {
            el.classList.toggle(
              "is-selected",
              el.dataset.barangay === selectedName,
            );
          });
          pinnedTooltip = {
            name: item.name,
            counts,
            px: event.clientX,
            py: event.clientY,
          };
          showTooltip(item.name, counts, event.clientX, event.clientY);
        });
      });
    });

    const [bayX, bayY] = project(
      PUJADA_BAY_CENTER.lng,
      PUJADA_BAY_CENTER.lat,
    );
    makeText(labelsLayer, bayX, bayY, "PUJADA BAY", {
      class: "barangay-distribution__label",
      "font-size": String(BAY_LABEL_SIZE),
      "font-weight": "700",
      "letter-spacing": "0.16em",
      "text-anchor": "middle",
      fill: "#003f88",
      "pointer-events": "none",
    });

    // Reserve the bay name's box so no barangay label covers it.
    const bayHalf = (10 * BAY_LABEL_SIZE * 0.62 + 9 * BAY_LABEL_SIZE * 0.16) / 2;
    const placements = placeBarangayLabels(
      labelJobs,
      [
        {
          x1: bayX - bayHalf,
          x2: bayX + bayHalf,
          y1: bayY - BAY_LABEL_SIZE,
          y2: bayY + 4,
        },
      ],
      LABEL_SIZE,
    );
    placements.forEach(({ x, y, nameLines }, name) => {
      const job = labelJobs.find((entry) => entry.name === name);
      const group = overlayGroup(labelsLayer, name);
      const lines = [...nameLines, job.count];
      const lineHeight = LABEL_SIZE * 1.15;
      const top = y - (lines.length * lineHeight) / 2;
      lines.forEach((line, i) => {
        makeText(group, x, top + (i + 0.5) * lineHeight + LABEL_SIZE * 0.35, line, {
          class: `barangay-distribution__label barangay-distribution__${
            i === lines.length - 1 ? "count" : "name"
          }`,
          "font-size": String(LABEL_SIZE),
        });
      });
    });

    svg.append(highlightLayer, linesLayer, labelsLayer);
    showHighlight(selectedName);

    svg.addEventListener("click", (event) => {
      if (event.target === svg) {
        clearSelection(svg);
        showHighlight(null);
      }
    });

    container.appendChild(svg);

    const totalEl = document.getElementById("barangay-total-records");
    if (totalEl) {
      totalEl.textContent = stats.size ? String(totalRecords) : "–";
    }
  }

  function render() {
    const seq = ++renderSeq;
    if (!ensureData()) {
      draw();
      return Promise.resolve(null);
    }

    return loadRecords()
      .then((records) => {
        if (seq !== renderSeq) return null;
        computeStats(records);
        draw();
        return { stats, citywideCount, unassignedCount, totalRecords };
      })
      .catch((error) => {
        console.warn("MatiBarangayDistribution render failed:", error);
        return null;
      });
  }

  return {
    render,
    getSummary: () => ({
      stats,
      citywideCount,
      unassignedCount,
      totalRecords,
    }),
    // Exposed for tests / debugging.
    _normalizeDeclared: normalizeDeclared,
    _pointInPolygon: pointInPolygon,
    _computeStats: computeStats,
    countClass,
  };
})();

window.MatiBarangayDistribution = MatiBarangayDistribution;
