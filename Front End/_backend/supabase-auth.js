/**
 * Optional Supabase Auth bridge.
 * Set MATI_SUPABASE_CONFIG.useSupabaseAuth = true after configuring Supabase.
 * Until then, auth.js continues using localStorage.
 */
const MatiSupabaseAuth = (() => {
  const passwordRequirements = [
    {
      id: "length",
      label: "At least 12 characters",
      test: (value) => value.length >= 12,
    },
    {
      id: "mixed-case",
      label: "Uppercase and lowercase letters",
      test: (value) => /[A-Z]/.test(value) && /[a-z]/.test(value),
    },
    {
      id: "number",
      label: "At least one number",
      test: (value) => /\d/.test(value),
    },
    {
      id: "symbol",
      label: "At least one symbol",
      test: (value) => /[^A-Za-z0-9\s]/.test(value),
    },
  ];

  function getPasswordRequirements(password) {
    const value = typeof password === "string" ? password : "";
    return passwordRequirements.map(({ id, label, test }) => ({
      id,
      label,
      met: test(value),
    }));
  }

  function validatePassword(password) {
    const missing = getPasswordRequirements(password)
      .filter((requirement) => !requirement.met)
      .map((requirement) => requirement.label);
    if (missing.length === 0) {
      return { ok: true, message: "" };
    }
    return {
      ok: false,
      message: `Password is missing: ${missing.join(", ")}.`,
    };
  }

  function validateUsername(username) {
    const value = typeof username === "string" ? username : "";
    if (!value) {
      return { ok: false, message: "Username is required." };
    }
    if (value.length < 2 || value.length > 24) {
      return {
        ok: false,
        message: "Username must be 2–24 characters.",
      };
    }
    if (!/^[A-Za-z0-9_.]+$/.test(value)) {
      return {
        ok: false,
        message: "No spaces. Use A-Z, 0-9, _ or .",
      };
    }
    return { ok: true, message: "" };
  }

  function enabled() {
    return Boolean(
      MatiSupabase?.isConfigured?.() &&
      window.MATI_SUPABASE_CONFIG?.useSupabaseAuth,
    );
  }

  function client() {
    return MatiSupabase?.getClient?.() || null;
  }

  function normalizeEmail(email) {
    return String(email || "")
      .trim()
      .toLowerCase();
  }

  function normalizeUsername(username) {
    // Keep original case for display, but normalize for uniqueness checks
    return String(username || "").trim();
  }

  function normalizeUsernameForCheck(username) {
    return String(username || "").trim().toLowerCase();
  }

  function escapeIlikePattern(value) {
    return value.replace(/[\\%_]/g, "\\$&");
  }

  function friendlyAuthError(error) {
    const message = String(error?.message || "").toLowerCase();
    if (
      message.includes("already registered") ||
      message.includes("already exists") ||
      message.includes("duplicate") ||
      message.includes("user already")
    ) {
      return "An account with this email already exists.";
    }
    if (message.includes("username") && message.includes("unique")) {
      return "That username is already taken.";
    }
    return error?.message || "Could not complete registration.";
  }

  async function checkRegistrationAvailability(email, username) {
    if (username) {
      const usernameValidation = validateUsername(username);
      if (!usernameValidation.ok) {
        return { ...usernameValidation, field: "username" };
      }
    }
    if (!enabled()) return { ok: true };

    const cleanEmail = normalizeEmail(email);
    const cleanUsername = normalizeUsernameForCheck(username);
    const sb = client();
    if (!sb) return { ok: true };

    if (cleanEmail) {
      const { data: emailMatch, error: emailError } = await sb
        .from("profiles")
        .select("id")
        .eq("email", cleanEmail)
        .maybeSingle();

      if (emailError) {
        console.warn("Email availability check failed:", emailError);
      } else if (emailMatch) {
        return {
          ok: false,
          field: "email",
          message: "An account with this email already exists.",
        };
      }
    }

    if (cleanUsername) {
      const { data: usernameMatch, error: usernameError } = await sb
        .from("profiles")
        .select("id")
        .ilike("username", escapeIlikePattern(cleanUsername))
        .maybeSingle();

      if (usernameError) {
        console.warn("Username availability check failed:", usernameError);
      } else if (usernameMatch) {
        return {
          ok: false,
          field: "username",
          message: "That username is already taken.",
        };
      }
    }

    return { ok: true };
  }

  async function register({ username, email, password }) {
    if (!enabled()) return null;

    const sb = client();
    const usernameValidation = validateUsername(username);
    if (!usernameValidation.ok) {
      return { ...usernameValidation, field: "username" };
    }
    const cleanUsername = normalizeUsername(username);
    const cleanEmail = normalizeEmail(email);

    if (!cleanEmail || !password) {
      return { ok: false, message: "Please fill in all fields." };
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.ok) {
      return passwordValidation;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: "Please enter a valid email address." };
    }

    const availability = await checkRegistrationAvailability(
      cleanEmail,
      cleanUsername,
    );
    if (!availability.ok) {
      return availability;
    }

    const { data, error } = await sb.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          username: cleanUsername,
        },
        emailRedirectTo: emailConfirmationRedirectUrl(),
      },
    });

    if (error) {
      return { ok: false, message: friendlyAuthError(error) };
    }

    // Supabase may return no error for an existing email (anti-enumeration).
    if (data?.user?.identities?.length === 0) {
      return {
        ok: false,
        field: "email",
        message: "An account with this email already exists.",
      };
    }

    if (!data?.user) {
      return {
        ok: false,
        message: "Could not create account. Please try again.",
      };
    }

    if (data.session) {
      await storePasswordDigest(password);
    }

    return {
      ok: true,
      user: {
        username: cleanUsername,
        email: cleanEmail,
      },
      session: data.session,
    };
  }

  async function login(email, password) {
    if (!enabled()) return null;

    const sb = client();
    const cleanEmail = normalizeEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !password) {
      return {
        ok: false,
        message: "Please enter a valid email address and password.",
      };
    }

    const { data, error } = await sb.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      return { ok: false, message: "Invalid email or password." };
    }

    await revokeOtherSessions();
    await storePasswordDigest(password);

    const { data: profile } = await sb
      .from("profiles")
      .select("username, email, role")
      .eq("email", cleanEmail)
      .maybeSingle();

    const meta = data.user?.user_metadata || {};
    return {
      ok: true,
      user: {
        username:
          profile?.username || meta.username || cleanEmail.split("@")[0],
        email: profile?.email || cleanEmail,
        role: profile?.role || null,
      },
      session: data.session,
    };
  }

  async function logout() {
    const sb = client();
    if (!sb) return;
    await sb.auth.signOut();
  }

  /**
   * Enforce one active session per account: when a user signs in on a new
   * device, every other device's session is revoked server-side.
   */
  async function revokeOtherSessions() {
    const sb = client();
    if (!sb?.auth?.signOut) return;
    try {
      await sb.auth.signOut({ scope: "others" });
    } catch (error) {
      console.warn("Could not revoke other sessions:", error);
    }
  }

  async function getSession() {
    const sb = client();
    if (!sb) return null;

    const { data } = await sb.auth.getSession();
    const session = data?.session;
    if (!session?.user) return null;

    const { data: profile } = await sb
      .from("profiles")
      .select("username, email, display_name, avatar_url, role")
      .eq("id", session.user.id)
      .maybeSingle();

    const meta = session.user.user_metadata || {};
    return {
      username:
        profile?.username || meta.username || session.user.email?.split("@")[0],
      email: profile?.email || session.user.email,
      avatarUrl: MatiSupabase.getCustomAvatarUrl(profile?.avatar_url),
      role: profile?.role || null,
      displayName:
        profile?.display_name || meta.name || meta.full_name || null,
      createdAt: session.user.created_at || null,
      loggedInAt: session.user.last_sign_in_at || new Date().toISOString(),
    };
  }

  async function isLoggedIn() {
    return Boolean(await getSession());
  }

  function passwordResetRedirectUrl() {
    const cfg = window.MATI_SUPABASE_CONFIG || {};
    if (cfg.passwordResetRedirect) return cfg.passwordResetRedirect;
    const path = window.location.pathname.replace(/[^/]*$/, "");
    return `${window.location.origin}${path}reset-password.html`;
  }

  function emailConfirmationRedirectUrl() {
    const cfg = window.MATI_SUPABASE_CONFIG || {};
    const path = window.location.pathname.replace(/[^/]*$/, "");
    const baseUrl = `${window.location.origin}${path}`;
    if (cfg.emailConfirmationRedirect) {
      return new URL(cfg.emailConfirmationRedirect, baseUrl).toString();
    }
    return new URL("login.html", baseUrl).toString();
  }

  function googleSignInEnabled() {
    return Boolean(
      enabled() && window.MATI_SUPABASE_CONFIG?.googleSignInEnabled,
    );
  }

  function authRedirectUrl(pathname, redirectTarget) {
    const path = String(pathname || window.location.pathname).replace(
      /[^/]*$/,
      "",
    );
    const target = redirectTarget || "index.html";
    return `${window.location.origin}${path}login.html?redirect=${encodeURIComponent(target)}&oauth=1`;
  }

  async function storePasswordDigest(password) {
    if (!password || typeof MatiPasswordHash === "undefined") return;
    await MatiPasswordHash.storeDigestForCurrentUser(password);
  }

  // Supabase does not add an "email" provider when a Google-only user sets a
  // password via updateUser(), so provider checks alone can't detect it.
  // Persist our own flag in user_metadata instead.
  async function markPasswordCredentialSet() {
    const sb = client();
    if (!sb) return;
    try {
      await sb.auth.updateUser({
        data: { password_setup_complete: true },
      });
    } catch {
      // Non-fatal: hasEmailPasswordCredential falls back to provider list.
    }
  }

  function hasEmailPasswordCredential(user) {
    if (!user) return false;

    if (user?.user_metadata?.password_setup_complete === true) {
      return true;
    }

    const providerSet = new Set();

    const appProviders = user?.app_metadata?.providers;
    if (Array.isArray(appProviders)) {
      appProviders.forEach((provider) => {
        if (provider) providerSet.add(String(provider).toLowerCase());
      });
    }

    if (Array.isArray(user.identities)) {
      user.identities.forEach((identity) => {
        if (identity?.provider) {
          providerSet.add(String(identity.provider).toLowerCase());
        }
      });
    }

    return providerSet.has("email");
  }

  // Every password set path stores a SHA-256 digest on profiles
  // (password_hash_sha256). Google-only users who set a password never get an
  // "email" provider, so the digest is the reliable fallback signal — it also
  // covers accounts that set a password before the metadata flag existed.
  async function userHasStoredPasswordDigest(userId) {
    const sb = client();
    if (!sb || !userId) return false;
    try {
      const { data, error } = await sb
        .from("profiles")
        .select("password_hash_sha256")
        .eq("id", userId)
        .maybeSingle();
      if (error) return false;
      return Boolean(data?.password_hash_sha256);
    } catch {
      return false;
    }
  }

  async function resolveHasEmailPasswordCredential(user) {
    if (!user) return false;
    if (hasEmailPasswordCredential(user)) return true;
    return userHasStoredPasswordDigest(user.id);
  }

  function passwordSetupRedirectUrl(redirectTarget) {
    const cfg = window.MATI_SUPABASE_CONFIG || {};
    const fallbackPath = `${window.location.origin}${String(window.location.pathname).replace(/[^/]*$/, "")}create-password.html`;
    const base = cfg.passwordSetupRedirect || fallbackPath;
    const target = redirectTarget || "index.html";
    const url = new URL(base, window.location.origin);
    url.searchParams.set("redirect", target);
    return url.toString();
  }

  async function signInWithGoogle(redirectTarget) {
    if (!googleSignInEnabled()) {
      return {
        ok: false,
        message:
          "Google Sign-In is not enabled. Turn on googleSignInEnabled in supabase-config.js and configure Google in Supabase.",
      };
    }

    const sb = client();
    if (!sb) {
      return { ok: false, message: "Sign-in is not available." };
    }

    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: authRedirectUrl(window.location.pathname, redirectTarget),
      },
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    return { ok: true };
  }

  async function checkUsernameAvailability(username, excludeUserId = null) {
    if (!enabled()) return { ok: true };

    const cleanUsername = normalizeUsername(username);
    if (!cleanUsername) return { ok: true };

    // Allow any username format - just check it's not empty
    const sb = client();
    if (!sb) return { ok: true };

    const { data, error } = await sb
      .from("profiles")
      .select("id")
      .ilike("username", escapeIlikePattern(cleanUsername))
      .maybeSingle();

    if (error) {
      console.warn("Username availability check failed:", error);
      return { ok: true };
    }

    if (data && data.id !== excludeUserId) {
      return {
        ok: false,
        field: "username",
        message: "That username is already taken.",
      };
    }

    return { ok: true };
  }

  async function getCurrentUserId() {
    const sb = client();
    if (!sb) return null;
    const { data } = await sb.auth.getUser();
    return data?.user?.id || null;
  }

  async function updateDisplayName(displayName) {
    if (!enabled()) {
      return {
        ok: false,
        message: "Profile updates require Supabase Auth.",
      };
    }

    const cleanDisplay = String(displayName || "").trim();
    if (!cleanDisplay) {
      return { ok: false, message: "Please enter a name." };
    }
    if (cleanDisplay.length > 48) {
      return { ok: false, message: "Name must be 48 characters or fewer." };
    }

    const sb = client();
    if (!sb) {
      return { ok: false, message: "Could not connect to Supabase." };
    }

    const userId = await getCurrentUserId();
    if (!userId) {
      return { ok: false, message: "You must be signed in to update your name." };
    }

    const { data, error } = await sb
      .from("profiles")
      .update({ display_name: cleanDisplay })
      .eq("id", userId)
      .select("username, display_name, email")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        message: String(error.message || "Could not update your name."),
      };
    }
    if (!data) {
      return { ok: false, message: "Could not update your name." };
    }

    return {
      ok: true,
      user: {
        username: data.username,
        displayName: data.display_name,
        email: data.email,
      },
    };
  }

  async function updateAvatar(file) {
    if (!enabled()) {
      return {
        ok: false,
        message: "Profile picture uploads require Supabase Auth.",
      };
    }
    if (!file || !String(file.type || "").startsWith("image/")) {
      return { ok: false, message: "Please select an image file." };
    }
    if (file.size > 2 * 1024 * 1024) {
      return { ok: false, message: "Image must be less than 2 MB." };
    }

    const sb = client();
    if (!sb) {
      return { ok: false, message: "Could not connect to storage." };
    }

    const userId = await getCurrentUserId();
    if (!userId) {
      return {
        ok: false,
        message: "You must be signed in to update your profile picture.",
      };
    }

    const extension =
      String(file.name || "")
        .split(".")
        .pop()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "") || "img";
    const filePath = `${userId}-${Date.now()}.${extension}`;
    const { error: uploadError } = await sb.storage
      .from("avatars")
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      return {
        ok: false,
        message: String(uploadError.message || "Could not upload the image."),
      };
    }

    const { data: urlData } = sb.storage
      .from("avatars")
      .getPublicUrl(filePath);
    const avatarUrl = urlData?.publicUrl;
    if (!avatarUrl) {
      return { ok: false, message: "Could not retrieve the uploaded image." };
    }

    const { data, error } = await sb
      .from("profiles")
      .update({ avatar_url: avatarUrl })
      .eq("id", userId)
      .select("avatar_url")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        message: String(error.message || "Could not update your profile picture."),
      };
    }
    if (!data) {
      return { ok: false, message: "Could not update your profile picture." };
    }

    return { ok: true, user: { avatarUrl: data.avatar_url } };
  }

  async function updateProfile({ username, displayName }) {
    if (!enabled()) {
      return {
        ok: false,
        message: "Profile updates require Supabase Auth.",
      };
    }

    const sb = client();
    if (!sb) {
      return { ok: false, message: "Could not connect to Supabase." };
    }

    const cleanUsername = normalizeUsername(username);
    const cleanDisplay = String(displayName || "").trim();

    const usernameValidation = validateUsername(cleanUsername);
    if (!usernameValidation.ok) {
      return { ...usernameValidation, field: "username" };
    }

    if (!cleanDisplay) {
      return { ok: false, message: "Please enter a display name." };
    }

    const userId = await getCurrentUserId();
    const availability = await checkUsernameAvailability(cleanUsername, userId);
    if (!availability.ok) {
      return availability;
    }

    const { data, error } = await sb.rpc("update_player_profile", {
      p_username: cleanUsername,
      p_display_name: cleanDisplay,
    });

    if (error) {
      const message = String(error.message || "Could not update profile.");
      if (
        message.toLowerCase().includes("already taken") ||
        message.toLowerCase().startsWith("username")
      ) {
        return { ok: false, field: "username", message };
      }
      return { ok: false, message };
    }

    const profile = Array.isArray(data) ? data[0] : data;
    if (!profile) {
      return { ok: false, message: "Could not update profile." };
    }
    const points = Math.max(0, Number(profile?.heritage_points) || 0);

    // Update auth metadata BEFORE syncing points to ensure new username is used
    await sb.auth.updateUser({
      data: {
        username: profile?.username || cleanUsername,
        display_name: profile?.display_name || cleanDisplay,
      },
    });

    // Sync points with the NEW username to prevent recreating old entries
    if (typeof MatiHeritagePoints !== "undefined") {
      // Use the new username directly instead of relying on session
      const newUsername = profile?.username || cleanUsername;
      const newDisplayName = profile?.display_name || cleanDisplay;

      // Call sync with explicit new username to avoid session race condition
      if (
        typeof MatiSupabaseApi !== "undefined" &&
        MatiSupabaseApi.syncHeritagePoints
      ) {
        await MatiSupabaseApi.syncHeritagePoints({
          username: newUsername,
          displayName: newDisplayName,
          points: points,
        });
      }
    }

    return {
      ok: true,
      user: {
        username: profile?.username || cleanUsername,
        displayName: profile?.display_name || cleanDisplay,
        email: profile?.email,
      },
    };
  }

  async function completeOAuthRedirect() {
    if (!enabled()) return null;

    const sb = client();
    if (!sb) return null;

    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    
    console.log("completeOAuthRedirect called with params:", Object.fromEntries(params));
    console.log("Hash params:", Object.fromEntries(hashParams));
    console.log("Window location hash:", window.location.hash);
    
    if (params.get("oauth") !== "1") return null;

    // Check if we have actual OAuth data in hash or query params
    const hasOAuthData = params.get("code") || 
                        hashParams.get("access_token") || 
                        hashParams.get("refresh_token") ||
                        params.get("access_token") ||
                        params.get("refresh_token");
    
    console.log("OAuth data check:", { hasOAuthData, hashAccessToken: !!hashParams.get("access_token"), paramAccessToken: !!params.get("access_token") });
    
    // If no OAuth data, this is just the initial page load - don't try to complete
    if (!hasOAuthData) {
      console.log("No OAuth data found - this is initial page load, not OAuth callback");
      return null;
    }

    // Try to get session - Supabase should handle OAuth tokens automatically
    let { data, error } = await sb.auth.getSession();
    console.log("OAuth session check:", { hasSession: !!data?.session, hasUser: !!data?.session?.user, error });
    
    // If no session, try to exchange code for session (OAuth callback)
    if (!data?.session?.user) {
      const code = params.get("code") || hashParams.get("code");
      if (code) {
        console.log("Found OAuth code, attempting to exchange for session...");
        const { data: sessionData, error: sessionError } = await sb.auth.exchangeCodeForSession(code);
        console.log("Exchange code result:", { hasSession: !!sessionData?.session, hasUser: !!sessionData?.session?.user, error: sessionError });
        if (sessionData?.session) {
          data = sessionData;
          error = sessionError;
        }
      }
    }
    
    if (error || !data?.session?.user) {
      console.error("OAuth session failed:", error);
      return null;
    }

    await revokeOtherSessions();

    // Ensure profile exists with Google user data
    const user = data.session.user;
    const meta = user.user_metadata || {};
    const email = user.email;
    const username = meta.username || email?.split("@")[0] || "user";
    const displayName = meta.name || meta.full_name || username;

    // Check if profile exists
    const { data: existingProfile } = await sb
      .from("profiles")
      .select("id, username, display_name")
      .eq("id", user.id)
      .maybeSingle();

    if (!existingProfile) {
      // Create profile for new Google user
      const { error: profileError } = await sb.from("profiles").insert({
        id: user.id,
        username: username,
        email: email,
        display_name: displayName,
        heritage_points: 0,
        created_at: new Date().toISOString(),
      });

      if (profileError) {
        console.warn("Failed to create profile for Google user:", profileError);
      }
    } else {
      // Fill in a missing display name without replacing an existing profile.
      const updates = {};
      if (!existingProfile.display_name && displayName) {
        updates.display_name = displayName;
      }
      if (Object.keys(updates).length > 0) {
        await sb.from("profiles").update(updates).eq("id", user.id);
      }
    }

    const appUser = await getSession();
    return {
      user: appUser,
      email: data.session.user.email || appUser?.email || null,
      hasEmailPasswordCredential: await resolveHasEmailPasswordCredential(
        data.session.user,
      ),
      redirectTarget: params.get("redirect") || "index.html",
    };
  }

  async function getAuthCredentialStatus() {
    if (!enabled()) {
      return {
        ok: false,
        message: "Supabase Auth is not enabled for this portal.",
      };
    }

    const sb = client();
    if (!sb) {
      return { ok: false, message: "Could not connect to Supabase." };
    }

    const { data, error } = await sb.auth.getUser();
    if (error) {
      return { ok: false, message: error.message || "Could not read user." };
    }

    const user = data?.user;
    if (!user) {
      return { ok: false, missingSession: true, message: "No active session." };
    }

    return {
      ok: true,
      email: user.email || null,
      hasEmailPasswordCredential: await resolveHasEmailPasswordCredential(user),
    };
  }

  async function requestPasswordReset(email) {
    if (!enabled()) {
      return {
        ok: false,
        message:
          "Password reset requires Supabase Auth. Set useSupabaseAuth: true in supabase-config.js.",
      };
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: "Please enter a valid email address." };
    }

    const sb = client();
    const { error } = await sb.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: passwordResetRedirectUrl(),
    });

    if (error) {
      // If the error is an empty object, it's likely an SMTP configuration issue.
      // Provide a more helpful message for debugging.
      if (error.message) {
        return { ok: false, message: error.message };
      }
      return {
        ok: false,
        message:
          "Could not send reset email. Check SMTP configuration in Supabase (e.g., Brevo sender verification).",
      };
    }

    return {
      ok: true,
      message:
        "If an account exists for that email, we sent a password reset link. Check your inbox (and spam).",
    };
  }

  async function hasRecoverySession() {
    if (!enabled()) return false;
    const sb = client();
    const { data } = await sb.auth.getSession();
    return Boolean(data?.session);
  }

  async function updatePassword(newPassword) {
    if (!enabled()) {
      return {
        ok: false,
        message: "Supabase Auth is not enabled for this portal.",
      };
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.ok) {
      return passwordValidation;
    }

    const sb = client();
    const { error } = await sb.auth.updateUser({
      password: newPassword,
      data: { password_setup_complete: true },
    });
    if (error) {
      // Gracefully handle the case where the user "resets" to the same password.
      // Supabase returns this specific error, but we can treat it as a success.
      if (
        error.message.toLowerCase().includes("different from the old password")
      ) {
        await markPasswordCredentialSet();
        await sb.auth.signOut();
        return {
          ok: true,
          message: "Password confirmed. You can login with your password.",
        };
      }
      return { ok: false, message: error.message };
    }

    await storePasswordDigest(newPassword);

    await sb.auth.signOut();
    return {
      ok: true,
      message: "Password updated. You can login with your new password.",
    };
  }

  async function createPasswordForLinkedAccount(newPassword) {
    if (!enabled()) {
      return {
        ok: false,
        message: "Supabase Auth is not enabled for this portal.",
      };
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.ok) {
      return passwordValidation;
    }

    const sb = client();
    const { error } = await sb.auth.updateUser({
      password: newPassword,
      data: { password_setup_complete: true },
    });
    if (error) {
      // Gracefully handle the case where the user "resets" to the same password.
      // Supabase returns this specific error, but we can treat it as a success.
      if (
        error.message.toLowerCase().includes("different from the old password")
      ) {
        await markPasswordCredentialSet();
        await sb.auth.signOut();
        return {
          ok: true,
          message: "Password confirmed. You can login with your password.",
        };
      }
      return { ok: false, message: error.message };
    }

    await storePasswordDigest(newPassword);

    return {
      ok: true,
      message:
        "Password created. You can now use both Google and email/password sign-in.",
    };
  }

  async function updatePasswordWithCurrent(currentPassword, newPassword) {
    if (!enabled()) {
      return {
        ok: false,
        message: "Supabase Auth is not enabled for this portal.",
      };
    }

    if (!currentPassword) {
      return {
        ok: false,
        message: "Current password is required.",
      };
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.ok) {
      return passwordValidation;
    }

    const sb = client();
    const { data: userData, error: userError } = await sb.auth.getUser();
    if (userError || !userData?.user?.email) {
      return {
        ok: false,
        message: "Could not verify your current session.",
      };
    }

    const { error: verifyError } = await sb.auth.signInWithPassword({
      email: userData.user.email,
      password: currentPassword,
    });

    if (verifyError) {
      return {
        ok: false,
        message: "Current password is incorrect.",
      };
    }

    const { error: updateError } = await sb.auth.updateUser({
      password: newPassword,
      data: { password_setup_complete: true },
    });

    if (updateError) {
      return { ok: false, message: updateError.message };
    }

    await storePasswordDigest(newPassword);

    return {
      ok: true,
      message: "Password updated.",
    };
  }

  async function getAllUsers() {
    if (!enabled()) return null;

    const sb = client();
    if (!sb) return null;

    const { data, error } = await sb
      .from("profiles")
      .select("username, email, created_at, heritage_points, avatar_url, role")
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("Failed to fetch users from Supabase:", error);
      return null;
    }

    return (data || []).map((profile) => ({
      displayName: profile.username || "User",
      username: profile.username || "",
      email: profile.email || "",
      createdAt: profile.created_at || null,
      points: profile.heritage_points || 0,
      avatarUrl: MatiSupabase.getCustomAvatarUrl(profile.avatar_url),
      role: profile.role || null,
    }));
  }

  return {
    enabled,
    getPasswordRequirements,
    validatePassword,
    validateUsername,
    register,
    login,
    logout,
    getSession,
    isLoggedIn,
    checkRegistrationAvailability,
    checkUsernameAvailability,
    updateDisplayName,
    updateAvatar,
    updateProfile,
    getCurrentUserId,
    requestPasswordReset,
    hasRecoverySession,
    updatePassword,
    createPasswordForLinkedAccount,
    getAuthCredentialStatus,
    passwordSetupRedirectUrl,
    updatePasswordWithCurrent,
    passwordResetRedirectUrl,
    googleSignInEnabled,
    signInWithGoogle,
    completeOAuthRedirect,
    getAllUsers,
  };
})();
