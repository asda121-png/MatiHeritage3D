/** Supabase data API — maps DB rows to existing frontend shapes */
const MatiSupabaseApi = (() => {
  function client() {
    return MatiSupabase?.getClient?.() || null;
  }

  function isAuthError(error) {
    if (!error) return false;
    const status = error.status ?? error.statusCode;
    const code = String(error.code || "");
    const message = String(error.message || "");
    return (
      status === 401 ||
      status === 403 ||
      code === "42501" ||
      code === "PGRST301" ||
      /jwt|token.*expired|row-level security|invalid claim/i.test(message)
    );
  }

  // Supabase access tokens expire (~1h); a stale token makes writes fail with
  // 403 even though the UI still looks logged in. Refresh once and retry.
  async function withAuthRetry(run) {
    const sb = client();
    let result = await run();
    if (!isAuthError(result?.error) || !sb?.auth?.refreshSession) {
      return result;
    }
    try {
      const { error: refreshError } = await sb.auth.refreshSession();
      if (refreshError) return result;
    } catch {
      return result;
    }
    result = await run();
    return result;
  }

  function siteFromRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      categoryLabel: row.category_label || row.categoryLabel,
      heritageCategory: row.heritage_category || row.heritageCategory || "",
      ownership: row.ownership || "",
      location: row.location || "",
      description: row.description || "",
      lat: row.lat,
      lng: row.lng,
      cover: row.cover || "",
      modelSrc: row.model_src || row.modelSrc || "",
      updatedAt: row.updated_at || row.updatedAt,
    };
  }

  function siteToRow(site) {
    return {
      id: site.id,
      name: site.name,
      category: site.category,
      category_label: site.categoryLabel,
      heritage_category: site.heritageCategory || "",
      ownership: site.ownership || "",
      location: site.location || "",
      description: site.description || "",
      lat: site.lat ?? null,
      lng: site.lng ?? null,
      cover: site.cover || "",
      model_src: site.modelSrc || "",
      is_deleted: false,
    };
  }

  function mediaFromRow(row) {
    if (!row) return null;
    const credit = row.credit || "";
    return {
      id: row.id,
      siteId: row.site_id,
      type: row.type,
      title: row.title,
      src: row.src,
      caption: row.caption || "",
      credit,
      year: row.year || "",
      // Gallery UI reads author; seed/credit both land in credit column.
      author: credit,
      date: row.year || "",
      sourceUrl: row.source_url || "",
      fileSize: row.file_size == null ? null : Number(row.file_size),
      lyrics: row.lyrics || null,
      sortOrder: row.sort_order == null ? null : Number(row.sort_order),
    };
  }

  function mediaToRow(item) {
    const row = {
      id: item.id,
      site_id: item.siteId,
      type: item.type,
      title: item.title,
      src: item.src,
      caption: item.caption || "",
      credit: item.credit || item.author || "",
      year: item.year || item.date || "",
      source_url: item.sourceUrl || "",
      file_size:
        item.fileSize != null && Number.isFinite(Number(item.fileSize))
          ? Number(item.fileSize)
          : null,
      ...(item.lyrics !== undefined ? { lyrics: item.lyrics } : {}),
      is_deleted: false,
    };
    if (item.sortOrder != null && Number.isFinite(Number(item.sortOrder))) {
      row.sort_order = Number(item.sortOrder);
    }
    return row;
  }

  async function listSites(category) {
    const sb = client();
    if (!sb) return null;

    let query = sb
      .from("heritage_sites")
      .select("*")
      .eq("is_deleted", false)
      .not("id", "like", "draft-%")
      .order("name", { ascending: true });

    if (category) query = query.eq("category", category);

    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(siteFromRow);
  }

  async function upsertSite(site) {
    const sb = client();
    if (!sb) return null;

    const { data, error } = await withAuthRetry(() =>
      sb
        .from("heritage_sites")
        .upsert(siteToRow(site), { onConflict: "id" })
        .select("*")
        .single(),
    );

    if (error) throw error;
    return siteFromRow(data);
  }

  async function softDeleteSite(siteId) {
    const sb = client();
    if (!sb) return null;

    const { error } = await withAuthRetry(() =>
      sb.from("heritage_sites").delete().eq("id", siteId),
    );

    if (error) throw error;
    return true;
  }

  async function listMedia(siteId) {
    const sb = client();
    if (!sb) return null;

    let query = sb
      .from("heritage_media")
      .select("*")
      .eq("is_deleted", false)
      .order("sort_order", { ascending: true })
      .order("title", { ascending: true });

    if (siteId) query = query.eq("site_id", siteId);

    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(mediaFromRow);
  }

  async function listDeletedMediaIds() {
    const sb = client();
    if (!sb) return [];

    const { data, error } = await sb
      .from("heritage_media")
      .select("id")
      .eq("is_deleted", true);

    if (error) throw error;
    return (data || []).map((row) => row.id);
  }

  async function upsertMedia(item) {
    const sb = client();
    if (!sb) return null;

    const { data, error } = await withAuthRetry(() =>
      sb
        .from("heritage_media")
        .upsert(mediaToRow(item), { onConflict: "id" })
        .select("*")
        .single(),
    );

    if (error) throw error;
    return mediaFromRow(data);
  }

  async function softDeleteMedia(mediaId) {
    const sb = client();
    if (!sb) return null;

    const { error } = await withAuthRetry(() =>
      sb
        .from("heritage_media")
        .update({ is_deleted: true })
        .eq("id", mediaId),
    );

    if (error) throw error;
    return true;
  }

  async function setMediaSortOrder(siteId, type, orderedIds) {
    const sb = client();
    if (!sb) return null;

    const { data, error } = await withAuthRetry(() =>
      sb.rpc("set_heritage_media_sort_order", {
        p_site_id: siteId,
        p_type: type,
        p_ordered_ids: orderedIds,
      }),
    );

    if (error) throw error;
    return Number(data) || 0;
  }

  function mapLeaderboardRow(row) {
    const username = row.username;

    return {
      username,
      displayName: row.display_name || row.displayName || username,
      points: Number(row.heritage_points ?? row.points) || 0,
      avatarUrl: row.avatar_url || row.avatarUrl || null,
      updatedAt: row.updated_at || row.updatedAt || null,
    };
  }

  async function mergeProfileAvatars(rows) {
    const sb = client();
    const usernames = rows
      .map((row) => row.username)
      .filter(Boolean);
    if (!sb || usernames.length === 0) return rows;

    const { data, error } = await sb
      .from("profiles")
      .select("username, display_name, avatar_url")
      .in("username", usernames);

    if (error) {
      console.warn("Could not refresh leaderboard profile avatars:", error);
      return rows;
    }

    const profiles = new Map(
      (data || []).map((profile) => [
        String(profile.username).trim().toLowerCase(),
        profile,
      ])
    );

    return rows.map((row) => {
      const profile = profiles.get(
        String(row.username).trim().toLowerCase()
      );
      if (!profile) return row;
      return {
        ...row,
        displayName: profile.display_name || row.displayName,
        avatarUrl: profile.avatar_url || row.avatarUrl || null,
      };
    });
  }

  async function getLeaderboard(limit = 50) {
    const sb = client();
    if (!sb) return null;

    // Prefer shared live board; fall back to Auth profiles if migration not applied yet.
    const primary = await sb
      .from("leaderboard_entries")
      .select("username, display_name, heritage_points, avatar_url, updated_at")
      .gt("heritage_points", 0)
      .order("heritage_points", { ascending: false })
      .limit(limit);

    if (!primary.error) {
      // Filter out entries for users that no longer exist in profiles
      const entries = primary.data || [];
      const usernames = entries.map((e) => e.username).filter(Boolean);
      
      if (usernames.length === 0) {
        return mergeProfileAvatars([]);
      }

      // Check which usernames still exist in profiles (excluding admins)
      const { data: existingProfiles } = await sb
        .from("profiles")
        .select("username, role")
        .in("username", usernames);

      const existingUsernames = new Set(
        (existingProfiles || [])
          .filter(
            (p) => String(p.role || "").trim().toLowerCase() !== "admin"
          )
          .map((p) => String(p.username || "").trim())
      );

      const filteredEntries = entries.filter((e) =>
        existingUsernames.has(String(e.username || "").trim())
      );

      return mergeProfileAvatars(
        filteredEntries.map(mapLeaderboardRow)
      );
    }

    const { data, error } = await sb
      .from("profiles")
      .select("username, display_name, heritage_points, avatar_url, updated_at, role")
      .gt("heritage_points", 0)
      .order("heritage_points", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data || [])
      .filter((row) => String(row.role || "").trim().toLowerCase() !== "admin")
      .map(mapLeaderboardRow);
  }

  async function syncHeritagePoints({ username, points, displayName } = {}) {
    const sb = client();
    if (!sb) return null;

    const cleanUsername = String(username || "")
      .trim()
      .toLowerCase();
    if (!cleanUsername) return null;

    const { data, error } = await withAuthRetry(() =>
      sb.rpc("sync_heritage_points", {
        p_username: cleanUsername,
        p_points: Math.max(0, Number(points) || 0),
        p_display_name: displayName || cleanUsername,
      }),
    );

    if (error) throw error;
    return mapLeaderboardRow(
      data || { username: cleanUsername, heritage_points: points },
    );
  }

  function subscribeLeaderboard(onChange) {
    if (typeof onChange !== "function") return null;

    if (typeof MatiHeritageRealtime !== "undefined") {
      MatiHeritageRealtime.ensure();
      return MatiHeritageRealtime.on(
        MatiHeritageRealtime.TOPIC.leaderboard,
        onChange,
      );
    }

    const sb = client();
    if (!sb) return null;

    const channel = sb
      .channel("leaderboard-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leaderboard_entries" },
        () => {
          onChange();
        },
      )
      .subscribe();

    return () => {
      try {
        sb.removeChannel(channel);
      } catch {
        /* ignore */
      }
    };
  }

  function subscribeHeritageCatalog(onChange) {
    if (typeof onChange !== "function") return null;
    if (typeof MatiHeritageRealtime === "undefined") return null;
    MatiHeritageRealtime.ensure();
    return MatiHeritageRealtime.on(
      MatiHeritageRealtime.TOPIC.catalog,
      onChange,
    );
  }

  async function getProfileStats() {
    const sb = client();
    if (!sb) return null;

    const [registered, boardPlayers, profilePlayers] = await Promise.all([
      sb.from("profiles").select("*", { count: "exact", head: true }),
      sb
        .from("leaderboard_entries")
        .select("*", { count: "exact", head: true })
        .gt("heritage_points", 0),
      sb
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .gt("heritage_points", 0),
    ]);

    if (registered.error) throw registered.error;

    const gamePlayers =
      !boardPlayers.error && boardPlayers.count != null
        ? boardPlayers.count
        : profilePlayers.error
          ? 0
          : (profilePlayers.count ?? 0);

    const analytics = await getVisitorAnalytics().catch(() => null);

    return {
      registeredUsers: registered.count ?? 0,
      gamePlayers,
      ...(analytics || {}),
    };
  }

  async function getVisitorAnalytics() {
    const sb = client();
    if (!sb) return null;

    const { data, error } = await sb.rpc("get_visitor_analytics");
    if (error) throw error;
    if (!data || typeof data !== "object") return null;

    return {
      totalPageViews: Number(data.totalPageViews) || 0,
      uniqueSessions: Number(data.uniqueSessions) || 0,
      activeSessions: Number(data.activeSessions) || 0,
      pageVisits: Number(data.pageVisits ?? data.totalPageViews) || 0,
    };
  }

  async function recordPageVisit(sessionId, pagePath) {
    const sb = client();
    if (!sb) return null;

    const { data, error } = await sb.rpc("record_page_visit", {
      p_session_id: sessionId,
      p_page_path: pagePath || "/",
    });
    if (error) throw error;
    if (!data || typeof data !== "object") return null;

    return {
      totalPageViews: Number(data.totalPageViews) || 0,
      uniqueSessions: Number(data.uniqueSessions) || 0,
      activeSessions: Number(data.activeSessions) || 0,
      pageVisits: Number(data.pageVisits ?? data.totalPageViews) || 0,
    };
  }

  function subscribeVisitorAnalytics(onChange) {
    if (typeof onChange !== "function") return null;
    if (typeof MatiHeritageRealtime === "undefined") return null;
    MatiHeritageRealtime.ensure();
    return MatiHeritageRealtime.on(
      MatiHeritageRealtime.TOPIC.visitors,
      onChange,
    );
  }

  async function seedBuiltHeritageCatalog() {
    const sb = client();
    if (!sb) return null;

    const { data, error } = await sb.rpc("seed_built_heritage_catalog");
    if (error) throw error;
    return Number(data) || 0;
  }

  function bucketForMediaType(type) {
    if (type === "photo") return "heritage-photos";
    if (type === "map") return "heritage-maps";
    if (type === "model3d") return "heritage-models";
    if (type === "video") return "heritage-videos";
    if (type === "audio") return "heritage-audio";
    return "heritage-photos";
  }

  function uploadFileWithProgress(bucket, path, file, options = {}) {
    const cfg = window.MATI_SUPABASE_CONFIG;
    if (!cfg?.url || !cfg?.anonKey) {
      return Promise.reject(new Error("Supabase is not configured."));
    }

    const baseUrl = String(cfg.url).replace(/\/$/, "");
    const endpoint = `${baseUrl}/storage/v1/upload/resumable`;
    const sessionKey = `matiTusUpload:${bucket}:${path}`;
    const storedUrl = (() => {
      try {
        return sessionStorage.getItem(sessionKey);
      } catch {
        return null;
      }
    })();
    const metadata = [
      `bucketName ${btoa(bucket)}`,
      `objectName ${btoa(path)}`,
      `contentType ${btoa(file.type || options.contentType || "application/octet-stream")}`,
      "cacheControl " + btoa("3600"),
    ].join(",");

    const request = (
      method,
      url,
      headers = {},
      body = null,
      onUploadProgress = null,
    ) =>
      new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url, true);
        xhr.setRequestHeader("Authorization", `Bearer ${cfg.anonKey}`);
        xhr.setRequestHeader("apikey", cfg.anonKey);
        Object.entries(headers).forEach(([key, value]) =>
          xhr.setRequestHeader(key, value),
        );
        if (typeof onUploadProgress === "function" && xhr.upload) {
          xhr.upload.addEventListener("progress", (event) => {
            onUploadProgress(event.loaded);
          });
        }
        xhr.onload = () => resolve(xhr);
        xhr.onerror = () => reject(new Error("Network error while uploading."));
        xhr.onabort = () => reject(new Error("Upload cancelled."));
        if (options.signal) {
          if (options.signal.aborted) return xhr.abort();
          options.signal.addEventListener("abort", () => xhr.abort(), {
            once: true,
          });
        }
        xhr.send(body);
      });

    const readOffset = async (url) => {
      const response = await request("HEAD", url, {
        "Tus-Resumable": "1.0.0",
      });
      if (response.status < 200 || response.status >= 300) {
        const error = new Error(
          `Could not resume upload (${response.status}).`,
        );
        error.status = response.status;
        throw error;
      }
      return Number(response.getResponseHeader("Upload-Offset") || 0);
    };

    return (async () => {
      let uploadUrl = storedUrl;
      const wasResume = Boolean(uploadUrl);
      const restartFresh = () => {
        try {
          sessionStorage.removeItem(sessionKey);
        } catch {
          /* ignore */
        }
        return uploadFileWithProgress(bucket, path, file, {
          ...options,
          _tusRetried: true,
        });
      };
      if (!uploadUrl) {
        const created = await request("POST", endpoint, {
          "Tus-Resumable": "1.0.0",
          "Upload-Length": String(file.size),
          "Upload-Metadata": metadata,
          "x-upsert": options.upsert === false ? "false" : "true",
          "Content-Type": "application/offset+octet-stream",
        });
        if (created.status < 200 || created.status >= 300) {
          const error = new Error(
            created.status === 413
              ? "This file exceeds the Supabase Storage file-size limit."
              : `Could not start resumable upload (${created.status}).`,
          );
          error.status = created.status;
          error.resumeAvailable = false;
          error.fileTooLarge = created.status === 413;
          throw error;
        }
        uploadUrl = created.getResponseHeader("Location");
        if (!uploadUrl)
          throw new Error("Supabase did not return an upload session.");
        if (uploadUrl.startsWith("/")) uploadUrl = `${baseUrl}${uploadUrl}`;
        try {
          sessionStorage.setItem(sessionKey, uploadUrl);
        } catch {
          /* Session persistence is best effort. */
        }
      }

      let offset;
      try {
        offset = await readOffset(uploadUrl);
      } catch (resumeError) {
        // Any HTTP failure while resuming means the stored session is dead —
        // discard it and start a fresh upload instead of looping on Resume.
        if (
          wasResume &&
          resumeError?.status >= 400 &&
          !options._tusRetried
        ) {
          return restartFresh();
        }
        throw resumeError;
      }
      if (typeof options.onProgress === "function" && offset > 0) {
        options.onProgress(Math.round((offset / file.size) * 100), offset);
      }
      const chunkSize = 6 * 1024 * 1024;
      while (offset < file.size) {
        const end = Math.min(offset + chunkSize, file.size);
        const response = await request(
          "PATCH",
          uploadUrl,
          {
            "Tus-Resumable": "1.0.0",
            "Upload-Offset": String(offset),
            "Content-Type": "application/offset+octet-stream",
          },
          file.slice(offset, end),
          (chunkLoaded) => {
            if (typeof options.onProgress === "function") {
              const loaded = Math.min(file.size, offset + chunkLoaded);
              options.onProgress(
                Math.round((loaded / file.size) * 100),
                loaded,
              );
            }
          },
        );
        if (response.status < 200 || response.status >= 300) {
          // HTTP failure on a resumed session = dead session — restart fresh once.
          if (wasResume && response.status >= 400 && !options._tusRetried) {
            return restartFresh();
          }
          // Fresh-session 409 = object already exists; TUS can't overwrite it.
          // Fall back to the standard upload endpoint which supports upsert.
          if (response.status === 409) {
            try {
              const objectPath = path
                .split("/")
                .map((segment) => encodeURIComponent(segment))
                .join("/");
              const std = await request(
                "POST",
                `${baseUrl}/storage/v1/object/${bucket}/${objectPath}`,
                {
                  "Content-Type":
                    file.type || options.contentType || "application/octet-stream",
                  "x-upsert": "true",
                  "cache-control": "3600",
                },
                file,
              );
              if (std.status >= 200 && std.status < 300) {
                try {
                  sessionStorage.removeItem(sessionKey);
                } catch {
                  /* ignore */
                }
                if (typeof options.onProgress === "function") {
                  options.onProgress(100, file.size);
                }
                return path;
              }
              console.warn(
                "Standard upload fallback failed:",
                std.status,
                std.responseText?.slice(0, 300),
              );
            } catch (fallbackError) {
              console.warn("Standard upload fallback error:", fallbackError);
            }
          }
          const error = new Error(
            `Resumable upload failed (${response.status}).`,
          );
          error.status = response.status;
          error.resumeAvailable = true;
          throw error;
        }
        offset = Number(response.getResponseHeader("Upload-Offset") || end);
        if (typeof options.onProgress === "function") {
          options.onProgress(Math.round((offset / file.size) * 100), offset);
        }
      }

      try {
        sessionStorage.removeItem(sessionKey);
      } catch {
        /* ignore */
      }
      if (typeof options.onProgress === "function") {
        options.onProgress(100, file.size);
      }
      return path;
    })().catch((error) => {
      if (!/cancelled/i.test(error?.message || "") && !error.fileTooLarge) {
        error.resumeAvailable = true;
      }
      throw error;
    });
  }

  async function uploadFile(bucket, path, file, options = {}) {
    const sb = client();
    if (!sb) return null;

    if (typeof options.onProgress === "function") {
      await uploadFileWithProgress(bucket, path, file, options);
    } else {
      const { data, error } = await sb.storage.from(bucket).upload(path, file, {
        upsert: options.upsert ?? true,
        contentType: file.type || options.contentType,
      });
      if (error) throw error;
      path = data.path;
    }

    const { data: publicData } = sb.storage.from(bucket).getPublicUrl(path);
    return publicData.publicUrl;
  }

  async function uploadSiteMedia(siteId, type, file, options = {}) {
    const bucket = bucketForMediaType(type);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const fileVersion = Number(file.lastModified) || 0;
    const folderByType = {
      photo: "photos",
      video: "videos",
      audio: "audio",
    };
    const folder = folderByType[type];
    const path = [
      siteId,
      ...(folder ? [folder] : []),
      `${fileVersion}-${safeName}`,
    ].join("/");
    return uploadFile(bucket, path, file, options);
  }

  async function removeSiteMediaObject(siteId, type, src) {
    if (!siteId || !src) return false;

    const cfg = window.MATI_SUPABASE_CONFIG;
    const sb = client();
    if (!cfg?.url || !sb) {
      throw new Error("Supabase is not configured.");
    }

    const bucket = bucketForMediaType(type);
    const sourceUrl = new URL(src);
    const projectUrl = new URL(cfg.url);
    const objectPrefix = `/storage/v1/object/public/${bucket}/`;
    if (
      sourceUrl.origin !== projectUrl.origin ||
      !sourceUrl.pathname.startsWith(objectPrefix)
    ) {
      return false;
    }

    const path = sourceUrl.pathname
      .slice(objectPrefix.length)
      .split("/")
      .map((segment) => decodeURIComponent(segment))
      .join("/");
    if (
      !path.startsWith(`${siteId}/`) ||
      path.split("/").some((segment) => segment === "." || segment === "..")
    ) {
      return false;
    }

    const { error } = await sb.storage.from(bucket).remove([path]);
    if (error) throw error;
    return true;
  }

  return {
    listSites,
    upsertSite,
    softDeleteSite,
    listMedia,
    listDeletedMediaIds,
    upsertMedia,
    softDeleteMedia,
    removeSiteMediaObject,
    setMediaSortOrder,
    getLeaderboard,
    syncHeritagePoints,
    subscribeLeaderboard,
    subscribeHeritageCatalog,
    getProfileStats,
    getVisitorAnalytics,
    recordPageVisit,
    subscribeVisitorAnalytics,
    seedBuiltHeritageCatalog,
    uploadFile,
    uploadSiteMedia,
    siteFromRow,
    mediaFromRow,
  };
})();

(function bootVisitorAnalyticsScript() {
  if (typeof window === "undefined" || window.MatiVisitorAnalytics) return;
  if (/admin\.html/i.test(location.pathname)) return;

  const script = document.createElement("script");
  script.src = "js/utils/visitor-analytics.js";
  script.defer = true;
  document.head.appendChild(script);
})();
