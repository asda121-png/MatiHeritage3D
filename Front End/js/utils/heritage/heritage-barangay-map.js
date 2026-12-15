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

  // Per-barangay label fixes: nudge labels that crossed a boundary and
  // raise the font size of labels that hit the readability floor.
  // dx/dy are viewBox units; size overrides the computed name font-size.
  // Adjusted for tourism map visual presentation.
  const LABEL_TWEAKS = {
    "Don Salvador Lopez, Sr.": { dx: -8, dy: -16 },
    Sainz: { dx: 12 },
    Central: { dy: 16 },
    "Don Martin Marundan": { dx: -4, dy: 8, size: 13 },
    Macambol: { dx: 8, dy: -8 },
    Tagbinonga: { size: 10.5 },
    Matiao: { size: 10.5 },
    "Don Enrique Lopez": { size: 10.5 },
    Danao: { size: 10.5 },
    Mamali: { size: 10.5 },
    Langka: { size: 10.5 },
    Libudon: { size: 10.5 },
    Badas: { size: 10.5 },
    Lawigan: { size: 10.5 },
    Mayo: { size: 10.5 },
  };

  const COUNT_CLASSES = [
    { max: 0, fill: "#eef3fb", stroke: "#9db8d6", text: "#3d5a80" },
    { max: 1, fill: "#bcd4f0", stroke: "#5b8fd0", text: "#1e3a5f" },
    { max: 2, fill: "#7aa7e0", stroke: "#2f6bb3", text: "#ffffff" },
    { max: 3, fill: "#3d7bc4", stroke: "#1d5a9e", text: "#ffffff" },
    { max: Infinity, fill: "#00296b", stroke: "#001226", text: "#ffffff" },
  ];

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

  function cityBoundaryPolygons() {
    const boundary = window.MATI_CITY_GEOJSON;
    if (!boundary || !Array.isArray(boundary.coordinates)) return [];
    if (boundary.type === "Polygon") return [boundary.coordinates];
    if (boundary.type === "MultiPolygon") return boundary.coordinates;
    return [];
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

  // Fill small perimeter slivers only; larger gaps remain uncolored offshore.
  function renderBoundaryGapFills(
    svg,
    boundaryPolygons,
    project,
    unit,
    clipId,
  ) {
    const projectedEdges = [];
    geo.items.forEach((item) => {
      if (item.isIsland || item.labelOnly) return;
      const polygons = item.type === "Polygon" ? [item.rings] : item.rings;
      const hiddenParts = HIDDEN_DISTRIBUTION_PARTS[item.name] || EMPTY_PART_SET;
      polygons.forEach((polygon, index) => {
        if (hiddenParts.has(index)) return;
        const outer = polygon[0];
        for (let i = 0; i < outer.length - 1; i++) {
          projectedEdges.push({
            item,
            a: project(outer[i][0], outer[i][1]),
            b: project(outer[i + 1][0], outer[i + 1][1]),
          });
        }
      });
    });

    const sampleSpacing = (75 * unit) / 111320;
    const maxGap = (250 * unit) / 111320;
    const minGap = (15 * unit) / 111320;
    const group = document.createElementNS(SVG_NS, "g");
    group.setAttribute("class", "barangay-distribution__boundary-gap-fills");
    group.setAttribute("clip-path", `url(#${clipId})`);
    group.setAttribute("pointer-events", "none");

    let activeRun = null;
    const flushRun = () => {
      if (!activeRun) return;
      const path = document.createElementNS(SVG_NS, "path");
      const points = activeRun.points;
      const first = points[0];
      const d =
        points.length === 1
          ? `M${first[0].toFixed(2)},${first[1].toFixed(2)} L${first[0].toFixed(2)},${first[1].toFixed(2)}`
          : points
              .map(
                ([x, y], index) =>
                  `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`,
              )
              .join(" ");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute(
        "stroke",
        countClass(stats.get(activeRun.item.name)?.total || 0).fill,
      );
      path.setAttribute("stroke-width", String(maxGap * 2 + sampleSpacing));
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      path.setAttribute("class", "barangay-distribution__boundary-gap-fill");
      path.dataset.barangay = activeRun.item.name;
      group.appendChild(path);
      activeRun = null;
    };

    function nearestItemDistance(x, y) {
      let nearest = null;
      let distance = Infinity;
      projectedEdges.forEach((edge) => {
        const dx = edge.b[0] - edge.a[0];
        const dy = edge.b[1] - edge.a[1];
        const lengthSquared = dx * dx + dy * dy;
        const t =
          lengthSquared > 0
            ? Math.max(
                0,
                Math.min(
                  1,
                  ((x - edge.a[0]) * dx + (y - edge.a[1]) * dy) /
                    lengthSquared,
                ),
              )
            : 0;
        const d = Math.hypot(
          x - (edge.a[0] + t * dx),
          y - (edge.a[1] + t * dy),
        );
        if (d < distance) {
          nearest = edge.item;
          distance = d;
        }
      });
      return { item: nearest, distance };
    }

    boundaryPolygons.forEach((polygon) => {
      const ring = polygon[0];
      for (let i = 0; i < ring.length - 1; i++) {
        const [lng1, lat1] = ring[i];
        const [lng2, lat2] = ring[i + 1];
        const a = project(lng1, lat1);
        const b = project(lng2, lat2);
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const steps = Math.max(1, Math.ceil(length / sampleSpacing));
        for (let step = 0; step < steps; step++) {
          const ratio = (step + 0.5) / steps;
          const lng = lng1 + (lng2 - lng1) * ratio;
          const lat = lat1 + (lat2 - lat1) * ratio;
          const point = project(lng, lat);
          if (pointInPolygon(lng, lat)) {
            flushRun();
            continue;
          }

          const nearest = nearestItemDistance(point[0], point[1]);
          if (
            !nearest.item ||
            nearest.distance < minGap ||
            nearest.distance > maxGap
          ) {
            flushRun();
            continue;
          }

          if (activeRun && activeRun.item !== nearest.item) flushRun();
          if (!activeRun) activeRun = { item: nearest.item, points: [] };
          activeRun.points.push(point);
        }
      }
      flushRun();
    });

    if (group.childNodes.length) svg.appendChild(group);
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
      "Heritage records by barangay within Mati City's OpenStreetMap boundary",
    );
    svg.classList.add("barangay-distribution__svg");

    const boundaryPolygons = cityBoundaryPolygons();
    const boundaryPathData = boundaryPolygons
      .map((polygon) => polygonPathData(polygon, project))
      .join(" ");
    let boundaryClipId = "";
    if (boundaryPathData) {
      boundaryClipId = `mati-city-boundary-clip-${renderSeq}`;
      const defs = document.createElementNS(SVG_NS, "defs");
      const clipPath = document.createElementNS(SVG_NS, "clipPath");
      clipPath.setAttribute("id", boundaryClipId);
      clipPath.setAttribute("clipPathUnits", "userSpaceOnUse");
      const clipShape = document.createElementNS(SVG_NS, "path");
      clipShape.setAttribute("d", boundaryPathData);
      clipShape.setAttribute("fill-rule", "evenodd");
      clipPath.appendChild(clipShape);
      defs.appendChild(clipPath);
      svg.appendChild(defs);
      renderBoundaryGapFills(
        svg,
        boundaryPolygons,
        project,
        projection.unit,
        boundaryClipId,
      );
    } else {
      console.warn(
        "Mati city boundary is unavailable; barangay polygons are not clipped.",
      );
    }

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
          path.setAttribute("fill", item.isIsland ? "#c9d9e8" : cls.fill);
          path.setAttribute("stroke", item.isIsland ? "#3d5a80" : cls.stroke);
          path.setAttribute("stroke-width", item.isIsland ? "2.4" : "1.8");
          path.setAttribute("vector-effect", "non-scaling-stroke");
          path.setAttribute("class", "barangay-distribution__polygon");
          if (boundaryClipId) {
            path.setAttribute("clip-path", `url(#${boundaryClipId})`);
          }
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
        const leader = document.createElementNS(SVG_NS, "line");
        leader.setAttribute("x1", px.toFixed(2));
        leader.setAttribute("y1", py.toFixed(2));
        leader.setAttribute("x2", (lx + 11).toFixed(2));
        leader.setAttribute("y2", (ly - 4).toFixed(2));
        leader.setAttribute("stroke", "#3d5a80");
        leader.setAttribute("stroke-width", "1");
        leader.setAttribute("vector-effect", "non-scaling-stroke");
        g.appendChild(leader);

        const marker = document.createElementNS(SVG_NS, "circle");
        marker.setAttribute("cx", px.toFixed(2));
        marker.setAttribute("cy", py.toFixed(2));
        marker.setAttribute("r", "3");
        marker.setAttribute("fill", "#3d5a80");
        marker.setAttribute("stroke", "#ffffff");
        marker.setAttribute("stroke-width", "1.5");
        g.appendChild(marker);

        makeText(g, lx + 13, ly - 3, item.name, {
          class: "barangay-distribution__label",
          "font-size": "8.5",
          "font-weight": "700",
          "text-anchor": "start",
          fill: "#3d5a80",
          stroke: "#ffffff",
          "stroke-width": "2",
          "paint-order": "stroke",
        });
      } else if (!isIsland) {
        // Label: name (wrapped) + record count at polygon label point.
        const b = itemBounds(item);
        const [bx1, by1] = project(b.minX, b.maxY);
        const [bx2, by2] = project(b.maxX, b.minY);
        const polyW = Math.abs(bx2 - bx1);
        const polyH = Math.abs(by2 - by1);
        const minDim = Math.min(polyW, polyH);
        const nameSize =
          tweak.size ?? Math.max(9, Math.min(16, minDim * 0.15));
        const countSize = nameSize * 1.28;

        const nameLines = wrapName(item.name, Math.max(6, Math.floor(polyW / (nameSize * 0.62))));
        const labelLines = nameLines.length + 1;
        const lineHeight = nameSize * 1.25;
        const startY = ly - ((labelLines - 1) * lineHeight) / 2 - countSize * 0.1;

        nameLines.forEach((line, i) => {
          makeText(g, lx, startY + i * lineHeight, line, {
            class: "barangay-distribution__label",
            "font-size": nameSize.toFixed(1),
            fill: cls.text,
          });
        });
        makeText(g, lx, startY + nameLines.length * lineHeight, String(counts.total), {
          class: "barangay-distribution__count",
          "font-size": countSize.toFixed(1),
          "font-weight": "700",
          fill: cls.text,
        });
      }

      svg.appendChild(g);

      interactivePaths.forEach((path) => {
        path.addEventListener("mousemove", (event) => {
          showTooltip(item.name, counts, event.clientX, event.clientY);
        });
        path.addEventListener("mouseleave", hideTooltip);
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
    makeText(svg, bayX, bayY, "PUJADA BAY", {
      class: "barangay-distribution__label",
      "font-size": "14",
      "font-weight": "700",
      "letter-spacing": "0.16em",
      "text-anchor": "middle",
      fill: "#3d5a80",
      "pointer-events": "none",
    });

    svg.addEventListener("click", (event) => {
      if (event.target === svg) clearSelection(svg);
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
