/**
 * Heritage points stored in Supabase database.
 * Points are tied to the logged-in user account and synced to Supabase.
 */
const MatiHeritagePoints = (() => {
  let cachedPoints = 0;
  let cacheUser = null;

  const CACHE_KEY = "matiHeritagePointsCache";

  function normalizeUsername(username) {
    return String(username || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");
  }

  // Last known total per user, persisted so a fresh page load never shows 0
  // while the cloud read is in flight or fails.
  function persistCache(username, total) {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          username: normalizeUsername(username),
          points: Math.max(0, Number(total) || 0),
        }),
      );
    } catch {
      /* storage unavailable */
    }
  }

  function readCache(username) {
    try {
      const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (!raw) return 0;
      if (normalizeUsername(raw.username) !== normalizeUsername(username)) {
        return 0;
      }
      return Math.max(0, Number(raw.points) || 0);
    } catch {
      return 0;
    }
  }

  async function getPointsForUser(sb, table, username) {
    const exact = await sb
      .from(table)
      .select("username, heritage_points")
      .eq("username", username)
      .maybeSingle();

    if (exact.error) throw exact.error;
    if (exact.data) return Math.max(0, Number(exact.data.heritage_points) || 0);

    const { data, error } = await sb
      .from(table)
      .select("username, heritage_points");
    if (error) throw error;

    const usernameKey = normalizeUsername(username);
    const match = (data || []).find(
      (row) => normalizeUsername(row.username) === usernameKey,
    );
    return Math.max(0, Number(match?.heritage_points) || 0);
  }

  function currentPlayer() {
    const session =
      typeof MatiAuth !== "undefined" ? MatiAuth.getSession?.() : null;
    if (!session?.username || session.role === "admin") return null;
    return {
      username: String(session.username).trim(),
      displayName: session.displayName || session.username,
    };
  }

  function updatePointsDisplay(total) {
    const pointsEl = document.getElementById("header-total-points");
    if (pointsEl) pointsEl.textContent = String(total);
  }

  async function syncToCloud(total) {
    const player = currentPlayer();
    if (!player) return null;
    const playerKey = normalizeUsername(player.username);
    const hasExplicitTotal = total !== undefined;
    if (cacheUser !== playerKey) {
      cachedPoints = 0;
      cacheUser = playerKey;
      if (!hasExplicitTotal) await hydrateFromCloud();
    }
    if (
      typeof MatiSupabaseApi === "undefined" ||
      !MatiSupabaseApi.syncHeritagePoints
    ) {
      return null;
    }

    try {
      const result = await MatiSupabaseApi.syncHeritagePoints({
        username: player.username,
        displayName: player.displayName,
        points: Math.max(
          0,
          Number(hasExplicitTotal ? total : cachedPoints) || 0,
        ),
      });
      cachedPoints = Math.max(
        0,
        Number(hasExplicitTotal ? total : cachedPoints) || 0,
      );
      cacheUser = playerKey;
      persistCache(player.username, cachedPoints);
      updatePointsDisplay(cachedPoints);
      return result;
    } catch (error) {
      console.warn("MatiHeritagePoints: cloud sync failed", error);
      return null;
    }
  }

  async function hydrateFromCloud() {
    const player = currentPlayer();
    if (!player) {
      cachedPoints = 0;
      cacheUser = null;
      updatePointsDisplay(0);
      return 0;
    }
    const playerKey = normalizeUsername(player.username);
    if (cacheUser !== playerKey) cachedPoints = 0;
    cacheUser = playerKey;

    const sb =
      typeof MatiSupabase !== "undefined" ? MatiSupabase.getClient?.() : null;
    if (!sb) return cachedPoints;

    try {
      let total = 0;
      try {
        total = await getPointsForUser(sb, "profiles", player.username);
      } catch (error) {
        console.warn("MatiHeritagePoints: profile points hydrate failed", error);
      }
      try {
        total = Math.max(
          total,
          await getPointsForUser(sb, "leaderboard_entries", player.username),
        );
      } catch (error) {
        console.warn("MatiHeritagePoints: leaderboard points hydrate failed", error);
      }

      cachedPoints = Math.max(total, cachedPoints);
      const persisted = readCache(player.username);
      if (persisted > cachedPoints) cachedPoints = persisted;
      persistCache(player.username, cachedPoints);
      updatePointsDisplay(cachedPoints);
      return cachedPoints;
    } catch (error) {
      console.warn("MatiHeritagePoints: hydrate failed", error);
      return cachedPoints;
    }
  }

  async function add(delta) {
    const gained = Math.max(0, Number(delta) || 0);
    const player = currentPlayer();
    if (!player) {
      console.warn("MatiHeritagePoints: cannot save points without a player session");
      return null;
    }

    // Get current points from cloud first
    await hydrateFromCloud();
    const next = cachedPoints + gained;
    cachedPoints = next;
    persistCache(player.username, next);
    updatePointsDisplay(next);
    const result = await syncToCloud(next);
    return result ? next : null;
  }

  async function setTotal(total) {
    const player = currentPlayer();
    if (!player) return cachedPoints;

    const next = Math.max(0, Number(total) || 0);
    cachedPoints = next;
    persistCache(player.username, next);
    updatePointsDisplay(next);
    await syncToCloud(next);
    return next;
  }

  function readLocal() {
    return cachedPoints;
  }

  function writeLocal(total) {
    cachedPoints = Math.max(0, Number(total) || 0);
    updatePointsDisplay(cachedPoints);
    return cachedPoints;
  }

  return {
    readLocal,
    writeLocal,
    currentPlayer,
    syncToCloud,
    hydrateFromCloud,
    add,
    setTotal,
  };
})();

window.MatiHeritagePoints = MatiHeritagePoints;
