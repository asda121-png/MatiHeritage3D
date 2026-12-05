/**
 * Google Sign-In UI helpers for login and registration pages.
 */
const MatiAuthOAuth = (() => {
  function oauthSectionEnabled() {
    return Boolean(MatiSupabaseAuth?.googleSignInEnabled?.());
  }

  function hideOAuthSection() {
    document
      .querySelectorAll("[data-auth-oauth-section]")
      .forEach((el) => el.classList.add("hidden"));
  }

  async function handleRedirectIfNeeded(redirectTarget) {
    if (!MatiSupabaseAuth?.completeOAuthRedirect) return null;

    const oauthResult = await MatiSupabaseAuth.completeOAuthRedirect();
    if (!oauthResult) return null;

    const user = oauthResult.user;

    await MatiAuth.restoreSession?.();

    // Check if user has email/password credential
    const hasEmailPassword = oauthResult.hasEmailPasswordCredential;
    
    // If user doesn't have email/password credential, redirect to account.html to set password
    if (!hasEmailPassword) {
      const accountUrl = `account.html?setup=password&redirect=${encodeURIComponent(
        redirectTarget,
      )}&setupVersion=20261205`;
      window.location.href = accountUrl;
      return user;
    }

    const nextTarget =
      redirectTarget || oauthResult.redirectTarget || "index.html";

    if (
      typeof MatiAdminAuth !== "undefined" &&
      (await MatiAdminAuth.isAdmin())
    ) {
      window.location.href = "admin.html";
      return user;
    }

    if (nextTarget === "admin.html") {
      if (
        typeof MatiAdminAuth !== "undefined" &&
        (await MatiAdminAuth.isAdmin())
      ) {
        window.location.href = "admin.html";
        return user;
      }
      window.location.href = "login.html?redirect=admin.html&error=not_admin";
      return user;
    }

    window.location.href = nextTarget;
    return user;
  }

  function bindGoogleButton(buttonId, redirectTarget) {
    const button = document.getElementById(buttonId);
    const section = button?.closest("[data-auth-oauth-section]");

    if (!oauthSectionEnabled()) {
      hideOAuthSection();
      return;
    }

    section?.classList.remove("hidden");

    // Reset button state in case user navigated back from OAuth
    if (button) {
      button.disabled = false;
      button.classList.remove("is-loading");
    }

    button?.addEventListener("click", async () => {
      button.disabled = true;
      button.classList.add("is-loading");
      const result = await MatiSupabaseAuth.signInWithGoogle(redirectTarget);
      if (!result?.ok) {
        button.disabled = false;
        button.classList.remove("is-loading");
        return result;
      }
      return result;
    });

    // Also reset button state on page visibility change (handles browser back button)
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && button) {
        button.disabled = false;
        button.classList.remove("is-loading");
      }
    });
  }

  return {
    oauthSectionEnabled,
    hideOAuthSection,
    handleRedirectIfNeeded,
    bindGoogleButton,
  };
})();

window.MatiAuthOAuth = MatiAuthOAuth;
