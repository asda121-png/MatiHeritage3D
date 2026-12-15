/**
 * Heritage game content pool — Built / Natural / Intangible.
 * Pulls from catalog (+ Supabase when available), randomizes per session,
 * and automatically includes newly added heritage sites.
 */
const MatiHeritageGameContent = (() => {
  const CATEGORY_LABELS = {
    built: "Built Heritage",
    natural: "Natural Heritage",
    intangible: "Intangible Cultural Heritage",
  };

  const CATEGORY_EMOJI = {
    built: "🏛",
    natural: "🌿",
    intangible: "🎭",
  };

  function isSiteMapAsset(src) {
    const value = String(src || "").toLowerCase();
    return (
      value.includes("/map/") ||
      value.includes("/maps/") ||
      value.includes("heritage-maps") ||
      /map[._-]/.test(value)
    );
  }

  let poolCache = null;
  let mediaBySite = new Map();
  let initPromise = null;

  function hashSeed(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seed = `${Date.now()}-${Math.random().toString(36).slice(2)}`) {
    let state = hashSeed(seed) || 1;
    function next() {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    function shuffle(arr) {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }
    function pick(arr, count) {
      return shuffle(arr).slice(0, Math.min(count, arr.length));
    }
    function pickOne(arr) {
      if (!arr?.length) return null;
      return arr[Math.floor(next() * arr.length)];
    }
    function int(min, max) {
      return Math.floor(next() * (max - min + 1)) + min;
    }
    return { seed: String(seed), next, shuffle, pick, pickOne, int };
  }

  function firstSentence(text) {
    const raw = String(text || "").replace(/\s+/g, " ").trim();
    if (!raw) return "";
    const match = raw.match(/^(.+?[.!?])(\s|$)/);
    return (match ? match[1] : raw).slice(0, 180);
  }

  function shortenName(name) {
    return String(name || "")
      .replace(/\s*\(.*?\)\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function mediaPhotosFor(siteId) {
    if (typeof GALLERY_MEDIA === "undefined") return [];
    return GALLERY_MEDIA.filter(
      (item) => item.siteId === siteId && item.type === "photo" && item.src,
    ).map((item) => item.src);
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
    all: "All Barangays",
    macambol: "Macambol",
    mamali: "Mamali",
    dawan: "Dawan",
    matiao: "Matiao",
    lawigan: "Lawigan",
  };

  function normalizeImagePath(src) {
    if (!src) return "";
    const value = String(src).trim();
    // If already has assets/ prefix or is a full URL, return as-is
    if (value.startsWith("assets/") || value.startsWith("http") || value.startsWith("//")) {
      return value;
    }
    // If starts with data/, add assets/ prefix
    if (value.startsWith("data/")) {
      return `assets/${value}`;
    }
    // Otherwise, assume it's a relative path and add assets/ prefix
    return `assets/${value}`;
  }

  function normalizeSite(site) {
    if (!site?.id || !site?.name) return null;
    const category = site.category || "built";
    if (!CATEGORY_LABELS[category]) return null;

    const photos = [
      ...(site.cover ? [normalizeImagePath(site.cover)] : []),
      ...(Array.isArray(site.photos) ? site.photos.map(normalizeImagePath) : []),
      ...mediaPhotosFor(site.id).map(normalizeImagePath),
      ...(mediaBySite.get(site.id) || []).map(normalizeImagePath),
    ].filter(Boolean);

    const uniquePhotos = [...new Set(photos)];
    const cover = uniquePhotos[0] || normalizeImagePath(site.cover) || "";
    if (!cover && !site.description) return null;

    // Extract barangay from location field
    let barangay = "";
    if (site.location) {
      // Handle various location formats
      const locationMatch = site.location.match(/Barangay\s+([A-Za-z\s]+?)(?:,|$)/i);
      if (locationMatch) {
        barangay = locationMatch[1].trim().toLowerCase();
      } else if (site.location.includes("All Barangays")) {
        barangay = "all";
      } else if (site.location.includes("Pujada Bay")) {
        barangay = "pujada-bay";
      }
    }

    return {
      id: site.id,
      name: site.name,
      category,
      categoryLabel: site.categoryLabel || CATEGORY_LABELS[category],
      heritageCategory: site.heritage_category || site.heritageCategory || "",
      cover,
      photos: uniquePhotos,
      description: site.description || "",
      location: site.location || "",
      barangay: HERITAGE_BARANGAY_NAMES[barangay] || barangay || "",
      lat: site.lat || null,
      lng: site.lng || null,
      fact: firstSentence(site.description) || `${site.name} is part of Mati's ${CATEGORY_LABELS[category]}.`,
      emoji: CATEGORY_EMOJI[category] || "📍",
    };
  }

  function staticPool() {
    const map = new Map();

    if (typeof BUILT_HERITAGE_SITES !== "undefined") {
      BUILT_HERITAGE_SITES.forEach((site) => {
        const row = normalizeSite({ ...site, category: "built" });
        if (row) map.set(row.id, row);
      });
    }

    if (typeof GALLERY_SITES !== "undefined") {
      GALLERY_SITES.forEach((site) => {
        const row = normalizeSite(site);
        if (!row) return;
        const prev = map.get(row.id);
        if (!prev) {
          map.set(row.id, row);
          return;
        }
        map.set(row.id, {
          ...prev,
          ...row,
          photos: [...new Set([...(prev.photos || []), ...(row.photos || [])])],
          cover: row.cover || prev.cover,
          description: row.description || prev.description,
        });
      });
    }

    if (typeof HERITAGE_MAP_SITES !== "undefined") {
      HERITAGE_MAP_SITES.forEach((site) => {
        if (map.has(site.id)) {
          const prev = map.get(site.id);
          const normalizedImage = normalizeImagePath(site.image);
          if (!prev.cover && normalizedImage) prev.cover = normalizedImage;
          if (!prev.photos.includes(normalizedImage) && normalizedImage) {
            prev.photos.push(normalizedImage);
          }
          return;
        }
        const row = normalizeSite({
          id: site.id,
          name: site.name,
          category: site.category,
          cover: normalizeImagePath(site.image) || "",
          description: site.desc || "",
          location: site.barangay || "",
        });
        if (row) map.set(row.id, row);
      });
    }

    return [...map.values()];
  }

  async function hydrateFromSupabase() {
    if (typeof MatiHeritageData === "undefined") return staticPool();

    try {
      if (typeof MatiHeritageData.hydrateGalleryCatalog === "function") {
        await MatiHeritageData.hydrateGalleryCatalog();
      }

      const [built, gallery] = await Promise.all([
        MatiHeritageData.loadBuiltSites?.() || Promise.resolve([]),
        MatiHeritageData.loadGallerySites?.() || Promise.resolve([]),
      ]);

      if (typeof MatiHeritageData.loadGalleryMedia === "function") {
        const media = await MatiHeritageData.loadGalleryMedia();
        mediaBySite = new Map();
        (media || []).forEach((item) => {
          if (item.type !== "photo" || !item.src || !item.siteId) return;
          const list = mediaBySite.get(item.siteId) || [];
          list.push(item.src);
          mediaBySite.set(item.siteId, list);
        });
      }

      const map = new Map(staticPool().map((site) => [site.id, site]));
      [...(built || []), ...(gallery || [])].forEach((site) => {
        const row = normalizeSite(site);
        if (!row) return;
        const prev = map.get(row.id);
        map.set(
          row.id,
          prev
            ? {
                ...prev,
                ...row,
                photos: [...new Set([...(prev.photos || []), ...(row.photos || [])])],
                cover: row.cover || prev.cover,
                description: row.description || prev.description,
                location: row.location || prev.location,
                fact: row.fact || prev.fact,
              }
            : row,
        );
      });
      return [...map.values()];
    } catch (error) {
      console.warn("MatiHeritageGameContent: Supabase hydrate failed", error);
      return staticPool();
    }
  }

  async function init({ force = false } = {}) {
    if (poolCache && !force) return poolCache;
    if (!initPromise || force) {
      initPromise = hydrateFromSupabase().then((sites) => {
        poolCache = sites.filter((site) => site.cover || site.description);
        return poolCache;
      });
    }
    return initPromise;
  }

  function getPoolSync() {
    return poolCache || staticPool();
  }

  function distractors(pool, correct, rng, count = 3, sameCategory = true) {
    const others = pool.filter((site) => site.id !== correct.id);
    const base = sameCategory
      ? others.filter((site) => site.category === correct.category)
      : others.filter((site) => site.category !== correct.category);
    const fallback = sameCategory ? others : others.filter((site) => site.category === correct.category);
    const selection = base.length >= count ? base : fallback;
    return rng.pick(selection, count).map((site) => shortenName(site.name));
  }

  function otherBarangayChoices(sites, correctBarangay) {
    const correct = String(correctBarangay || "").trim().toLowerCase();
    const seen = new Set();
    return sites.reduce((choices, site) => {
      const barangay = String(site.barangay || "").trim();
      const normalized = barangay.toLowerCase();
      if (!barangay || normalized === correct || seen.has(normalized)) {
        return choices;
      }
      seen.add(normalized);
      choices.push(barangay);
      return choices;
    }, []);
  }

  function buildTriviaQuestions(pool, rng, { count = 8, difficulty = "medium" } = {}) {
    const sites = pool.filter((site) => site.name && (site.description || site.location));
    if (sites.length < 4) return [];

    const easyTemplates = [
      (site) => ({
        q: `Which site is a ${site.categoryLabel}?`,
        answer: shortenName(site.name),
        site,
        useDifferentCategory: true,
      }),
      (site) => {
        if (!site.barangay) return null;
        const otherBarangays = otherBarangayChoices(sites, site.barangay);
        if (otherBarangays.length < 2) return null;
        const phrasings = [
          `Where is ${shortenName(site.name)} located?`,
          `${shortenName(site.name)} is in which barangay?`,
          `Which barangay is ${shortenName(site.name)} in?`,
        ];
        return {
          q: phrasings[Math.floor(Math.random() * phrasings.length)],
          answer: site.barangay,
          site,
          optionsPool: [site.barangay, ...rng.pick(otherBarangays, 2)],
          kind: "category",
        };
      },
      (site) =>
        site.fact
          ? {
              q: `Which site matches this description: “${site.fact}”`,
              answer: shortenName(site.name),
              site,
            }
          : null,
      (site) => ({
        q: `What heritage category does “${shortenName(site.name)}” belong to?`,
        answer: site.categoryLabel,
        site,
        optionsPool: Object.values(CATEGORY_LABELS),
        kind: "category",
      }),
      (site) =>
        site.heritageCategory
          ? {
              q: `What heritage classification does “${shortenName(site.name)}” belong to?`,
              answer: site.heritageCategory,
              site,
              optionsPool: [site.heritageCategory, ...rng.pick([...new Set(sites.filter((s) => s.id !== site.id && s.heritageCategory).map((s) => s.heritageCategory))], 3)],
              kind: "category",
            }
          : null,
    ];

    const mediumTemplates = [
      (site) => ({
        q: `Which heritage site is classified as ${site.categoryLabel}?`,
        answer: shortenName(site.name),
        site,
        useDifferentCategory: true,
      }),
      (site) => {
        if (!site.barangay) return null;
        const otherBarangays = otherBarangayChoices(sites, site.barangay);
        if (otherBarangays.length < 3) return null;
        const phrasings = [
          `${shortenName(site.name)} can be found in which barangay?`,
          `In which barangay is ${shortenName(site.name)} situated?`,
          `What barangay is ${shortenName(site.name)} located in?`,
        ];
        return {
          q: phrasings[Math.floor(Math.random() * phrasings.length)],
          answer: site.barangay,
          site,
          optionsPool: [site.barangay, ...rng.pick(otherBarangays, 3)],
          kind: "category",
        };
      },
      (site) =>
        site.fact
          ? {
              q: `Which site matches this description: "${site.fact}"`,
              answer: shortenName(site.name),
              site,
            }
          : null,
      (site) => ({
        q: `What heritage category does "${shortenName(site.name)}" belong to?`,
        answer: site.categoryLabel,
        site,
        optionsPool: Object.values(CATEGORY_LABELS),
        kind: "category",
      }),
      (site) =>
        site.heritageCategory
          ? {
              q: `What is the heritage category of ${shortenName(site.name)}?`,
              answer: site.heritageCategory,
              site,
              optionsPool: [site.heritageCategory, ...rng.pick([...new Set(sites.filter((s) => s.id !== site.id && s.heritageCategory).map((s) => s.heritageCategory))], 3)],
              kind: "category",
            }
          : null,
      (site) =>
        site.lat
          ? {
              q: `Which heritage site has a latitude of approximately ${site.lat.toFixed(4)}?`,
              answer: shortenName(site.name),
              site,
            }
          : null,
    ];

    const hardTemplates = [
      (site) => ({
        q: `Identify the heritage site classified as ${site.categoryLabel}.`,
        answer: shortenName(site.name),
        site,
        useDifferentCategory: true,
      }),
      (site) =>
        site.heritageCategory
          ? {
              q: `What is the heritage category of ${shortenName(site.name)}?`,
              answer: site.heritageCategory,
              site,
              optionsPool: [site.heritageCategory, ...rng.pick([...new Set(sites.filter((s) => s.id !== site.id && s.heritageCategory).map((s) => s.heritageCategory))], 3)],
              kind: "category",
            }
          : null,
      (site) => {
        if (!site.barangay) return null;
        const otherBarangays = otherBarangayChoices(sites, site.barangay);
        if (otherBarangays.length < 3) return null;
        const phrasings = [
          `Identify the barangay where ${shortenName(site.name)} is located`,
          `Which barangay serves as the location for ${shortenName(site.name)}?`,
          `${shortenName(site.name)} is situated in which administrative district?`,
        ];
        return {
          q: phrasings[Math.floor(Math.random() * phrasings.length)],
          answer: site.barangay,
          site,
          optionsPool: [site.barangay, ...rng.pick(otherBarangays, 3)],
          kind: "category",
        };
      },
      (site) =>
        site.lat
          ? {
              q: `What is the latitude of ${shortenName(site.name)}?`,
              answer: site.lat.toFixed(4),
              site,
              optionsPool: [site.lat.toFixed(4), ...rng.pick(sites.filter((s) => s.id !== site.id && s.lat).map((s) => s.lat.toFixed(4)), 3)],
              kind: "category",
            }
          : null,
      (site) =>
        site.lng
          ? {
              q: `What is the longitude of ${shortenName(site.name)}?`,
              answer: site.lng.toFixed(4),
              site,
              optionsPool: [site.lng.toFixed(4), ...rng.pick(sites.filter((s) => s.id !== site.id && s.lng).map((s) => s.lng.toFixed(4)), 3)],
              kind: "category",
            }
          : null,
      (site) => {
        if (!site.description) return null;
        
        // Extract dates from description
        const dateMatch = site.description.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/i);
        if (dateMatch) {
          return {
            q: `When was ${shortenName(site.name)} inaugurated/established?`,
            answer: dateMatch[0],
            site,
            optionsPool: [dateMatch[0], ...rng.pick(sites.filter((s) => s.id !== site.id && s.description?.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/i)).map((s) => s.description.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/i)[0]), 3)],
            kind: "category",
          };
        }
        
        // Extract years from description
        const yearMatch = site.description.match(/\b(19|20)\d{2}\b/);
        if (yearMatch) {
          return {
            q: `In what year was ${shortenName(site.name)} commissioned/established?`,
            answer: yearMatch[0],
            site,
            optionsPool: [yearMatch[0], ...rng.pick(sites.filter((s) => s.id !== site.id && s.description?.match(/\b(19|20)\d{2}\b/)).map((s) => s.description.match(/\b(19|20)\d{2}\b/)[0]), 3)],
            kind: "category",
          };
        }
        
        // Extract names of people (Governors, Architects, etc.)
        const nameMatch = site.description.match(/(?:Governor|Architect|Mayor|President)\s+([A-Z][a-z]+\s+[A-Z]\.?\s*[A-Z][a-z]+)/i);
        if (nameMatch) {
          return {
            q: `Who was involved in the creation/commission of ${shortenName(site.name)}?`,
            answer: nameMatch[1],
            site,
            optionsPool: [nameMatch[1], ...rng.pick(sites.filter((s) => s.id !== site.id && s.description?.match(/(?:Governor|Architect|Mayor|President)\s+([A-Z][a-z]+\s+[A-Z]\.?\s*[A-Z][a-z]+)/i)).map((s) => s.description.match(/(?:Governor|Architect|Mayor|President)\s+([A-Z][a-z]+\s+[A-Z]\.?\s*[A-Z][a-z]+)/i)[1]), 3)],
            kind: "category",
          };
        }
        
        // Extract measurements (feet, meters, hectares, etc.)
        const measurementMatch = site.description.match(/(\d+(?:\.\d+)?)\s*(foot|feet|meter|meters|hectare|hectares|acre|acres)/i);
        if (measurementMatch) {
          return {
            q: `What is the size/measurement of ${shortenName(site.name)}?`,
            answer: `${measurementMatch[1]} ${measurementMatch[2]}`,
            site,
            optionsPool: [`${measurementMatch[1]} ${measurementMatch[2]}`, ...rng.pick(sites.filter((s) => s.id !== site.id && s.description?.match(/(\d+(?:\.\d+)?)\s*(foot|feet|meter|meters|hectare|hectares|acre|acres)/i)).map((s) => {
              const m = s.description.match(/(\d+(?:\.\d+)?)\s*(foot|feet|meter|meters|hectare|hectares|acre|acres)/i);
              return m ? `${m[1]} ${m[2]}` : null;
            }).filter(Boolean), 3)],
            kind: "category",
          };
        }
        
        // Extract street/location names
        const streetMatch = site.description.match(/(?:located at|situated at|on)\s+([A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+Street|Road|Avenue)?)/i);
        if (streetMatch) {
          return {
            q: `Where is ${shortenName(site.name)} located (street/address)?`,
            answer: streetMatch[1],
            site,
            optionsPool: [streetMatch[1], ...rng.pick(sites.filter((s) => s.id !== site.id && s.description?.match(/(?:located at|situated at|on)\s+([A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+Street|Road|Avenue)?)/i)).map((s) => s.description.match(/(?:located at|situated at|on)\s+([A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+Street|Road|Avenue)?)/i)[1]), 3)],
            kind: "category",
          };
        }
        
        // Fallback to generic description question
        let descriptionSnippet = site.description;
        const siteName = shortenName(site.name);
        const nameIndex = descriptionSnippet.toLowerCase().indexOf(siteName.toLowerCase());
        if (nameIndex !== -1) {
          descriptionSnippet = descriptionSnippet.substring(0, nameIndex) + 
                             descriptionSnippet.substring(nameIndex + siteName.length);
        }
        descriptionSnippet = descriptionSnippet.replace(/\s+/g, ' ').trim();
        let snippet = descriptionSnippet.slice(0, 150);
        const lastPeriod = snippet.lastIndexOf('.');
        if (lastPeriod > 100) {
          snippet = snippet.slice(0, lastPeriod + 1);
        }
        
        return {
          q: `This heritage site is described as: "${snippet}..." Which site is this?`,
          answer: shortenName(site.name),
          site,
        };
      },
      (site) => {
        if (!site.fact) return null;
        // Remove the site name from the fact to avoid giving away the answer
        let factSnippet = site.fact;
        const siteName = shortenName(site.name);
        
        // Try to find and remove the site name from the fact
        const nameIndex = factSnippet.toLowerCase().indexOf(siteName.toLowerCase());
        if (nameIndex !== -1) {
          factSnippet = factSnippet.substring(0, nameIndex) + 
                       factSnippet.substring(nameIndex + siteName.length);
        }
        
        // Clean up extra spaces and punctuation
        factSnippet = factSnippet.replace(/\s+/g, ' ').trim();
        
        return {
          q: `${factSnippet} Which heritage site is this?`,
          answer: shortenName(site.name),
          site,
        };
      },
      (site) => {
        const dateMatch = site.description?.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/i);
        return dateMatch
          ? {
              q: `Which heritage site was inaugurated on ${dateMatch[0]}?`,
              answer: shortenName(site.name),
              site,
            }
          : null;
      },
    ];

    let templates;
    if (difficulty === "easy") {
      templates = easyTemplates;
    } else if (difficulty === "hard") {
      templates = hardTemplates;
    } else {
      templates = mediumTemplates;
    }

    const questions = [];
    const picked = rng.shuffle(sites);
    const maxCategoryKind =
      difficulty === "hard" ? Infinity : Math.floor(count / 2);
    let categoryKindCount = 0;

    for (const site of picked) {
      if (questions.length >= count) break;

      // Shuffle templates for each question to ensure random distribution
      const shuffledTemplates = rng.shuffle(templates);
      let built = null;

      // Try each template until one works for this site
      for (const template of shuffledTemplates) {
        built = template(site);
        if (built) break;
      }

      if (!built) continue;

      // Keep category-style questions near half the round on easy/medium
      if (built.kind === "category" && categoryKindCount >= maxCategoryKind) {
        built = null;
        for (const template of shuffledTemplates) {
          const candidate = template(site);
          if (candidate && candidate.kind !== "category") {
            built = candidate;
            break;
          }
        }
        if (!built) continue;
      }

      let options;
      let correctIndex;
      if (built.kind === "category") {
        options = rng.shuffle([...built.optionsPool]);
        correctIndex = options.indexOf(built.answer);
      } else {
        const useDifferentCategory = built.useDifferentCategory || false;
        const wrong = distractors(sites, site, rng, 3, !useDifferentCategory);
        if (wrong.length < 3) continue;
        options = rng.shuffle([built.answer, ...wrong]);
        correctIndex = options.indexOf(built.answer);
      }

      if (correctIndex < 0) continue;
      if (built.kind === "category") categoryKindCount += 1;
      questions.push({
        q: built.q,
        options,
        correct: correctIndex,
        siteId: site.id,
        category: site.category,
      });
    }

    return questions;
  }

  function buildTrueFalseStatements(pool, rng, { count = 12, difficulty = "medium" } = {}) {
    const sites = pool.filter((site) => site.name && site.description);
    if (sites.length < 3) return [];
    const isHard = difficulty === "hard";

    const datePattern =
      /(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/i;
    const yearPattern = /\b(19|20)\d{2}\b/;
    const personPattern =
      /(?:Governor|Architect|Mayor|President)\s+([A-Z][a-z]+\s+[A-Z]\.?\s*[A-Z][a-z]+)/i;
    const measurePattern =
      /(\d+(?:\.\d+)?)\s*(foot|feet|meter|meters|hectare|hectares|acre|acres)/i;

    const factsOf = (site) => {
      const desc = site.description || "";
      const measureMatch = desc.match(measurePattern);
      const personMatch = desc.match(personPattern);
      return {
        date: desc.match(datePattern)?.[0] || null,
        year: desc.match(yearPattern)?.[0] || null,
        personFull: personMatch?.[0] || null,
        personName: personMatch?.[1] || null,
        measure: measureMatch
          ? `${measureMatch[1]} ${measureMatch[2]}`
          : null,
        lat:
          site.lat != null && Number.isFinite(Number(site.lat))
            ? Number(site.lat)
            : null,
        lng:
          site.lng != null && Number.isFinite(Number(site.lng))
            ? Number(site.lng)
            : null,
        heritageCategory: site.heritageCategory || null,
        barangay: site.barangay || null,
        location: site.location || null,
      };
    };

    const facts = new Map(sites.map((site) => [site.id, factsOf(site)]));
    const statements = [];
    const seen = new Set();

    const push = (t, a, siteId) => {
      if (seen.has(t)) return;
      seen.add(t);
      statements.push({ t, a, siteId });
    };

    for (const site of sites) {
      const name = shortenName(site.name);
      const f = facts.get(site.id);
      const others = sites.filter((s) => s.id !== site.id);

      // Other site's fact value, only if it differs from this site's own
      const otherFact = (fn, own, guardText) => {
        const candidates = others
          .map((s) => ({ value: fn(facts.get(s.id)) }))
          .filter(
            (entry) =>
              entry.value != null &&
              entry.value !== own &&
              (!guardText ||
                !String(guardText)
                  .toLowerCase()
                  .includes(String(entry.value).toLowerCase())),
          );
        return candidates.length ? rng.pickOne(candidates).value : null;
      };

      // Clauses are verb phrases; a statement is only true if every clause is.
      const clauses = [];
      const addTrue = (text) => clauses.push({ text, a: true });
      const addFalse = (text) => clauses.push({ text, a: false });

      // --- Clauses from the site's own data (true) ---
      addTrue(`is part of Mati's ${site.categoryLabel}`);
      if (f.heritageCategory) {
        addTrue(`is classified as ${f.heritageCategory}`);
      }
      if (f.barangay) {
        addTrue(`is located in ${f.barangay}`);
      }
      if (f.location) {
        addTrue(`is associated with ${f.location}`);
      }
      if (f.date) {
        addTrue(`was inaugurated/established on ${f.date}`);
      } else if (f.year) {
        addTrue(`was established in ${f.year}`);
      }
      if (f.personFull) {
        addTrue(
          `is associated with ${f.personFull} in its creation/commission`,
        );
      }
      if (f.measure) {
        addTrue(`has a size/measurement of ${f.measure}`);
      }
      if (f.lat != null) {
        addTrue(
          `is located at a latitude of approximately ${f.lat.toFixed(4)}`,
        );
      }
      if (f.lng != null) {
        addTrue(
          `is located at a longitude of approximately ${f.lng.toFixed(4)}`,
        );
      }

      // --- Clauses swapping attributes with another site (false) ---
      const wrongCategory = rng.pickOne(
        Object.keys(CATEGORY_LABELS).filter((key) => key !== site.category),
      );
      if (wrongCategory) {
        addFalse(`is classified as ${CATEGORY_LABELS[wrongCategory]}`);
      }

      const desc = site.description || "";

      const otherHeritage = otherFact(
        (of) => of.heritageCategory,
        f.heritageCategory,
      );
      if (f.heritageCategory && otherHeritage) {
        addFalse(`is classified as ${otherHeritage}`);
      }

      const otherBarangay = otherFact((of) => of.barangay, f.barangay);
      if (f.barangay && otherBarangay) {
        addFalse(`is located in ${otherBarangay}`);
      }

      const otherLocation = otherFact((of) => of.location, f.location);
      if (f.location && otherLocation) {
        addFalse(`is primarily associated with ${otherLocation}`);
      }

      if (f.lat != null) {
        const otherLat = otherFact((of) => of.lat, f.lat);
        if (otherLat != null) {
          addFalse(
            `is located at a latitude of approximately ${otherLat.toFixed(4)}`,
          );
        }
      }
      if (f.lng != null) {
        const otherLng = otherFact((of) => of.lng, f.lng);
        if (otherLng != null) {
          addFalse(
            `is located at a longitude of approximately ${otherLng.toFixed(4)}`,
          );
        }
      }

      // Date/year/person swaps are guarded so the "false" claim can't be true
      if (f.date) {
        const otherDate = otherFact((of) => of.date, f.date, desc);
        if (otherDate) {
          addFalse(`was inaugurated/established on ${otherDate}`);
        }
      }
      if (f.year) {
        const otherYear = otherFact((of) => of.year, f.year, desc);
        if (otherYear) {
          addFalse(`was established in ${otherYear}`);
        }
      }
      if (f.personName) {
        const otherPerson = otherFact(
          (of) => of.personFull,
          f.personFull,
          desc,
        );
        if (otherPerson) {
          addFalse(
            `is associated with ${otherPerson} in its creation/commission`,
          );
        }
      }
      if (f.measure) {
        const otherMeasure = otherFact(
          (of) => of.measure,
          f.measure,
          desc,
        );
        if (otherMeasure) {
          addFalse(`has a size/measurement of ${otherMeasure}`);
        }
      }

      if (!isHard) {
        clauses.forEach((clause) =>
          push(`${name} ${clause.text}.`, clause.a, site.id),
        );
        continue;
      }

      // Hard mode: compound statements joining 2-3 clauses. The whole
      // statement is only true when every clause is true, and mixing a false
      // clause into a true one makes tricky "partially wrong" statements.
      const truths = rng.shuffle(clauses.filter((clause) => clause.a));
      const falses = rng.shuffle(clauses.filter((clause) => !clause.a));
      const combos = [];
      if (truths.length && falses.length) {
        combos.push([truths[0], falses[0]]);
        combos.push([
          truths[Math.min(1, truths.length - 1)],
          falses[Math.min(1, falses.length - 1)],
        ]);
      }
      if (truths.length >= 2) combos.push([truths[0], truths[1]]);
      if (falses.length >= 2) combos.push([falses[0], falses[1]]);
      if (truths.length >= 2 && falses.length) {
        combos.push([truths[2] || truths[0], falses[0], truths[1]]);
      }

      combos.forEach((combo) => {
        const answer = combo.every((clause) => clause.a);
        const text = combo.map((clause) => clause.text).join(" and also ");
        push(`${name} ${text}.`, answer, site.id);
      });
    }

    return rng.shuffle(statements).slice(0, count);
  }

  function buildMemoryDeck(pool, rng, { pairs = 8 } = {}) {
    const usable = pool.filter((site) => site.cover || (site.photos && site.photos.length > 0));
    if (!usable.length) return [];
    return rng.pick(usable, pairs).map((site) => {
      // Filter out site maps from photos
      const regularPhotos = site.photos?.filter((photo) => !isSiteMapAsset(photo)) || [];
      // Check if cover is a site map
      const coverIsMap = isSiteMapAsset(site.cover);
      // Use first regular photo, or cover if it's not a map, or first photo as last resort
      const img = regularPhotos[0] || (!coverIsMap ? site.cover : "") || "";
      return {
        id: site.id,
        name: shortenName(site.name),
        category: site.category,
        emoji: site.emoji,
        img,
        fact: site.fact,
      };
    }).filter((item) => item.img);
  }

  function buildSlideSites(pool, rng) {
    const usable = pool.filter((site) => site.cover || (site.photos && site.photos.length > 0));
    return rng.shuffle(usable).map((site) => {
      // Filter out site maps from photos
      const regularPhotos = site.photos?.filter((photo) => !isSiteMapAsset(photo)) || [];
      // Check if cover is a site map
      const coverIsMap = isSiteMapAsset(site.cover);
      // Use random regular photo, or cover if it's not a map, or first photo as last resort
      const src = rng.pickOne(regularPhotos) || (!coverIsMap ? site.cover : "") || "";
      return {
        id: site.id,
        name: site.name,
        category: site.categoryLabel,
        src,
        description: site.description || site.fact,
      };
    }).filter((item) => item.src);
  }

  function buildSpotHotspots(rng, count = 5) {
    const spots = [];
    let guard = 0;
    while (spots.length < count && guard < 80) {
      guard += 1;
      const x = rng.int(18, 82);
      const y = rng.int(18, 82);
      const tooClose = spots.some(
        (spot) => Math.hypot(spot.x - x, spot.y - y) < 16,
      );
      if (tooClose) continue;
      spots.push({ x, y, found: false });
    }
    while (spots.length < count) {
      spots.push({
        x: 20 + spots.length * 12,
        y: 25 + (spots.length % 3) * 20,
        found: false,
      });
    }
    return spots;
  }

  function buildSpotLevels(pool, rng, { count = 4 } = {}) {
    const usable = pool.filter((site) => site.photos.length);
    if (!usable.length) return [];

    return rng.pick(usable, count).map((site) => {
      const img = rng.pickOne(site.photos) || site.cover;
      return {
        id: site.id,
        name: site.name,
        category: site.category,
        img,
        differences: buildSpotHotspots(rng, 5),
      };
    });
  }

  function buildWordScramble(pool, rng, { count = 10 } = {}) {
    const words = [];

    // Normalize a phrase to uppercase letters/spaces only.
    const cleanPhrase = (value) =>
      String(value || "")
        .toUpperCase()
        .replace(/[^A-Z\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    // Extract words from heritage site names
    const siteNames = pool
      .filter((site) => site.name)
      .map((site) => cleanPhrase(shortenName(site.name)));

    // Extract words from locations
    const locations = pool
      .filter((site) => site.location)
      .map((site) => cleanPhrase(site.location));

    // Extract words from category labels
    const categories = Object.values(CATEGORY_LABELS);

    // Build extra multi-word phrases from every data field so longer
    // difficulties (especially Hard's 3+ word phrases) have a deep pool.
    const generatedPhrases = new Set();
    const heritageCategories = new Set();
    const properNouns = new Set();

    pool.forEach((site) => {
      const name = cleanPhrase(shortenName(site.name));
      const barangay = cleanPhrase(site.barangay);
      const location = cleanPhrase(site.location);
      const catLabel = cleanPhrase(
        site.categoryLabel || CATEGORY_LABELS[site.category],
      );
      const heritageCat = cleanPhrase(site.heritageCategory);

      if (heritageCat) heritageCategories.add(heritageCat);

      [
        barangay && `${name} ${barangay}`,
        location && `${name} ${location}`,
        catLabel && `${name} ${catLabel}`,
        heritageCat && `${name} ${heritageCat}`,
        barangay && catLabel && `${barangay} ${catLabel}`,
        location && catLabel && `${location} ${catLabel}`,
      ].forEach((phrase) => {
        if (phrase) generatedPhrases.add(phrase);
      });

      // Pull proper nouns (2-4 capitalized words) out of descriptions,
      // e.g. "Mount Hamiguitan", "San Roque".
      const desc = String(site.description || "");
      const matches =
        desc.match(/\b[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){1,3}\b/g) || [];
      matches.forEach((match) => {
        const cleaned = cleanPhrase(match);
        const wordCount = cleaned.split(" ").length;
        if (wordCount >= 2 && cleaned.length <= 30) {
          properNouns.add(cleaned);
        }
      });
    });

    // Combine all potential words
    const allWords = [
      ...new Set([
        ...siteNames,
        ...locations,
        ...categories,
        ...generatedPhrases,
        ...heritageCategories,
        ...properNouns,
      ]),
    ];

    // Split multi-word phrases into individual words
    const splitWords = [];
    allWords.forEach((phrase) => {
      const wordsInPhrase = phrase.split(/\s+/);
      splitWords.push(...wordsInPhrase);
    });

    // Combine original phrases and split words
    const combinedWords = [...new Set([...allWords, ...splitWords])];

    // Filter for valid words (letters only, at least 3 chars, must contain vowels)
    const validWords = combinedWords.filter((word) => {
      const cleaned = word.trim().toUpperCase();
      if (cleaned.length < 3 || cleaned.length > 40 || !/^[A-Z\s]+$/.test(cleaned)) {
        return false;
      }

      // Check each word in the phrase for validity
      const words = cleaned.split(/\s+/);
      for (const w of words) {
        // Skip very short words (1-2 letters) as they might be valid
        if (w.length < 3) continue;

        // Must contain at least one vowel (A, E, I, O, U)
        const hasVowel = /[AEIOU]/.test(w);
        if (!hasVowel) return false;

        // For words longer than 4 letters, require at least 2 vowels
        // This helps filter out consonant-heavy fragments like "LHAL"
        if (w.length > 4) {
          const vowelCount = (w.match(/[AEIOU]/g) || []).length;
          if (vowelCount < 2) return false;
        }
      }

      return true;
    });

    // Randomly select words
    const selected = rng.shuffle(validWords).slice(0, count);

    return selected;
  }

  async function createSession(options = {}) {
    // Refresh the pool each session so newly added catalog/DB sites are included.
    const pool = await init({ force: options.force !== false });
    const seed = options.seed || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const rng = createRng(seed);
    return {
      seed,
      pool,
      rng,
      trivia(count = 8, difficulty = "medium") {
        return buildTriviaQuestions(pool, createRng(`${seed}-trivia`), { count, difficulty });
      },
      trueFalse(count = 12, difficulty = "medium") {
        return buildTrueFalseStatements(pool, createRng(`${seed}-tf`), {
          count,
          difficulty,
        });
      },
      memory(pairs = 8) {
        return buildMemoryDeck(pool, createRng(`${seed}-memory`), { pairs });
      },
      slideSites() {
        return buildSlideSites(pool, createRng(`${seed}-slide`));
      },
      spotLevels(count = 4) {
        return buildSpotLevels(pool, createRng(`${seed}-spot`), { count });
      },
      wordScramble(count = 10) {
        return buildWordScramble(pool, createRng(`${seed}-scramble`), { count });
      },
    };
  }

  function subscribeCatalog(onChange) {
    if (typeof MatiHeritageRealtime === "undefined") return null;
    MatiHeritageRealtime.ensure();
    return MatiHeritageRealtime.on(MatiHeritageRealtime.TOPIC.catalog, () => {
      poolCache = null;
      initPromise = null;
      if (typeof onChange === "function") onChange();
    });
  }

  // Keep game content pool stale-free while a player is on a game page.
  if (typeof MatiHeritageRealtime !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        MatiHeritageRealtime.ensure();
        subscribeCatalog();
      });
    } else {
      MatiHeritageRealtime.ensure();
      subscribeCatalog();
    }
  }

  return {
    init,
    createSession,
    createRng,
    getPoolSync,
    subscribeCatalog,
    CATEGORY_LABELS,
    CATEGORY_EMOJI,
  };
})();

window.MatiHeritageGameContent = MatiHeritageGameContent;

