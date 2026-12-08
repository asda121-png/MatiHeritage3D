const MatiAuth = (() => {
  const USERS_KEY = "matiHeritageUsers";
  const SESSION_KEY = "matiHeritageSession";
  const SESSION_KEY_REMEMBER = "matiHeritageSessionRemember";
  const LOGOUT_SIGNAL_KEY = "matiHeritageLogoutSignal";

  function readUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function writeUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function normalizeEmail(email) {
    return email.trim().toLowerCase();
  }

  function normalizeUsername(username) {
    // Keep original case for display, but normalize for uniqueness checks
    return username.trim();
  }

  function normalizeUsernameForCheck(username) {
    return username.trim().toLowerCase();
  }

  function getSession() {
    try {
      // First check localStorage (remember me)
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const session = JSON.parse(raw);
        session.remember = true;
        return session;
      }
      // Then check sessionStorage (don't remember me)
      const rawSession = sessionStorage.getItem(SESSION_KEY);
      if (rawSession) {
        const session = JSON.parse(rawSession);
        session.remember = false;
        return session;
      }
      return null;
    } catch {
      return null;
    }
  }

  function setSession(user, remember = true) {
    const session = {
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      role: user.role || null,
      createdAt: user.createdAt || user.created_at || null,
      loggedInAt: new Date().toISOString(),
    };
    const sessionJson = JSON.stringify(session);

    if (remember) {
      localStorage.setItem(SESSION_KEY, sessionJson);
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, sessionJson);
      localStorage.removeItem(SESSION_KEY);
    }
    return session;
  }

  function updateSession(updates) {
    const current = getSession();
    if (!current) return null;

    const remember = current.remember !== false;
    const session = { ...current, ...updates };
    delete session.remember;

    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ...session, remember };
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  function broadcastLogout() {
    try {
      localStorage.setItem(LOGOUT_SIGNAL_KEY, `${Date.now()}-${Math.random()}`);
    } catch (error) {
      console.warn("Could not sync logout to other tabs.", error);
    }
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== LOGOUT_SIGNAL_KEY) return;
    clearSession();
    window.dispatchEvent(new Event("mati-auth-logout"));
  });

  function usesSupabaseAuth() {
    return Boolean(
      typeof MatiSupabaseAuth !== "undefined" && MatiSupabaseAuth.enabled?.(),
    );
  }

  function checkRegistrationAvailability(email, username) {
    const cleanEmail = normalizeEmail(email);
    const cleanUsername = normalizeUsernameForCheck(username);
    const users = readUsers();

    if (username) {
      const usernameValidation = MatiSupabaseAuth.validateUsername(username);
      if (!usernameValidation.ok) {
        return { ...usernameValidation, field: "username" };
      }
    }

    if (cleanEmail && users.some((user) => user.email === cleanEmail)) {
      return {
        ok: false,
        field: "email",
        message: "An account with this email already exists.",
      };
    }

    if (
      cleanUsername &&
      users.some((user) => normalizeUsernameForCheck(user.username) === cleanUsername)
    ) {
      return {
        ok: false,
        field: "username",
        message: "That username is already taken.",
      };
    }

    return { ok: true };
  }

  async function checkRegistrationAvailabilityAsync(email, username) {
    if (usesSupabaseAuth()) {
      return MatiSupabaseAuth.checkRegistrationAvailability(email, username);
    }
    return checkRegistrationAvailability(email, username);
  }

  async function register(payload) {
    const remember = payload.remember !== false; // Default to true
    if (usesSupabaseAuth()) {
      const result = await MatiSupabaseAuth.register(payload);
      if (!result) {
        return {
          ok: false,
          message:
            "Registration is not available. Check Supabase configuration.",
        };
      }
      if (result.ok && result.user && result.session) {
        setSession(result.user, remember);
        if (typeof MatiHeritagePoints !== "undefined") {
          await MatiHeritagePoints.hydrateFromCloud?.();
          void MatiHeritagePoints.syncToCloud();
        }
      }
      return result;
    }

    return registerLocal(payload, remember);
  }

  async function registerLocal({ username, email, password }, remember = true) {
    if (!username || !email || !password) {
      return { ok: false, message: "Please fill in all fields." };
    }

    const usernameValidation = MatiSupabaseAuth.validateUsername(username);
    if (!usernameValidation.ok) {
      return { ...usernameValidation, field: "username" };
    }

    const passwordValidation = MatiSupabaseAuth.validatePassword(password);
    if (!passwordValidation.ok) {
      return passwordValidation;
    }

    const cleanUsername = normalizeUsername(username);
    const cleanEmail = normalizeEmail(email);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: "Please enter a valid email address." };
    }

    const users = readUsers();

    const availability = checkRegistrationAvailability(
      cleanEmail,
      cleanUsername,
    );
    if (!availability.ok) {
      return { ok: false, message: availability.message };
    }

    const { salt, hash } = await MatiPasswordHash.createDigest(password);

    const newUser = {
      username: cleanUsername,
      email: cleanEmail,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    writeUsers(users);

    return { ok: true, user: newUser, needsVerification: true };
  }

  async function login(email, password, remember = true) {
    if (usesSupabaseAuth()) {
      const result = await MatiSupabaseAuth.login(email, password);
      if (!result) {
        return {
          ok: false,
          message: "Sign-in is not available. Check Supabase configuration.",
        };
      }
      if (result.ok && result.user) {
        setSession(result.user, remember);
        if (typeof MatiHeritagePoints !== "undefined") {
          await MatiHeritagePoints.hydrateFromCloud?.();
          void MatiHeritagePoints.syncToCloud();
        }
      }
      return result;
    }

    return loginLocal(email, password, remember);
  }

  async function loginLocal(email, password, remember = true) {
    if (!email || !password) {
      return {
        ok: false,
        message: "Please enter your email address and password.",
      };
    }

    const key = normalizeEmail(String(email).trim());
    const users = readUsers();
    const user = users.find((entry) => entry.email === key);
    if (!user) {
      return { ok: false, message: "Invalid email or password." };
    }

    let passwordOk = false;

    if (user.passwordHash && user.passwordSalt) {
      passwordOk = await MatiPasswordHash.verifyPassword(
        password,
        user.passwordSalt,
        user.passwordHash,
      );
    } else if (user.password) {
      passwordOk = user.password === password;
      if (passwordOk) {
        const { salt, hash } = await MatiPasswordHash.createDigest(password);
        user.passwordSalt = salt;
        user.passwordHash = hash;
        delete user.password;
        writeUsers(users);
      }
    }

    if (!user || !passwordOk) {
      return { ok: false, message: "Invalid email or password." };
    }

    setSession(user, remember);

    if (localStorage.getItem("totalHeritagePoints") === null) {
      localStorage.setItem("totalHeritagePoints", "0");
    }
    if (typeof MatiHeritagePoints !== "undefined") {
      void MatiHeritagePoints.hydrateFromCloud?.();
      void MatiHeritagePoints.syncToCloud();
    }

    return { ok: true, user };
  }

  async function restoreSession() {
    if (usesSupabaseAuth()) {
      const cloud = await MatiSupabaseAuth.getSession();
      if (cloud) {
        setSession(cloud, true); // Supabase sessions are always remembered
        return cloud;
      }
      clearSession();
      return null;
    }
    return getSession();
  }

  async function logout() {
    if (usesSupabaseAuth()) {
      await MatiSupabaseAuth.logout();
    }
    clearSession();
    broadcastLogout();
  }

  function isLoggedIn() {
    return Boolean(getSession());
  }

  function getAvatarUrl(username) {
    const key = normalizeUsername(username || "");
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
    
    if (!key) return defaultAvatar;

    // Check session first for Supabase users
    const session = getSession();
    if (session?.avatarUrl && session.username === key) {
      return session.avatarUrl;
    }

    const user = readUsers().find((entry) => entry.username === key);
    if (user?.avatarUrl) return user.avatarUrl;

    return defaultAvatar;
  }

  async function updateProfile(payload) {
    if (usesSupabaseAuth()) {
      const result = await MatiSupabaseAuth.updateProfile(payload);
      if (!result) {
        return {
          ok: false,
          message: "Profile updates are not available.",
        };
      }
      if (result.ok && result.user) {
        const current = getSession() || {};
        setSession({
          ...current,
          username: result.user.username,
          displayName: result.user.displayName,
          email: result.user.email || current.email,
        });
      }
      return result;
    }

    return updateProfileLocal(payload);
  }

  async function updateDisplayName(displayName) {
    const cleanDisplay = String(displayName || "").trim();
    if (!cleanDisplay) {
      return { ok: false, message: "Please enter a name." };
    }
    if (cleanDisplay.length > 48) {
      return { ok: false, message: "Name must be 48 characters or fewer." };
    }

    if (usesSupabaseAuth()) {
      const result = await MatiSupabaseAuth.updateDisplayName(cleanDisplay);
      if (!result) {
        return { ok: false, message: "Could not update your name." };
      }
      if (result.ok && result.user) {
        updateSession({ displayName: result.user.displayName });
      }
      return result;
    }

    const session = getSession();
    if (!session) {
      return {
        ok: false,
        message: "You must be signed in to update your name.",
      };
    }

    const users = readUsers();
    const user = users.find((entry) => entry.username === session.username);
    if (!user) {
      return { ok: false, message: "Could not find your account profile." };
    }

    user.displayName = cleanDisplay;
    writeUsers(users);
    updateSession({ displayName: cleanDisplay });

    return {
      ok: true,
      user: {
        username: session.username,
        displayName: cleanDisplay,
        email: session.email,
      },
    };
  }

  async function updateAvatar(file) {
    const session = getSession();
    if (!session) {
      return {
        ok: false,
        message: "You must be signed in to update your profile picture.",
      };
    }
    if (!file || !String(file.type || "").startsWith("image/")) {
      return { ok: false, message: "Please select an image file." };
    }
    if (file.size > 2 * 1024 * 1024) {
      return { ok: false, message: "Image must be less than 2 MB." };
    }

    if (usesSupabaseAuth()) {
      const result = await MatiSupabaseAuth.updateAvatar(file);
      if (result?.ok && result.user?.avatarUrl) {
        updateSession({ avatarUrl: result.user.avatarUrl });
      }
      return result || { ok: false, message: "Could not update your picture." };
    }

    const avatarUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read the image file."));
      reader.readAsDataURL(file);
    });

    const users = readUsers();
    const user = users.find((entry) => entry.username === session.username);
    if (!user) {
      return { ok: false, message: "Could not find your account profile." };
    }

    user.avatarUrl = avatarUrl;
    writeUsers(users);
    updateSession({ avatarUrl });

    return { ok: true, user: { avatarUrl } };
  }

  async function updateProfileLocal({ username, displayName }) {
    const session = getSession();
    if (!session) {
      return {
        ok: false,
        message: "You must be signed in to update your profile.",
      };
    }

    const cleanUsername = normalizeUsername(username);
    const cleanDisplay = String(displayName || "").trim();

    const usernameValidation = MatiSupabaseAuth.validateUsername(cleanUsername);
    if (!usernameValidation.ok) {
      return { ...usernameValidation, field: "username" };
    }

    if (!cleanDisplay) {
      return { ok: false, message: "Please enter a display name." };
    }

    const users = readUsers();
    const taken = users.some(
      (entry) =>
        normalizeUsernameForCheck(entry.username) ===
          normalizeUsernameForCheck(cleanUsername) &&
        normalizeUsernameForCheck(entry.username) !==
          normalizeUsernameForCheck(session.username),
    );
    if (taken) {
      return {
        ok: false,
        field: "username",
        message: "That username is already taken.",
      };
    }

    const user = users.find((entry) => entry.username === session.username);
    if (user) {
      user.username = cleanUsername;
      user.displayName = cleanDisplay;
      writeUsers(users);
    }

    setSession({
      ...session,
      username: cleanUsername,
      displayName: cleanDisplay,
    });

    return {
      ok: true,
      user: {
        username: cleanUsername,
        displayName: cleanDisplay,
        email: session.email,
      },
    };
  }

  async function checkUsernameAvailability(username) {
    if (usesSupabaseAuth()) {
      const userId = await MatiSupabaseAuth.getCurrentUserId?.();
      return MatiSupabaseAuth.checkUsernameAvailability(username, userId);
    }

    const cleanUsername = normalizeUsername(username);
    const session = getSession();
    const users = readUsers();
    const taken = users.some(
      (entry) =>
        normalizeUsernameForCheck(entry.username) ===
          normalizeUsernameForCheck(cleanUsername) &&
        normalizeUsernameForCheck(entry.username) !==
          normalizeUsernameForCheck(session?.username || ""),
    );
    if (taken) {
      return {
        ok: false,
        field: "username",
        message: "That username is already taken.",
      };
    }
    return { ok: true };
  }

  async function updatePasswordWithCurrent(currentPassword, newPassword) {
    if (usesSupabaseAuth()) {
      return MatiSupabaseAuth.updatePasswordWithCurrent(
        currentPassword,
        newPassword,
      );
    }
    // Local storage implementation would go here.
    // For now, we assume this is only for Supabase-enabled auth.
    return {
      ok: false,
      message: "Password updates are only available with a server connection.",
    };
  }

  return {
    register,
    login,
    logout,
    restoreSession,
    getSession,
    isLoggedIn,
    readUsers,
    getAvatarUrl,
    usesSupabaseAuth,
    checkRegistrationAvailability: checkRegistrationAvailabilityAsync,
    checkUsernameAvailability,
    updateDisplayName,
    updateAvatar,
    updateProfile,
    updatePasswordWithCurrent,
    updateSession,
  };
})();
