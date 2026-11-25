/**
 * Heritage points stored in Supabase database.
 * Points are tied to the logged-in user account and synced to Supabase.
 */
const MatiHeritagePoints = (() => {
  let cachedPoints = 0;
  let cacheUser = null;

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

  async function syncToCloud(total = cachedPoints) {
    const player = currentPlayer();
    if (!player) return null;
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
        points: Math.max(0, Number(total) || 0),
      });
      cachedPoints = Math.max(0, Number(total) || 0);
      cacheUser = player.username;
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

    const sb =
      typeof MatiSupabase !== "undefined" ? MatiSupabase.getClient?.() : null;
    if (!sb) return cachedPoints;

    try {
      const { data, error } = await sb
        .from("profiles")
        .select("heritage_points")
        .eq("username", player.username)
        .maybeSingle();

      if (error) throw error;

      cachedPoints = Math.max(0, Number(data?.heritage_points) || 0);
      cacheUser = player.username;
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
    if (!player) return cachedPoints;

    // Get current points from cloud first
    await hydrateFromCloud();
    const next = cachedPoints + gained;
    cachedPoints = next;
    updatePointsDisplay(next);
    await syncToCloud(next);
    return next;
  }

  async function setTotal(total) {
    const player = currentPlayer();
    if (!player) return cachedPoints;

    const next = Math.max(0, Number(total) || 0);
    cachedPoints = next;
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
