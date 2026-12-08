/**
 * Visitor header auth: login/register toggle, profile, points, account link.
 */
const MatiVisitorAuth = (() => {
  let profileBound = false;
  let authListenerBound = false;
  let authSubscription = null;

  function $(sel, root = document) {
    return root.querySelector(sel);
  }

  function isVisitorPortal() {
    return (
      document.body.classList.contains("visitor-module") ||
      document.body.classList.contains("game-page")
    );
  }

  function isGamesHubPage() {
    return document.body.classList.contains("games-hub-page");
  }

  function toggleAuthChrome(loggedIn) {
    const utilities = $("#site-header-utilities");
    const authActions = $("#visitor-auth-actions");
    const showPlayerChrome = loggedIn && isVisitorPortal();

    document.body.classList.toggle("is-logged-in", loggedIn);
    document.body.classList.toggle("is-games-hub", isGamesHubPage());

    if (utilities) {
      utilities.style.display = showPlayerChrome ? "" : "none";
    }

    if (authActions && isVisitorPortal()) {
      authActions.style.display = loggedIn ? "none" : "";
    }
  }

  function toggleRoleRestrictions(isAdmin) {
    document.body.classList.toggle("is-admin-account", isAdmin);
  }

  function updateAvatar(session) {
    const avatar = $(".site-profile__avatar");
    if (!avatar || !session?.username) return;

    if (session.avatarUrl) {
      avatar.src = session.avatarUrl;
      avatar.dataset.avatarUrl = session.avatarUrl;
      return;
    }

    if (typeof MatiAuth !== "undefined" && MatiAuth.getAvatarUrl) {
      const avatarUrl = MatiAuth.getAvatarUrl(session.username);
      avatar.src = avatarUrl;
      avatar.dataset.avatarUrl = avatarUrl;
      return;
    }

    // Facebook-style default avatar (silhouette) - create canvas-based avatar
    const canvas = document.createElement("canvas");
    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext("2d");
    
    // Draw background circle
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(50, 50, 50, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw head
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.arc(50, 35, 20, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw body
    ctx.beginPath();
    ctx.ellipse(50, 80, 30, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    
    const defaultAvatar = canvas.toDataURL("image/png");
    avatar.src = defaultAvatar;
    avatar.dataset.avatarUrl = defaultAvatar;
  }

  function updatePointsDisplay(total) {
    const pointsEl = $("#header-total-points");
    if (pointsEl)
      pointsEl.textContent = String(Math.max(0, Number(total) || 0));
  }

  function updateUsernameDisplay(username) {
    // Update all username displays in the header
    document.querySelectorAll("[data-username], .site-profile__name, .visitor-auth-name").forEach(el => {
      el.textContent = username;
    });
    
    // Also update any element with username class
    document.querySelectorAll(".username, .user-name, .profile-name").forEach(el => {
      el.textContent = username;
    });
  }

  function showAvatarLightbox(imageUrl) {
    // Create lightbox modal
    const lightbox = document.createElement("div");
    lightbox.className = "avatar-lightbox";
    
    lightbox.innerHTML = `
      <div class="avatar-lightbox__backdrop"></div>
      <div class="avatar-lightbox__content">
        <div class="avatar-lightbox__image-wrapper">
          <img id="lightbox-avatar-img" alt="Avatar" class="avatar-lightbox__image" />
        </div>
        <button class="avatar-lightbox__close" aria-label="Close">&times;</button>
      </div>
    `;

    // Add styles
    const style = document.createElement("style");
    style.textContent = `
      .avatar-lightbox {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .avatar-lightbox__backdrop {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(6px);
      }
      .avatar-lightbox__content {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .avatar-lightbox__image-wrapper {
        position: relative;
        width: 260px;
        height: 260px;
        border-radius: 50%;
        overflow: hidden;
        border: 2px solid rgba(255, 255, 255, 0.2);
      }
      .avatar-lightbox__image {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .avatar-lightbox__close {
        position: absolute;
        top: -14px;
        right: -14px;
        width: 44px;
        height: 44px;
        border: none;
        background: #fff;
        border-radius: 50%;
        font-size: 24px;
        line-height: 1;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
        color: #2d3748;
        font-weight: 400;
        z-index: 2;
      }
      @media (max-width: 480px) {
        .avatar-lightbox__close {
          width: 40px;
          height: 40px;
          font-size: 20px;
          top: -12px;
          right: -12px;
        }
      }
      @media (max-width: 768px) {
        .avatar-lightbox__image-wrapper {
          width: 220px;
          height: 220px;
        }
      }
      @media (max-width: 480px) {
        .avatar-lightbox__image-wrapper {
          width: 180px;
          height: 180px;
        }
        .avatar-lightbox__close {
          width: 24px;
          height: 24px;
          font-size: 14px;
        }
      }
    `;
    document.head.appendChild(style);

    // Close on backdrop click
    lightbox.querySelector(".avatar-lightbox__backdrop").addEventListener("click", () => {
      lightbox.remove();
      style.remove();
    });

    // Close on X button click
    lightbox.querySelector(".avatar-lightbox__close").addEventListener("click", () => {
      lightbox.remove();
      style.remove();
    });

    // Close on Escape key
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        lightbox.remove();
        style.remove();
        document.removeEventListener("keydown", handleEscape);
      }
    };
    document.addEventListener("keydown", handleEscape);

    document.body.appendChild(lightbox);

    // Load and display the image
    const img = document.getElementById("lightbox-avatar-img");
    if (img) {
      img.onload = () => {
        console.log("Avatar image loaded successfully");
      };
      img.onerror = (e) => {
        console.error("Avatar image failed to load:", e);
        // Fallback: show a placeholder
        img.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f0f0f0'/%3E%3Ctext x='50' y='50' text-anchor='middle' dy='.3em' fill='%23999'%3EImage not available%3C/text%3E%3C/svg%3E";
      };
      img.src = imageUrl;
    }
  }

  function bindProfileDropdown() {
    if (profileBound) return;
    profileBound = true;

    const profile = $(".site-profile");
    const trigger = $(".site-profile__trigger");
    const avatar = $(".site-profile__avatar");
    if (!profile || !trigger) return;
    const viewAvatar = $(".site-profile__view-avatar", profile);

    // Add click handler for avatar to view image in lightbox
    if (avatar) {
      const mobileProfile = window.matchMedia(
        "(max-width: 640px), (pointer: coarse)",
      );
      avatar.addEventListener("click", (event) => {
        if (mobileProfile.matches) return;
        console.log("Avatar clicked!", {
          hasAvatar: !!avatar,
          avatarUrl: avatar.dataset.avatarUrl,
          avatarSrc: avatar.src,
          eventTarget: event.target,
          currentTarget: event.currentTarget,
        });
        event.preventDefault();
        event.stopPropagation();
        const avatarUrl = avatar.dataset.avatarUrl || avatar.src;
        console.log("Avatar URL to display:", avatarUrl);
        if (avatarUrl) {
          console.log("Showing lightbox for:", avatarUrl);
          showAvatarLightbox(avatarUrl);
        } else {
          console.log("No avatar URL found");
        }
      });
      avatar.style.cursor = "pointer";
      console.log("Avatar click handler bound to:", avatar);
    } else {
      console.log("Avatar element not found!");
    }

    viewAvatar?.addEventListener("click", (event) => {
      event.preventDefault();
      profile.classList.remove("is-open");
      const avatarUrl = avatar?.dataset.avatarUrl || avatar?.src;
      if (avatarUrl) showAvatarLightbox(avatarUrl);
    });

    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      profile.classList.toggle("is-open");
    });

    trigger.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        profile.classList.toggle("is-open");
      }
    });

    document.addEventListener("click", (event) => {
      if (!profile.contains(event.target)) {
        profile.classList.remove("is-open");
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        profile.classList.remove("is-open");
      }
    });
  }

  function wireAccountLink() {
    const accountLink = $("#account-link");
    if (accountLink) accountLink.href = "account.html";
  }

  async function restoreSession() {
    if (typeof MatiAuth?.restoreSession === "function") {
      return MatiAuth.restoreSession();
    }

    const sb =
      typeof MatiSupabase?.getClient === "function"
        ? MatiSupabase.getClient()
        : null;
    if (sb?.auth?.getSession) {
      const { data } = await sb.auth.getSession();
      const user = data?.session?.user;
      if (!user) return null;
      return {
        username:
          user.user_metadata?.username || user.email?.split("@")[0] || "user",
        displayName:
          user.user_metadata?.display_name ||
          user.user_metadata?.full_name ||
          user.email ||
          "User",
        email: user.email || null,
        avatarUrl: null,
        createdAt: user.created_at || null,
        loggedInAt: user.last_sign_in_at || new Date().toISOString(),
      };
    }

    return MatiAuth?.getSession?.() || null;
  }

  function initAuthStateSync() {
    if (authListenerBound) return;
    authListenerBound = true;

    const sb =
      typeof MatiSupabase?.getClient === "function"
        ? MatiSupabase.getClient()
        : null;
    if (!sb?.auth?.onAuthStateChange) return;

    const listener = sb.auth.onAuthStateChange(() => {
      // Defer refresh to avoid race conditions while Supabase finalizes session state.
      window.setTimeout(() => {
        void refresh();
      }, 0);
    });

    authSubscription = listener?.data?.subscription || null;
  }

  window.addEventListener("mati-auth-logout", () => {
    void refresh();

    if (
      typeof window.MatiGameAuthGate !== "undefined" &&
      window.MatiGameAuthGate.isGameHref(window.location.href)
    ) {
      const returnTo = window.location.pathname.split("/").pop() || "game.html";
      void window.MatiGameAuthGate.guardPage({ returnTo });
    }
  });

  async function hydratePoints() {
    if (typeof MatiHeritagePoints?.hydrateFromCloud === "function") {
      return MatiHeritagePoints.hydrateFromCloud();
    }
    if (typeof MatiHeritagePoints?.readLocal === "function") {
      const total = MatiHeritagePoints.readLocal();
      updatePointsDisplay(total);
      return total;
    }
    updatePointsDisplay("0");
    return 0;
  }

  async function refresh() {
    if (!isVisitorPortal()) return null;

    wireAccountLink();
    bindProfileDropdown();
    initAuthStateSync();

    if (window.MatiAuthLogout && !document.body.dataset.logoutBound) {
      MatiAuthLogout.bind({ redirect: "login.html" });
      document.body.dataset.logoutBound = "1";
    }

    const session = await restoreSession();
    const isAdmin =
      String(session?.role || "")
        .trim()
        .toLowerCase() === "admin";
    const visitorLoggedIn = Boolean(session && !isAdmin);

    toggleAuthChrome(visitorLoggedIn);
    toggleRoleRestrictions(isAdmin);

    if (!visitorLoggedIn) {
      updatePointsDisplay(0);
      return null;
    }

    updateAvatar(session);
    updateUsernameDisplay(session.username || session.displayName || "User");
    const total = await hydratePoints();
    updatePointsDisplay(total);

    if (!isGamesHubPage()) {
      return session;
    }

    if (typeof window.initGlobalSettings === "function") {
      window.initGlobalSettings();
    }

    if (typeof window.MatiGameAuthGate !== "undefined") {
      window.MatiGameAuthGate.bindNavigation();
    }

    return session;
  }

  return {
    refresh,
    restoreSession,
    hydratePoints,
    updatePointsDisplay,
    updateUsernameDisplay,
    initAuthStateSync,
  };
})();

window.MatiVisitorAuth = MatiVisitorAuth;
