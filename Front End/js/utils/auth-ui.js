/** Shared auth form helpers */
window.MatiAuthUI = {
  bindPasswordToggle(inputId, btnId, openId, closedId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    if (!input || !btn) return;
    btn.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      document.getElementById(openId)?.classList.toggle("hidden", show);
      document.getElementById(closedId)?.classList.toggle("hidden", !show);
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  },

  bindPasswordRequirements(inputId, listId) {
    const input = document.getElementById(inputId);
    const list = document.getElementById(listId);
    if (!input || !list) return;

    const update = () => {
      MatiSupabaseAuth.getPasswordRequirements(input.value).forEach(
        (requirement) => {
          const item = list.querySelector(
            `[data-password-rule="${requirement.id}"]`,
          );
          if (!item) return;
          item.classList.toggle("is-met", requirement.met);
          item.setAttribute(
            "aria-label",
            `${requirement.label}: ${requirement.met ? "met" : "not met"}`,
          );
        },
      );
    };

    input.addEventListener("input", update);
    update();
  },
};
