/** Mati Heritage 3D — Admin console UI */
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  let currentView = "dashboard";
  let currentCategory = "built";
  let catalogLoadState = "loading";
  let catalogLoadError = "";
  let editingSiteId = null;
  let siteMediaViewerItems = [];
  let siteMediaViewerIndex = 0;
  let siteMediaViewerOpener = null;
  const libraryViewerItems = {};
  const mediaFileTitleOverrides = new Map();
  const mediaFilePreviewUrls = new Map();
  let mediaFileValidationMessage = "";
  let mapPickSession = false;
  let siteLocationMap = null;
  let siteLocationMarker = null;
  let mediaModalPresetType = null;
  let populatedMediaMetaId = null;
let mediaFormSnapshot = null;
  let toastTimer = null;
  const heritagePreviewUrls = new Set();
  let builtModelObserver = null;
  let logoutInProgress = false;
  let activeUploadController = null;
  let mediaSaveInProgress = false;
  let modelFileValidationId = 0;
  let modelFileIsValid = false;
  let modelFileValidationInProgress = false;
  let modelSubmitInProgress = false;
  let modelReplaceConfirmationInProgress = false;
  let modelRemovalConfirmationInProgress = false;
  let modelUploadInProgress = false;
  let modelRemovalInProgress = false;
  let builtHeritagePage = 1;
  const BUILT_HERITAGE_PAGE_SIZE = 10;
  let siteFormSnapshot = null;
  let siteUnsavedResolve = null;

  const ADMIN_STYLE_ID = "mati-admin-dynamic-styles";
  const TYPE_LABELS = {
    photo: "Photograph",
    map: "Site map",
    video: "Video",
    audio: "Audio",
    link: "Link",
    model3d: "3D model",
  };
  const SITE_CLASSIFICATION_OPTIONS = {
    built: [
      "Ancestral House",
      "Government Structure",
      "Government Structure/Capitol Building",
      "Graveyard",
      "Monument",
      "Museum",
      "Schools and Educational Complexes",
      "Sites/Park",
    ],
    intangible: ["Festive Events/Festival", "Song Composition"],
    natural: ["Bodies of Water", "Land formation", "Tree"],
  };
  const CITYWIDE_BARANGAY = "All Barangays, City of Mati";

  const DYNAMIC_STYLES = {
    photoPile: `
      .admin-media-pile {
        --pile-scale: 0.65;
        position: relative;
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: calc(180px * var(--pile-scale));
        margin: 0.5rem 0 1.5rem;
      }
      .admin-media-pile .gal-pile-stack {
        transform: scale(var(--pile-scale));
      }
      .admin-media-pile .gal-print {
        cursor: default;
      }
    `,
    modelCard: `
      .admin-model-card {
        border-radius: 0.85rem;
        padding: 1.5rem;
        text-align: center;
        transition: all 0.25s ease;
      }
      .admin-model-card--empty {
        position: relative;
        background: #f8fafc;
        border: 2px dashed #e2e8f0;
        cursor: pointer;
      }
      .admin-model-card--empty:hover {
        transform: translateY(-3px);
        box-shadow: 0 8px 24px rgba(149, 157, 165, 0.1);
        border-color: #cbd5e1;
      }
      .admin-model-card--empty:hover .admin-model-card__icon {
        transform: scale(1.08);
      }
      .admin-model-card__icon {
        display: block;
        width: 3.5rem;
        height: 3.5rem;
        margin: 0 auto 1rem;
        color: #94a3b8;
        transition: transform 0.25s ease;
      }
      .admin-model-card__title {
        margin: 0 0 0.35rem;
        font-size: 1.1rem;
        font-weight: 600;
        color: #1e293b;
      }
      .admin-model-card__desc {
        margin: 0 auto 1.25rem;
        max-width: 24rem;
        font-size: 0.9rem;
        color: #64748b;
        line-height: 1.5;
      }
      .admin-model-card--filled {
        display: flex;
        align-items: center;
        gap: 1.25rem;
        text-align: left;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
      }
      .admin-model-card__thumb {
        flex-shrink: 0;
        width: 5rem;
        height: 5rem;
        border-radius: 0.65rem;
        background: #e2e8f0;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #94a3b8;
      }
      .admin-model-card__thumb svg {
        width: 2.5rem;
        height: 2.5rem;
      }
      .admin-model-card__thumb--button {
        padding: 0;
        border: 0;
        cursor: zoom-in;
      }
      .admin-model-card__meta {
        flex-grow: 1;
      }
      .admin-model-card__filename {
        font-size: 0.8rem;
        color: #64748b;
        margin-top: 0.25rem;
      }

      /* Drag & Drop States */
      .admin-model-card--empty.is-dragover {
        transform: scale(1.015);
        border-color: #00509d;
        border-width: 2px;
        background: #eef3fb;
        box-shadow: 0 0 24px rgba(0, 63, 136, 0.2);
      }
      .admin-model-card--empty.is-dragover .admin-model-card__icon {
        animation: admin-icon-float 1.8s ease-in-out infinite;
        color: #00509d;
      }
      .admin-model-card--empty.is-dragover .admin-model-card__title {
        color: #00296b;
      }
      .admin-model-card--empty.is-dragover .admin-model-card__desc,
      .admin-model-card--empty.is-dragover .admin-btn {
        opacity: 0;
        transform: translateY(8px);
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      .admin-model-card--empty.is-dragover .admin-model-card__drop-label {
        opacity: 1;
        transform: translateY(0);
      }
      .admin-model-card--empty.is-dragover-invalid {
        border-color: #dc2626;
        background: #fef2f2;
        box-shadow: 0 0 20px rgba(220, 38, 38, 0.18);
        animation: admin-card-shake 0.5s cubic-bezier(.36,.07,.19,.97) both;
      }
      .admin-model-card--empty.is-dragover-invalid .admin-model-card__icon {
        color: #b91c1c;
      }
      .admin-model-card--empty.is-dragover-invalid .admin-model-card__icon svg {
        display: none;
      }
      .admin-model-card--empty.is-dragover-invalid .admin-model-card__icon::before {
        content: "!";
        font-family: serif;
        font-weight: bold;
        font-size: 2.5rem;
      }
      .admin-model-card--empty.is-dragover-invalid .admin-model-card__title {
        color: #991b1b;
      }
      .admin-model-card__drop-label {
        position: absolute;
        bottom: 1.5rem;
        left: 1.5rem;
        right: 1.5rem;
        margin: 0;
        pointer-events: none;
        font-weight: 600;
        color: #00296b;
        opacity: 0;
        transition: opacity 0.3s ease, transform 0.3s ease;
      }
      @keyframes admin-icon-float {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-6px); }
      }
      @keyframes admin-card-shake {
        10%, 90% { transform: translateX(-1px); }
        20%, 80% { transform: translateX(2px); }
        30%, 50%, 70% { transform: translateX(-3px); }
        40%, 60% { transform: translateX(3px); }
      }
    `,
  };

  function injectStyles(keys) {
    if (!document.head) return;
    let styleEl = document.getElementById(ADMIN_STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = ADMIN_STYLE_ID;
      document.head.appendChild(styleEl);
    }

    const newStyles = (Array.isArray(keys) ? keys : [keys])
      .map((key) => DYNAMIC_STYLES[key] || "")
      .join("\n");

    if (styleEl.textContent.includes(newStyles)) return;

    const currentStyles = styleEl.textContent.split("/* --- */");
    const newSet = new Set([...currentStyles, newStyles].filter(Boolean));
    styleEl.textContent = [...newSet].join("\n/* --- */\n");
  }

  function showToast(message) {
    const el = $("#admin-toast");
    if (!el) return;
    clearTimeout(toastTimer);
    el.textContent = message;
    el.hidden = false;
    el.classList.add("is-visible");
    toastTimer = setTimeout(() => {
      el.hidden = true;
      el.classList.remove("is-visible");
    }, 2800);
  }

  let uploadProgressHideTimer = null;
  let uploadProgressAnimFrame = null;
  let uploadProgressDisplay = 0;
  let uploadProgressTarget = 0;
  let uploadProgressMeta = {};
  let resumeUploadHandler = null;

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
    const units = ["B", "KB", "MB", "GB"];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
      value /= 1024;
      unitIndex += 1;
    }
    const decimals = unitIndex === 0 ? 0 : 2;
    return `${Number(value).toFixed(decimals)} ${units[unitIndex]}`;
  }

  function progressFileType(fileName) {
    const extension = String(fileName || "")
      .split(/[?#]/, 1)[0]
      .match(/\.([^.\\/]+)$/)?.[1];
    return extension ? `.${extension.toUpperCase()}` : "FILE";
  }

  function uploadProgressEls() {
    return {
      root: $("#admin-upload-progress"),
      title: $("#admin-upload-progress-title"),
      file: $("#admin-upload-progress-file"),
      detail: $("#admin-upload-progress-detail"),
      spinner: $("#admin-upload-progress-spinner"),
      pct: $("#admin-upload-progress-pct"),
      size: $("#admin-upload-progress-size"),
      cancel: $("#admin-upload-progress-cancel"),
      close: $("#admin-upload-progress-close"),
      resume: $("#admin-upload-progress-resume"),
      fileType: $("#admin-upload-progress-file-type"),
      fill: $("#admin-upload-progress-fill"),
      bar: $("#admin-upload-progress-bar"),
    };
  }

  function paintUploadProgress(value, meta = uploadProgressMeta) {
    const { pct, size, file, fileType, fill, bar } =
      uploadProgressEls();
    const rounded = Math.max(0, Math.min(100, Math.round(value)));
    if (pct) pct.textContent = `${rounded}%`;
    if (fill) fill.style.width = `${rounded}%`;
    if (bar) bar.setAttribute("aria-valuenow", String(rounded));
    if (meta.fileName) {
      if (file) file.textContent = meta.fileName;
      if (fileType) {
        fileType.hidden = false;
        fileType.textContent = progressFileType(meta.fileName);
      }
    }

    const progressBytes =
      meta.loadedBytes && typeof meta.loadedBytes === "object"
        ? meta.loadedBytes
        : null;
    const totalBytes = Number(meta.totalBytes || progressBytes?.total || 0);
    const rawLoadedBytes = progressBytes
      ? progressBytes.loaded
      : meta.loadedBytes;
    const loadedBytesValue = Number(rawLoadedBytes || 0);

    if (totalBytes > 0) {
      const actualLoaded = Math.max(
        0,
        Math.min(totalBytes, loadedBytesValue),
      );
      if (size) {
        size.textContent = `${formatBytes(actualLoaded)} / ${formatBytes(totalBytes)}`;
      }
    } else if (size) {
      size.textContent = "0 MB / 0 MB";
    }
  }

  function tickUploadProgressAnim() {
    uploadProgressAnimFrame = null;
    const diff = uploadProgressTarget - uploadProgressDisplay;
    if (Math.abs(diff) < 0.15) {
      uploadProgressDisplay = uploadProgressTarget;
      paintUploadProgress(uploadProgressDisplay, uploadProgressMeta);
      return;
    }
    uploadProgressDisplay += diff * 0.22;
    paintUploadProgress(uploadProgressDisplay, uploadProgressMeta);
    uploadProgressAnimFrame = requestAnimationFrame(tickUploadProgressAnim);
  }

  function setUploadStatus(text, isProcessing = false) {
    const { detail, spinner } = uploadProgressEls();
    if (detail) detail.textContent = text;
    if (spinner) spinner.hidden = !isProcessing;
  }

  function showUploadProgress({
    title = "Uploading…",
    detail = "Preparing file…",
    onCancel = null,
    percent = 0,
    meta = {},
  } = {}) {
    const {
      root,
      title: titleEl,
      detail: detailEl,
      spinner,
      cancel: cancelBtn,
      close: closeBtn,
      resume: resumeBtn,
      fileType,
      size,
    } = uploadProgressEls();
    if (!root) return;
    clearTimeout(uploadProgressHideTimer);
    root.hidden = false;
    if (closeBtn) {
      closeBtn.hidden = true;
      closeBtn.onclick = null;
    }
    if (activeUploadController) {
      activeUploadController.abort();
    }
    activeUploadController = new AbortController();
    if (cancelBtn) {
      cancelBtn.onclick = onCancel;
      cancelBtn.hidden = typeof onCancel !== "function";
    }
    if (resumeBtn) {
      resumeBtn.hidden = true;
      resumeBtn.onclick = null;
    }
    root.classList.remove("is-done", "is-error", "is-exiting");
    root.setAttribute("aria-busy", "true");
    if (titleEl) titleEl.textContent = title;
    if (detailEl) detailEl.textContent = detail;
    if (spinner) {
      spinner.hidden = !/finaliz|saving|finishing/i.test(detail);
    }
    if (size) size.textContent = "0 MB / 0 MB";
    const fileEl = $("#admin-upload-progress-file");
    if (fileEl) fileEl.textContent = meta.fileName || "Preparing file...";
    if (fileType) {
      fileType.hidden = !meta.fileName;
      fileType.textContent = meta.fileName
        ? progressFileType(meta.fileName)
        : "";
    }
    uploadProgressMeta = { ...meta };
    uploadProgressDisplay = Math.max(0, Number(percent) || 0);
    uploadProgressTarget = uploadProgressDisplay;
    paintUploadProgress(uploadProgressDisplay, meta);
    document.body.classList.add("admin-upload-busy");
    requestAnimationFrame(() => {
      root.classList.add("is-visible");
    });
    if (onCancel) {
      cancelBtn.onclick = () => onCancel(activeUploadController);
      cancelBtn.hidden = false;
    }
  }

  function setUploadProgress(percent, detail, meta = {}) {
    const { detail: detailEl, root, file } = uploadProgressEls();
    const value = Math.max(0, Math.min(100, Number(percent) || 0));
    uploadProgressTarget = value;
    uploadProgressMeta = { ...uploadProgressMeta, ...meta };
    if (!uploadProgressAnimFrame) {
      uploadProgressAnimFrame = requestAnimationFrame(tickUploadProgressAnim);
    }
    if (detail != null) {
      const isFinalizing = /finaliz|saving|finishing/i.test(detail);
      setUploadStatus(detail, isFinalizing);
      if (file && typeof meta.fileName === "string") {
        file.textContent = meta.fileName;
      }
    }
    paintUploadProgress(value, {
      ...uploadProgressMeta,
      fileName: meta.fileName || file?.textContent || "Pylon.glb",
    });
  }

  function hideUploadProgress({ delay = 0 } = {}) {
    const { root } = uploadProgressEls();
    if (!root) return;
    clearTimeout(uploadProgressHideTimer);
    const close = () => {
      root.classList.add("is-exiting");
      root.classList.remove("is-visible");
      const finish = () => {
        root.hidden = true;
        root.classList.remove(
          "is-done",
          "is-error",
          "is-exiting",
          "is-visible",
        );
        root.setAttribute("aria-busy", "false");
        document.body.classList.remove("admin-upload-busy");
        if (uploadProgressAnimFrame) {
          cancelAnimationFrame(uploadProgressAnimFrame);
          uploadProgressAnimFrame = null;
        }
        uploadProgressDisplay = 0;
        uploadProgressTarget = 0;
        uploadProgressMeta = {};
        paintUploadProgress(0);
        const { detail, title, file, fileType, spinner } = uploadProgressEls();
        if (detail) detail.textContent = "Preparing file...";
        if (file) file.textContent = "Preparing file...";
        if (fileType) {
          fileType.hidden = true;
          fileType.textContent = "";
        }
        if (spinner) spinner.hidden = true;
        const { cancel: cancelBtn, close: closeBtn } = uploadProgressEls();
        if (cancelBtn) {
          cancelBtn.hidden = true;
        }
        if (closeBtn) {
          closeBtn.hidden = true;
          closeBtn.onclick = null;
        }
        const { resume: resumeBtn } = uploadProgressEls();
        if (resumeBtn) {
          resumeBtn.hidden = true;
          resumeBtn.onclick = null;
        }
        resumeUploadHandler = null;
        activeUploadController = null;
        if (title) title.textContent = "Uploading…";
      };
      uploadProgressHideTimer = setTimeout(finish, 320);
    };
    if (delay > 0) {
      uploadProgressHideTimer = setTimeout(close, delay);
    } else {
      close();
    }
  }

  async function withUploadProgress(task, options = {}) {
    const useDefaultCancel =
      options.onCancel !== undefined && options.onCancel !== null;
    const cancelHandler = useDefaultCancel
      ? options.onCancel
      : (controller) => {
          controller?.abort();
          hideUploadProgress();
          showToast("Upload cancelled.");
        };
    let lastProgress = Number(options.percent) || 0;
    let lastMeta = { ...(options.meta || {}) };
    showUploadProgress({
      title: options.title || "Uploading…",
      detail: options.detail || "Starting…",
      onCancel: useDefaultCancel ? cancelHandler : null,
      percent: options.percent || 0,
      meta: options.meta || {},
    });
    try {
      const result = await task({
        setProgress: (percent, detail, meta = {}) => {
          lastProgress = Number(percent) || 0;
          lastMeta = { ...lastMeta, ...meta };
          setUploadProgress(percent, detail, meta);
        },
        hideProgress: hideUploadProgress,
        show: showUploadProgress,
      });
      const { title } = uploadProgressEls();
      if (title) title.textContent = options.doneTitle || "Complete";
      setUploadStatus(options.doneDetail || "Upload complete.");
      setUploadProgress(100);
      const { root, cancel } = uploadProgressEls();
      if (root) {
        root.classList.add("is-done");
        root.setAttribute("aria-busy", "false");
      }
      if (cancel) cancel.hidden = true;
      hideUploadProgress({ delay: options.doneDelay ?? 900 });
      return result;
    } catch (error) {
      if (error?.fileTooLarge) {
        const { root, title, detail, cancel, close, resume } =
          uploadProgressEls();
        if (root) {
          const isModelUpload = /3d model/i.test(options.title || "");
          const uploadKind = isModelUpload ? "3D model" : "file";
          const fileSize = Number(lastMeta.totalBytes);
          const fileSizeLabel =
            fileSize > 0 ? ` (${formatBytes(fileSize)})` : "";
          root.hidden = false;
          root.classList.add("is-visible", "is-error");
          root.setAttribute("aria-busy", "false");
          if (title) {
            title.textContent = isModelUpload
              ? "Model is too large"
              : "File is too large";
          }
          if (detail) {
            detail.textContent = `This ${uploadKind}${fileSizeLabel} is larger than the allowed upload size. Choose a smaller ${isModelUpload ? ".glb model" : "file"} or ask your administrator to increase the upload limit, then try again.`;
          }
          setUploadStatus(detail?.textContent || "Upload could not start.");
          paintUploadProgress(lastProgress, lastMeta);
          if (cancel) cancel.hidden = false;
          if (close) {
            close.hidden = false;
            close.onclick = () => hideUploadProgress();
          }
          if (resume) {
            resume.hidden = true;
            resume.onclick = null;
          }
        }
      } else if (error?.resumeAvailable) {
        const { root, title, detail, cancel, resume } = uploadProgressEls();
        if (root) {
          root.hidden = false;
          root.classList.add("is-visible", "is-error");
          root.setAttribute("aria-busy", "false");
          if (title)
            title.textContent = options.retrying
              ? "Resume failed"
              : "Upload paused";
          if (detail) {
            detail.textContent = options.retrying
              ? `The partial upload is preserved. ${error.message || "Check your connection and try Resume again."}`
              : "The partial upload is saved. Resume when your connection returns.";
          }
          setUploadStatus(detail?.textContent || "Upload paused.");
          paintUploadProgress(lastProgress, lastMeta);
          if (cancel) cancel.hidden = true;
          if (resume) {
            resume.hidden = false;
            resume.onclick = async () => {
              resume.hidden = true;
              resumeUploadHandler = null;
              try {
                await withUploadProgress(task, {
                  ...options,
                  retrying: true,
                  percent: lastProgress,
                  meta: lastMeta,
                });
              } catch {
                /* The next failure keeps the Resume button available. */
              }
            };
          }
        }
      } else {
        hideUploadProgress();
      }
      throw error;
    }
  }

  let confirmResolve = null;

  function confirmEls() {
    return {
      root: $("#admin-confirm-modal"),
      title: $("#admin-confirm-title"),
      message: $("#admin-confirm-message"),
      ok: $("#admin-confirm-ok"),
      cancel: $("#admin-confirm-cancel"),
    };
  }

  function closeConfirmModal(result = false) {
    const { root } = confirmEls();
    if (root) root.hidden = true;
    const resolve = confirmResolve;
    confirmResolve = null;
    if (resolve) resolve(result);
  }

  function confirmAction({
    title = "Are you sure?",
    message = "This action cannot be undone.",
    confirmLabel = "Delete",
    cancelLabel = "Cancel",
    variant = "",
  } = {}) {
    const { root, title: titleEl, message: messageEl, ok, cancel } =
      confirmEls();
    if (!root) {
      return Promise.resolve(
        window.confirm([title, message].filter(Boolean).join("\n")),
      );
    }
    if (confirmResolve) closeConfirmModal(false);
    if (titleEl) titleEl.textContent = title;
    if (messageEl) messageEl.textContent = message;
    if (ok) ok.textContent = confirmLabel;
    if (cancel) cancel.textContent = cancelLabel;
    root.classList.toggle("admin-confirm-modal--large", variant === "large");
    root.hidden = false;
    requestAnimationFrame(() => ok?.focus());
    return new Promise((resolve) => {
      confirmResolve = resolve;
    });
  }

  const SITE_FORM_DIRTY_FIELDS = [
    "#site-name",
    "#site-category-select",
    "#site-category",
    "#site-heritage-type",
    "#site-ownership",
    "#site-barangay",
    "#site-location",
    "#site-lat",
    "#site-lng",
    "#site-desc",
  ];

  function captureSiteFormSnapshot() {
    const snapshot = {};
    SITE_FORM_DIRTY_FIELDS.forEach((selector) => {
      snapshot[selector] = $(selector)?.value ?? "";
    });
    return snapshot;
  }

  function siteFormIsDirty() {
    if (!siteFormSnapshot) return false;
    return SITE_FORM_DIRTY_FIELDS.some(
      (selector) =>
        String($(selector)?.value ?? "") !==
        String(siteFormSnapshot[selector] ?? ""),
    );
  }

  function closeSiteUnsavedModal(result = "cancel") {
    const root = $("#site-unsaved-modal");
    if (root) root.hidden = true;
    const resolve = siteUnsavedResolve;
    siteUnsavedResolve = null;
    if (resolve) resolve(result);
  }

  function confirmUnsavedSiteChanges() {
    const root = $("#site-unsaved-modal");
    if (!root) return Promise.resolve("discard");
    if (siteUnsavedResolve) closeSiteUnsavedModal("cancel");
    root.hidden = false;
    requestAnimationFrame(() => $("#site-unsaved-save")?.focus());
    return new Promise((resolve) => {
      siteUnsavedResolve = resolve;
    });
  }

  async function requestCloseSiteModal() {
    const siteModal = $("#site-modal");
    if (!siteModal || siteModal.hidden) return;
    if (!siteFormIsDirty()) {
      closeAllModals();
      return;
    }
    const choice = await confirmUnsavedSiteChanges();
    if (choice === "save") {
      $("#site-form")?.requestSubmit();
      return;
    }
    if (choice === "discard") {
      siteFormSnapshot = null;
      closeAllModals();
    }
  }
  async function runDeleteProgress(task, options = {}) {
    const count = Math.max(1, Number(options.count) || 1);
    const noun = options.noun || (count === 1 ? "item" : "items");
    const label = options.label || (count === 1 ? noun : `${count} ${noun}`);
    return withUploadProgress(
      async ({ setProgress }) => {
        setProgress(18, "Processing…");
        await new Promise((r) => setTimeout(r, 180));
        setProgress(55, "Processing…");
        const result = await task();
        setProgress(92, "Finishing…");
        await new Promise((r) => setTimeout(r, 160));
        return result;
      },
      {
        title: "Removing…",
        detail: "Processing…",
        meta: { fileName: label },
        onCancel: null,
        doneTitle: "Removal complete",
        doneDetail: options.doneDetail || `${label} removed successfully.`,
        doneDelay: 1100,
      },
    );
  }

  function syncOk(payload) {
    return Boolean(
      payload &&
      (!payload._sync ||
        payload._sync.ok ||
        payload._sync.reason === "not_configured"),
    );
  }

  function syncFailedMessage(payload, fallback) {
    const err = payload?._sync?.error;
    const message = err?.message || err?.error_description || "";
    if (/row-level security|RLS|policy/i.test(message)) {
      return "Could not save to Supabase. Your entries are still in the form; fix the database access and click Save again.";
    }
    return message
      ? `Could not save to Supabase: ${message}`
      : /locally only|saved locally|uploaded locally/i.test(fallback || "")
        ? "Could not save to Supabase. Your entries are still in the form; reconnect and click Save again."
        : `${fallback || "Could not save to Supabase."} Your entries are still in the form; reconnect and click Save again.`;
  }

  function autoGrowTextarea(textarea) {
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.max(textarea.scrollHeight, 72)}px`;
  }

  function syncSiteDescriptionHeight() {
    autoGrowTextarea($("#site-desc"));
  }

  function bindSiteFormUi() {
    const desc = $("#site-desc");
    if (!desc || desc.dataset.uiBound) return;
    desc.dataset.uiBound = "true";
    desc.addEventListener("input", () => autoGrowTextarea(desc));
  }

  function isBuiltHeritageForm() {
    const siteId = $("#site-id")?.value?.trim();
    if (siteId) {
      const site = MatiAdminStore.getSiteById(siteId);
      if (site) return site.category === "built";
    }
    return currentView === "heritage" && currentCategory === "built";
  }

  function syncSiteCategoryValue(cat) {
    const hidden = $("#site-category");
    const select = $("#site-category-select");
    if (hidden) hidden.value = cat;
    if (select && select.tagName === "SELECT") select.value = cat;
  }

  function syncClassificationSuggestions(cat) {
    const input = $("#site-category-select");
    const list = $("#site-classification-list");
    if (!input || !list) return;
    const types = SITE_CLASSIFICATION_OPTIONS[cat] || [];
    list.innerHTML = types
      .map((type) => `<option value="${escapeAttr(type)}"></option>`)
      .join("");
  }

  function populateSiteBarangayOptions(category) {
    const field = $("#site-barangay");
    if (!field) return;

    const features = window.MATI_BARANGAY_GEOJSON?.features;
    if (!Array.isArray(features)) {
      console.error(
        "Mati barangay data is unavailable; the site barangay dropdown cannot be populated.",
      );
      return;
    }

    const barangays = [
      ...new Set(
        features
          .filter((feature) => feature?.properties?.geo_level === "Bgy")
          .map((feature) =>
            String(
              feature.properties.adm4_en || feature.properties.NAME || "",
            ).trim(),
          )
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b));
    if (!barangays.length) {
      console.error("Mati barangay data contains no official barangays.");
      return;
    }

    const selectedBarangay = field.value.trim();
    field.innerHTML = "";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.textContent = "Select barangay";
    field.appendChild(placeholder);

    barangays.forEach((barangay) => {
      const option = document.createElement("option");
      option.value = barangay;
      option.textContent = barangay;
      field.appendChild(option);
    });

    if (category === "intangible") {
      const option = document.createElement("option");
      option.value = CITYWIDE_BARANGAY;
      option.textContent = CITYWIDE_BARANGAY;
      field.appendChild(option);
    }

    field.disabled = category === "intangible";
    field.value =
      category === "intangible"
        ? CITYWIDE_BARANGAY
        : barangays.includes(selectedBarangay)
          ? selectedBarangay
          : "";
  }

  function updateSiteFormFields() {
    const builtForm = isBuiltHeritageForm();
    const cat = builtForm
      ? "built"
      : $("#site-category")?.value || currentCategory;
    syncSiteCategoryValue(cat);
    populateSiteBarangayOptions(cat);

    const builtWrap = $("#site-category-built-wrap");
    const selectWrap = $("#site-category-select-wrap");
    const heritageType = $("#site-heritage-type-field");
    const ownershipField = $("#site-ownership-field");
    const coordinatesRequired = cat !== "intangible";
    const longitudeField = $("#site-lng-field");
    const latitudeField = $("#site-lat-field");

    if (builtWrap) builtWrap.hidden = true;
    if (selectWrap) selectWrap.hidden = false;
    if (heritageType)
      heritageType.hidden =
        cat !== "built" && cat !== "natural" && cat !== "intangible";
    if (ownershipField) ownershipField.hidden = false;
    if (longitudeField) longitudeField.hidden = !coordinatesRequired;
    if (latitudeField) latitudeField.hidden = !coordinatesRequired;
    [
      ["#site-name", "#site-name-label", true],
      ["#site-heritage-type", 'label[for="site-heritage-type"]', true],
      ["#site-category-select", 'label[for="site-category-select"]', true],
      ["#site-ownership", 'label[for="site-ownership"]', true],
      ["#site-desc", 'label[for="site-desc"]', true],
      ["#site-barangay", 'label[for="site-barangay"]', true],
      ["#site-lng", 'label[for="site-lng"]', coordinatesRequired],
      ["#site-lat", 'label[for="site-lat"]', coordinatesRequired],
      ["#site-province", 'label[for="site-province"]', true],
      ["#site-region", 'label[for="site-region"]', true],
    ].forEach(([fieldSelector, labelSelector, isRequired]) => {
      const field = $(fieldSelector);
      if (field) {
        field.required = isRequired && !field.disabled;
        if (field.required) {
          field.setAttribute("aria-required", "true");
        } else {
          field.removeAttribute("aria-required");
        }
      }
      $(labelSelector)?.classList.toggle(
        "admin-label--required",
        isRequired,
      );
    });

    const nameLabel = $("#site-name-label");
    if (nameLabel) {
      nameLabel.textContent =
        cat === "natural" ? "Natural heritage name" : "Heritage name";
    }
    const informationHeading = $("#site-information-heading");
    if (informationHeading) {
      informationHeading.textContent =
        cat === "intangible" ? "Heritage information" : "Site information";
    }
    const categoryLabel = $("#site-category-label");
    if (categoryLabel) {
      categoryLabel.textContent =
        cat === "intangible" ? "Heritage category" : "Site category";
    }
    const categoryInput = $("#site-category-select");
    if (categoryInput) {
      categoryInput.placeholder =
        cat === "intangible" ? "Enter heritage category" : "Enter site category";
    }
    const heritageTypeInput = $("#site-heritage-type");
    if (heritageTypeInput) {
      if (cat === "intangible") {
        heritageTypeInput.value = "Intangible cultural heritage";
        heritageTypeInput.readOnly = true;
      } else if (cat === "natural") {
        heritageTypeInput.value = "Natural Heritage";
        heritageTypeInput.readOnly = true;
      } else if (cat === "built") {
        heritageTypeInput.value = "Built Heritage";
        heritageTypeInput.readOnly = true;
      } else {
        heritageTypeInput.readOnly = false;
        heritageTypeInput.value =
          heritageTypeInput.value &&
          heritageTypeInput.value !== "Intangible cultural heritage" &&
          heritageTypeInput.value !== "Natural Heritage" &&
          heritageTypeInput.value !== "Built Heritage"
            ? heritageTypeInput.value
            : "";
      }

      heritageTypeInput.placeholder =
        cat === "natural"
          ? "Natural Heritage"
          : cat === "intangible"
            ? "Intangible cultural heritage"
            : cat === "built"
              ? "Built Heritage"
              : "e.g. Monument, Sites/Park, Museum";
    }

    const siteId = $("#site-id")?.value?.trim();
    const catSelect = $("#site-category-select");
    if (catSelect && catSelect.tagName === "SELECT") {
      catSelect.disabled = Boolean(siteId);
    }

    syncClassificationSuggestions(cat);
    syncSiteLocationMap();

    const builtActions = $("#site-media-actions-built");
    syncBuiltMediaPicker();

    syncSiteMediaControls();
    syncMapPickMode();
  }

  function syncBuiltMediaPicker() {
    const builtActions = $("#site-media-actions-built");
    if (builtActions) builtActions.remove();
  }

  function categoryMediaTypes(cat) {
    if (typeof getScopeMediaTypes === "function") {
      return getScopeMediaTypes(cat);
    }
    if (cat === "built") return ["photo", "map", "model3d"];
    if (cat === "natural") return ["photo", "video", "link"];
    return ["photo", "video", "audio", "link"];
  }

  function categoryShows3d(cat) {
    return cat === "built";
  }

  function builtSiteHas3d(site) {
    if (!site) return false;
    return Boolean(getSiteModelSource(site));
  }

  function getSiteModelSource(site) {
    if (!site) return "";
    if (site.modelSrc) return site.modelSrc;
    const modelMedia = MatiAdminStore.getSiteMedia(site.id).find(
      (item) => item.type === "model3d",
    );
    return modelMedia?.src || "";
  }

  function sketchfabEmbedUrl(src) {
    try {
      const url = new URL(String(src || "").trim());
      if (url.hostname.toLowerCase() === "skfb.ly") {
        const shortCode = url.pathname.match(/^\/([a-z0-9]+)\/?$/i)?.[1];
        const shortLinkModelIds = {
          pQAT6: "cc7e63e590374df9b61aaa5d5660a271",
          pQCwY: "4f4dea1437964a84b3549a8810cbde7a",
          pQC8I: "b0afe518dd9b43f486a149ef597e810c",
          pQCAp: "0c60d865652e48ad999c8bbf56cf6011",
        };
        const modelId = shortCode ? shortLinkModelIds[shortCode] : "";
        return modelId ? `https://sketchfab.com/models/${modelId}/embed` : "";
      }
      if (!/(^|\.)sketchfab\.com$/i.test(url.hostname)) return "";
      const match = url.pathname.match(
        /^\/(?:models|3d-models)\/(?:embed\/)?(?:[^/]+-)?([a-f0-9]{32})(?:\/embed)?\/?$/i,
      );
      return match ? `https://sketchfab.com/models/${match[1]}/embed` : "";
    } catch {
      return "";
    }
  }

  function modelFilename(modelSrc) {
    if (!modelSrc) return "";
    const path = String(modelSrc).split(/[?#]/, 1)[0];
    const filename = path.slice(path.lastIndexOf("/") + 1);
    try {
      return decodeURIComponent(filename);
    } catch {
      return filename;
    }
  }

  function modelDisplayName(site, modelSrc) {
    return sketchfabEmbedUrl(modelSrc)
      ? site?.name || "Sketchfab 3D model"
      : modelFilename(modelSrc);
  }

  async function isValidGlbFile(file) {
    if (
      !file ||
      !String(file.name || "").toLowerCase().endsWith(".glb") ||
      file.size < 12
    ) {
      return false;
    }

    const header = await file.slice(0, 12).arrayBuffer();
    const view = new DataView(header);
    return (
      view.getUint32(0, true) === 0x46546c67 &&
      view.getUint32(4, true) === 2 &&
      view.getUint32(8, true) === file.size
    );
  }

  async function removeStoredModelObject(siteId, modelSrc) {
    if (!modelSrc) return false;
    if (
      typeof MatiAdminUploads !== "undefined" &&
      MatiAdminUploads.isUploadUri?.(modelSrc)
    ) {
      await MatiAdminUploads.remove(modelSrc);
      return true;
    }
    if (
      typeof MatiSupabaseApi !== "undefined" &&
      typeof MatiSupabaseApi.removeSiteMediaObject === "function"
    ) {
      return MatiSupabaseApi.removeSiteMediaObject(siteId, "model3d", modelSrc);
    }
    return false;
  }

  async function removeCurrentModel() {
    if (
      mediaSaveInProgress ||
      modelFileValidationInProgress ||
      modelSubmitInProgress ||
      modelReplaceConfirmationInProgress ||
      modelRemovalConfirmationInProgress ||
      modelUploadInProgress ||
      modelRemovalInProgress
    ) {
      return;
    }

    const siteId = $("#media-site-id")?.value || editingSiteId;
    const site = siteId ? MatiAdminStore.getSiteById(siteId) : null;
    const currentModelSrc = getSiteModelSource(site);
    if (!site || !currentModelSrc) {
      showToast("Could not find the current 3D model.");
      return;
    }

    const modelMedia = MatiAdminStore.getSiteMedia(siteId).filter(
      (item) => item.type === "model3d",
    );
    modelRemovalConfirmationInProgress = true;
    updateMediaFormUi();
    let confirmed = false;
    try {
      confirmed = await confirmAction({
        title: "Remove 3D model?",
        message: `Remove the current 3D model from ${site.name}? This action cannot be undone.`,
        confirmLabel: "Remove model",
      });
    } catch (error) {
      console.error("Could not confirm 3D model removal:", error);
      showToast("Could not confirm the model removal.");
      return;
    } finally {
      modelRemovalConfirmationInProgress = false;
      updateMediaFormUi();
    }
    if (!confirmed) return;

    modelRemovalInProgress = true;
    updateMediaFormUi();
    try {
      const savedSite = await MatiAdminStore.saveSite({
        ...site,
        modelSrc: "",
      });
      if (!syncOk(savedSite)) {
        showToast(
          syncFailedMessage(savedSite, "Could not remove the 3D model."),
        );
        return;
      }

      for (const item of modelMedia) {
        const deleted = await MatiAdminStore.deleteMedia(item.id);
        if (deleted < 1) {
          throw new Error(`Could not remove model media record ${item.id}.`);
        }
      }

      let cleanupFailed = false;
      const modelSources = new Set(
        [currentModelSrc, ...modelMedia.map((item) => item.src)].filter(Boolean),
      );
      for (const modelSrc of modelSources) {
        try {
          await removeStoredModelObject(siteId, modelSrc);
        } catch (error) {
          cleanupFailed = true;
          console.error("Could not remove 3D model file:", error);
        }
      }

      closeMediaModal();
      refreshSiteViews(siteId);
      if ($("#site-modal") && !$("#site-modal").hidden) {
        syncSiteFormSubmitLabel(siteId);
      }
      showToast(
        cleanupFailed
          ? "3D model removed, but its file could not be deleted."
          : "3D model removed successfully.",
      );
    } catch (error) {
      console.error("Could not remove 3D model:", error);
      showToast("Could not remove the 3D model. Please try again.");
    } finally {
      modelRemovalInProgress = false;
      if ($("#media-modal") && !$("#media-modal").hidden) {
        updateMediaFormUi();
      }
    }
  }

  async function resolveModelViewerSrc(modelPath) {
    if (!modelPath) return "";
    if (
      typeof MatiAdminUploads !== "undefined" &&
      MatiAdminUploads.isUploadUri(modelPath)
    ) {
      return (await MatiAdminUploads.createObjectUrl(modelPath)) || "";
    }
    return modelPath;
  }

  let modelViewerRequest = 0;

  function closeModelViewerModal() {
    modelViewerRequest += 1;
    const modal = $("#model-viewer-modal");
    const fullscreenModel = $("#fullscreen-model");
    const fullscreenSketchfab = $("#fullscreen-model-sketchfab");
    const fullscreenPhoto = $("#fullscreen-photo");
    const fullscreenLoading = $("#fullscreen-loading");

    if (fullscreenLoading) {
      fullscreenLoading.setAttribute("hidden", "");
    }
    if (fullscreenModel) {
      fullscreenModel.hidden = true;
      fullscreenModel.autoRotate = false;
    }
    if (fullscreenSketchfab) {
      fullscreenSketchfab.hidden = true;
      fullscreenSketchfab.removeAttribute("src");
    }
    if (modal) {
      modal.hidden = true;
      modal.setAttribute("hidden", "");
      modal.setAttribute("aria-hidden", "true");
    }
    document.body.classList.remove("heritage-fullscreen-open");
  }

  async function openModelViewerModal(siteId) {
    const requestId = ++modelViewerRequest;
    const site = MatiAdminStore.getSiteById(siteId);
    if (!site) {
      showToast("Site not found.");
      return;
    }

    const modelPath = getSiteModelSource(site);
    if (!modelPath) {
      showToast("No 3D model available for this site.");
      return;
    }

    const modal = $("#model-viewer-modal");
    const fullscreenModel = $("#fullscreen-model");
    const fullscreenSketchfab = $("#fullscreen-model-sketchfab");
    const fullscreenPhoto = $("#fullscreen-photo");
    const fullscreenLoading = $("#fullscreen-loading");
    if (!modal || !fullscreenModel) return;

    const sketchfabSrc = sketchfabEmbedUrl(modelPath);
    if (sketchfabSrc && fullscreenSketchfab) {
      modal.hidden = false;
      modal.removeAttribute("hidden");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("heritage-fullscreen-open");
      fullscreenModel.hidden = true;
      fullscreenModel.setAttribute("hidden", "");
      fullscreenPhoto.hidden = true;
      fullscreenPhoto.setAttribute("hidden", "");
      fullscreenSketchfab.title = `${site.name} Sketchfab 3D model`;
      fullscreenSketchfab.hidden = false;
      fullscreenSketchfab.setAttribute("src", sketchfabSrc);
      hideFullscreenLoading();
      return;
    }
    if (fullscreenSketchfab) {
      fullscreenSketchfab.hidden = true;
      fullscreenSketchfab.removeAttribute("src");
    }

    const src = await resolveModelViewerSrc(modelPath);
    if (requestId !== modelViewerRequest) return;
    if (!src) {
      showToast("Could not load the 3D model.");
      return;
    }

    modal.hidden = false;
    modal.removeAttribute("hidden");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("heritage-fullscreen-open");

    showFullscreenLoading(`Loading ${site.name}…`);

    // Keep the previous model hidden until the requested model finishes loading.
    fullscreenModel.hidden = true;
    fullscreenModel.setAttribute("hidden", "");
    fullscreenPhoto.hidden = true;
    fullscreenPhoto.setAttribute("hidden", "");

    const sameSrc = fullscreenModel.getAttribute("src") === src;
    if (sameSrc && fullscreenModel.loaded) {
      fullscreenModel.hidden = false;
      fullscreenModel.removeAttribute("hidden");
      hideFullscreenLoading();
      return;
    }

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        fullscreenModel.removeEventListener("load", onLoad);
        fullscreenModel.removeEventListener("error", onError);
        if (requestId === modelViewerRequest) {
          fullscreenModel.hidden = false;
          fullscreenModel.removeAttribute("hidden");
        }
        if (requestId === modelViewerRequest) {
          hideFullscreenLoading();
        }
        resolve();
      };
      const onLoad = () => finish();
      const onError = () => finish();

      fullscreenModel.addEventListener("load", onLoad, { once: true });
      fullscreenModel.addEventListener("error", onError, { once: true });

      if (!sameSrc) {
        fullscreenModel.setAttribute("src", src);
      } else if (fullscreenModel.loaded) {
        finish();
      }
    });
  }

  function showFullscreenLoading(label = "Loading 3D model…") {
    const fullscreenLoadingLabel = $("#fullscreen-loading-label");
    const fullscreenLoading = $("#fullscreen-loading");
    const fullscreenLoadingPercent = $("#fullscreen-loading-percent");
    if (fullscreenLoadingLabel) fullscreenLoadingLabel.textContent = label;
    if (fullscreenLoadingPercent) fullscreenLoadingPercent.textContent = "0%";
    if (fullscreenLoading) fullscreenLoading.removeAttribute("hidden");

    const fullscreenModel = $("#fullscreen-model");
    if (fullscreenModel && !fullscreenModel.dataset.loadingBound) {
      fullscreenModel.addEventListener("progress", (event) => {
        const totalProgress = event.detail?.totalProgress;
        if (Number.isFinite(totalProgress) && fullscreenLoadingPercent) {
          fullscreenLoadingPercent.textContent = `${Math.round(
            totalProgress * 90,
          )}%`;
        }
      });
      fullscreenModel.dataset.loadingBound = "true";
    }
  }

  function hideFullscreenLoading() {
    const fullscreenLoading = $("#fullscreen-loading");
    if (fullscreenLoading) fullscreenLoading.setAttribute("hidden", "");
  }

  function builtSiteHasMap(site) {
    if (!site?.cover) return false;
    const cover = site.cover.toLowerCase();
    return cover.includes("/map/") || /map[._-]/.test(cover);
  }

  function builtSiteHasPhotos(site) {
    if (!site) return false;
    return MatiAdminStore.getSiteStats(site.id).photos > 0;
  }

  function builtSiteNeedsMedia(site) {
    if (!site) return false;
    return !site.cover && !builtSiteHasPhotos(site) && !builtSiteHas3d(site);
  }

  function normalizeFilterText(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "");
  }

  function siteMatchesBarangay(site, barangay) {
    const target = normalizeFilterText(barangay);
    if (!target) return true;
    const location = String(site?.location || "");
    if (normalizeFilterText(location).includes(target)) return true;
    return location
      .split(",")
      .map((part) => normalizeFilterText(part))
      .filter((part) => part.length >= 3)
      .some((part) => target.includes(part) || part.includes(target));
  }

  function filterAndSortBuiltSites(sites) {
    const barangay = $("#built-heritage-barangay")?.value || "all";
    let list = [...sites];

    if (barangay !== "all") {
      list = list.filter((site) => siteMatchesBarangay(site, barangay));
    }
    list.sort((a, b) => a.name.localeCompare(b.name));

    return list;
  }

  function getBuiltHeritageSummary(sites) {
    return {
      total: sites.length,
      with3d: sites.filter((site) => builtSiteHas3d(site)).length,
      withPhotos: sites.filter((site) => builtSiteHasPhotos(site)).length,
      withMap: sites.filter((site) => builtSiteHasMap(site)).length,
      updated: sites.filter((site) => MatiAdminStore.siteHasAdminEdits(site.id))
        .length,
    };
  }

  function getBuiltHeritageTypes(sites) {
    return [
      ...new Set(sites.map((site) => site.heritageCategory).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b));
  }

  function populateBuiltHeritageTypeFilter(sites) {
    const select = $("#built-heritage-type");
    if (!select) return;

    const current = select.value || "all";
    const types = getBuiltHeritageTypes(sites);
    select.innerHTML =
      `<option value="all">All types</option>` +
      types
        .map(
          (type) =>
            `<option value="${escapeAttr(type)}">${escapeHtml(type)}</option>`,
        )
        .join("");

    if (current === "all" || types.includes(current)) {
      select.value = current;
    } else {
      select.value = "all";
    }
  }

  function syncBuiltStatActiveState() {
    const filter = $("#built-heritage-filter")?.value || "all";
    $$(".admin-built__stat-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.builtStat === filter);
    });
  }

  function applyBuiltStatFilter(stat) {
    const filterSelect = $("#built-heritage-filter");
    if (!filterSelect) return;
    filterSelect.value = stat;
    syncBuiltStatActiveState();
    renderHeritage();
  }

  function renderBuiltHeritageSummary(allSites) {
    const container = $("#heritage-built-summary");
    if (!container) return;

    const summary = getBuiltHeritageSummary(allSites);
    const stats = [
      { key: "all", value: summary.total, label: "Sites" },
      { key: "has-3d", value: summary.with3d, label: "3D models" },
      { key: "has-photos", value: summary.withPhotos, label: "Photo sets" },
      { key: "has-map", value: summary.withMap, label: "Site maps" },
    ];

    container.innerHTML = stats
      .map(
        (stat) => `
      <button
        type="button"
        class="admin-built__stat admin-built__stat-btn"
        data-built-stat="${stat.key}"
        aria-pressed="${($("#built-heritage-filter")?.value || "all") === stat.key}"
      >
        <span class="admin-built__stat-value">${stat.value}</span>
        <span class="admin-built__stat-label">${stat.label}</span>
      </button>`,
      )
      .join("");

    syncBuiltStatActiveState();
  }

  function renderBuiltHeritageCount(totalCount) {
    const el = $("#heritage-built-count");
    if (!el) return;
    el.textContent = String(totalCount);
  }

  function getOfficialBarangayNames() {
    const geojson = window.MATI_BARANGAY_GEOJSON;
    if (!geojson || !Array.isArray(geojson.features)) return [];
    return geojson.features
      .filter(
        (feature) =>
          !feature.properties?.geo_level ||
          feature.properties.geo_level === "Bgy",
      )
      .map((feature) =>
        String(
          feature.properties?.adm4_en || feature.properties?.NAME || "",
        ).trim(),
      )
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }

  function getBarangayFilterOptions(sites) {
    const official = getOfficialBarangayNames();
    if (official.length) return official;
    return [
      ...new Set(
        sites
          .flatMap((site) => (site.location || "").split(","))
          .map((value) => value.trim())
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b));
  }

  function populateBarangayFilter(select, sites) {
    if (!select) return;
    const current = select.value || "all";
    const barangays = getBarangayFilterOptions(sites);
    select.innerHTML =
      `<option value="all">All barangays</option>` +
      barangays
        .map(
          (barangay) =>
            `<option value="${escapeAttr(barangay)}">${escapeHtml(barangay)}</option>`,
        )
        .join("");
    select.value = barangays.includes(current) ? current : "all";
  }

  function populateBuiltHeritageBarangayFilter(sites) {
    populateBarangayFilter($("#built-heritage-barangay"), sites);
  }

  function populateOtherHeritageBarangayFilter(sites) {
    populateBarangayFilter($("#other-heritage-barangay"), sites);
  }

  function renderBuiltHeritageMeta(filteredCount, totalCount, query) {
    const meta = $("#heritage-built-meta");
    if (!meta) return;

    if (!totalCount) {
      meta.textContent = "";
      return;
    }

    let text = `Showing ${filteredCount} of ${totalCount} site${totalCount !== 1 ? "s" : ""}`;
    if (query) text += ` matching “${query}”`;
    meta.textContent = text;
  }

  function builtCardChips(site) {
    const stats = MatiAdminStore.getSiteStats(site.id);
    const chips = [];
    if (builtSiteHasMap(site)) chips.push({ label: "Map", tone: "map" });
    if (stats.photos) {
      chips.push({
        label: `${stats.photos} photo${stats.photos !== 1 ? "s" : ""}`,
        tone: "photo",
      });
    }
    if (builtSiteHas3d(site)) chips.push({ label: "3D", tone: "model" });

    if (!chips.length) {
      return `<span class="admin-heritage-card__chip admin-heritage-card__chip--empty">No media yet</span>`;
    }

    return chips
      .map(
        (chip) =>
          `<span class="admin-heritage-card__chip admin-heritage-card__chip--${chip.tone}">${escapeHtml(chip.label)}</span>`,
      )
      .join("");
  }

  function builtCardBadges(site) {
    const badges = [];
    if (builtSiteHas3d(site)) {
      badges.push(
        `<span class="admin-heritage-card__badge admin-heritage-card__badge--3d">3D</span>`,
      );
    }
    if (!badges.length) return "";
    return `<div class="admin-heritage-card__badges">${badges.join("")}</div>`;
  }

  function syncSiteMediaControls() {
    const siteId = $("#site-id")?.value?.trim();
    const builtActions = $("#site-media-actions-built");
    const hint = $("#site-media-hint");

    if (hint) {
      hint.hidden = Boolean(siteId);
      hint.textContent =
        "You can add media files anytime. Save the site when the details are ready.";
    }
    if (builtActions) {
      builtActions.querySelectorAll("button").forEach((btn) => {
        btn.disabled = false;
      });
    }
    return Boolean(siteId);
  }

  function renderMediaListItem(m, options = {}) {
    const { showEdit = true, viewerIndex } = options;
    const title =
      m.title || formatMediaSrc(m.src) || TYPE_LABELS[m.type] || "Media file";
    const previewClass =
      m.type === "video"
        ? " admin-media-list__preview--video"
        : m.type === "audio"
          ? " admin-media-list__preview--audio"
          : " admin-media-list__preview--photo";
    const previewSrc = adminMediaUrl(m.src);
    const preview = m.src
      ? m.type === "photo"
        ? instagramEmbedOnly(previewSrc)
          ? instagramIframeHtml(previewSrc, "admin-media-list__instagram")
          : facebookEmbedOnly(previewSrc)
            ? facebookIframeHtml(previewSrc, "admin-media-list__instagram")
            : `<img class="admin-media-list__image" src="${escapeAttr(instagramPhotoSrc(previewSrc))}" alt="${escapeAttr(title)}" loading="lazy" decoding="async" ${mediaImgAttrs}${instagramImgExtras(previewSrc)} />`
        : m.type === "video"
          ? `<video class="admin-media-list__player" src="${escapeAttr(previewSrc)}" controls preload="metadata" playsinline aria-label="Preview ${escapeAttr(title)}"></video>`
          : m.type === "audio"
            ? `<audio class="admin-media-list__player" src="${escapeAttr(previewSrc)}" controls preload="metadata" aria-label="Preview ${escapeAttr(title)}"></audio>`
            : m.type === "link"
              ? `<div class="admin-media-list__link-thumb" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg><span>External video</span></div>`
              : ""
      : m.type === "link"
        ? `<div class="admin-media-list__link-thumb" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg><span>External video</span></div>`
        : "";
    const editBtn =
      showEdit && !m.linked
        ? `<button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-edit-media="${escapeAttr(m.id)}">Edit</button>`
        : "";
    const removableType = ["photo", "video", "link"].includes(m.type);
    const removeLabel = "Remove";
    const removeTypeLabel = m.type === "photo" ? "photograph" : "video";
    const removeBtn =
      showEdit && removableType
        ? `<button
            type="button"
            class="admin-btn admin-btn--danger admin-btn--sm"
            data-delete-media="${escapeAttr(m.id)}"
            aria-label="Remove ${removeTypeLabel} ${escapeAttr(title)}"
          >${removeLabel}</button>`
        : "";
    const actionsMenu = editBtn || removeBtn
      ? `<div class="admin-media-list__menu">
          <button type="button" class="admin-media-list__menu-trigger" aria-label="More actions for ${escapeAttr(title)}" aria-expanded="false" aria-haspopup="true">
            <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="16" cy="10" r="1.5"/></svg>
          </button>
          <div class="admin-media-list__menu-panel" hidden>${editBtn}${removeBtn}</div>
        </div>`
      : "";
    const viewerAttributes =
      viewerIndex == null
        ? ""
        : `data-admin-viewer-index="${viewerIndex}"`;
    return `
      <li class="admin-media-list__item admin-media-list__item--${escapeAttr(m.type)}">
        ${preview ? `<div class="admin-media-list__preview${previewClass}" ${viewerAttributes}>${preview}</div>` : ""}
        ${actionsMenu}
        <div class="admin-media-list__content">
          ${
            viewerIndex == null
              ? `<div class="admin-media-list__title">${escapeHtml(title)}</div>`
              : `<button type="button" class="admin-media-list__view-title admin-media-list__title" data-admin-viewer-index="${viewerIndex}" aria-label="View ${escapeAttr(title)}">${escapeHtml(title)}</button>`
          }
          ${m.type === "link" ? `<a class="admin-chip admin-chip--external" href="${escapeAttr(previewSrc)}" target="_blank" rel="noopener noreferrer">External</a>` : ""}
          ${m.caption ? `<p class="admin-media-list__caption">${escapeHtml(m.caption)}</p>` : ""}
          ${
            m.author ||
            m.credit ||
            m.year ||
            m.date ||
            m.type === "photo"
              ? `<p class="admin-media-list__caption admin-media-list__meta">${escapeHtml(
                  [
                    m.author || m.credit,
                    m.year ||
                      m.date ||
                      (m.type === "photo" ? "Year Unknown" : ""),
                  ]
                    .filter(Boolean)
                    .join(" · "),
                )}</p>`
              : ""
          }
        </div>
      </li>`;
  }

  function youtubeVideoId(src) {
    const value = String(src || "").trim();
    const match = value.match(
      /(?:youtube\.com\/(?:watch\?[^#]*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i,
    );
    return match ? match[1] : "";
  }

  function youtubeEmbedUrl(src) {
    const videoId = youtubeVideoId(src);
    return videoId
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&cc_load_policy=0`
      : "";
  }

  function youtubeDirectLinkHtml(src, title) {
    const videoId = youtubeVideoId(src);
    if (!videoId) return "";
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    return `<a class="admin-media-viewer__youtube-link" href="${escapeAttr(watchUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Watch ${escapeAttr(title || "video")} on YouTube in a new tab">
      <img src="https://img.youtube.com/vi/${escapeAttr(videoId)}/hqdefault.jpg" alt="" />
      <span class="admin-media-viewer__youtube-link-action"><strong><span aria-hidden="true">▶</span> Watch on YouTube</strong><small>Opens in a new tab</small></span>
    </a>`;
  }

  const YOUTUBE_EMBED_BLOCKED_IDS = new Set(["3lcgyYy1Gx4"]);

  function facebookVideoSourceUrl(src) {
    let value = String(src || "").trim();
    const iframeSrc = value.match(/<iframe\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/i);
    if (iframeSrc) value = iframeSrc[2].replace(/&amp;/gi, "&");

    try {
      let parsed = new URL(value);
      if (
        parsed.hostname === "www.facebook.com" &&
        parsed.pathname === "/plugins/video.php"
      ) {
        const href = parsed.searchParams.get("href");
        if (!href) return "";
        parsed = new URL(href);
      }

      const isFacebookHost =
        parsed.hostname === "facebook.com" ||
        parsed.hostname.endsWith(".facebook.com") ||
        parsed.hostname === "fb.watch";
      const isVideoUrl =
        /\/(videos?|watch|reel|reels)\//i.test(parsed.pathname) ||
        (parsed.pathname === "/watch" && parsed.searchParams.has("v"));
      return isFacebookHost && isVideoUrl ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function facebookDirectLinkHtml(src, title) {
    const sourceUrl = facebookVideoSourceUrl(src);
    if (!sourceUrl) return "";
    return `<a class="admin-media-viewer__facebook-link" href="${escapeAttr(sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Watch ${escapeAttr(title || "video")} on Facebook in a new tab">
      <span class="admin-media-viewer__facebook-link-action"><strong><span aria-hidden="true">f</span> Watch on Facebook</strong><small>Opens in a new tab</small></span>
    </a>`;
  }

  function adminMediaViewerLoadingHtml() {
    return `<div class="admin-media-viewer__loading" role="status"><span class="admin-media-viewer__spinner" aria-hidden="true"></span><span>Loading video...</span></div>`;
  }

  function adminMediaUrl(src) {
    const value = String(src || "").trim();
    if (/^(?:https?:\/\/|data:|blob:)/i.test(value)) return value;
    const assetPath = value.replace(/^\/?data\//i, (prefix) =>
      prefix.startsWith("/") ? "/assets/data/" : "assets/data/",
    );
    const normalizedPath = assetPath.replace(/^\/+/, "");
    const replacements = {
      "assets/data/Natural Heritage/Oak Island/Photographs/Oak island.JPG":
        "assets/data/Natural Heritage/Oak Island/Photographs/Oak-Island.jpg",
      "assets/data/Natural Heritage/Pujada Island/Photographs/Pujada Isalnd.JPG":
        "assets/data/Natural Heritage/Pujada Island/Photographs/pujada island 1.jpg",
    };
    return encodeURI(replacements[normalizedPath] || assetPath);
  }

  const MEDIA_IMAGE_FALLBACK =
    "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2394a3b8%22 stroke-width=%221.5%22%3E%3Crect x=%223%22 y=%223%22 width=%2218%22 height=%2218%22 rx=%222%22/%3E%3Ccircle cx=%228.5%22 cy=%228.5%22 r=%221.5%22/%3E%3Cpath d=%22m21 15-5-5L5 21%22/%3E%3C/svg%3E";
  const mediaImgAttrs = `referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${MEDIA_IMAGE_FALLBACK}'"`;

  function instagramMediaUrl(src) {
    const match = String(src || "").match(/instagram\.com\/p\/([\w-]+)/i);
    return match
      ? `https://www.instagram.com/p/${match[1]}/media/?size=l`
      : "";
  }

  function instagramEmbedUrl(src) {
    const match = String(src || "").match(
      /instagram\.com\/(p|reel|tv)\/([\w-]+)/i,
    );
    return match
      ? `https://www.instagram.com/${match[1].toLowerCase()}/${match[2]}/embed`
      : "";
  }

  function instagramEmbedOnly(src) {
    return /instagram\.com\/(p|reel|tv)\//i.test(String(src || ""));
  }

  function instagramPhotoSrc(src) {
    return instagramMediaUrl(src) || src;
  }

  function instagramImgExtras(src) {
    const embed = instagramEmbedUrl(src);
    return embed && !instagramEmbedOnly(src)
      ? ` data-ig-embed="${embed}"`
      : "";
  }

  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.dataset?.igEmbed) return;
      const iframe = document.createElement("iframe");
      iframe.src = img.dataset.igEmbed;
      iframe.className = `${img.className || ""} js-instagram-embed-fallback`.trim();
      iframe.loading = "lazy";
      iframe.setAttribute("allowtransparency", "true");
      iframe.setAttribute("scrolling", "no");
      iframe.setAttribute("frameborder", "0");
      iframe.title = "Instagram post";
      img.replaceWith(iframe);
    },
    true,
  );

  function instagramIframeHtml(src, className = "") {
    const embed = instagramEmbedUrl(src);
    return embed
      ? `<iframe class="${className}" src="${embed}" loading="lazy" allowtransparency="true" scrolling="no" frameborder="0" title="Instagram post"></iframe>`
      : "";
  }

  function facebookPostEmbedUrl(src) {
    const value = String(src || "").trim();
    if (!/(?:facebook\.com|fb\.watch)/i.test(value)) return "";
    // Direct image files on Facebook CDN can still render as <img>.
    if (/\.(jpe?g|png|gif|webp|avif)(\?|#|$)/i.test(value)) return "";
    return `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(value)}&show_text=false&width=500`;
  }

  function facebookEmbedOnly(src) {
    return Boolean(facebookPostEmbedUrl(src));
  }

  function facebookIframeHtml(src, className = "") {
    const embed = facebookPostEmbedUrl(src);
    return embed
      ? `<iframe class="${className}" src="${embed}" loading="lazy" allowtransparency="true" scrolling="no" frameborder="0" title="Facebook post"></iframe>`
      : "";
  }

  function renderMediaGroup({
    type,
    title,
    count,
    items = [],
    content,
    emptyContent = "",
    addLabel = "Add",
    actions,
  }) {
    if (["photo", "video", "audio"].includes(type)) {
      const folderDescription =
        count === 0
          ? "This folder is empty"
          : `${count} ${count === 1 ? "item" : "items"} · Open to preview and manage`;
      return `
        <section class="admin-media-group admin-media-group--${escapeAttr(type)}">
          <button type="button" class="admin-media-folder" data-open-media-folder="${escapeAttr(type)}" aria-label="Open ${escapeAttr(title)} folder, ${count} items">
            <span class="admin-media-folder__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                <path d="M3.8 10h16.4" stroke="currentColor" stroke-width="1.6"/>
              </svg>
            </span>
            <span class="admin-media-folder__details">
              <span class="admin-media-folder__title">${escapeHtml(title)}</span>
              <span class="admin-media-folder__meta">${folderDescription}</span>
            </span>
            <span class="admin-media-folder__count">${count}</span>
            <span class="admin-media-folder__open">Open folder <span aria-hidden="true">→</span></span>
          </button>
        </section>`;
    }

    const body =
      content ??
      (items.length
        ? `<ul class="admin-media-list admin-media-list--gallery admin-media-list--gallery-${escapeAttr(type)}">${items.map((item) => renderMediaListItem(item)).join("")}</ul>`
        : emptyContent);
    return `
      <section class="admin-media-group admin-media-group--${escapeAttr(type)}">
        <div class="admin-media-group__head">
          <div class="admin-media-group__heading">
            <h4 class="admin-media-group__title">
              <span>${escapeHtml(title)}</span>
              <span class="admin-media-group__count">${count}</span>
            </h4>
            ${actions ?? `<button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-add-media-type="${escapeAttr(type)}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="margin-right:0.25rem"><path d="M12 5v14M5 12h14"/></svg>${escapeHtml(addLabel)}</button>`}
          </div>
        </div>
        <div class="admin-media-group__content">
          ${body}
        </div>
      </section>`;
  }

  function renderMapCard(site) {
    if (builtSiteHasMap(site)) {
      const filename = site.cover.split("/").pop();
      const lastUpdated = site.updatedAt
        ? new Date(site.updatedAt).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : "";

      return `
        <div class="admin-model-card admin-model-card--filled">
          <button type="button" class="admin-model-card__thumb admin-model-card__thumb--button" data-view-map="${escapeAttr(site.id)}" aria-label="View site map">
            <img src="${escapeAttr(site.cover)}" alt="Site map" style="width:100%;height:100%;object-fit:cover;" />
          </button>
          <div class="admin-model-card__meta">
            <h5 class="admin-model-card__title">Site Map Uploaded</h5>
            <p class="admin-model-card__filename">${escapeHtml(filename)}</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="admin-model-card admin-model-card--empty" data-add-media-type="map" role="button" tabindex="0">
        <svg class="admin-model-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
          <line x1="8" y1="2" x2="8" y2="18" />
          <line x1="16" y1="6" x2="16" y2="22" />
        </svg>
        <h5 class="admin-model-card__title">No Site Map Available</h5>
        <p class="admin-model-card__desc"> Drag & Drop your site map or click to browse your files.</p>
        <p class="admin-model-card__desc"> Supports image files.</p>
        <button type="button" class="admin-btn admin-btn--secondary admin-btn--sm" tabindex="-1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="width:1.1em;height:1.1em;margin-right:0.4em;">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Upload Site Map
        </button>
        <p class="admin-model-card__drop-label">Drop your site map here</p>
      </div>
    `;
  }

  function renderModelCard(site) {
    const modelSrc = getSiteModelSource(site);
    if (modelSrc) {
      const displayName = modelDisplayName(site, modelSrc);

      return `
        <div class="admin-model-card admin-model-card--filled">
          <div class="admin-model-card__thumb">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <div class="admin-model-card__meta">
            <h5 class="admin-model-card__title">3D Model Uploaded</h5>
            <p class="admin-model-card__filename">${escapeHtml(displayName)}</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="admin-model-card admin-model-card--empty" data-add-media-type="model3d" role="button" tabindex="0">
        <svg class="admin-model-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
        <h5 class="admin-model-card__title">No 3D Model Available</h5>
        <p class="admin-model-card__desc"> Drag & Drop your 3D Model or click to browse your files.</p>
        <p class="admin-model-card__desc"> Supports .glb file format or a link from Sketchfab.</p>
        <button type="button" class="admin-btn admin-btn--secondary admin-btn--sm" tabindex="-1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="width:1.1em;height:1.1em;margin-right:0.4em;">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Upload 3D Model
        </button>
        <p class="admin-model-card__drop-label">Drop your 3D model here</p>
      </div>
    `;
  }

  function renderPhotoCard(site) {
    return `
      <div class="admin-model-card admin-model-card--empty" data-add-media-type="photo" role="button" tabindex="0">
        <svg class="admin-model-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
        <h5 class="admin-model-card__title">No Photographs Available</h5>
        <p class="admin-model-card__desc"> Drag & Drop your photographs or click to browse your files.</p>
        <p class="admin-model-card__desc"> Supports image files.</p>
        <button type="button" class="admin-btn admin-btn--secondary admin-btn--sm" tabindex="-1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="width:1.1em;height:1.1em;margin-right:0.4em;">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Upload Photographs
        </button>
        <p class="admin-model-card__drop-label">Drop your photographs here</p>
      </div>
    `;
  }

  function renderVideoCard() {
    return `
      <div class="admin-model-card admin-model-card--empty" data-add-media-type="video" role="button" tabindex="0">
        <svg class="admin-model-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <rect x="3" y="5" width="13" height="14" rx="2" />
          <path d="m16 10 5-3v10l-5-3z" />
        </svg>
        <h5 class="admin-model-card__title">No Videos Available</h5>
        <p class="admin-model-card__desc">Drag & Drop your videos or click to browse your files.</p>
        <p class="admin-model-card__desc">Supports MP4, WebM, or MOV files.</p>
        <button type="button" class="admin-btn admin-btn--secondary admin-btn--sm" tabindex="-1">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="width:1.1em;height:1.1em;margin-right:0.4em;">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Upload Videos
        </button>
        <p class="admin-model-card__drop-label">Drop your videos here</p>
      </div>
    `;
  }

  function renderAudioCard() {
    return `
      <div class="admin-model-card admin-model-card--empty" data-add-media-type="audio" role="button" tabindex="0">
        <svg class="admin-model-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M9 18V5l11-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="17" cy="16" r="3" />
        </svg>
        <h5 class="admin-model-card__title">No Audio Recordings Available</h5>
        <p class="admin-model-card__desc">Drag & Drop your audio recordings or click to browse your files.</p>
        <p class="admin-model-card__desc">Supports MP3, WAV, OGG, or M4A files.</p>
        <button type="button" class="admin-btn admin-btn--secondary admin-btn--sm" tabindex="-1">Upload Audio Recordings</button>
        <p class="admin-model-card__drop-label">Drop your audio recordings here</p>
      </div>
    `;
  }

  function renderNaturalSiteMediaList(site, media, container) {
    const photos = media.filter((item) => item.type === "photo");
    const videos = media.filter(
      (item) => item.type === "video" || item.type === "link",
    );
    container.innerHTML = `
      <div class="admin-media-groups">
        ${renderMediaGroup({ type: "photo", title: "Photographs", count: photos.length, items: photos, emptyContent: renderPhotoCard(site), addLabel: "Add photographs" })}
        ${renderMediaGroup({ type: "video", title: "Videos", count: videos.length, items: videos, emptyContent: renderVideoCard(), addLabel: "Add videos" })}
      </div>`;
    bindModelCardDragDrop(container);
  }

  function renderIntangibleSiteMediaList(media, container) {
    const photos = media.filter((item) => item.type === "photo");
    const videos = media.filter(
      (item) => item.type === "video" || item.type === "link",
    );
    const audio = media.filter((item) => item.type === "audio");
    container.innerHTML = `
      <div class="admin-media-groups">
        ${renderMediaGroup({ type: "photo", title: "Photographs", count: photos.length, items: photos, emptyContent: renderPhotoCard({}), addLabel: "Add photographs" })}
        ${renderMediaGroup({ type: "video", title: "Videos", count: videos.length, items: videos, emptyContent: renderVideoCard(), addLabel: "Add videos" })}
        ${renderMediaGroup({ type: "audio", title: "Audio recordings", count: audio.length, items: audio, emptyContent: renderAudioCard(), addLabel: "Add audio" })}
      </div>`;
    bindModelCardDragDrop(container);
  }

  function renderBuiltSiteMediaList(site, media, container) {
    const photos = media.filter((m) => m.type === "photo");
    const mapContent = renderMapCard(site);

    const hasMap = builtSiteHasMap(site);
    const modelSrc = getSiteModelSource(site);
    const mapActions = hasMap
      ? `<div class="admin-media-group__actions"><button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-view-map="${escapeAttr(site.id)}">View map</button><button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-add-media-type="map">Replace map</button></div>`
      : undefined;
    const modelActions = modelSrc
      ? `<div class="admin-media-group__actions"><button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-view-model="${escapeAttr(site.id)}">Preview</button><button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-add-media-type="model3d">Manage model</button></div>`
      : undefined;

    container.innerHTML = `
      <div class="admin-media-groups">
        ${renderMediaGroup({ type: "photo", title: "Photographs", count: photos.length, items: photos, emptyContent: renderPhotoCard(site), addLabel: "Add photographs" })}
        ${renderMediaGroup({ type: "map", title: "Site map", count: hasMap ? 1 : 0, content: mapContent, addLabel: "Add map", actions: mapActions })}
        ${renderMediaGroup({ type: "model3d", title: "3D model", count: modelSrc ? 1 : 0, content: renderModelCard(site), addLabel: "Add model", actions: modelActions })}
      </div>`;
    bindModelCardDragDrop(container);
  }

  function mediaTitleFromFile(file) {
    return String(file.name || "Media file").replace(/\.[^.]+$/i, "");
  }

  function mediaFileMatchesType(type, file) {
    const name = String(file?.name || "");
    if (type === "photo") {
      return (
        file?.type?.startsWith("image/") ||
        /\.(png|jpe?g|gif|webp|bmp|avif|tiff?)$/i.test(name)
      );
    }
    if (type === "video") {
      return (
        file?.type?.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(name)
      );
    }
    if (type === "audio") {
      return (
        file?.type?.startsWith("audio/") || /\.(mp3|wav|ogg|m4a)$/i.test(name)
      );
    }
    return false;
  }

  function mediaFileValidationSummary(type, count) {
    const fileLabel = count === 1 ? "file was" : "files were";
    const typeLabel =
      type === "photo" ? "image" : type === "video" ? "video" : "audio";
    return `${count} unsupported ${fileLabel} skipped. Choose supported ${typeLabel} files only.`;
  }

  function getSelectedMediaFiles() {
    const fileInput = $("#media-file");
    return fileInput?.files ? [...fileInput.files] : [];
  }

  function getMediaFilePreviewUrl(file) {
    let url = mediaFilePreviewUrls.get(file);
    if (!url) {
      url = URL.createObjectURL(file);
      mediaFilePreviewUrls.set(file, url);
    }
    return url;
  }

  function syncMediaFilePreviewUrls(files) {
    const activeFiles = new Set(files);
    for (const [file, url] of mediaFilePreviewUrls) {
      if (!activeFiles.has(file)) {
        URL.revokeObjectURL(url);
        mediaFilePreviewUrls.delete(file);
      }
    }
  }

  function revokeMediaFilePreviewUrls() {
    for (const url of mediaFilePreviewUrls.values()) {
      URL.revokeObjectURL(url);
    }
    mediaFilePreviewUrls.clear();
  }

  function updateMediaFormUi() {
    const siteId = $("#media-site-id")?.value || editingSiteId;
    const site = siteId ? MatiAdminStore.getSiteById(siteId) : null;
    const cat = site?.category || $("#site-category")?.value;
    const built = categoryShows3d(cat);
    const allowedTypes = categoryMediaTypes(cat);
    const isEdit = Boolean($("#media-id")?.value?.trim());
    const type = $("#media-type")?.value || "photo";

    const mapOpt = $("#media-type-map");
    const photoOpt = $("#media-type-photo");
    const modelOpt = $("#media-type-model3d");
    const videoOpt = $("#media-type-video");
    const audioOpt = $("#media-type-audio");
    const linkOpt = $("#media-type-link");
    const videoEntryMode =
      !isEdit && ["video", "link"].includes(mediaModalPresetType);

    if (photoOpt) photoOpt.hidden = videoEntryMode;
    if (mapOpt) {
      mapOpt.hidden = videoEntryMode || !allowedTypes.includes("map");
    }
    if (modelOpt) {
      modelOpt.hidden = videoEntryMode || !allowedTypes.includes("model3d");
    }
    if (videoOpt) videoOpt.hidden = !allowedTypes.includes("video");
    if (audioOpt) {
      audioOpt.hidden = videoEntryMode || !allowedTypes.includes("audio");
    }
    if (linkOpt) linkOpt.hidden = !allowedTypes.includes("link");

    if (!allowedTypes.includes(type)) {
      $("#media-type").value = allowedTypes[0] || "photo";
    }

    const activeType = $("#media-type")?.value || "photo";
    const photoSourceModeInput = $("#media-photo-source-mode");
    const photoLinkActive =
      activeType === "photo" &&
      !isEdit &&
      photoSourceModeInput?.value === "link";
    const usesFile =
      !isEdit &&
      (activeType === "photo" ||
        activeType === "map" ||
        activeType === "model3d" ||
        activeType === "video" ||
        activeType === "audio") &&
      !photoLinkActive;
    // Editing a photograph allows replacing the image (e.g. a linked photo
    // swapped for an uploaded file) without leaving edit mode.
    const photoEditUpload = isEdit && activeType === "photo";
    const fileField = $("#media-file-field");
    const urlField = $("#media-url-field");
    const titleField = $("#media-title-field");
    const typeField = $("#media-type-field");
    const typeHint = $("#media-type-hint");
    const photoSourceModeField = $("#media-photo-source-mode-field");
    const photoUploadSection = $("#media-photo-upload-section");
    const photoUploadHeading = $("#media-photo-upload-heading-text");
    const mediaUploadRequiredMark = $("#media-upload-required");
    const photoUploadHint = $("#media-photo-upload-hint");
    const photoInfoHint = $("#media-photo-information-hint");
    const photoLayout = $(".admin-media-photo-layout");
    const photoSourceModeHint = $("#media-photo-source-mode-hint");
    const fileInput = $("#media-file");
    const fileLabel = $("#media-file-label");
    const fileHint = $("#media-file-hint");
    const sourceUrlLabel = $("#media-src-label");
    const sourceUrlHint = $("#media-src-hint");
    const sourceUrlInput = $("#media-src");
    const modelManager = $("#media-model-manager");
    const captionField = $("#media-caption-field");
    const mediaModal = $("#media-modal");
    const saveBtn = $("#btn-save-media");
    const modalDescription = $("#media-modal-description");
    const currentModelSection = $("#media-current-model-section");
    const currentModelPanel = $("#media-current-model");
    const currentModelName = $("#media-current-model-name");
    const chooseModelButton = $("#btn-choose-model-file");
    const clearModelFileButton = $("#btn-clear-model-file");
    const removeCurrentModelButton = $("#btn-remove-current-model");
    const selectedModelPanel = $("#media-selected-model");
    const selectedModelName = $("#media-selected-model-name");
    const selectedModelSize = $("#media-selected-model-size");
    const replaceModelNote = $("#media-model-replace-note");
    const currentModelSrc =
      activeType === "model3d" ? getSiteModelSource(site) : "";
    const hasCurrentModel = Boolean(currentModelSrc);
    const modelOperationInProgress =
      modelFileValidationInProgress ||
      modelSubmitInProgress ||
      modelReplaceConfirmationInProgress ||
      modelRemovalConfirmationInProgress ||
      modelUploadInProgress ||
      modelRemovalInProgress;
    const selectedModelFile =
      activeType === "model3d" && modelFileIsValid
        ? fileInput?.files?.[0]
        : null;

    const previewWrap = $("#media-file-preview-wrap");
    const previewImg = $("#media-file-preview");
    const titleInput = $("#media-title");
    const captionHint = $("#media-caption-hint");
    const selectedFiles =
      (usesFile || photoEditUpload) &&
      ["photo", "video", "audio"].includes(activeType)
        ? getSelectedMediaFiles()
        : [];
    syncMediaFilePreviewUrls(selectedFiles);
    const videoSingleFile =
      activeType === "video" && selectedFiles.length <= 1;
    const supportsBatchUpload =
      (usesFile || photoEditUpload) &&
      ["photo", "video", "audio"].includes(activeType) &&
      !photoLinkActive;
    const mediaUploadDropArea = $("#media-upload-drop-area");
    const chooseMediaFilesButton = $("#btn-choose-media-files");
    const mediaUploadInstruction = $("#media-upload-instruction");
    const mediaUploadFormat = $("#media-upload-format");
    const selectedFilesContainer = $("#media-selected-files-container");
    const selectedFilesCount = $("#media-selected-files-count");
    const selectedFilesHeading = $("#media-selected-files-heading");
    const selectedFilesList = $("#media-selected-files-list");
    const mediaUploadFeedback = $("#media-upload-feedback");
    const mediaUploadConfig = {
      photo: {
        noun: "photographs",
        accept: "image/*",
        format: "JPG, PNG, GIF, WebP, BMP, AVIF, or TIFF",
      },
      video: {
        noun: "videos",
        accept: "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov",
        format: "MP4, WebM, or MOV video files",
      },
      audio: {
        noun: "audio recordings",
        accept: "audio/mpeg,audio/wav,audio/ogg,audio/mp4,.mp3,.wav,.ogg,.m4a",
        format: "MP3, WAV, OGG, or M4A audio files",
      },
    }[activeType];

    if (mediaModal) {
      mediaModal.classList.toggle(
        "admin-modal--model-upload",
        activeType === "model3d",
      );
      mediaModal.classList.toggle(
        "admin-modal--photo-upload",
        activeType === "photo" ||
          (!isEdit && ["video", "audio"].includes(activeType)),
      );
    }
    if (mediaUploadDropArea) {
      mediaUploadDropArea.hidden = !supportsBatchUpload;
    }
    if (photoUploadSection) photoUploadSection.hidden = photoLinkActive;
    photoLayout?.classList.toggle("is-photo-link-mode", photoLinkActive);
    if (photoUploadHeading) {
      photoUploadHeading.textContent =
        activeType === "photo" && isEdit
          ? "Replace Photograph"
          : activeType === "video"
            ? "Upload Videos"
            : activeType === "audio"
              ? "Upload Audio Recordings"
              : "Upload Photographs";
    }
    if (mediaUploadRequiredMark) {
      mediaUploadRequiredMark.hidden =
        !supportsBatchUpload || isEdit || photoLinkActive;
    }
    if (photoUploadHint) {
      photoUploadHint.textContent =
        activeType === "video"
          ? "Choose video files or drag them into the upload area."
          : activeType === "audio"
            ? "Choose audio files or drag them into the upload area."
            : "Browse for image files or drag them into the upload area.";
    }
    if (photoInfoHint) {
      photoInfoHint.textContent =
        activeType === "video"
          ? isEdit
            ? "Update the details for this video."
            : "These details apply to every selected video. Multiple videos use their filenames as titles."
          : activeType === "audio"
            ? isEdit
              ? "Update the details for this audio recording."
              : "These details apply to every selected audio recording. Filenames are used as titles."
            : isEdit
              ? "Update the details for this photograph. File size is generated automatically."
              : photoLinkActive
                ? "Add the title and optional details for this photograph."
                : "These details apply to every selected photograph. Individual titles on the thumbnails override the default.";
    }
    const photoInfoHeading = $("#media-photo-information-heading");
    if (photoInfoHeading) {
      photoInfoHeading.textContent =
        activeType === "video"
          ? isEdit
            ? "Video Details"
            : "Shared Video Details"
          : activeType === "audio"
            ? isEdit
              ? "Audio Recording Details"
              : "Shared Audio Details"
            : isEdit || photoLinkActive
              ? "Photograph Details"
              : "Shared Photograph Details";
    }
    if (mediaUploadInstruction && mediaUploadConfig) {
      mediaUploadInstruction.textContent = photoEditUpload
        ? "Choose a replacement photograph, or drag files here"
        : `Choose one or many ${mediaUploadConfig.noun}, or drag files here`;
    }
    if (chooseMediaFilesButton && mediaUploadConfig) {
      chooseMediaFilesButton.textContent = photoEditUpload
        ? "Choose photograph"
        : `Choose ${mediaUploadConfig.noun}`;
    }
    if (mediaUploadFormat && mediaUploadConfig) {
      mediaUploadFormat.textContent = mediaUploadConfig.format;
    }
    if (selectedFilesContainer) {
      selectedFilesContainer.hidden = selectedFiles.length === 0;
    }
    if (selectedFilesCount) {
      const countNouns = {
        photo: ["photograph", "photographs"],
        video: ["video", "videos"],
        audio: ["audio recording", "audio recordings"],
      };
      const [singular, plural] = countNouns[activeType] || ["file", "files"];
      const countText = selectedFiles.length
        ? `${selectedFiles.length} ${selectedFiles.length === 1 ? singular : plural} selected`
        : activeType === "photo" && isEdit
          ? "No replacement photograph selected"
          : `No ${plural} selected`;
      if (selectedFilesCount.textContent !== countText) {
        selectedFilesCount.textContent = countText;
      }
    }
    if (selectedFilesHeading && mediaUploadConfig) {
      selectedFilesHeading.textContent = `Selected ${mediaUploadConfig.noun}`;
    }
    if (selectedFilesList && mediaUploadConfig) {
      selectedFilesList.setAttribute(
        "aria-label",
        `Selected ${mediaUploadConfig.noun}`,
      );
    }
    if (mediaUploadFeedback) {
      const showFeedback =
        supportsBatchUpload && Boolean(mediaFileValidationMessage);
      const feedbackText = showFeedback ? mediaFileValidationMessage : "";
      if (mediaUploadFeedback.textContent !== feedbackText) {
        mediaUploadFeedback.textContent = feedbackText;
      }
      mediaUploadFeedback.hidden = !showFeedback;
    }
    if (selectedFilesList) {
      selectedFilesList.innerHTML = selectedFiles
        .map((file, index) => {
          const fileKey = `${file.name}|${file.size}|${file.lastModified}`;
          const fileName = escapeHtml(file.name);
          const fileNameAttr = escapeAttr(file.name);
          if (activeType === "photo") {
            const previewUrl = getMediaFilePreviewUrl(file);
            const fileTitleInput =
              !isEdit
                ? `<input type="text" class="admin-media-upload__file-title" data-file-title="${index}" data-file-key="${escapeAttr(fileKey)}" value="${escapeAttr(mediaFileTitleOverrides.get(fileKey) || "")}" placeholder="Individual title (optional)" aria-label="Optional individual title for photograph ${index + 1}, ${fileNameAttr}" />`
                : "";
            return `
              <article
                class="admin-media-upload__file-card"
                data-file-index="${index}"
                role="listitem"
                aria-label="Photograph ${index + 1} selected: ${fileNameAttr}"
              >
                <button type="button" class="admin-media-upload__file-preview" data-preview-file="${index}" aria-label="Preview ${fileNameAttr}">
                  <img src="${escapeAttr(previewUrl)}" alt="" loading="lazy" decoding="async" />
                  <span class="admin-media-upload__file-selected" aria-hidden="true">&#10003;</span>
                </button>
                <div class="admin-media-upload__file-card-info">
                  <div class="admin-media-upload__file-card-heading">
                    <p class="admin-media-upload__file-card-name" title="${fileNameAttr}">${fileName}</p>
                    <button type="button" class="admin-media-upload__file-remove" data-remove-file="${index}" aria-label="Remove ${fileNameAttr}">&times;</button>
                  </div>
                  <p class="admin-media-upload__file-card-size">File size · ${formatBytes(file.size)}</p>
                  ${fileTitleInput}
                </div>
              </article>
            `;
          }

          const icon =
            activeType === "video"
              ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="16" height="16"><rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3z"/></svg>'
              : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="16" height="16"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
          return `
            <article
              class="admin-media-upload__file-row"
              data-file-index="${index}"
              role="listitem"
              aria-label="${activeType === "video" ? "Video" : "Audio recording"} selected: ${fileNameAttr}"
            >
              <span class="admin-media-upload__file-icon">${icon}</span>
              <span class="admin-media-upload__file-row-details">
                <button type="button" class="admin-media-upload__file-name" data-preview-file="${index}" title="Preview ${fileNameAttr}" aria-label="Preview ${fileNameAttr}">${fileName}</button>
                <span class="admin-media-upload__file-row-size">File size · ${formatBytes(file.size)}</span>
              </span>
              <button type="button" class="admin-media-upload__file-remove" data-remove-file="${index}" aria-label="Remove ${fileNameAttr}">&times;</button>
            </article>
          `;
        })
        .join("");

      if (!selectedFilesList.dataset.titleBound) {
        selectedFilesList.dataset.titleBound = "1";
        selectedFilesList.addEventListener("input", (e) => {
          const input = e.target.closest("[data-file-title]");
          if (input?.dataset.fileKey != null) {
            mediaFileTitleOverrides.set(input.dataset.fileKey, input.value);
          }
        });
      }

      // Add remove button handlers
      selectedFilesList.querySelectorAll("[data-remove-file]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const index = parseInt(btn.dataset.removeFile, 10);
          const fileInput = $("#media-file");
          if (fileInput && fileInput.files) {
            const newFiles = [...fileInput.files];
            newFiles.splice(index, 1);
            const dt = new DataTransfer();
            newFiles.forEach((f) => dt.items.add(f));
            fileInput.files = dt.files;
            updateMediaFormUi();
          }
        });
      });

      // Add preview handlers
      selectedFilesList.querySelectorAll("[data-preview-file]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const index = parseInt(btn.dataset.previewFile, 10);
          const file = selectedFiles[index];
          if (!file) return;

          const type = file.type || "";
          const url = type.startsWith("image/")
            ? getMediaFilePreviewUrl(file)
            : URL.createObjectURL(file);
          const name = file.name || "file";

          if (type.startsWith("image/")) {
            // Open image in new tab
            window.open(url, "_blank");
          } else if (type.startsWith("video/")) {
            // Create video element and play
            const video = document.createElement("video");
            video.src = url;
            video.controls = true;
            video.style.maxWidth = "100%";
            video.style.maxHeight = "80vh";
            const modal = document.createElement("div");
            modal.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.9);display:flex;align-items:center;justify-content:center;z-index:9999;";
            modal.appendChild(video);
            modal.addEventListener("click", () => {
              URL.revokeObjectURL(url);
              modal.remove();
            });
            document.body.appendChild(modal);
          } else if (type.startsWith("audio/")) {
            // Create audio element and play
            const audio = document.createElement("audio");
            audio.src = url;
            audio.controls = true;
            audio.style.width = "300px";
            const modal = document.createElement("div");
            modal.style.cssText = "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;padding:20px;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,0.3);z-index:9999;";
            modal.innerHTML = `<p style="margin:0 0 10px;font-weight:600;">${name}</p>`;
            modal.appendChild(audio);
            const closeBtn = document.createElement("button");
            closeBtn.textContent = "Close";
            closeBtn.style.cssText = "margin-top:10px;padding:5px 15px;cursor:pointer;";
            closeBtn.addEventListener("click", () => {
              URL.revokeObjectURL(url);
              modal.remove();
            });
            modal.appendChild(closeBtn);
            document.body.appendChild(modal);
          } else {
            // For other file types, just show the name
            showToast(`File: ${name}`);
          }
        });
      });
    }
    if (modelManager) {
      modelManager.hidden = activeType !== "model3d";
    }
    if (modalDescription) {
      modalDescription.hidden = activeType !== "model3d";
      if (activeType === "model3d") {
        modalDescription.textContent =
          "Update the 3D model for this heritage landmark.";
      }
    }
    if (currentModelSection) {
      currentModelSection.hidden = !hasCurrentModel;
    }
    if (currentModelPanel) currentModelPanel.hidden = false;
    if (currentModelName) {
      currentModelName.textContent = modelDisplayName(site, currentModelSrc);
    }
    if (chooseModelButton) {
      chooseModelButton.disabled = modelOperationInProgress;
    }
    if (removeCurrentModelButton) {
      removeCurrentModelButton.disabled = modelOperationInProgress;
      removeCurrentModelButton.textContent = modelRemovalInProgress
        ? "Removing…"
        : "Remove model";
    }
    if (selectedModelPanel) {
      selectedModelPanel.hidden = !selectedModelFile;
    }
    if (selectedModelName) {
      selectedModelName.textContent = selectedModelFile?.name || "";
    }
    if (selectedModelSize) {
      selectedModelSize.textContent = selectedModelFile
        ? formatBytes(selectedModelFile.size)
        : "";
    }
    if (clearModelFileButton) {

      clearModelFileButton.disabled = modelOperationInProgress;

    }

    const modelUrlField = $("#media-model-url");
    if (modelUrlField) {
      modelUrlField.disabled = modelOperationInProgress;
    }
    if (replaceModelNote) {
      replaceModelNote.hidden = !hasCurrentModel || !selectedModelFile;
    }

    if (fileField) fileField.hidden = !(usesFile || photoEditUpload);
    if (urlField) {
      urlField.hidden =
        usesFile || (isEdit && activeType === "photo") || photoLinkActive;
    }
    if (typeField) {
      typeField.hidden =
        built ||
        isEdit ||
        (Boolean(mediaModalPresetType) &&
          !["video", "link"].includes(mediaModalPresetType));
    }
    if (typeHint) {
      const hints = {
        video:
          "Upload a video file from your device. Enter its title and details below. To add a link instead, choose External video link.",
        link:
          "Add a link only—no video file is uploaded. Paste the public video URL below, then enter its title and details.",
      };
      typeHint.textContent = hints[activeType] || "";
      typeHint.hidden = !hints[activeType];
    }
    if (photoSourceModeField) {
      photoSourceModeField.hidden = activeType !== "photo" || isEdit;
    }
    if (photoSourceModeHint) {
      if (photoLinkActive) {
        photoSourceModeHint.textContent =
          "Paste the direct image URL in Source website / URL below. No file will be uploaded.";
      } else if (activeType === "photo" && selectedFiles.length) {
        photoSourceModeHint.textContent =
          "Each image is saved separately. Shared details apply to every image; individual titles below override the default.";
      } else {
        photoSourceModeHint.textContent =
          "Upload one or more image files. Add shared details in Photograph Information; individual titles can be set for each selected image.";
      }
      photoSourceModeHint.hidden = activeType !== "photo" || isEdit;
    }
    if (
      !isEdit &&
      (!mediaModalPresetType ||
        ["video", "link"].includes(mediaModalPresetType))
    ) {
      const mediaModalTitle = $("#media-modal-title");
      if (mediaModalTitle) {
        const titles = {
          photo: "Add Photographs",
          map: "Add site map",
          model3d: "Add 3D model",
          video: "Add video",
          audio: "Add audio recording",
          link: "Add video link",
        };
        mediaModalTitle.textContent =
          titles[activeType] || "Add multimedia files";
      }
    }
    if (sourceUrlLabel) {
      sourceUrlLabel.textContent =
        activeType === "link"
          ? "External video URL"
          : "File path or URL";
    }
    if (sourceUrlInput) {
      sourceUrlInput.placeholder =
        activeType === "link"
          ? "https://www.youtube.com/watch?v=…"
          : "assets/data/… or https://…";
    }
    if (sourceUrlHint) {
      sourceUrlHint.textContent =
        "Paste a video URL or Facebook embed code. This saves the link only; it does not upload a video file.";
      sourceUrlHint.hidden = activeType !== "link";
    }
    if (titleField) {
      titleField.hidden =
        activeType === "map" ||
        activeType === "model3d" ||
        (supportsBatchUpload &&
          activeType !== "photo" &&
          !videoSingleFile);
    }
    if (titleInput) {
      titleInput.required = activeType === "photo";
      if (activeType === "photo") {
        titleInput.placeholder = "Enter photograph title";
      } else {
        titleInput.removeAttribute("placeholder");
      }
    }

    if (fileInput) {
      fileInput.hidden = activeType === "model3d" || supportsBatchUpload;
      if (activeType === "photo" || activeType === "map") {
        fileInput.accept = "image/*";
        fileInput.multiple = activeType === "photo" && !photoEditUpload;
      } else if (activeType === "model3d" && fileInput.id === "media-file") {
        fileInput.accept = ".glb,model/gltf-binary";
        fileInput.multiple = false;
      } else if (activeType === "video") {
        fileInput.accept = mediaUploadConfig.accept;
        fileInput.multiple = true;
      } else if (activeType === "audio") {
        fileInput.accept = mediaUploadConfig.accept;
        fileInput.multiple = true;
      }
      if (!usesFile && !photoEditUpload) fileInput.value = "";
    }

    if (fileLabel) {
      fileLabel.hidden = activeType === "model3d" || supportsBatchUpload;
      const labels = {
        photo: "Upload Photographs",
        map: "Upload site map",
        model3d: "Upload 3D model (.glb)",
        video: "Upload video file",
        audio: "Upload audio recording",
      };
      fileLabel.textContent = labels[activeType] || "Upload file";
    }

    if (fileInput && mediaUploadConfig) {
      fileInput.accept = mediaUploadConfig.accept;
      fileInput.multiple = ["photo", "video", "audio"].includes(activeType);
    }

    if (fileHint) {
      if (supportsBatchUpload) {
        fileHint.textContent =
          activeType === "video" && selectedFiles.length > 1
            ? "Each file becomes a separate record and uses its filename as the title. Caption, creator, date, and source apply to all selected videos; add videos one at a time for separate details."
            : "";
      } else if (photoLinkActive) {
        fileHint.textContent =
          "The pasted link will be used instead of uploaded files.";
      } else if (activeType === "map") {
        fileHint.textContent =
          "Choose an image file or drag it into this area to upload a site map.";
      } else if (activeType === "model3d") {
        fileHint.textContent = "";
      }
    }

    if (captionField) {

      captionField.hidden =

        activeType === "model3d" ||

        activeType === "map" ||

        (supportsBatchUpload &&
          activeType !== "photo" &&
          activeType !== "video");

    }

    const photoMeta = $("#media-photo-meta");
    const showMediaMeta =
      activeType === "photo" ||
      activeType === "video" ||
      activeType === "audio" ||
      activeType === "link";
    if (photoMeta) photoMeta.hidden = !showMediaMeta;
    const linkSourceMode = activeType === "link";
    const sourceField = $("#media-source-field");
    const sourceLabelText = $("#media-source-label-text");
    const sourceRequiredMark = $("#media-source-required");
    const sourceInput = $("#media-source");
    const sizeField = $("#media-file-size-field");
    if (sourceField) {
      sourceField.hidden = !showMediaMeta || linkSourceMode;
    }
    if (sourceLabelText) {
      sourceLabelText.textContent =
        photoLinkActive
          ? "Source Website / URL"
          : ["photo", "video", "audio"].includes(activeType)
            ? "Source Website / URL (optional)"
            : "Source (Website / URL)";
    }
    if (sourceRequiredMark) {
      sourceRequiredMark.hidden = !photoLinkActive;
    }
    if (sourceInput) {
      sourceInput.required = photoLinkActive;
      sourceInput.placeholder = photoLinkActive
        ? "https://example.com/photograph.jpg"
        : "https://…";
    }
    if (sizeField) {
      sizeField.hidden =
        linkSourceMode ||
        photoLinkActive ||
        (["photo", "video", "audio"].includes(activeType) &&
          (!isEdit || selectedFiles.length > 0));
    }
    if (isEdit && showMediaMeta) {
      const metaItemId = $("#media-id")?.value?.trim() || "";
      // Populate meta fields once per edited item — updateMediaFormUi runs on
      // every input event and must not overwrite what the user is typing.
      if (populatedMediaMetaId !== metaItemId) {
        populatedMediaMetaId = metaItemId;
        const metaItem = MatiAdminStore.getAllMedia().find(
          (m) => m.id === metaItemId,
        );
        const authorInput = $("#media-author");
        const dateInput = $("#media-date");
        const sourceInput = $("#media-source");
        const sizeInput = $("#media-file-size");
        if (authorInput) {
          authorInput.value = metaItem?.author || metaItem?.credit || "";
        }
        if (dateInput) {
          dateInput.value = metaItem?.year || metaItem?.date || "";
        }
        if (sourceInput) sourceInput.value = metaItem?.sourceUrl || "";
        if (sizeInput) {
          const sizeBytes = Number(metaItem?.fileSize);
          sizeInput.value =
            Number.isFinite(sizeBytes) && sizeBytes > 0
              ? formatBytes(sizeBytes)
              : "—";
        }
        const lyricsInput = $("#media-lyrics");
        if (lyricsInput) {
          lyricsInput.value = audioLyricsToText(metaItem?.lyrics);
        }
      }
    } else {
      populatedMediaMetaId = null;
      const lyricsInput = $("#media-lyrics");
      if (lyricsInput) lyricsInput.value = "";
      const sizeInput = $("#media-file-size");
      if (sizeInput) sizeInput.value = "—";
    }
    const titleLabelText = $("#media-title-label-text");
    const titleRequiredMark = $("#media-title-required");
    const captionLabel = $("#media-caption-label");
    if (titleLabelText) {
      titleLabelText.textContent =
        activeType === "photo"
          ? "Photograph Title"
          : activeType === "video" || activeType === "link"
            ? "Video Title"
            : "Title";
    }
    if (titleRequiredMark) {
      titleRequiredMark.hidden = activeType !== "photo";
    }
    if (captionLabel) {
      captionLabel.textContent =
        activeType === "photo"
          ? "Photograph caption (optional)"
          : activeType === "video" || activeType === "link"
            ? "Video Caption (optional)"
            : "Caption (optional)";
    }
    const dateLabelText = $("#media-date-label-text");
    const dateRequiredMark = $("#media-date-required");
    if (dateLabelText) {
      dateLabelText.textContent =
        activeType === "photo"
          ? "Date Taken"
          : activeType === "video" || activeType === "link"
            ? "Date Recorded / Published"
            : "Date Taken / Published";
    }
    if (dateRequiredMark) {
      dateRequiredMark.hidden = activeType !== "photo";
    }
    const authorLabelText = $("#media-author-label-text");
    const authorRequiredMark = $("#media-author-required");
    if (authorLabelText) {
      authorLabelText.textContent =
        activeType === "audio"
          ? "Composer / Creator"
          : activeType === "video" || activeType === "link"
            ? "Creator / Publisher"
            : activeType === "photo"
              ? "Photographer / Publisher"
              : "Author";
    }
    if (authorRequiredMark) {
      authorRequiredMark.hidden = activeType !== "photo";
    }
    const authorInput = $("#media-author");
    if (authorInput) {
      authorInput.required = activeType === "photo";
      authorInput.placeholder =
        activeType === "photo"
          ? "Photographer or publisher"
          : activeType === "video" || activeType === "link"
            ? "Creator or publisher"
            : activeType === "audio"
              ? "Composer or creator"
              : "Author";
    }
    const isPhotoForm = activeType === "photo";
    const photoHints = {
      "#media-title-hint":
        !isEdit && !photoLinkActive
          ? "Required shared title. Individual titles below can override it for each photograph."
          : "Required. Enter the photograph's title.",
    };
    for (const [selector, text] of Object.entries(photoHints)) {
      const hint = $(selector);
      if (hint) {
        hint.textContent = text;
        hint.hidden = !isPhotoForm;
      }
    }
    const dateFieldInput = $("#media-date");
    if (dateFieldInput) {
      dateFieldInput.required = activeType === "photo";
      const rawDate = dateFieldInput.value.trim();
      dateFieldInput.classList.toggle(
        "admin-input--invalid",
        Boolean(rawDate) && !isValidMediaDate(rawDate),
      );
    }
    const lyricsField = $("#media-lyrics-field");
    if (lyricsField) lyricsField.hidden = activeType !== "audio";
    if (saveBtn) {
      const uploadNeedsFiles =
        ["photo", "video", "audio"].includes(activeType) &&
        !isEdit &&
        !photoLinkActive;
      const hasValidSelectedFiles =
        selectedFiles.length > 0 &&
        selectedFiles.every((file) => mediaFileMatchesType(activeType, file));
      const modelUrlValue =
        activeType === "model3d"
          ? $("#media-model-url")?.value.trim() || ""
          : "";
      const hasModelLink = /^https?:\/\//i.test(modelUrlValue);
      saveBtn.disabled =
        mediaSaveInProgress ||
        (uploadNeedsFiles && !hasValidSelectedFiles) ||
        (activeType === "model3d" &&
          ((!selectedModelFile && !hasModelLink) ||
            modelFileValidationInProgress ||
            modelSubmitInProgress ||
            modelReplaceConfirmationInProgress ||
            modelRemovalConfirmationInProgress ||
            modelUploadInProgress ||
            modelRemovalInProgress));
      if (mediaSaveInProgress) {
        saveBtn.textContent = "Saving…";
      } else if (activeType !== "model3d") {
        saveBtn.textContent = isEdit
          ? "Update"
          : activeType === "photo"
            ? "Save Photographs"
            : activeType === "video"
              ? "Save Videos"
              : activeType === "audio"
                ? "Save Audio Recordings"
                : "Save";
      } else if (modelUploadInProgress) {
        saveBtn.textContent = "Replacing…";
      } else if (modelRemovalInProgress) {
        saveBtn.textContent = "Removing…";
      } else if (
        modelReplaceConfirmationInProgress ||
        modelRemovalConfirmationInProgress
      ) {
        saveBtn.textContent = "Confirming…";
      } else if (modelSubmitInProgress) {
        saveBtn.textContent = "Checking…";
      } else {
        saveBtn.textContent = hasCurrentModel ? "Replace model" : "Upload model";
      }
    }

    if (previewWrap && previewImg && activeType !== "map") {
      const editingId = $("#media-id")?.value?.trim();
      const editingItem = editingId
        ? MatiAdminStore.getAllMedia().find((m) => m.id === editingId)
        : null;
      const pendingFiles =
        typeof getSelectedMediaFiles === "function"
          ? getSelectedMediaFiles().length
          : 0;
      const photoSrc =
        isEdit &&
        activeType === "photo" &&
        editingItem?.src &&
        pendingFiles === 0
          ? adminMediaUrl(editingItem.src)
          : "";
      if (photoSrc) {
        previewImg.src = instagramPhotoSrc(photoSrc);
        const igEmbed = instagramEmbedUrl(photoSrc);
        if (igEmbed) previewImg.dataset.igEmbed = igEmbed;
        else delete previewImg.dataset.igEmbed;
        previewWrap.hidden = false;
      } else {
        previewWrap.hidden = true;
        previewImg.removeAttribute("src");
        delete previewImg.dataset.igEmbed;
      }
    }
  }

  function syncSiteBarangayPreview() {
    const location = $("#site-location")?.value || "";
    const match = location.match(/barangay\s+([^,]+)/i);
    const siteId = $("#site-id")?.value?.trim();
    const mapSite =
      typeof HERITAGE_MAP_SITES !== "undefined"
        ? HERITAGE_MAP_SITES.find((site) => site.id === siteId)
        : null;
    const field = $("#site-barangay");
    if (field) {
      if ($("#site-category")?.value === "intangible") {
        field.value = CITYWIDE_BARANGAY;
        if ($("#site-location")) {
          $("#site-location").value = CITYWIDE_BARANGAY;
        }
        return;
      }
      field.value =
        match?.[1].trim() || mapSite?.barangay || location.trim();
    }
  }

  function syncSiteLocationFromBarangay() {
    const barangay = $("#site-barangay")?.value.trim() || "";
    const location = $("#site-location");
    if (location) {
      location.value =
        $("#site-category")?.value === "intangible"
          ? CITYWIDE_BARANGAY
          : barangay
            ? `Barangay ${barangay}`
            : "";
    }
  }

  function syncSiteCategoryUi() {
    updateSiteFormFields();
  }

  function setView(view, options = {}) {
    const prevView = currentView;
    currentView = view;
    if (options.category) currentCategory = options.category;

    $$(".admin-nav__btn").forEach((btn) => {
      const btnView = btn.dataset.view;
      const btnCat = btn.dataset.category;
      let active = false;
      if (btnCat) {
        active = view === "heritage" && currentCategory === btnCat;
      } else {
        active = btnView === view;
      }
      btn.classList.toggle("is-active", active);
    });


    $$(".admin-view").forEach((section) => {
      const id = section.id.replace("view-", "");
      section.hidden = id !== view;
    });

    if (view === "gallery" && prevView !== "gallery") {
      window.MatiGalleryEmbed?.resetToCollections();
    } else if (view !== "gallery") {
      delete document.documentElement.dataset.galleryCategory;
    }

    if (view === "dashboard") {
      if (options.skipDashboardRefresh) void renderDashboard();
      else void refreshDashboardFromSupabase();
    }
    if (view === "location") renderLocation();
    if (view === "heritage") {
      renderHeritage();
    } else {
      teardownBuiltHeritageGrid();
    }
    if (view === "leaderboard") {
      ensureLeaderboardLive();
      void renderLeaderboard({ force: true });
    }
    if (view === "reports") {
      const generateButton = $("#btn-generate-report");
      if (
        generateButton &&
        !generateButton.disabled &&
        !reportGenerationRunning
      ) {
        $("#report-skeleton").hidden = false;
        $("#report-results").hidden = true;
        silentNextReportGeneration = true;
        generateButton.click();
      }
    }
    if (view === "settings") syncSettings();
  }

  function syncSettings() {
    const session =
      typeof MatiAuth !== "undefined" ? MatiAuth.getSession?.() || {} : {};
    const name = $("#admin-settings-name");
    const email = $("#admin-settings-email");
    const role = $("#admin-settings-role");

    if (name) {
      name.textContent =
        session.displayName || session.username || "Administrator";
    }
    if (email) email.textContent = session.email || "Not available";
    if (role) {
      const currentRole = String(session.role || "admin");
      const normalizedRole = currentRole.toLowerCase();
      role.textContent =
        normalizedRole === "admin" || normalizedRole === "administrator"
          ? "Administrator"
          : currentRole;
    }
    syncAdminProfile(session);
  }

  function openAdminProfileEditor() {
    const form = $("#admin-profile-edit-form");
    const input = $("#admin-profile-display-name");
    const actions = $("#admin-profile-edit-actions");
    if (!form || !input || !actions) return;

    const session =
      typeof MatiAuth !== "undefined" ? MatiAuth.getSession?.() || {} : {};
    input.value = session.displayName || session.username || "";
    form.hidden = false;
    actions.hidden = true;
    input.focus();
  }

  function closeAdminProfileEditor() {
    const form = $("#admin-profile-edit-form");
    const input = $("#admin-profile-display-name");
    const actions = $("#admin-profile-edit-actions");
    if (form) form.hidden = true;
    if (input) input.value = "";
    if (actions) actions.hidden = false;
  }

  function openAdminProfileView() {
    const dialog = $("#admin-profile-view-dialog");
    const preview = $("#admin-profile-view-avatar");
    const placeholder = $("#admin-profile-view-placeholder");
    const profileImage = $("#admin-settings-avatar");
    const nameElement = $("#admin-profile-view-name");
    if (
      !dialog ||
      !preview ||
      !placeholder ||
      !profileImage ||
      !nameElement
    ) {
      return;
    }
    if (typeof dialog.showModal !== "function") {
      showToast("Profile view is not supported in this browser.");
      return;
    }

    const session =
      typeof MatiAuth !== "undefined" ? MatiAuth.getSession?.() || {} : {};
    const name = session.displayName || session.username || "Administrator";
    nameElement.textContent = name;

    const imageUrl = profileImage.currentSrc || profileImage.src;
    if (!profileImage.hidden && imageUrl) {
      preview.src = imageUrl;
      preview.alt = `${name}'s profile picture`;
      preview.hidden = false;
      placeholder.hidden = true;
    } else {
      const initials = profileImage.parentElement.querySelector(
        "[data-admin-profile-avatar-fallback]",
      );
      placeholder.textContent = initials?.textContent || "M";
      preview.hidden = true;
      placeholder.hidden = false;
    }

    dialog.showModal();
  }

  async function saveAdminProfile(event) {
    event.preventDefault();
    const input = $("#admin-profile-display-name");
    const saveButton = $("#admin-profile-save");
    if (!input || !saveButton) return;

    const displayName = input.value.trim();
    if (!displayName) {
      input.setCustomValidity("Enter a name.");
      input.reportValidity();
      input.setCustomValidity("");
      return;
    }

    if (
      typeof MatiAuth === "undefined" ||
      typeof MatiAuth.updateDisplayName !== "function"
    ) {
      showToast("Profile updates are not available.");
      return;
    }

    saveButton.disabled = true;
    try {
      const result = await MatiAuth.updateDisplayName(displayName);
      if (!result?.ok) {
        showToast(result?.message || "Could not update administrator name.");
        return;
      }

      syncSettings();
      closeAdminProfileEditor();
      showToast("Administrator name updated.");
    } catch (error) {
      console.error("Could not update administrator name.", error);
      showToast(
        error?.message || "Could not update administrator name.",
      );
    } finally {
      saveButton.disabled = false;
    }
  }

  function syncAdminProfile(session = {}) {
    const name =
      session.displayName || session.username || session.email || "matiadmin";
    const emailEl = $("[data-admin-profile-email]");
    $$("[data-admin-profile-name]").forEach((nameEl) => {
      nameEl.textContent = name;
    });
    if (emailEl) {
      emailEl.textContent =
        session.email || "matiheritage.admin@cityofmati.gov.ph";
    }
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
    document.querySelectorAll("[data-admin-profile-avatar-fallback]").forEach(
      (fallback) => {
        fallback.textContent = initials;
      },
    );
    document.querySelectorAll("[data-admin-profile-image]").forEach((image) => {
      const fallback = image.parentElement.querySelector(
        "[data-admin-profile-avatar-fallback]",
      );
      const avatarUrl =
        session.avatarUrl ||
        "assets/logos/City of Mati Tourism and Promotions Office.png";
      const showFallback = () => {
        image.hidden = true;
        fallback.hidden = false;
      };

      image.onerror = showFallback;
      if (avatarUrl) {
        image.alt = `${name} profile picture`;
        image.src = avatarUrl;
        image.hidden = false;
        fallback.hidden = true;
      } else {
        image.removeAttribute("src");
        showFallback();
      }
    });
  }

  function syncBodyScrollLock() {
    const anyModalOpen = $$(".admin-modal").some((m) => !m.hidden);
    document.body.style.overflow = anyModalOpen ? "hidden" : "";
  }

  function openModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = false;
    el.removeAttribute("hidden");
    syncBodyScrollLock();
  }

  const MEDIA_FORM_DIRTY_FIELDS = [
    "#media-title",
    "#media-src",
    "#media-caption",
    "#media-author",
    "#media-date",
    "#media-source",
    "#media-photo-source-mode",
    "#media-model-url",
    "#media-type",
  ];

  function mediaSelectedFileTitleValues() {
    const list = $("#media-selected-files-list");
    if (!list) return "";
    return [...list.querySelectorAll("[data-file-title]")]
      .map((input) => input.value)
      .join("|");
  }

  function captureMediaFormSnapshot() {
    const snapshot = { __files: 0, __fileTitles: "" };
    MEDIA_FORM_DIRTY_FIELDS.forEach((selector) => {
      snapshot[selector] = $(selector)?.value ?? "";
    });
    snapshot.__files = $("#media-file")?.files?.length || 0;
    snapshot.__fileTitles = mediaSelectedFileTitleValues();
    return snapshot;
  }

  function mediaFormIsDirty() {
    if (!mediaFormSnapshot) return false;
    if (($("#media-file")?.files?.length || 0) !== mediaFormSnapshot.__files) {
      return true;
    }
    if (mediaSelectedFileTitleValues() !== mediaFormSnapshot.__fileTitles) {
      return true;
    }
    return MEDIA_FORM_DIRTY_FIELDS.some(
      (selector) =>
        String($(selector)?.value ?? "") !==
        String(mediaFormSnapshot[selector] ?? ""),
    );
  }

  async function requestCloseMediaModal() {
    const el = $("#media-modal");
    if (!el || el.hidden) return;
    if (!mediaFormIsDirty()) {
      closeMediaModal();
      return;
    }
    const discard = await confirmAction({
      title: "Discard changes?",
      message:
        "You have unsaved changes to this media item. Do you want to keep editing or discard them?",
      confirmLabel: "Discard",
      cancelLabel: "Keep editing",
    });
    if (discard) {
      mediaFormSnapshot = null;
      closeMediaModal();
    }
  }

  function closeMediaModal() {
    const el = $("#media-modal");
    const siteModal = $("#site-modal");
    const browserModal = $("#site-media-browser-modal");
    mediaModalPresetType = null;
    populatedMediaMetaId = null;
    mediaFormSnapshot = null;
    if (el) {
      el.hidden = true;
      el.setAttribute("hidden", "");
      el.classList.remove("admin-modal--stacked");
    }
    siteModal?.classList.remove("admin-modal--under");
    browserModal?.classList.remove("admin-modal--under");

    const fileInput = $("#media-file");
    if (fileInput) fileInput.value = "";
    revokeMediaFilePreviewUrls();
    mediaFileTitleOverrides.clear();
    mediaFileValidationMessage = "";
    const modelUrlInput = $("#media-model-url");
    if (modelUrlInput) modelUrlInput.value = "";
    const previewImg = $("#media-file-preview");
    if (previewImg?.src?.startsWith("blob:")) {
      URL.revokeObjectURL(previewImg.src);
    }
    if (previewImg) previewImg.removeAttribute("src");
    syncBodyScrollLock();
  }

  function closeSiteMediaBrowser() {
    closeAdminMediaViewer();
    const modal = $("#site-media-browser-modal");
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("hidden", "");
    modal.classList.remove("admin-modal--under");
    $("#site-modal")?.classList.remove("admin-modal--under");
    syncBodyScrollLock();
  }

  function closeAllModals() {
    siteFormSnapshot = null;
    closeModelViewerModal();
    closeAdminMediaViewer();
    $$(".admin-modal").forEach((m) => {
      m.hidden = true;
      m.setAttribute("hidden", "");
      m.classList.remove(
        "admin-modal--aside",
        "admin-modal--stacked",
        "admin-modal--under",
      );
    });
    if (typeof MatiAdminMap !== "undefined") MatiAdminMap.disablePickMode();
    mapPickSession = false;
    syncBodyScrollLock();
  }

  function startLogout(trigger) {
    if (logoutInProgress) return;
    logoutInProgress = true;

    const label = trigger?.querySelector("[data-logout-label]");
    const originalText = label?.textContent || trigger?.textContent?.trim() || "Logout";
    if (label) label.textContent = "Signing out...";
    if (trigger) {
      trigger.disabled = true;
      trigger.style.pointerEvents = "none";
      trigger.style.opacity = "0.6";
      trigger.setAttribute("aria-busy", "true");
    }

    window.setTimeout(() => {
      void (async () => {
        try {
          if (typeof MatiAuth !== "undefined") {
            await MatiAuth.logout();
          }
          window.location.href = "login.html";
        } catch (error) {
          console.error("Admin logout failed.", error);
          logoutInProgress = false;
          if (label) label.textContent = originalText;
          if (trigger) {
            trigger.disabled = false;
            trigger.style.pointerEvents = "";
            trigger.style.opacity = "";
            trigger.removeAttribute("aria-busy");
          }
        }
      })();
    }, 500);
  }

  function syncSiteLocationMap() {
    const wrap = $("#site-map-section");
    if (!wrap) return;
    const cat = $("#site-category")?.value;
    const show = cat === "built" || cat === "natural";
    wrap.hidden = !show;
    wrap.style.display = show ? "" : "none";
    if (!show || typeof L === "undefined") return;

    const locateBtn = $("#site-map-locate");
    if (locateBtn) locateBtn.hidden = false;
    if (locateBtn && !locateBtn.dataset.bound) {
      locateBtn.dataset.bound = "1";
      locateBtn.addEventListener("click", () => {
        if (!siteLocationMap) return;
        const lat = Number($("#site-lat")?.value);
        const lng = Number($("#site-lng")?.value);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          siteLocationMap.setView([lat, lng], 16, { animate: true });
        } else {
          siteLocationMap.setView([6.9523, 126.2167], 12, { animate: true });
        }
      });
    }

    const lat = Number($("#site-lat")?.value);
    const lng = Number($("#site-lng")?.value);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

    if (!siteLocationMap) {
      siteLocationMap = L.map("site-location-map", {
        scrollWheelZoom: true,
      }).setView(
        hasCoords ? [lat, lng] : [6.9523, 126.2167],
        hasCoords ? 15 : 12,
      );
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>; boundary: <a href="https://www.openstreetmap.org/relation/1507186">Mati relation 1507186</a> (ODbL)',
      }).addTo(siteLocationMap);
      if (window.MATI_CITY_GEOJSON) {
        L.geoJSON(window.MATI_CITY_GEOJSON, {
          style: {
            color: "#00296b",
            weight: 2,
            dashArray: "3 6",
            lineCap: "round",
            fillOpacity: 0,
          },
          interactive: false,
        }).addTo(siteLocationMap);
      }
      if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(() => {
          siteLocationMap.invalidateSize();
        }).observe(document.getElementById("site-location-map"));
      }
    }

    if (hasCoords) {
      const position = [lat, lng];
      const markerSite = {
        name: $("#site-name")?.value || "Heritage site",
        category: cat,
      };
      const markerIcon =
        typeof createHeritagePhotoIcon === "function"
          ? createHeritagePhotoIcon(markerSite, 34)
          : undefined;
      if (siteLocationMarker) {
        siteLocationMarker.setLatLng(position);
        if (markerIcon) siteLocationMarker.setIcon(markerIcon);
      } else {
        siteLocationMarker = L.marker(position, { icon: markerIcon }).addTo(
          siteLocationMap,
        );
        siteLocationMarker.on("click", () => {
          siteLocationMap.setView(position, 17, { animate: true });
        });
      }
      siteLocationMap.setView(position, Math.max(siteLocationMap.getZoom(), 14));
    } else if (siteLocationMarker) {
      siteLocationMarker.remove();
      siteLocationMarker = null;
    }

    requestAnimationFrame(() => siteLocationMap?.invalidateSize());
  }

  function syncMapPickMode() {
    updateCoordinatePreviews();
    syncSiteLocationMap();
    if (typeof MatiAdminMap === "undefined") return;
    const modal = $("#site-modal");
    const cat = $("#site-category")?.value;
    const canPick =
      currentView === "location" &&
      (cat === "built" || cat === "natural") &&
      (mapPickSession || (modal && !modal.hidden));

    if (!canPick) {
      MatiAdminMap.disablePickMode();
      return;
    }

    const latVal = $("#site-lat")?.value;
    const lngVal = $("#site-lng")?.value;
    const current =
      latVal && lngVal ? { lat: Number(latVal), lng: Number(lngVal) } : null;

    MatiAdminMap.enablePickMode((lat, lng) => {
      if (!isWithinMatiCity(lat, lng)) {
        showToast("Choose a location within Mati City.");
        return;
      }
      if ($("#site-lat")) $("#site-lat").value = lat.toFixed(6);
      if ($("#site-lng")) $("#site-lng").value = lng.toFixed(6);
      updateCoordinatePreviews();
    }, current);
  }

  function pointInRing(lat, lng, ring) {
    let inside = false;
    for (
      let index = 0, previous = ring.length - 1;
      index < ring.length;
      previous = index++
    ) {
      const [previousLat, previousLng] = ring[previous];
      const [currentLat, currentLng] = ring[index];
      const segmentLength = Math.hypot(
        currentLat - previousLat,
        currentLng - previousLng,
      );
      const cross =
        (lng - previousLng) * (currentLat - previousLat) -
        (lat - previousLat) * (currentLng - previousLng);
      const tolerance = 1e-8;
      if (
        segmentLength > 0 &&
        Math.abs(cross) <= tolerance * segmentLength &&
        lng >= Math.min(previousLng, currentLng) - tolerance &&
        lng <= Math.max(previousLng, currentLng) + tolerance &&
        lat >= Math.min(previousLat, currentLat) - tolerance &&
        lat <= Math.max(previousLat, currentLat) + tolerance
      ) {
        return null;
      }
      const intersects =
        currentLng > lng !== previousLng > lng &&
        lat <
          ((previousLat - currentLat) * (lng - currentLng)) /
            (previousLng - currentLng) +
            currentLat;
      if (intersects) inside = !inside;
    }
    return inside;
  }

  function isWithinMatiCity(lat, lng) {
    const latitude = Number(lat);
    const longitude = Number(lng);
    const geojson = window.MATI_CITY_GEOJSON;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !geojson) {
      return false;
    }

    const polygons =
      geojson.type === "Polygon"
        ? [geojson.coordinates]
        : geojson.type === "MultiPolygon"
          ? geojson.coordinates
          : [];

    return polygons.some((polygon) => {
      const [outerRing, ...holes] = polygon;
      const toLatLng = ([ringLng, ringLat]) => [ringLat, ringLng];
      const outerResult = pointInRing(
        latitude,
        longitude,
        outerRing.map(toLatLng),
      );
      return (
        outerResult !== false &&
        !holes.some((hole) =>
          pointInRing(latitude, longitude, hole.map(toLatLng)) === true,
        )
      );
    });
  }

  function formatCoordinateDms(value, isLatitude) {
    const rawValue = String(value ?? "").trim();
    if (!rawValue) return "";
    const coordinate = Number(rawValue);
    if (!Number.isFinite(coordinate)) return "";

    const absolute = Math.abs(coordinate);
    const degrees = Math.floor(absolute);
    const minutesFloat = (absolute - degrees) * 60;
    const minutes = Math.floor(minutesFloat);
    const seconds = ((minutesFloat - minutes) * 60)
      .toFixed(4)
      .replace(/\.?0+$/, "");
    const hemisphere = isLatitude
      ? coordinate < 0
        ? "S"
        : "N"
      : coordinate < 0
        ? "W"
        : "E";

    return `${degrees}\u00b0 ${minutes}' ${seconds}'' ${hemisphere}`;
  }

  function updateCoordinatePreviews() {
    const latitudePreview = $("#site-lat-dms");
    const longitudePreview = $("#site-lng-dms");
    const latitude = formatCoordinateDms($("#site-lat")?.value, true);
    const longitude = formatCoordinateDms($("#site-lng")?.value, false);

    if (latitudePreview) {
      latitudePreview.textContent = latitude ? `DMS: ${latitude}` : "";
    }
    if (longitudePreview) {
      longitudePreview.textContent = longitude ? `DMS: ${longitude}` : "";
    }
  }

  function formatMediaSrc(src) {
    if (
      typeof MatiAdminUploads !== "undefined" &&
      MatiAdminUploads.isUploadUri(src)
    ) {
      return "Uploaded file";
    }
    return truncate(src, 48);
  }

  function mediaChips(stats, include3d = true, site = null) {
    const chips = [];
    if (site?.category === "built") {
      if (builtSiteHasMap(site)) chips.push("1 map");
      if (stats.photos) {
        chips.push(`${stats.photos} photo${stats.photos !== 1 ? "s" : ""}`);
      }
      if (include3d && (site.modelSrc || stats.models)) chips.push("3D model");
      if (!chips.length)
        return '<span class="admin-table__sub">No media</span>';
      return `<div class="admin-chip-row">${chips.map((c) => `<span class="admin-chip">${c}</span>`).join("")}</div>`;
    }

    if (site?.category === "natural") {
      if (stats.photos)
        chips.push(`${stats.photos} photo${stats.photos !== 1 ? "s" : ""}`);
      if (stats.videos)
        chips.push(`${stats.videos} video${stats.videos !== 1 ? "s" : ""}`);
      if (!chips.length)
        return '<span class="admin-table__sub">No media</span>';
      return `<div class="admin-chip-row">${chips.map((c) => `<span class="admin-chip">${c}</span>`).join("")}</div>`;
    }

    if (site?.category === "intangible") {
      if (stats.photos)
        chips.push(`${stats.photos} photo${stats.photos !== 1 ? "s" : ""}`);
      if (stats.videos)
        chips.push(`${stats.videos} video${stats.videos !== 1 ? "s" : ""}`);
      if (stats.audio) chips.push(`${stats.audio} audio`);
      if (!chips.length)
        return '<span class="admin-table__sub">No media</span>';
      return `<div class="admin-chip-row">${chips.map((c) => `<span class="admin-chip">${c}</span>`).join("")}</div>`;
    }

    if (stats.photos)
      chips.push(`${stats.photos} photo${stats.photos !== 1 ? "s" : ""}`);
    if (stats.videos)
      chips.push(`${stats.videos} video${stats.videos !== 1 ? "s" : ""}`);
    if (stats.audio) chips.push(`${stats.audio} audio`);
    if (include3d && stats.models) chips.push(`${stats.models} 3D`);
    if (!chips.length) return '<span class="admin-table__sub">No media</span>';
    return `<div class="admin-chip-row">${chips.map((c) => `<span class="admin-chip">${c}</span>`).join("")}</div>`;
  }

  function updateCategoryCounts() {
    /* reserved for future nav badges */
  }

  async function refreshDashboardFromSupabase() {
    await loadAdminCatalog();
    renderDashboard();
    if (currentView === "heritage") renderHeritage();
  }

  async function loadAdminCatalog() {
    catalogLoadState = "loading";
    catalogLoadError = "";
    if (currentView === "heritage") renderHeritage();

    if (typeof MatiAdminStore?.initFromSupabase !== "function") {
      catalogLoadState = "error";
      catalogLoadError = "The heritage catalog service is unavailable.";
      if (currentView === "heritage") renderHeritage();
      return { ok: false, error: new Error(catalogLoadError) };
    }

    const result = await MatiAdminStore.initFromSupabase();
    if (result?.ok) {
      catalogLoadState = "ready";
      try {
        await MatiAdminStore.syncGalleryCatalogToSupabase?.();
      } catch (syncError) {
        console.warn("Gallery catalog sync failed:", syncError);
      }
      if (currentView === "heritage") renderHeritage();
      return result;
    }

    if (result?.reason === "not_configured") {
      catalogLoadState = "unavailable";
      catalogLoadError = "";
      if (currentView === "heritage") renderHeritage();
      return result;
    }

    catalogLoadState = "error";
    catalogLoadError =
      result?.error?.message || "Could not load heritage records.";
    console.error("Could not load the admin heritage catalog.", result?.error);
    if (currentView === "heritage") renderHeritage();
    return result;
  }

  function syncDashboardReadyState(loading) {
    const dashboardShell = $("#dashboard-shell");
    const skeleton = $("#dashboard-skeleton");
    const content = $("#dashboard-content");
    if (!dashboardShell) return;
    dashboardShell.classList.toggle("is-loading", loading);
    dashboardShell.classList.toggle("is-ready", !loading);
    dashboardShell.setAttribute("aria-busy", String(loading));
    if (skeleton) skeleton.hidden = !loading;
    if (content) content.hidden = loading;
  }

  function removeUnusedDashboardSections() {
    ["kpi-heading", "analytics-heading"].forEach(
      (headingId) => {
        document.getElementById(headingId)?.closest(".dashboard-section")?.remove();
      },
    );
  }

  function renderDashboard() {
    const dashboardShell = $("#dashboard-shell");
    const isFirstDashboardLoad =
      dashboardShell && !dashboardShell.dataset.dashboardInitialized;
    if (isFirstDashboardLoad) {
      syncDashboardReadyState(true);
    }

    try {
      const collections = MatiAdminStore.getDashboardCollectionSummary();
      const heritageCards = $("#dashboard-heritage-cards");
      const emptyDb = $("#dashboard-supabase-empty");
      const tbody = $("#dashboard-summary-body");
      const tfoot = $("#dashboard-summary-foot");
      const supabaseConfigured =
        typeof MatiSupabase !== "undefined" && MatiSupabase.isConfigured();
      const remoteSiteCount =
        typeof MatiAdminStore.getRemoteSiteCount === "function"
          ? MatiAdminStore.getRemoteSiteCount()
          : 0;

      if (emptyDb) {
        emptyDb.hidden = !supabaseConfigured || remoteSiteCount > 0;
      }

      if (heritageCards) {
        const cardIcons = {
          built: `<svg class="stat-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>`,
          intangible: `<svg class="stat-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
        </svg>`,
          natural: `<svg class="stat-card__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>`,
        };

        heritageCards.innerHTML = collections
          .map((collection) => {
            const bgImages = {
              built:
                "assets/data/Built Heritage/Centennial Clock and Pathway of Leaders/Photographs/New/1000068051.jpg",
              intangible:
                "assets/data/Intangible Cultural Heritage/Sambuokan Festival/Photographs/0M8A2672.JPG",
              natural:
                "assets/data/Natural Heritage/Taytay Daga (Sleeping Dinosaur)/Photographs/DJI_0771.jpg",
            };
            const bgImage = bgImages[collection.key] || "";
            return `
        <article class="stat-card stat-card--${collection.key}">
          <div class="stat-card__bg-image" style="background-image: url('${bgImage}');"></div>
          <div class="stat-card__content">
            <p class="stat-card__label">${escapeHtml(collection.label)}</p>
            <p class="stat-card__value">${collection.sites}</p>
          </div>
        </article>`;
          })
          .join("");
      }

      if (tbody && tfoot) {
        const totals = collections.reduce(
          (acc, collection) => ({
            sites: acc.sites + collection.sites,
            photos: acc.photos + collection.photos,
            videos: acc.videos + collection.videos,
            audio: acc.audio + collection.audio,
            models: acc.models + collection.models,
          }),
          { sites: 0, photos: 0, videos: 0, audio: 0, models: 0 },
        );

        tbody.innerHTML = collections
          .map((collection) => {
            const audioCell =
              collection.key === "natural"
                ? '<span class="admin-dashboard-table__empty">—</span>'
                : collection.audio;
            const modelsCell =
              collection.key === "built"
                ? collection.models
                : '<span class="admin-dashboard-table__empty">—</span>';

            return `
          <tr>
            <td class="admin-dashboard-table__name">${escapeHtml(collection.label)}</td>
            <td>${collection.sites}</td>
            <td>${collection.photos}</td>
            <td>${collection.videos}</td>
            <td>${audioCell}</td>
            <td>${modelsCell}</td>
          </tr>`;
          })
          .join("");

        tfoot.innerHTML = `
        <tr>
          <td>All collections</td>
          <td>${totals.sites}</td>
          <td>${totals.photos}</td>
          <td>${totals.videos}</td>
          <td>${totals.audio}</td>
          <td>${totals.models}</td>
        </tr>`;
      }

      updateCategoryCounts();
    } finally {
      if (dashboardShell && !dashboardShell.dataset.dashboardInitialized) {
        dashboardShell.dataset.dashboardInitialized = "true";
      }
      if (dashboardShell) {
        syncDashboardReadyState(false);
      }
    }
  }

  async function renderReportUsers(users) {
    const tbody = $("#report-users-rows");
    const empty = $("#report-users-empty");
    if (!tbody) return;

    const nonAdminUsers = users.filter(
      (user) => String(user.role || "").trim().toLowerCase() !== "admin",
    );

    if (!Array.isArray(nonAdminUsers) || nonAdminUsers.length === 0) {
      if (empty) empty.hidden = false;
      tbody.innerHTML = "";
      return;
    }

    if (empty) empty.hidden = true;

    tbody.innerHTML = nonAdminUsers
      .map((user) => {
        const username = escapeHtml(user.username || user.displayName || "—");
        const email = escapeHtml(user.email || "—");
        const createdAt = user.createdAt
          ? new Date(user.createdAt).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })
          : "—";
        return `
          <tr>
            <td><strong>${username}</strong></td>
            <td>${email}</td>
            <td>${createdAt}</td>
          </tr>`;
      })
      .join("");
  }

  function renderLocation() {
    if (typeof MatiAdminMap === "undefined") return;
    const filter = $("#map-heritage-filter");
    if (filter) MatiAdminMap.setCategoryFilter(filter.value);
    void MatiAdminMap.refresh();
  }

  function getFilteredSites() {
    const q = (
      $("#heritage-search")?.value ||
      $("#heritage-search-other")?.value ||
      ""
    )
      .trim()
      .toLowerCase();
    let sites = MatiAdminStore.getSitesByCategory(currentCategory);
    if (q) {
      sites = sites.filter(
        (s) =>
          s.name.toLowerCase().startsWith(q) ||
          (s.location || "").toLowerCase().includes(q) ||
          (s.heritageCategory || "").toLowerCase().includes(q),
      );
    }
    return sites;
  }

  function catalogStateNotice() {
    const stateContent =
      catalogLoadState === "unavailable"
        ? `<strong>Heritage catalog is unavailable</strong><span>Check the database connection and try again.</span><button type="button" class="admin-btn admin-btn--secondary" data-retry-admin-catalog>Retry</button>`
        : `<strong>Could not load heritage records</strong><span>${escapeHtml(catalogLoadError || "Check the database connection and try again.")}</span><button type="button" class="admin-btn admin-btn--secondary" data-retry-admin-catalog>Try again</button>`;
    return `<div class="admin-catalog-state" role="alert">${stateContent}</div>`;
  }

  function builtHeritageSkeletonCards(count = 8) {
    const titleWidths = [72, 58, 66, 80, 52, 70, 62, 76];
    let html = "";
    for (let i = 0; i < count; i += 1) {
      const titleWidth = titleWidths[i % titleWidths.length];
      html += `
      <article class="admin-heritage-card admin-heritage-card--skeleton" aria-hidden="true">
        <div class="admin-heritage-card__stage admin-skeleton-surface"></div>
        <div class="admin-heritage-card__body">
          <div class="admin-heritage-card__info">
            <span class="admin-skeleton-line admin-skeleton-line--title" style="width:${titleWidth}%"></span>
            <span class="admin-skeleton-line admin-skeleton-line--meta"></span>
          </div>
          <div class="admin-heritage-card__foot">
            <span class="admin-skeleton-line admin-skeleton-line--button"></span>
          </div>
        </div>
      </article>`;
    }
    return html;
  }

  function heritageTableSkeletonRows(count = 6) {
    const widths = ["72%", "55%", "62%", "44%", "48%", "4.4rem"];
    return Array.from({ length: count }, () =>
      `<tr class="admin-table-skeleton-row" aria-hidden="true">${widths
        .map(
          (width) =>
            `<td><span class="admin-skeleton-line" style="width:${width}"></span></td>`,
        )
        .join("")}</tr>`,
    ).join("");
  }

  function renderHeritage() {
    const isBuilt = currentCategory === "built";
    const builtShell = $("#heritage-built-shell");
    const otherShell = $("#heritage-other-shell");
    const grid = $("#heritage-built-grid");
    const tableWrap = $("#heritage-table-wrap");
    const tbody = $("#heritage-sites-body");
    const query = (
      $("#heritage-search")?.value ||
      $("#heritage-search-other")?.value ||
      ""
    ).trim();

    if (builtShell) builtShell.hidden = !isBuilt;
    if (otherShell) otherShell.hidden = isBuilt;
    if (tableWrap) tableWrap.hidden = isBuilt;

    if (catalogLoadState !== "ready") {
      const isLoading = catalogLoadState === "loading";
      if (isBuilt) {
        const count = $("#heritage-built-count");
        const grid = $("#heritage-built-grid");
        const pagination = $("#heritage-built-pagination");
        if (count) count.textContent = isLoading ? "—" : "0";
        if (grid) {
          if (isLoading) {
            grid.setAttribute("aria-busy", "true");
            grid.innerHTML = builtHeritageSkeletonCards();
          } else {
            grid.innerHTML = catalogStateNotice();
          }
        }
        if (pagination) pagination.hidden = true;
      } else {
        const count = $("#heritage-other-count");
        if (count) count.textContent = isLoading ? "—" : "0";
        if (tbody) {
          if (isLoading) {
            tbody.setAttribute("aria-busy", "true");
            tbody.innerHTML = heritageTableSkeletonRows();
          } else {
            tbody.innerHTML = `<tr><td colspan="6">${catalogStateNotice()}</td></tr>`;
          }
        }
      }
      return;
    }

    $("#heritage-built-grid")?.removeAttribute("aria-busy");
    $("#heritage-sites-body")?.removeAttribute("aria-busy");

    const pagination = $("#heritage-built-pagination");
    if (pagination) pagination.hidden = false;
    let allSites = getFilteredSites();

    if (!isBuilt) {
      teardownBuiltHeritageGrid();
      const categorySites = MatiAdminStore.getSitesByCategory(currentCategory);
      const filtersWrap = $("#heritage-other-filters");
      const barangaySelect = $("#other-heritage-barangay");
      const isNatural = currentCategory === "natural";
      if (filtersWrap) filtersWrap.hidden = false;
      if (barangaySelect) {
        if (isNatural) {
          populateOtherHeritageBarangayFilter(categorySites);
          barangaySelect.disabled = false;
        } else {
          barangaySelect.innerHTML =
            '<option value="all">All barangays</option>';
          barangaySelect.disabled = true;
        }
      }
      const barangay = isNatural
        ? barangaySelect?.value || "all"
        : "all";
      if (barangay !== "all") {
        allSites = allSites.filter((site) =>
          siteMatchesBarangay(site, barangay),
        );
      }
    } else {
      const allBuilt = MatiAdminStore.getSitesByCategory("built").filter(
        (site) => {
          const q = query.toLowerCase();
          if (!q) return true;
          return site.name.toLowerCase().startsWith(q);
        },
      );
      populateBuiltHeritageBarangayFilter(allBuilt);
      const sites = filterAndSortBuiltSites(allBuilt);
      builtHeritagePage = Math.max(1, builtHeritagePage);
      renderBuiltHeritageCount(
        MatiAdminStore.getSitesByCategory("built").length,
      );
      renderBuiltHeritageGrid(sites);
      return;
    }

    const col3d = $("#heritage-3d-col");
    if (col3d) col3d.hidden = true;
    if (!tbody) return;

    const categoryLabel = MatiAdminStore.categoryLabel(currentCategory);
    const count = $("#heritage-other-count");
    const countLabel = $("#heritage-other-count-label");
    const nameColumn = $("#heritage-name-column");
    const title = $("#heritage-other-title");
    const summary = $("#heritage-other-summary");
    const addButton = $("#btn-add-other-site");
    const isIntangible = currentCategory === "intangible";
    if (count) count.textContent = String(MatiAdminStore.getSitesByCategory(currentCategory).length);
    if (countLabel) {
      countLabel.textContent = isIntangible
        ? "Heritage entries"
        : "Heritage sites";
    }
    if (nameColumn) {
      nameColumn.textContent = isIntangible
        ? "Heritage Name"
        : "Heritage Site Name";
    }
    if (title) title.textContent = categoryLabel;
    if (summary) {
      const mediaLabel =
        isIntangible
          ? "photographs, videos, and audio recordings"
          : "photographs and videos";
      const recordLabel = isIntangible ? "entries" : "sites";
      summary.textContent = `Manage ${categoryLabel.toLowerCase()} ${recordLabel}, ${mediaLabel}.`;
    }
    if (addButton) {
      addButton.dataset.adminAddSiteCategory = currentCategory;
      const addLabel = addButton.querySelector(".admin-built__add-label");
      if (addLabel) {
        addLabel.textContent = "Add";
      } else {
        addButton.textContent = "Add";
      }
    }

    if (!allSites.length) {
      if (query || (isNatural && barangay !== "all")) {
        const resultLabel = isIntangible ? "heritage entries" : "heritage sites";
        const filterLabel = query ? "your search" : "the selected barangay";
        tbody.innerHTML = `
          <tr><td colspan="6" class="admin-built__empty">No ${resultLabel} match ${filterLabel}.</td></tr>`;
        return;
      }

      const emptyLabel = isIntangible ? "heritage entries" : "sites";
      tbody.innerHTML = `
        <tr><td colspan="6" class="admin-built__empty">No ${emptyLabel} in this category yet. <button type="button" class="admin-btn admin-btn--primary" data-admin-add-site-category="${escapeAttr(currentCategory)}">Add ${escapeHtml(categoryLabel)}</button></td></tr>`;
      return;
    }

    tbody.innerHTML = allSites
      .map((site) => {
        const stats = MatiAdminStore.getSiteStats(site.id);
        const location = site.location?.trim() || "—";
        const updated = site.updatedAt
          ? new Date(site.updatedAt).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })
          : "—";
        const hasModel = stats.models > 0;
        return `
        <tr>
          <td><strong>${escapeHtml(site.name)}</strong></td>
          <td>${escapeHtml(location)}</td>
          <td>${mediaChips(stats, false, site)}</td>
          <td class="heritage-3d-cell" hidden><span class="admin-built__status ${hasModel ? "is-uploaded" : "is-missing"}">${hasModel ? "Uploaded" : "Not Uploaded"}</span></td>
          <td>${updated}</td>
          <td>
            <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" data-edit-site="${escapeAttr(site.id)}">Manage</button>
          </td>
        </tr>`;
      })
      .join("");
  }

  function builtCardStage(site) {
    const modelSrc = getSiteModelSource(site);
    const cover = site.cover || "";
    const uploads =
      typeof MatiAdminUploads !== "undefined" ? MatiAdminUploads : null;

    if (modelSrc) {
      const poster =
        cover && !uploads?.isUploadUri(cover) ? escapeAttr(cover) : "";
      const uploadAttr = uploads?.isUploadUri(modelSrc)
        ? `data-model-upload="${escapeAttr(modelSrc)}"`
        : "";
      const srcAttr = !uploads?.isUploadUri(modelSrc)
        ? `data-model-src="${escapeAttr(modelSrc)}"`
        : "";
      const posterAttr = poster ? `data-model-poster="${poster}"` : "";
      const posterHtml = poster
        ? `<img class="admin-heritage-card__cover admin-heritage-card__poster" src="${poster}" alt="" loading="lazy" decoding="async" />`
        : `<div class="admin-heritage-card__placeholder"><span class="admin-heritage-card__placeholder-icon" aria-hidden="true">3D</span><span>Loading preview…</span></div>`;
      const loadingOverlay = `<div class="admin-card-loading-overlay" id="admin-card-loading-overlay-${modelSrc ? escapeAttr(modelSrc).replace(/[^a-zA-Z0-9]/g, "") : "default"}" hidden>
        <div class="admin-card-loading-spinner"></div>
        <div class="admin-card-loading-percentage">0%</div>
      </div>`;
      return `<div class="admin-heritage-card__model-slot" ${srcAttr} ${uploadAttr} ${posterAttr}>${posterHtml}${loadingOverlay}</div>`;
    }

    return `<div class="admin-heritage-card__placeholder">
      <span class="admin-heritage-card__placeholder-icon" aria-hidden="true">3D</span>
      <span>No 3D model yet</span>
    </div>`;
  }

  function heritageCardActionLabel(site) {
    return "Manage";
  }

  function siteFormSubmitLabel(siteId) {
    if (!siteId || MatiAdminStore.isDraftSiteId(siteId)) return "Save site";
    return "Update";
  }

  function syncSiteFormSubmitLabel(siteId) {
    const resolvedId = siteId ?? $("#site-id")?.value?.trim() ?? "";
    const submitBtn = $("#btn-save-site");
    const site = resolvedId ? MatiAdminStore.getSiteById(resolvedId) : null;
    const deleteZone = $("#site-delete-zone");
    if (deleteZone) {
      deleteZone.hidden =
        !site || MatiAdminStore.isDraftSiteId(resolvedId);
    }

    if (submitBtn) {
      const labelEl = submitBtn.querySelector("#btn-save-site-label");
      const saveIcon = submitBtn.querySelector('[data-btn-icon="save"]');
      const addIcon = submitBtn.querySelector('[data-btn-icon="add"]');
      const label = site ? "Save and Update" : "Save";
      if (labelEl) labelEl.textContent = label;
      else submitBtn.textContent = label;
      saveIcon?.classList.remove("is-hidden");
      addIcon?.classList.add("is-hidden");
    }
    syncHeaderSaveButton();
  }

  function updateSiteEditorHeader(siteId) {
    const site = siteId ? MatiAdminStore.getSiteById(siteId) : null;
    const categoryEl = $("#site-editor-category");
    const crumbEl = $("#site-editor-crumb-page");
    const descEl = $("#site-modal-description");
    const category = site?.category || $("#site-category")?.value || currentCategory;
    if (categoryEl) {
      categoryEl.textContent = MatiAdminStore.categoryLabel(category);
      categoryEl.dataset.category = category;
    }
    if (crumbEl) {
      crumbEl.textContent = site ? site.name : "Add Heritage";
    }
    const backBtn = $("#site-editor-back");
    if (backBtn) backBtn.remove();
    if (descEl) {
      descEl.textContent = "";
      descEl.hidden = true;
    }
  }

  let editorTabsBound = false;
  function revertSiteFormToSaved() {
    const siteId = $("#site-id")?.value?.trim();
    const site = siteId ? MatiAdminStore.getSiteById(siteId) : null;
    if (!site) return false;
    const coords = MatiAdminStore.resolveCoords(site);
    $("#site-name").value = site.name;
    $("#site-heritage-type").value =
      site.category === "built"
        ? "Built Heritage"
        : site.category === "natural"
          ? "Natural Heritage"
          : site.category === "intangible"
            ? "Intangible cultural heritage"
            : site.heritageCategory || "";
    $("#site-category-select").value = site.heritageCategory || "";
    $("#site-ownership").value = site.ownership || "";
    $("#site-location").value = site.location || "";
    $("#site-lat").value = coords?.lat ?? "";
    $("#site-lng").value = coords?.lng ?? "";
    $("#site-desc").value = site.description || "";
    syncSiteCategoryUi();
    syncSiteBarangayPreview();
    syncSiteDescriptionHeight();
    renderBuiltSiteModalPreview(site);
    siteFormSnapshot = captureSiteFormSnapshot();
    return true;
  }

  function activateEditorTab(key) {
    const prevTab = $(".admin-editor__tab.is-active")?.dataset.editorTab;
    if (key === "media") closeInlineMediaBrowser();
    $$(".admin-editor__tab").forEach((tab) => {
      const active = tab.dataset.editorTab === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    $$(".admin-editor__panel").forEach((panel) => {
      panel.hidden = panel.dataset.editorPanel !== key;
    });
    if (
      prevTab === "main" &&
      key !== "main" &&
      siteFormIsDirty() &&
      revertSiteFormToSaved()
    ) {
      showToast("Unsaved site changes discarded.");
    }
    syncHeaderSaveButton();
    requestAnimationFrame(() => siteLocationMap?.invalidateSize());
  }

  function initEditorTabs() {
    if (editorTabsBound) return;
    const tabs = $$(".admin-editor__tab");
    if (!tabs.length) return;
    editorTabsBound = true;
    tabs.forEach((tab) =>
      tab.addEventListener("click", () =>
        activateEditorTab(tab.dataset.editorTab),
      ),
    );
  }

  let editorScrollSpyBound = false;
  function initEditorScrollSpy() {
    if (editorScrollSpyBound) return;
    const content = $(".admin-editor__content");
    const links = $$(".admin-editor__nav-link");
    if (!content || !links.length) return;
    editorScrollSpyBound = true;

    const sections = links
      .map((link) => content.querySelector(link.getAttribute("href")))
      .filter(Boolean);
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((link) =>
            link.classList.toggle(
              "is-active",
              link.getAttribute("href") === `#${entry.target.id}`,
            ),
          );
        });
      },
      { root: content, rootMargin: "-8% 0px -75% 0px" },
    );
    sections.forEach((section) => spy.observe(section));
  }

  function renderBuiltHeritageGrid(sites) {
    const grid = $("#heritage-built-grid");
    if (!grid) return;

    const totalPages = Math.max(
      1,
      Math.ceil(sites.length / BUILT_HERITAGE_PAGE_SIZE),
    );
    builtHeritagePage = Math.min(builtHeritagePage, totalPages);
    const start = (builtHeritagePage - 1) * BUILT_HERITAGE_PAGE_SIZE;
    const pageSites = sites.slice(start, start + BUILT_HERITAGE_PAGE_SIZE);
    if (!pageSites.length) {
      const totalBuilt = MatiAdminStore.getSitesByCategory("built").length;
      grid.innerHTML = totalBuilt
        ? '<div class="admin-built__empty">No built heritage records match the current filters.</div>'
        : `
          <div class="admin-catalog-state" role="status">
            <h3>No built heritage records found</h3>
            <p>The built heritage catalog has not been added to the database yet.</p>
            <button type="button" id="btn-import-built-supabase" class="admin-btn admin-btn--primary">
              Import built heritage catalog
            </button>
          </div>`;
    } else {
      grid.innerHTML = `
        <div class="admin-built__table-scroll">
          <table class="admin-built__table">
            <thead>
              <tr>
                <th>Heritage Site Name</th>
                <th>Barangay</th>
                <th>Category</th>
                <th>3D Model Status</th>
                <th>Last Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${pageSites
                .map((site) => {
                  const updated = site.updatedAt
                    ? new Date(site.updatedAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })
                    : "—";
                  const uploaded = builtSiteHas3d(site);
                  return `
                    <tr>
                      <td><strong>${escapeHtml(site.name)}</strong></td>
                      <td>${escapeHtml(site.location || "—")}</td>
                      <td>${escapeHtml(site.heritageCategory || "—")}</td>
                      <td><span class="admin-built__status ${uploaded ? "is-uploaded" : "is-missing"}">${uploaded ? "Uploaded" : "Not Uploaded"}</span></td>
                      <td>${updated}</td>
                      <td>
                        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" data-edit-site="${escapeAttr(site.id)}">Manage</button>
                      </td>
                    </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>`;
    }
    const pagination = $("#heritage-built-pagination");
    if (pagination) {
      const first = sites.length ? start + 1 : 0;
      const last = Math.min(start + BUILT_HERITAGE_PAGE_SIZE, sites.length);
      pagination.innerHTML = `
        <span>Showing ${first}–${last} of ${sites.length}</span>
        <div>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-built-page="${builtHeritagePage - 1}" ${builtHeritagePage <= 1 ? "disabled" : ""}>Previous</button>
          <span>Page ${sites.length ? builtHeritagePage : 0} of ${sites.length ? totalPages : 0}</span>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-built-page="${builtHeritagePage + 1}" ${builtHeritagePage >= totalPages ? "disabled" : ""}>Next</button>
        </div>`;
    }
    return;

    if (builtModelObserver) {
      builtModelObserver.disconnect();
      builtModelObserver = null;
    }
    clearHeritagePreviewUrls();

    if (!sites.length) {
      const totalBuilt = MatiAdminStore.getSitesByCategory("built").length;
      if (!totalBuilt) {
        grid.innerHTML = `
          <div class="admin-heritage-grid__empty">
            <div class="admin-heritage-grid__empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
              </svg>
            </div>
            <h3 class="admin-heritage-grid__empty-title">No built heritage sites yet</h3>
            <p class="admin-heritage-grid__empty-text">Add your first site to start organizing photographs, maps, and 3D models.</p>
            <button type="button" class="admin-btn admin-btn--primary" data-add-built-site>Add Built Heritage</button>
          </div>`;
      } else {
        grid.innerHTML = `
          <div class="admin-heritage-grid__empty">
            <div class="admin-heritage-grid__empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
            </div>
            <h3 class="admin-heritage-grid__empty-title">No sites match your filters</h3>
            <p class="admin-heritage-grid__empty-text">Try clearing the search or choosing a different filter.</p>
          </div>`;
      }
      return;
    }

    grid.innerHTML = sites
      .map((site, index) => {
        const location = site.location
          ? escapeHtml(site.location)
          : "Barangay not set";
        const locationClass = site.location
          ? "admin-heritage-card__meta"
          : "admin-heritage-card__meta admin-heritage-card__meta--muted";
        const viewBtn = builtSiteHas3d(site)
          ? `<button type="button" class="admin-btn admin-btn--ghost admin-btn--sm admin-heritage-card__view-btn" data-view-model="${escapeAttr(site.id)}">VIEW</button>`
          : "";

        return `
      <article
        class="admin-heritage-card"
        data-edit-site="${escapeAttr(site.id)}"
        tabindex="0"
        role="button"
        aria-label="${heritageCardActionLabel(site)} ${escapeAttr(site.name)}"
        style="--card-delay: ${Math.min(index * 45, 360)}ms"
      >
        <div class="admin-heritage-card__stage">
          ${builtCardBadges(site)}
          ${builtCardStage(site)}
          ${viewBtn ? `<div class="admin-heritage-card__stage-actions">${viewBtn}</div>` : ""}
        </div>
        <div class="admin-heritage-card__body">
          <div class="admin-heritage-card__info">
            <h3 class="admin-heritage-card__title">${escapeHtml(site.name)}</h3>
            <p class="${locationClass}">
              <svg class="admin-heritage-card__pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z"/>
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
              </svg>
              ${location}
            </p>
          </div>
          <div class="admin-heritage-card__foot">
            <div class="admin-heritage-card__actions">
              <button type="button" class="admin-btn admin-btn--primary admin-btn--sm admin-heritage-card__btn" data-edit-site="${escapeAttr(site.id)}">${heritageCardActionLabel(site)}</button>
            </div>
          </div>
        </div>
      </article>`;
      })
      .join("");

    hydrateBuiltHeritageCards();
    observeBuiltModelCards();

    if (!grid.dataset.keybound) {
      grid.dataset.keybound = "true";
      grid.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const card = e.target.closest(".admin-heritage-card[data-edit-site]");
        if (!card) return;
        e.preventDefault();
        openSiteModal(card.dataset.editSite);
      });
    }
  }

  function teardownBuiltHeritageGrid() {
    if (builtModelObserver) {
      builtModelObserver.disconnect();
      builtModelObserver = null;
    }
    clearHeritagePreviewUrls();
    const grid = $("#heritage-built-grid");
    if (grid) grid.innerHTML = "";
  }

  function clearHeritagePreviewUrls() {
    heritagePreviewUrls.forEach((url) => URL.revokeObjectURL(url));
    heritagePreviewUrls.clear();
  }

  async function hydrateBuiltHeritageCards() {
    if (typeof MatiAdminUploads === "undefined") return;

    const uploadNodes = $$("#heritage-built-grid img[data-upload-src]");
    await Promise.all(
      uploadNodes.map(async (node) => {
        const uri = node.dataset.uploadSrc;
        if (!uri) return;
        const url = await MatiAdminUploads.createObjectUrl(uri);
        if (!url) return;
        heritagePreviewUrls.add(url);
        node.src = url;
      }),
    );
  }

  function observeBuiltModelCards() {
    if (builtModelObserver) {
      builtModelObserver.disconnect();
      builtModelObserver = null;
    }

    const grid = $("#heritage-built-grid");
    const shell = $("#heritage-built-shell");
    if (!grid || shell?.hidden) return;

    const slots = $$("#heritage-built-grid .admin-heritage-card__model-slot");
    if (!slots.length) return;

    builtModelObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const slot = entry.target;
          if (slot.dataset.modelLoaded === "true") return;
          slot.dataset.modelLoaded = "true";
          loadBuiltModelIntoSlot(slot);
          builtModelObserver?.unobserve(slot);
        });
      },
      { rootMargin: "80px", threshold: 0.15 },
    );

    slots.forEach((slot) => builtModelObserver.observe(slot));
  }

  async function loadBuiltModelIntoSlot(slot) {
    let src = slot.dataset.modelSrc || "";
    if (slot.dataset.modelUpload && typeof MatiAdminUploads !== "undefined") {
      const url = await MatiAdminUploads.createObjectUrl(
        slot.dataset.modelUpload,
      );
      if (url) {
        heritagePreviewUrls.add(url);
        src = url;
      }
    }
    if (!src) return;

    const title =
      slot
        .closest(".admin-heritage-card")
        ?.querySelector(".admin-heritage-card__title")?.textContent ||
      "3D model";

    // Find and show loading overlay
    const loadingOverlay = slot.querySelector(".admin-card-loading-overlay");
    const loadingPercentage = slot.querySelector(
      ".admin-card-loading-percentage",
    );
    if (loadingOverlay) {
      loadingOverlay.removeAttribute("hidden");
    }
    if (loadingPercentage) {
      loadingPercentage.textContent = "0%";
    }

    // Remove poster/placeholder but keep loading overlay
    const poster = slot.querySelector(".admin-heritage-card__poster");
    const placeholder = slot.querySelector(".admin-heritage-card__placeholder");
    if (poster) poster.remove();
    if (placeholder) placeholder.remove();

    const sketchfabSrc = sketchfabEmbedUrl(src);
    if (sketchfabSrc) {
      const frame = document.createElement("iframe");
      frame.className = "admin-heritage-card__sketchfab";
      frame.src = sketchfabSrc;
      frame.title = `${title} Sketchfab 3D model`;
      frame.allow = "autoplay; fullscreen; xr-spatial-tracking";
      frame.allowFullscreen = true;
      frame.loading = "lazy";
      frame.addEventListener(
        "load",
        () => loadingOverlay?.setAttribute("hidden", ""),
        { once: true },
      );
      slot.appendChild(frame);
      return;
    }

    const viewer = document.createElement("model-viewer");
    viewer.className = "admin-heritage-card__model";
    viewer.setAttribute("src", src);
    viewer.setAttribute("alt", title);
    const posterSrc = slot.dataset.modelPoster;
    if (posterSrc) viewer.setAttribute("poster", posterSrc);
    viewer.setAttribute("auto-rotate", "");
    viewer.setAttribute("rotation-per-second", "20deg");
    viewer.setAttribute("camera-orbit", "0deg 78deg 108%");
    viewer.setAttribute("max-camera-orbit", "auto 100deg auto");
    viewer.setAttribute("interaction-prompt", "none");
    viewer.setAttribute("touch-action", "pan-y");
    viewer.setAttribute("loading", "lazy");
    viewer.setAttribute("shadow-intensity", "1");
    viewer.setAttribute("exposure", "0.65");
    viewer.setAttribute("environment-image", "neutral");

    // Track loading progress
    const handleProgress = (event) => {
      if (event.detail && event.detail.totalProgress !== undefined) {
        const progress = Math.round(event.detail.totalProgress * 90);
        if (loadingPercentage) {
          loadingPercentage.textContent = `${progress}%`;
        }
      }
    };

    const handleLoad = () => {
      if (loadingOverlay) {
        loadingOverlay.setAttribute("hidden", "");
      }
      viewer.removeEventListener("progress", handleProgress);
      viewer.removeEventListener("load", handleLoad);
    };

    const handleError = () => {
      if (loadingOverlay) {
        loadingOverlay.setAttribute("hidden", "");
      }
      viewer.removeEventListener("progress", handleProgress);
      viewer.removeEventListener("load", handleLoad);
      viewer.removeEventListener("error", handleError);
    };

    viewer.addEventListener("progress", handleProgress);
    viewer.addEventListener("load", handleLoad, { once: true });
    viewer.addEventListener("error", handleError, { once: true });

    slot.appendChild(viewer);
  }

  let leaderboardLiveStarted = false;
  let catalogLiveStarted = false;
  let visitorLiveStarted = false;
  let leaderboardRenderToken = 0;

  function activeAdminView() {
    return document.querySelector(".admin-nav__btn.is-active")?.dataset?.view;
  }

  function refreshActiveAdminViews() {
    const view = activeAdminView();
    if (view === "dashboard") void renderDashboard();
    if (view === "heritage") renderHeritage();
    if (view === "location" && typeof MatiAdminMap !== "undefined") {
      void MatiAdminMap.refresh?.();
    }
    if (view === "gallery") {
      window.MatiGalleryEmbed?.refresh?.();
    }
    if (view === "leaderboard") void renderLeaderboard({ force: true });
  }

  function ensureCatalogLive() {
    if (catalogLiveStarted) return;
    if (typeof MatiAdminStore.subscribeCatalog !== "function") return;
    catalogLiveStarted = true;
    MatiAdminStore.subscribeCatalog(() => {
      refreshActiveAdminViews();
    });
  }

  function ensureVisitorLive() {
    if (visitorLiveStarted) return;
    if (typeof MatiAdminStore.subscribeVisitorAnalytics !== "function") return;
    visitorLiveStarted = true;
    MatiAdminStore.subscribeVisitorAnalytics(() => {
      const view = activeAdminView();
      if (view === "dashboard") void renderDashboard();
    });
  }

  function ensureLeaderboardLive() {
    if (leaderboardLiveStarted) return;
    if (typeof MatiAdminStore.subscribeLeaderboard !== "function") return;
    leaderboardLiveStarted = true;
    MatiAdminStore.subscribeLeaderboard(() => {
      const view = activeAdminView();
      if (view === "leaderboard") {
        void renderLeaderboard({ force: true });
      }
      if (view === "dashboard") void renderDashboard();
    });
  }

  function renderLeaderboardCard(row, index) {
    const rank = row.rank;
    const isRunnerUp = rank > 3;
    const points = Number(row.points) || 0;
    const sizeClass = isRunnerUp
      ? "admin-lb-card--runner"
      : "admin-lb-card--top";
    const rankHighlight =
      rank === 1
        ? " admin-lb-card--rank-1"
        : rank === 2
          ? " admin-lb-card--rank-2"
          : rank === 3
            ? " admin-lb-card--rank-3"
            : "";
    const crown =
      rank === 1
        ? `<span class="admin-lb-card__crown" aria-hidden="true">👑</span>`
        : "";

    return `
      <article
        class="admin-lb-card admin-lb-card--animate ${sizeClass}${rankHighlight}"
        role="listitem"
        style="animation-delay: ${index * 0.1}s"
      >
        <span class="admin-lb-card__rank">${rank}</span>
        <div class="admin-lb-card__avatar-wrap">
          ${crown}
          <div class="admin-lb-card__avatar-ring">
            <img
              class="admin-lb-card__avatar"
              src="${escapeAttr(row.avatarUrl)}"
              alt=""
              width="64"
              height="64"
              loading="lazy"
              decoding="async"
              onerror="this.src='data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 36 36%22 fill=%22%23ccc%22%3E%3Cpath d=%22M18 18c4.418 0 8-3.582 8-8s-3.582-8-8-8-8 3.582-8 8 3.582 8 8 8zm0 4c-5.33 0-16 2.67-16 8v2h32v-2c0-5.33-10.67-8-16-8z%22/%3E%3C/svg%3E'"
            />
          </div>
        </div>
        <p class="admin-lb-card__name">${escapeHtml(row.username)}</p>
        <div
          class="admin-lb-card__points admin-lb-points-val"
          data-target="${points}"
        >0 <small>Pts</small></div>
      </article>`;
  }

  function animateAdminLeaderboardPoints(root) {
    if (!root) return;

    root.querySelectorAll(".admin-lb-points-val").forEach((el, index) => {
      const end = parseInt(el.dataset.target || "0", 10);
      const start = 0;
      const duration = 1000;

      window.setTimeout(
        () => {
          let startTimestamp = null;
          const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min(
              (timestamp - startTimestamp) / duration,
              1,
            );
            const val = Math.floor(progress * (end - start) + start);
            el.innerHTML = `${val.toLocaleString()} <small>Pts</small>`;
            if (progress < 1) window.requestAnimationFrame(step);
          };
          window.requestAnimationFrame(step);
        },
        500 + index * 100,
      );
    });
  }

  function renderLeaderboardRow(row) {
    const points = Number(row.points) || 0;

    return `
      <tr>
        <td>${row.rank}</td>
        <td>
          <div class="admin-leaderboard-player">
            <img
              class="admin-leaderboard-avatar"
              src="${escapeAttr(row.avatarUrl)}"
              alt=""
              width="36"
              height="36"
              loading="lazy"
              decoding="async"
              onerror="this.src='data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 36 36%22 fill=%22%23ccc%22%3E%3Cpath d=%22M18 18c4.418 0 8-3.582 8-8s-3.582-8-8-8-8 3.582-8 8 3.582 8 8 8zm0 4c-5.33 0-16 2.67-16 8v2h32v-2c0-5.33-10.67-8-16-8z%22/%3E%3C/svg%3E'"
            />
            <span class="admin-table__name admin-table__name--lb">${escapeHtml(row.username)}</span>
          </div>
        </td>
        <td>${points.toLocaleString()}</td>
      </tr>`;
  }

  function paintLeaderboardRows(rows) {
    const list = $("#leaderboard-body");
    const body = $(".admin-leaderboard__body");
    const columns = $(".admin-leaderboard__columns");
    if (!list) return;

    if (!rows.length) {
      if (columns) columns.hidden = true;
      list.innerHTML = `<p class="admin-leaderboard__empty">No leaderboard records yet. Rankings appear when players earn heritage points.</p>`;
      return;
    }

    if (columns) columns.hidden = false;
    list.innerHTML = rows
      .map((row, i) => renderLeaderboardCard(row, i))
      .join("");
    animateAdminLeaderboardPoints(body || list);
  }

  async function renderLeaderboard({ force = false } = {}) {
    const list = $("#leaderboard-body");
    if (!list) return;

    const token = ++leaderboardRenderToken;
    if (!list.children.length) {
      list.innerHTML = `<p class="admin-leaderboard__empty">Loading live rankings…</p>`;
    }

    let rows = [];
    try {
      if (typeof MatiAdminStore.refreshLeaderboard === "function") {
        rows = await MatiAdminStore.refreshLeaderboard({ force });
      } else {
        rows = MatiAdminStore.getLeaderboard();
      }
    } catch (error) {
      console.warn("Admin leaderboard load failed:", error);
      rows = MatiAdminStore.getLeaderboard();
    }

    if (token !== leaderboardRenderToken) return;

    const ranked = (rows || []).map((row, i) => ({
      ...row,
      rank: i + 1,
    }));
    paintLeaderboardRows(ranked);
  }

  const MEDIA_BROWSER_PAGE = 21;
  const MEDIA_BROWSER_TITLES = {
    photo: "Photographs",
    video: "Videos",
    audio: "Audio recordings",
  };
  const MEDIA_BROWSER_ADD = {
    photo: "Add photographs",
    video: "Add videos",
    audio: "Add audio",
  };
  let activeMediaBrowser = null;
  let mediaBrowserYear = "";
  let mediaBrowserSearch = "";
  let mediaBrowserSuggestOpen = false;
  let mediaBrowserSuggestIndex = -1;
  let mediaBrowserVisible = MEDIA_BROWSER_PAGE;

  const {
    UNKNOWN_YEAR,
    compareYearLabels,
    matchesYear: matchesMediaYear,
    yearOf: mediaItemYear,
  } = window.MatiMediaChronology;

  function syncHeaderSaveButton() {
    const btn = $("#btn-save-site");
    if (!btn) return;
    const labelEl = btn.querySelector("#btn-save-site-label");
    const saveIcon = btn.querySelector('[data-btn-icon="save"]');
    const addIcon = btn.querySelector('[data-btn-icon="add"]');
    const setBtn = (label, isAdd) => {
      if (labelEl) labelEl.textContent = label;
      else btn.textContent = label;
      saveIcon?.classList.toggle("is-hidden", isAdd);
      addIcon?.classList.toggle("is-hidden", !isAdd);
    };
    const activeTab = $(".admin-editor__tab.is-active")?.dataset.editorTab;
    const browsingMedia = activeTab === "media" && activeMediaBrowser;
    btn.hidden = activeTab === "media" && !activeMediaBrowser;
    if (activeTab === "media" && !activeMediaBrowser) return;
    if (browsingMedia) {
      btn.type = "button";
      btn.removeAttribute("form");
      delete btn.dataset.addMediaType;
      setBtn(MEDIA_BROWSER_ADD[activeMediaBrowser] || "Add media", true);
      btn.dataset.addMediaType = activeMediaBrowser;
      return;
    }
    btn.type = "submit";
    btn.setAttribute("form", "site-form");
    delete btn.dataset.addMediaType;
    const siteId = $("#site-id")?.value?.trim();
    const site = siteId ? MatiAdminStore.getSiteById(siteId) : null;
    setBtn(site ? "Save and Update" : "Save", false);
  }

  function mediaBrowserItems(siteId, type) {
    const items = MatiAdminStore.getSiteMedia(siteId).filter((item) =>
      type === "video"
        ? item.type === "video" || item.type === "link"
        : item.type === type,
    );
    if (
      type === "photo" &&
      typeof MatiMediaChronology !== "undefined"
    ) {
      return MatiMediaChronology.sort(items);
    }
    return items;
  }

  function openInlineMediaBrowser(type) {
    const siteId = $("#site-id")?.value?.trim();
    if (!siteId || !MatiAdminStore.getSiteById(siteId)) return;
    activeMediaBrowser = type;
    mediaBrowserYear = "";
    mediaBrowserSearch = "";
    mediaBrowserSuggestOpen = false;
    mediaBrowserSuggestIndex = -1;
    mediaBrowserVisible = MEDIA_BROWSER_PAGE;
    renderSiteMediaList(siteId);
  }

  function closeInlineMediaBrowser() {
    if (!activeMediaBrowser) return;
    activeMediaBrowser = null;
    mediaBrowserYear = "";
    mediaBrowserSearch = "";
    mediaBrowserSuggestOpen = false;
    mediaBrowserSuggestIndex = -1;
    const siteId = $("#site-id")?.value?.trim();
    if (siteId) renderSiteMediaList(siteId);
    syncHeaderSaveButton();
  }

  function videoSourceLabel(src) {
    const value = String(src || "").toLowerCase();
    if (value.includes("youtube.com") || value.includes("youtu.be"))
      return "YouTube";
    if (value.includes("facebook.com") || value.includes("fb.watch"))
      return "Facebook";
    if (/^https?:\/\//i.test(String(src || "").trim())) return "External";
    return "Uploaded";
  }

  function renderVideoListRow(m, viewerIndex) {
    const title =
      m.title || formatMediaSrc(m.src) || TYPE_LABELS[m.type] || "Video";
    const meta = [m.author || m.credit, m.year || m.date]
      .filter(Boolean)
      .join(" · ");
    const sourceLabel = videoSourceLabel(m.src);
    const thumbSrc =
      m.type === "video" && m.src ? adminMediaUrl(m.src) : "";
    const thumb = thumbSrc
      ? `<video class="admin-video-list__thumb-media" src="${escapeAttr(thumbSrc)}" preload="metadata" muted playsinline aria-hidden="true"></video>`
      : `<span class="admin-video-list__thumb-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>`;
    const editBtn =
      `<button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-edit-media="${escapeAttr(m.id)}">Edit</button>`;
    const removeBtn = `
      <button
        type="button"
        class="admin-btn admin-btn--danger admin-btn--sm"
        data-delete-media="${escapeAttr(m.id)}"
        aria-label="Remove video ${escapeAttr(title)}"
      >Remove</button>`;
    const viewerAttrs =
      viewerIndex == null
        ? ""
        : `data-admin-viewer-index="${viewerIndex}"`;
    return `
      <li class="admin-video-list__item">
        <button type="button" class="admin-video-list__thumb admin-media-list__view-title" ${viewerAttrs} aria-label="Preview ${escapeAttr(title)}">
          ${thumb}
          <span class="admin-video-list__play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>
        </button>
        <div class="admin-video-list__body">
          <button type="button" class="admin-video-list__title admin-media-list__view-title" ${viewerAttrs}>${escapeHtml(title)}</button>
          <p class="admin-video-list__meta">
            ${meta ? `<span>${escapeHtml(meta)}</span>` : ""}
            <span class="admin-video-list__source">${escapeHtml(sourceLabel)}</span>
          </p>
          ${m.caption ? `<p class="admin-video-list__caption">${escapeHtml(m.caption)}</p>` : ""}
        </div>
        <div class="admin-media-list__menu">
          <button type="button" class="admin-media-list__menu-trigger" aria-label="More actions for ${escapeAttr(title)}" aria-expanded="false" aria-haspopup="true">
            <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="16" cy="10" r="1.5"/></svg>
          </button>
          <div class="admin-media-list__menu-panel" hidden>${editBtn}${removeBtn}</div>
        </div>
      </li>`;
  }

  function highlightSearchMatch(text, query) {
    const value = String(text || "");
    const q = String(query || "").toLowerCase();
    const idx = q ? value.toLowerCase().indexOf(q) : -1;
    if (idx < 0) return escapeHtml(value);
    return (
      escapeHtml(value.slice(0, idx)) +
      "<mark>" +
      escapeHtml(value.slice(idx, idx + q.length)) +
      "</mark>" +
      escapeHtml(value.slice(idx + q.length))
    );
  }

  function mediaSearchSuggestions(all, query, limit = 5) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    const results = [];
    for (const item of all) {
      const title = String(
        item.title || formatMediaSrc(item.src) || "",
      ).trim();
      if (title && title.toLowerCase().includes(q)) {
        results.push(title);
        if (results.length >= limit) break;
      }
    }
    return results;
  }

  function renderAudioListRow(m, viewerIndex) {
    const title =
      m.title || formatMediaSrc(m.src) || TYPE_LABELS[m.type] || "Audio";
    const meta = [m.author || m.credit, m.year || m.date]
      .filter(Boolean)
      .join(" · ");
    const src = m.src ? adminMediaUrl(m.src) : "";
    const editBtn =
      `<button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-edit-media="${escapeAttr(m.id)}">Edit</button>`;
    const removeBtn = `
      <button
        type="button"
        class="admin-btn admin-btn--danger admin-btn--sm"
        data-delete-media="${escapeAttr(m.id)}"
        aria-label="Remove audio recording ${escapeAttr(title)}"
      >Remove</button>`;
    const viewerAttrs =
      viewerIndex == null
        ? ""
        : `data-admin-viewer-index="${viewerIndex}"`;
    return `
      <li class="admin-video-list__item admin-video-list__item--audio">
        <div class="admin-audio-list__player" data-audio-player>
          <button type="button" class="admin-audio-list__play" data-audio-play aria-label="Play ${escapeAttr(title)}">
            <svg class="admin-audio-list__icon-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
            <svg class="admin-audio-list__icon-pause is-hidden" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>
          </button>
          <div class="admin-audio-list__wave" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span>
          </div>
          <div class="admin-audio-list__side">
            <div class="admin-audio-list__progress" data-audio-progress-bar>
              <div class="admin-audio-list__progress-fill" data-audio-progress></div>
            </div>
            <span class="admin-audio-list__time" data-audio-time>0:00</span>
          </div>
          <audio src="${escapeAttr(src)}" preload="metadata" data-audio-el${viewerIndex != null ? ` data-audio-viewer="${viewerIndex}"` : ""}></audio>
        </div>
        <div class="admin-video-list__body">
          <button type="button" class="admin-video-list__title admin-media-list__view-title" ${viewerAttrs}>${escapeHtml(title)}</button>
          <p class="admin-video-list__meta">
            ${meta ? `<span>${escapeHtml(meta)}</span>` : ""}
            <span class="admin-video-list__source">Audio</span>
          </p>
          ${m.caption ? `<p class="admin-video-list__caption">${escapeHtml(m.caption)}</p>` : ""}
        </div>
        <div class="admin-media-list__menu">
          <button type="button" class="admin-media-list__menu-trigger" aria-label="More actions for ${escapeAttr(title)}" aria-expanded="false" aria-haspopup="true">
            <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="16" cy="10" r="1.5"/></svg>
          </button>
          <div class="admin-media-list__menu-panel" hidden>${editBtn}${removeBtn}</div>
        </div>
      </li>`;
  }

  function renderInlineMediaBrowser(siteId, list) {
    const type = activeMediaBrowser;
    const all = mediaBrowserItems(siteId, type);
    const years = [
      ...new Set(all.map((item) => mediaItemYear(item) || UNKNOWN_YEAR)),
    ].sort(compareYearLabels);
    if (mediaBrowserYear && !years.includes(mediaBrowserYear)) {
      mediaBrowserYear = "";
    }
    const query = mediaBrowserSearch.trim().toLowerCase();
    const filtered = all.filter((item) => {
      if (mediaBrowserYear && !matchesMediaYear(item, mediaBrowserYear))
        return false;
      if (
        query &&
        !String(item.title || "")
          .toLowerCase()
          .includes(query)
      )
        return false;
      return true;
    });
    const viewable =
      type === "video"
        ? filtered
        : filtered.filter((item) => item.type !== "link");
    libraryViewerItems[type] = viewable;
    const visible = filtered.slice(0, mediaBrowserVisible);
    const title = MEDIA_BROWSER_TITLES[type] || "Media";
    const isVideo = type === "video";
    const isAudio = type === "audio";
    const isListMedia = isVideo || isAudio;
    const hasTitleSearch = isListMedia || type === "photo";
    const searchLabel = isVideo
      ? "videos"
      : isAudio
        ? "audio recordings"
        : "photographs";
    const rows = visible
      .map((item) => {
        const pos = viewable.indexOf(item);
        const viewerIndex = pos >= 0 ? `${type}:${pos}` : null;
        return isVideo
          ? renderVideoListRow(item, viewerIndex)
          : isAudio
            ? renderAudioListRow(item, viewerIndex)
            : renderMediaListItem(item, { viewerIndex });
      })
      .join("");
    const yearOptions = years
      .map((year) => {
        const label = year === UNKNOWN_YEAR ? "Year Unknown" : year;
        return `<option value="${escapeAttr(year)}"${year === mediaBrowserYear ? " selected" : ""}>${escapeHtml(label)}</option>`;
      })
      .join("");
    const listClass = isListMedia
      ? `admin-video-list${isAudio ? " admin-video-list--audio" : ""}`
      : `admin-media-list admin-media-list--gallery admin-media-list--gallery-${
          type === "audio" ? "audio" : type === "video" ? "video" : "photo"
        }`;
    const showSuggest = hasTitleSearch && mediaBrowserSuggestOpen && query;
    const suggestItems = showSuggest
      ? mediaSearchSuggestions(all, query)
      : [];
    list.innerHTML = `
      <div class="admin-media-inline">
        <div class="admin-media-inline__head">
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" data-media-browser-back>
            <span aria-hidden="true">←</span> Back to Media Library
          </button>
          <div class="admin-media-inline__head-actions">
            ${
              hasTitleSearch
                ? `<div class="admin-search">
                    <input id="media-browser-search" class="admin-input admin-input--sm" type="search" placeholder="Search ${searchLabel} by title…" value="${escapeAttr(mediaBrowserSearch)}" aria-label="Search ${searchLabel} by title" autocomplete="off" role="combobox" aria-expanded="${showSuggest ? "true" : "false"}" />
                    ${
                      showSuggest
                        ? `<div class="admin-search__dropdown" role="listbox">
                            ${
                              suggestItems.length
                                ? suggestItems
                                    .map(
                                      (title, i) =>
                                        `<button type="button" class="admin-search__suggestion${i === mediaBrowserSuggestIndex ? " is-active" : ""}" role="option" data-suggestion-title="${escapeAttr(title)}">${highlightSearchMatch(title, query)}</button>`,
                                    )
                                    .join("")
                                : `<p class="admin-search__empty">No matching ${searchLabel} found</p>`
                            }
                          </div>`
                        : ""
                    }
                  </div>`
                : ""
            }
            <select id="media-browser-year" class="admin-select admin-select--sm" aria-label="Filter by year">
              <option value=""${mediaBrowserYear ? "" : " selected"}>All years</option>
              ${yearOptions}
            </select>
          </div>
        </div>
        <p class="admin-media-inline__meta">${filtered.length} of ${all.length} ${all.length === 1 ? "item" : "items"} · ${escapeHtml(title)}</p>
        ${
          filtered.length
            ? `<ul class="${listClass}">${rows}</ul>`
            : `<div class="admin-media-library__empty"><p>No ${escapeHtml(title.toLowerCase())} found.</p></div>`
        }
        ${
          filtered.length > mediaBrowserVisible
            ? `<div class="admin-media-inline__more"><button type="button" class="admin-btn admin-btn--ghost" data-media-show-more>Show more (${filtered.length - mediaBrowserVisible} remaining)</button></div>`
            : ""
        }
      </div>`;
    $("#media-browser-year")?.addEventListener("change", (e) => {
      mediaBrowserYear = e.target.value;
      mediaBrowserVisible = MEDIA_BROWSER_PAGE;
      renderInlineMediaBrowser(siteId, list);
    });
    const refocusSearch = () => {
      const searchInput = $("#media-browser-search");
      if (searchInput) {
        searchInput.focus();
        const end = searchInput.value.length;
        searchInput.setSelectionRange(end, end);
      }
    };

    $("#media-browser-search")?.addEventListener("input", (e) => {
      mediaBrowserSearch = e.target.value;
      mediaBrowserVisible = MEDIA_BROWSER_PAGE;
      mediaBrowserSuggestIndex = -1;
      mediaBrowserSuggestOpen = Boolean(mediaBrowserSearch.trim());
      renderInlineMediaBrowser(siteId, list);
      refocusSearch();
    });

    $("#media-browser-search")?.addEventListener("focus", () => {
      if (mediaBrowserSearch.trim() && !mediaBrowserSuggestOpen) {
        mediaBrowserSuggestOpen = true;
        renderInlineMediaBrowser(siteId, list);
        refocusSearch();
      }
    });

    $("#media-browser-search")?.addEventListener("keydown", (e) => {
      const dropdown = list.querySelector(".admin-search__dropdown");
      if (!dropdown) return;
      const items = [...dropdown.querySelectorAll(".admin-search__suggestion")];
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!items.length) return;
        const dir = e.key === "ArrowDown" ? 1 : -1;
        mediaBrowserSuggestIndex =
          mediaBrowserSuggestIndex < 0
            ? dir === 1
              ? 0
              : items.length - 1
            : (mediaBrowserSuggestIndex + dir + items.length) %
              items.length;
        items.forEach((el, i) =>
          el.classList.toggle("is-active", i === mediaBrowserSuggestIndex),
        );
        items[mediaBrowserSuggestIndex]?.scrollIntoView({
          block: "nearest",
        });
      } else if (e.key === "Enter") {
        if (mediaBrowserSuggestIndex >= 0 && items[mediaBrowserSuggestIndex]) {
          e.preventDefault();
          mediaBrowserSearch =
            items[mediaBrowserSuggestIndex].dataset.suggestionTitle || "";
          mediaBrowserSuggestOpen = false;
          mediaBrowserSuggestIndex = -1;
          renderInlineMediaBrowser(siteId, list);
          refocusSearch();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        mediaBrowserSuggestOpen = false;
        mediaBrowserSuggestIndex = -1;
        renderInlineMediaBrowser(siteId, list);
        refocusSearch();
      }
    });

    list.querySelectorAll(".admin-search__suggestion").forEach((btn) => {
      btn.addEventListener("click", () => {
        mediaBrowserSearch = btn.dataset.suggestionTitle || "";
        mediaBrowserSuggestOpen = false;
        mediaBrowserSuggestIndex = -1;
        renderInlineMediaBrowser(siteId, list);
        refocusSearch();
      });
    });

    if (isAudio) {
      const fmtTime = (s) =>
        Number.isFinite(s)
          ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`
          : "0:00";
      list.querySelectorAll("[data-audio-player]").forEach((player) => {
        const audio = player.querySelector("[data-audio-el]");
        const playBtn = player.querySelector("[data-audio-play]");
        const fill = player.querySelector("[data-audio-progress]");
        const timeEl = player.querySelector("[data-audio-time]");
        const bar = player.querySelector("[data-audio-progress-bar]");
        if (!audio || !playBtn) return;
        const iconPlay = playBtn.querySelector(".admin-audio-list__icon-play");
        const iconPause = playBtn.querySelector(
          ".admin-audio-list__icon-pause",
        );
        const setPlaying = (playing) => {
          playBtn.classList.toggle("is-playing", playing);
          iconPlay?.classList.toggle("is-hidden", playing);
          iconPause?.classList.toggle("is-hidden", !playing);
        };
        audio.addEventListener("loadedmetadata", () => {
          if (timeEl) timeEl.textContent = `0:00 / ${fmtTime(audio.duration)}`;
        });
        audio.addEventListener("timeupdate", () => {
          if (fill && audio.duration) {
            fill.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
          }
          if (timeEl) {
            timeEl.textContent = `${fmtTime(audio.currentTime)} / ${fmtTime(audio.duration)}`;
          }
        });
        audio.addEventListener("ended", () => {
          setPlaying(false);
          if (fill) fill.style.width = "0%";
          if (timeEl) timeEl.textContent = `0:00 / ${fmtTime(audio.duration)}`;
        });
        playBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (audio.paused) {
            list
              .querySelectorAll("[data-audio-el]")
              .forEach((other) => {
                if (other !== audio && !other.paused) other.pause();
              });
            audio.play().catch(() => {});
            setPlaying(true);
          } else {
            audio.pause();
            setPlaying(false);
          }
        });
        bar?.addEventListener("click", (e) => {
          if (!audio.duration) return;
          const rect = bar.getBoundingClientRect();
          const ratio = Math.min(
            1,
            Math.max(0, (e.clientX - rect.left) / rect.width),
          );
          audio.currentTime = ratio * audio.duration;
        });
      });
    }
    syncHeaderSaveButton();
  }

  function renderSiteMediaList(siteId) {
    const list = $("#site-media-list");
    if (!list) return;

    syncSiteMediaControls();

    const category = $("#site-category")?.value || "built";

    if (!siteId) {
      // For new sites, show drag and drop cards for built heritage
      if (category === "built") {
        const tempSite = {
          id: null,
          category: "built",
          cover: null,
          modelSrc: null,
        };
        renderBuiltSiteMediaList(tempSite, [], list);
      } else if (category === "natural") {
        renderNaturalSiteMediaList({ category }, [], list);
      } else if (category === "intangible") {
        renderIntangibleSiteMediaList([], list);
      } else {
        list.innerHTML = `<p class="admin-empty" style="padding:1rem 0">Save the site to add media files.</p>`;
      }
      return;
    }

    const site = MatiAdminStore.getSiteById(siteId);
    const media = MatiAdminStore.getSiteMedia(siteId);

    if (activeMediaBrowser && site) {
      renderInlineMediaBrowser(siteId, list);
      return;
    }

    if (site?.category === "built") {
      renderBuiltSiteMediaList(site, media, list);
      return;
    }

    if (site?.category === "natural") {
      renderNaturalSiteMediaList(site, media, list);
      return;
    }

    if (site?.category === "intangible") {
      renderIntangibleSiteMediaList(media, list);
      return;
    }

    const items = [...media];

    if (!items.length) {
      list.innerHTML = `<p class="admin-empty" style="padding:1rem 0">No multimedia files yet.</p>`;
      return;
    }

    list.innerHTML = `<ul class="admin-media-list">${items
      .map((m) => renderMediaListItem(m))
      .join("")}</ul>`;
  }

  function renderSiteMediaBrowser() {
    const modal = $("#site-media-browser-modal");
    const content = $("#site-media-browser-content");
    if (!modal || !content || modal.hidden) return;

    const type = modal.dataset.mediaType;
    const siteId = $("#site-id")?.value?.trim();
    const site = siteId ? MatiAdminStore.getSiteById(siteId) : null;
    if (!site || !type) {
      content.innerHTML = `<p class="admin-empty">Save the site before managing its media.</p>`;
      return;
    }

    const typeTitles = {
      photo: "Photographs",
      video: "Videos",
      audio: "Audio recordings",
    };
    const items = MatiAdminStore.getSiteMedia(siteId).filter(
      (item) => item.type === type || (type === "video" && item.type === "link"),
    );
    siteMediaViewerItems = items;
    const title = typeTitles[type] || "Media";
    $("#site-media-browser-title").textContent = title;
    $("#site-media-browser-description").textContent =
      `${items.length} ${items.length === 1 ? "item" : "items"} · Preview and manage ${title.toLowerCase()}.`;
    const addMediaLabel = $("#btn-add-site-media-label");
    const addMediaText = `Add ${type === "photo" ? "photographs" : type === "video" ? "video" : "audio"}`;
    if (addMediaLabel) addMediaLabel.textContent = addMediaText;
    else $("#btn-add-site-media").textContent = addMediaText;
    $("#btn-add-site-media").dataset.addMediaType = type;

    const renderRow = (item, index) => renderMediaListItem(item, { viewerIndex: index });
    let listHtml = "";
    if (items.length) {
      if (type === "video") {
        const uploaded = items
          .map((item, index) => ({ item, index }))
          .filter((entry) => entry.item.type === "video");
        const external = items
          .map((item, index) => ({ item, index }))
          .filter((entry) => entry.item.type === "link");
        const subgroup = (label, rows) =>
          rows.length
            ? `<div class="admin-media-subgroup">
                <h5 class="admin-media-subgroup__title">${escapeHtml(label)} <span class="admin-media-subgroup__count">${rows.length}</span></h5>
                <ul class="admin-media-list admin-media-list--gallery admin-media-list--gallery-video">${rows
                  .map((entry) => renderRow(entry.item, entry.index))
                  .join("")}</ul>
              </div>`
            : "";
        listHtml = subgroup("Uploaded videos", uploaded) + subgroup("External videos", external);
      } else {
        listHtml = `<ul class="admin-media-list admin-media-list--gallery admin-media-list--gallery-${escapeAttr(type)}">${items.map((item, index) => renderRow(item, index)).join("")}</ul>`;
      }
    }

    content.innerHTML = listHtml
      ? listHtml
      : `<div class="admin-media-browser__empty"><span class="admin-media-folder__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></span><strong>No ${escapeHtml(title.toLowerCase())} yet</strong><span>Add files to start building this collection.</span></div>`;
  }

  function renderAdminMediaViewer() {
    const viewer = $("#admin-media-viewer");
    const stage = $("#admin-media-viewer-stage");
    const title = $("#admin-media-viewer-title");
    const meta = $("#admin-media-viewer-meta");
    const item = siteMediaViewerItems[siteMediaViewerIndex];
    if (!viewer || !stage || !item) return;

    viewer.classList.toggle("is-photo", item.type === "photo");
    viewer.classList.toggle("is-video", item.type === "video" || item.type === "link");
    const src = adminMediaUrl(item.src);
    if (item.type === "photo") {
      stage.innerHTML = instagramEmbedOnly(src)
        ? instagramIframeHtml(src, "admin-media-viewer__instagram")
        : facebookEmbedOnly(src)
          ? facebookIframeHtml(src, "admin-media-viewer__instagram")
          : `<img src="${escapeAttr(instagramPhotoSrc(src))}" alt="${escapeAttr(item.title || "Photograph")}" ${mediaImgAttrs}${instagramImgExtras(src)} />`;
    } else if (item.type === "video") {
      stage.innerHTML = `<video src="${escapeAttr(src)}" controls playsinline preload="metadata"></video>`;
    } else if (item.type === "audio") {
      stage.innerHTML = `<div class="admin-media-viewer__audio"><span aria-hidden="true">♫</span><audio src="${escapeAttr(src)}" controls preload="metadata"></audio></div>`;
    } else if (item.type === "link") {
      const youtubeId = youtubeVideoId(item.src);
      const youtubeEmbed = YOUTUBE_EMBED_BLOCKED_IDS.has(youtubeId)
        ? ""
        : youtubeEmbedUrl(item.src);
      const facebookSource = facebookVideoSourceUrl(item.src);
      stage.innerHTML = YOUTUBE_EMBED_BLOCKED_IDS.has(youtubeId)
        ? youtubeDirectLinkHtml(item.src, item.title)
        : facebookSource
          ? facebookDirectLinkHtml(item.src, item.title)
          : youtubeEmbed
            ? `<div class="admin-media-viewer__embed-wrap">${adminMediaViewerLoadingHtml()}<iframe src="${escapeAttr(youtubeEmbed)}" title="${escapeAttr(item.title || "External video")}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>`
            : `<div class="admin-media-viewer__link"><p>This video can't be embedded here.</p><a class="admin-btn admin-btn--primary" href="${escapeAttr(src)}" target="_blank" rel="noopener noreferrer">Open Original Video</a></div>`;
      const iframe = stage.querySelector(".admin-media-viewer__embed-wrap > iframe");
      const embedWrap = iframe?.parentElement;
      if (iframe && embedWrap) {
        const markLoaded = () => {
          window.setTimeout(() => {
            if (iframe.isConnected) embedWrap.classList.add("is-loaded");
          }, 400);
        };
        iframe.addEventListener("load", markLoaded, { once: true });
        iframe.addEventListener(
          "error",
          () => embedWrap.classList.add("is-loaded"),
          { once: true },
        );
      }
    } else {
      return;
    }

    if (title) title.textContent = item.title || TYPE_LABELS[item.type] || "Media";
    if (meta) {
      meta.textContent = `${siteMediaViewerIndex + 1} of ${siteMediaViewerItems.length}`;
    }
    viewer.querySelectorAll("[data-admin-media-viewer-nav]").forEach((button) => {
      button.disabled = siteMediaViewerItems.length < 2;
    });
  }

  function openAdminMediaViewer(index, opener) {
    if (!siteMediaViewerItems[index]) return;
    siteMediaViewerIndex = index;
    const viewer = $("#admin-media-viewer");
    if (!viewer) return;
    siteMediaViewerOpener = opener?.isConnected ? opener : null;
    viewer.hidden = false;
    renderAdminMediaViewer();
    viewer.querySelector("[data-close-admin-media-viewer]")?.focus();
  }

  function closeAdminMediaViewer() {
    const viewer = $("#admin-media-viewer");
    if (!viewer || viewer.hidden) return;
    viewer.hidden = true;
    $("#admin-media-viewer-stage")?.replaceChildren();
    if (siteMediaViewerOpener?.isConnected) {
      siteMediaViewerOpener.focus();
    } else {
      $("#site-media-browser-modal .admin-modal__close")?.focus();
    }
    siteMediaViewerOpener = null;
  }

  function navigateAdminMediaViewer(direction) {
    if (siteMediaViewerItems.length < 2) return;
    siteMediaViewerIndex =
      (siteMediaViewerIndex + direction + siteMediaViewerItems.length) %
      siteMediaViewerItems.length;
    renderAdminMediaViewer();
  }

  async function openSiteMediaBrowser(type) {
    const site = await ensureSiteDraft();
    if (!site) return;

    const modal = $("#site-media-browser-modal");
    if (!modal) return;
    modal.dataset.mediaType = type;
    openModal("#site-media-browser-modal");
    $("#site-modal")?.classList.add("admin-modal--under");
    renderSiteMediaBrowser();
    requestAnimationFrame(() => $("#site-media-browser-modal .admin-modal__close")?.focus());
  }

  function renderBuiltSiteModalPreview(site) {
    const panel = $("#site-built-preview");
    if (!panel) return;

    panel.remove();
  }

  async function viewBuiltSiteOnMap(siteId) {
    const siteModal = $("#site-modal");
    if (siteModal && !siteModal.hidden) {
      await requestCloseSiteModal();
      if (!siteModal.hidden) return;
    }
    const site = MatiAdminStore.getSiteById(siteId);
    if (!site || !MatiAdminStore.resolveCoords(site)) {
      showToast("This site does not have map coordinates yet.");
      return;
    }

    console.log("viewBuiltSiteOnMap: Starting navigation to site", {
      siteId,
      siteName: site.name,
    });

    // Update URL with query parameter for navigation persistence
    const url = new URL(window.location);
    url.searchParams.set("focusSite", siteId);
    window.history.pushState({}, "", url);

    setView("location");
    if (typeof MatiAdminMap !== "undefined") {
      MatiAdminMap.setCategoryFilter("built");
      void MatiAdminMap.refresh().then(() => {
        // Add longer delay to ensure map and markers are fully loaded
        setTimeout(() => {
          console.log(
            "viewBuiltSiteOnMap: Attempting to focus on site after delay",
            { siteId },
          );
          const success = MatiAdminMap.focusSite(siteId);
          if (!success) {
            console.warn("Could not focus on site:", siteId);
            showToast("Could not locate site on map. Please try again.");
          }
        }, 1200);
      });
    } else {
      console.error("MatiAdminMap is not available");
    }
  }

  function openSiteModal(siteId) {
    editingSiteId = siteId || null;
    siteFormSnapshot = null;
    activeMediaBrowser = null;
    mediaBrowserYear = "";
    mediaBrowserVisible = MEDIA_BROWSER_PAGE;
    const isNew = !siteId;
    const retryButton = $("#btn-retry-site");
    if (retryButton) retryButton.hidden = true;

    if (isNew) {
      $("#site-id").value = "";
      $("#site-name").value = "";
      syncSiteCategoryValue(currentCategory);
      $("#site-heritage-type").value =
        currentCategory === "intangible"
          ? "Intangible cultural heritage"
          : currentCategory === "natural"
            ? "Natural Heritage"
            : currentCategory === "built"
              ? "Built Heritage"
              : "";
      $("#site-ownership").value = "";
      $("#site-location").value = "";
      $("#site-category-select").value = "";
      $("#site-lat").value = "";
      $("#site-lng").value = "";
      $("#site-desc").value = "";
      renderSiteMediaList(null);
      renderBuiltSiteModalPreview(null);
    } else {
      const site = MatiAdminStore.getSiteById(siteId);
      if (!site) return;
      const coords = MatiAdminStore.resolveCoords(site);
      $("#site-id").value = site.id;
      $("#site-name").value = site.name;
      syncSiteCategoryValue(site.category);
      $("#site-heritage-type").value =
        site.category === "built"
          ? "Built Heritage"
          : site.category === "natural"
            ? "Natural Heritage"
            : site.category === "intangible"
              ? "Intangible cultural heritage"
              : site.heritageCategory || "";
      $("#site-category-select").value = site.heritageCategory || "";
      $("#site-ownership").value = site.ownership || "";
      $("#site-location").value = site.location || "";
      $("#site-lat").value = coords?.lat ?? "";
      $("#site-lng").value = coords?.lng ?? "";
      $("#site-desc").value = site.description || "";
      renderSiteMediaList(site.id);
      renderBuiltSiteModalPreview(site);
    }

    openModal("#site-modal");
    const modal = $("#site-modal");
    if (modal) {
      modal.classList.remove("admin-modal--aside");
    }
    syncSiteCategoryUi();
    syncSiteBarangayPreview();
    syncHeaderSaveButton();
    syncSiteFormSubmitLabel(siteId);
    updateSiteEditorHeader(siteId || null);
    initEditorTabs();
    activateEditorTab("main");
    requestAnimationFrame(() => {
      syncSiteDescriptionHeight();
    });
    siteFormSnapshot = captureSiteFormSnapshot();
  }

  function openMediaModal(mediaId, siteId, presetType) {
    const isNew = !mediaId;
    mediaModalPresetType = presetType || null;
    const titles = {
      photo: isNew ? "Add photographs" : "Edit photograph",
      map: isNew ? "Add site map" : "Edit site map",
      model3d: isNew ? "Add 3D model" : "Edit 3D model",
      video: isNew ? "Add video" : "Edit video",
      audio: isNew ? "Add audio recording" : "Edit audio recording",
      link: isNew ? "Add video link" : "Edit video link",
    };
    const siteForTitle = siteId || editingSiteId;
    const site = siteForTitle ? MatiAdminStore.getSiteById(siteForTitle) : null;
    const builtSite = site?.category === "built" || isBuiltHeritageForm();
    let modalType = presetType || "photo";

    $("#media-site-id").value = siteId || editingSiteId || "";
    const fileInput = $("#media-file");
    if (fileInput) fileInput.value = "";
    const modelUrlInput = $("#media-model-url");
    if (modelUrlInput) modelUrlInput.value = "";
    modelFileValidationId += 1;
    modelFileIsValid = false;
    modelFileValidationInProgress = false;
    modelSubmitInProgress = false;
    modelReplaceConfirmationInProgress = false;
    modelUploadInProgress = false;
    const previewWrap = $("#media-file-preview-wrap");
    const previewImg = $("#media-file-preview");
    if (previewWrap) previewWrap.hidden = true;
    if (previewImg) previewImg.removeAttribute("src");

    if (isNew) {
      $("#media-id").value = "";
      $("#media-type").value = presetType || "photo";
      modalType = presetType || "photo";
      $("#media-title").value = "";
      $("#media-src").value = "";
      $("#media-caption").value = "";
      $("#media-author").value = "";
      $("#media-date").value = "";
      $("#media-source").value = "";
      const photoSourceModeInput = $("#media-photo-source-mode");
      if (photoSourceModeInput) photoSourceModeInput.value = "upload";
      const sizeInput = $("#media-file-size");
      if (sizeInput) sizeInput.value = "";
    } else {
      const item = MatiAdminStore.getAllMedia().find((m) => m.id === mediaId);
      if (!item) return;
      $("#media-id").value = item.id;
      $("#media-site-id").value = item.siteId;
      $("#media-type").value = item.type;
      modalType = item.type;
      mediaModalPresetType = item.type;
      $("#media-title").value = item.title;
      $("#media-src").value = item.src;
      $("#media-caption").value = item.caption || "";
    }

    $("#media-modal-title").textContent = isNew
      ? presetType === "model3d" && getSiteModelSource(site)
        ? "Manage 3D Model"
        : builtSite && presetType
          ? titles[presetType] || "Add multimedia files"
          : presetType
            ? titles[presetType] || "Add multimedia files"
            : "Add multimedia files"
      : titles[modalType] || "Edit multimedia";

    openModal("#media-modal");
    const siteModal = $("#site-modal");
    const mediaModal = $("#media-modal");
    if (mediaModal) {
      mediaModal.classList.add("admin-modal--stacked");
    }
    if (siteModal && !siteModal.hidden) {
      siteModal.classList.add("admin-modal--under");
    }
    const mediaBrowserModal = $("#site-media-browser-modal");
    if (mediaBrowserModal && !mediaBrowserModal.hidden) {
      mediaBrowserModal.classList.add("admin-modal--under");
    }
    updateMediaFormUi();
    mediaFormSnapshot = captureMediaFormSnapshot();

    requestAnimationFrame(() => {
      if (presetType === "model3d") {
        $("#btn-choose-model-file")?.focus();
      } else if (builtSite && isNew) {
        $("#media-file")?.focus();
      } else {
        $("#media-type")?.focus();
      }
    });
  }

  function createDraftSiteId() {
    return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  async function ensureSiteDraft() {
    let siteId = $("#site-id")?.value?.trim();
    const existing = siteId ? MatiAdminStore.getSiteById(siteId) : null;
    if (existing) return existing;

    const site = await persistSiteFromForm({
      draft: true,
      siteId: siteId || createDraftSiteId(),
    });
    if (!site) return null;

    editingSiteId = site.id;
    $("#site-id").value = site.id;
    renderSiteMediaList(site.id);
    return site;
  }

  async function handleOpenAddMedia(presetType) {
    const site = await ensureSiteDraft();
    if (!site) return;

    openMediaModal(null, site.id, presetType);
  }

  async function persistSiteFromForm(options = {}) {
    const {
      requireName = false,
      draft = false,
      siteId: forcedSiteId,
    } = options;
    const existingId = $("#site-id").value.trim();
    const name = $("#site-name").value.trim();
    if (requireName && !name) return null;

    const category = $("#site-category").value;
    const existing = existingId ? MatiAdminStore.getSiteById(existingId) : null;
    const siteId =
      forcedSiteId ||
      existingId ||
      (name ? MatiAdminStore.slugId(name) : createDraftSiteId());
    const displayName = name || existing?.name || "Untitled site";
    const classificationValue = $("#site-category-select")?.value.trim() || "";
    const latValue =
      category === "intangible" ? "" : $("#site-lat").value;
    const lngValue =
      category === "intangible" ? "" : $("#site-lng").value;

    if (!draft && !name && MatiAdminStore.isDraftSiteId(siteId)) {
      return null;
    }

    const fixedHeritageType =
      category === "natural"
        ? "Natural Heritage"
        : category === "intangible"
          ? "Intangible cultural heritage"
          : category === "built"
            ? "Built Heritage"
            : $("#site-heritage-type").value.trim();

    return MatiAdminStore.saveSite({
      id: siteId,
      name: displayName,
      category,
      categoryLabel: MatiAdminStore.categoryLabel(category),
      heritageCategory:
        classificationValue || existing?.heritageCategory || fixedHeritageType,
      ownership: $("#site-ownership").value.trim(),
      location:
        $("#site-location").value ||
        ($("#site-barangay").value.trim()
          ? `Barangay ${$("#site-barangay").value.trim()}`
          : ""),
      lat: latValue,
      lng: lngValue,
      cover: existing?.cover || "",
      modelSrc: categoryShows3d(category) ? existing?.modelSrc || "" : "",
      description: $("#site-desc").value,
    });
  }

  function refreshSiteViews(siteId) {
    renderSiteMediaList(siteId);
    renderSiteMediaBrowser();
    renderHeritage();
    void renderDashboard();
    renderLocation();
    window.MatiGalleryEmbed?.refresh?.();

    // Force map data refresh to include newly added sites
    if (typeof getHeritageMapDisplaySites === "function") {
      try {
        const latestSites = getHeritageMapDisplaySites();
        if (latestSites && latestSites.length > 0) {
          window.HERITAGE_SITES = latestSites;
        }
      } catch (error) {
        console.warn("Failed to update heritage sites:", error);
      }
    }
  }

  async function saveSiteForm(e) {
    e.preventDefault();
    const name = $("#site-name").value.trim();
    const category = $("#site-category")?.value || currentCategory;
    const requiredFields = [
      ["#site-name", "heritage name"],
      ["#site-heritage-type", "heritage type"],
      ["#site-category-select", "site category"],
      ["#site-ownership", "ownership"],
      ["#site-barangay", "barangay"],
      ...(category === "intangible"
        ? []
        : [
            ["#site-lat", "latitude"],
            ["#site-lng", "longitude"],
          ]),
      ["#site-province", "province"],
      ["#site-region", "region"],
      ["#site-desc", "description"],
    ];
    const missingField = requiredFields.find(
      ([selector]) => !$(selector)?.value?.trim(),
    );
    if (missingField) {
      showToast(`Enter the ${missingField[1]} before saving.`);
      const panel = $(missingField[0])?.closest("[data-editor-panel]");
      if (panel?.dataset.editorPanel) {
        activateEditorTab(panel.dataset.editorPanel);
      }
      requestAnimationFrame(() => $(missingField[0])?.focus());
      return;
    }

    if (
      (category === "built" || category === "natural") &&
      !isWithinMatiCity($("#site-lat").value, $("#site-lng").value)
    ) {
      showToast("Heritage sites must be located within Mati City.");
      $("#site-lat")?.focus();
      return;
    }

    const startTime = Date.now();
    const isNewSite =
      !$("#site-id")?.value?.trim() ||
      MatiAdminStore.isDraftSiteId($("#site-id").value.trim());

    // Show update modal
    const itemLabel = category === "intangible" ? "heritage" : "site";
    const progressTitle = `${isNewSite ? "Adding" : "Updating"} ${itemLabel}…`;
    showUpdateModal(progressTitle);

    try {
      let siteId = $("#site-id").value.trim();
      const wasDraft = MatiAdminStore.isDraftSiteId(siteId);
      const nextId = MatiAdminStore.slugId(name);

      if (wasDraft && siteId !== nextId) {
        siteId = nextId;
        $("#site-id").value = nextId;
      }

      const site = await persistSiteFromForm({ requireName: true, siteId });
      if (!site) throw new Error("Could not save site.");

      if (!syncOk(site)) {
        hideUpdateModal();
        const retryButton = $("#btn-retry-site");
        if (retryButton) retryButton.hidden = false;
        showToast(syncFailedMessage(site, "Could not save site to Supabase."));
        return site;
      }

      const retryButton = $("#btn-retry-site");
      if (retryButton) retryButton.hidden = true;
      editingSiteId = site.id;
      $("#site-id").value = site.id;
      if (currentView === "heritage") {
        setView("heritage", { category: site.category });
      }
      refreshSiteViews(site.id);
      syncSiteFormSubmitLabel(site.id);

      // Calculate elapsed time and ensure minimum 1.5s display
      const elapsed = Date.now() - startTime;
      const minDisplayTime = 1500;
      const remainingDelay = Math.max(0, minDisplayTime - elapsed);

      // Wait for minimum display time then show success and close modal
      setTimeout(() => {
        showUpdateModal("SUCCESS");

        // Show success toast based on action
        const successMessage =
          category === "intangible"
            ? isNewSite
              ? "Heritage added successfully."
              : "Heritage updated successfully."
            : isNewSite
              ? "Heritage site added successfully."
              : "Heritage site updated successfully.";
        showToast(successMessage);

        // Keep the editor open on the current tab; just refresh the
        // dirty-state baseline so unsaved-change tracking stays correct.
        setTimeout(() => {
          hideUpdateModal();
          siteFormSnapshot = captureSiteFormSnapshot();
          syncSiteFormSubmitLabel(site.id);
        }, 1000);
      }, remainingDelay);

      return site;
    } catch (error) {
      hideUpdateModal();
      const retryButton = $("#btn-retry-site");
      if (retryButton) retryButton.hidden = false;
      showToast(error?.message || "Could not save site.");
    }
  }

  function showUpdateModal(message) {
    let modal = $("#updateModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "updateModal";
      modal.className = "admin-modal admin-save-modal";
      modal.innerHTML = `
        <div class="admin-save-modal__backdrop"></div>
        <div class="admin-save-modal__content">
          <div id="updateModalIcon" class="admin-save-modal__icon" aria-hidden="true"></div>
          <div id="updateModalMessage" class="admin-save-modal__message"></div>
          <div id="updateModalSubtext" class="admin-save-modal__subtext"></div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const messageEl = $("#updateModalMessage");
    const iconEl = $("#updateModalIcon");
    const subtextEl = $("#updateModalSubtext");

    if (messageEl) {
      messageEl.textContent =
        message === "SUCCESS" ? "Saved successfully" : message;
    }

    if (iconEl && subtextEl) {
      if (message === "SUCCESS") {
        iconEl.textContent = "";
        iconEl.classList.remove("is-loading");
        iconEl.classList.add("is-success");
        subtextEl.textContent = "Changes saved successfully";
      } else {
        iconEl.textContent = "";
        iconEl.classList.remove("is-success");
        iconEl.classList.add("is-loading");
        subtextEl.textContent = "Please wait...";
      }
    }

    modal.hidden = false;
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function hideUpdateModal() {
    const modal = $("#updateModal");
    if (modal) {
      modal.hidden = true;
      modal.classList.remove("active");
      document.body.style.overflow = "";
      document.body.style.overflowY = "auto";
    }
  }

  function showRemoveConfirmation(siteName) {
    return new Promise((resolve) => {
      let modal = $("#removeConfirmationModal");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "removeConfirmationModal";
        modal.className = "admin-modal admin-remove-modal";
        modal.innerHTML = `
          <div
            class="admin-remove-modal__content"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="remove-site-title"
            aria-describedby="remove-site-message remove-site-note"
          >
            <div class="admin-remove-modal__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
            </div>
            <div class="admin-remove-modal__copy">
              <h3 class="admin-remove-modal__title" id="remove-site-title">
                Remove this heritage site?
              </h3>
              <p class="admin-remove-modal__message" id="remove-site-message">
                Remove <strong id="removeSiteName"></strong> from the heritage collection?
              </p>
              <p class="admin-remove-modal__note" id="remove-site-note">
                This action cannot be undone.
              </p>
            </div>
            <div class="admin-remove-modal__actions">
              <button type="button" id="btn-keep-site" class="admin-btn admin-btn--ghost">
                Keep site
              </button>
              <button type="button" id="btn-confirm-remove" class="admin-btn admin-btn--danger">
                <svg
                  class="admin-btn__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="m19 6-1 14H6L5 6" />
                  <path d="M10 11v5M14 11v5" />
                </svg>
                Remove site
              </button>
            </div>
          </div>
        `;
        document.body.appendChild(modal);
      }

      const siteNameEl = $("#removeSiteName");
      if (siteNameEl) {
        siteNameEl.textContent = siteName;
      }

      modal.hidden = false;
      modal.classList.add("active");
      document.body.style.overflow = "hidden";

      const keepBtn = $("#btn-keep-site");
      const removeBtn = $("#btn-confirm-remove");
      const previouslyFocused = document.activeElement;

      const cleanup = () => {
        modal.hidden = true;
        modal.classList.remove("active");
        document.body.style.overflow = "";
        document.body.style.overflowY = "auto";
        keepBtn.removeEventListener("click", onKeep);
        removeBtn.removeEventListener("click", onRemove);
        document.removeEventListener("keydown", onKeyDown);
      };

      const onKeep = (e) => {
        e?.stopPropagation();
        cleanup();
        resolve(false);
        if (previouslyFocused instanceof HTMLElement) {
          previouslyFocused.focus();
        }
      };

      const onRemove = (e) => {
        e?.stopPropagation();
        cleanup();
        resolve(true);
      };

      const onKeyDown = (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onKeep(e);
        } else if (
          e.key === "Tab" &&
          e.shiftKey &&
          document.activeElement === keepBtn
        ) {
          e.preventDefault();
          removeBtn.focus();
        } else if (
          e.key === "Tab" &&
          !e.shiftKey &&
          document.activeElement === removeBtn
        ) {
          e.preventDefault();
          keepBtn.focus();
        }
      };

      keepBtn.addEventListener("click", onKeep);
      removeBtn.addEventListener("click", onRemove);
      document.addEventListener("keydown", onKeyDown);
      keepBtn.focus();
    });
  }

  async function removeSiteFromGallery(siteId) {
    const site = MatiAdminStore.getSiteById(siteId);
    if (!site) return false;

    const confirmed = await showRemoveConfirmation(site.name);
    if (!confirmed) return false;

    try {
      const result = await runSiteRemovalStatus(site.name, () =>
        MatiAdminStore.deleteSite(siteId),
      );
      if (!result?.ok) {
        showToast("Could not remove the heritage record from Supabase.");
        return false;
      }
      renderHeritage();
      void renderDashboard();
      renderLocation();
      window.MatiGalleryEmbed?.refresh?.();
      return true;
    } catch (error) {
      showToast(error?.message || "Could not remove the heritage record.");
      return false;
    }
  }

  async function runSiteRemovalStatus(siteName, task) {
    let modal = $("#site-removal-status-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "site-removal-status-modal";
      modal.className = "admin-modal admin-site-removal-modal";
      modal.innerHTML = `
        <div class="admin-site-removal-modal__dialog" role="status" aria-live="polite">
          <div class="admin-site-removal-modal__icon" data-removal-icon aria-hidden="true"></div>
          <h3 class="admin-site-removal-modal__title" data-removal-title>Removing heritage</h3>
          <p class="admin-site-removal-modal__name" data-removal-name></p>
          <p class="admin-site-removal-modal__detail" data-removal-detail>Removing from Supabase...</p>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const icon = modal.querySelector("[data-removal-icon]");
    const title = modal.querySelector("[data-removal-title]");
    const name = modal.querySelector("[data-removal-name]");
    const detail = modal.querySelector("[data-removal-detail]");
    icon.className = "admin-site-removal-modal__icon is-loading";
    title.textContent = "Removing heritage";
    name.textContent = siteName;
    detail.textContent = "Removing from Supabase...";
    modal.hidden = false;
    modal.classList.add("active");
    document.body.style.overflow = "hidden";

    try {
      const result = await task();
      if (!result?.ok) return result;
      icon.className = "admin-site-removal-modal__icon is-success";
      title.textContent = "Removal complete";
      detail.textContent = "The heritage record was removed successfully.";
      await new Promise((resolve) => setTimeout(resolve, 700));
      return result;
    } finally {
      modal.hidden = true;
      modal.classList.remove("active");
      document.body.style.overflow = "";
      document.body.style.overflowY = "auto";
    }
  }

  async function uploadSiteModelFile({
    siteId,
    site,
    file,
    signal,
    setProgress,
  }) {
    const fileMeta = {
      fileName: file.name,
      totalBytes: file.size,
      startedAt: Date.now(),
    };

    setProgress(0, "Preparing file...", {
      ...fileMeta,
      loadedBytes: 0,
    });

    const modelSrc = await MatiAdminUploads.put(`${siteId}/model`, file, {
      type: "model3d",
      siteId,
      onProgress: (pct, loadedBytes) => {
        const actualLoaded =
          Number.isFinite(loadedBytes)
            ? loadedBytes
            : Math.round((pct / 100) * file.size);
        const uploadComplete = pct >= 100;
        setProgress(
          pct,
          uploadComplete ? "Finalizing upload..." : "Uploading model...",
          {
            fileName: fileMeta.fileName,
            totalBytes: fileMeta.totalBytes,
            startedAt: fileMeta.startedAt,
            loadedBytes: actualLoaded,
          },
        );
      },
      signal,
    });

    setProgress(100, "Finalizing upload...", {
      fileName: fileMeta.fileName,
      totalBytes: fileMeta.totalBytes,
      startedAt: fileMeta.startedAt,
      loadedBytes: file.size,
    });
    return modelSrc;
  }

  function isValidMediaDate(value) {
    const raw = String(value || "").trim();
    if (/^\d{4}$/.test(raw)) return true;
    if (/^\d{4}s$/i.test(raw)) return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
    const parsed = new Date(`${raw}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === raw
    );
  }

  function normalizeMediaDateInput(value) {
    const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
    if (digits.length <= 4) return digits;
    if (digits.length <= 6) {
      return `${digits.slice(0, 4)}-${digits.slice(4)}`;
    }
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
  }

  function audioLyricsToText(lyrics) {
    const sections = lyrics?.sections;
    if (!Array.isArray(sections) || !sections.length) return "";
    return sections
      .map((section) => {
        const label = String(section?.label || "").trim();
        const lines = (section?.lines || [])
          .map((line) => String(line || "").trim())
          .filter(Boolean);
        return `${label ? `${label}:\n` : ""}${lines.join("\n")}`.trim();
      })
      .filter(Boolean)
      .join("\n\n");
  }

  function parseAudioLyricsText(text) {
    const raw = String(text || "").trim();
    if (!raw) return null;
    const sections = [];
    raw.split(/\n{2,}/).forEach((block) => {
      const lines = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      if (!lines.length) return;
      let label = "";
      if (lines.length > 1 && /:$/.test(lines[0]) && lines[0].length <= 40) {
        label = lines[0].slice(0, -1).trim();
        lines.shift();
      }
      if (!lines.length) return;
      sections.push({ label, lines });
    });
    return sections.length ? { sections } : null;
  }

  async function saveMediaForm(e) {
    e.preventDefault();
    if (mediaSaveInProgress) return;
    mediaSaveInProgress = true;
    const saveButton = $("#btn-save-media");
    if (saveButton) {
      saveButton.disabled = true;
      saveButton.setAttribute("aria-busy", "true");
      saveButton.textContent = "Saving…";
    }
    try {
      await saveMediaFormOnce();
    } finally {
      mediaSaveInProgress = false;
      if (saveButton) saveButton.removeAttribute("aria-busy");
      if ($("#media-modal") && !$("#media-modal").hidden) {
        updateMediaFormUi();
      }
    }
  }

  async function saveMediaFormOnce() {
    let siteId =
      $("#media-site-id").value ||
      editingSiteId ||
      $("#site-id")?.value?.trim();

    if (!siteId) {
      const saved = await ensureSiteDraft();
      if (!saved) {
        showToast("Could not prepare this site for upload.");
        return;
      }
      siteId = saved.id;
      $("#media-site-id").value = saved.id;
    }

    const site = MatiAdminStore.getSiteById(siteId);
    if (!site) {
      showToast("Could not find this site. Save the site and try again.");
      return;
    }

    const isNew = !$("#media-id").value.trim();
    const type = $("#media-type").value;
    if (
      type === "model3d" &&
      (modelUploadInProgress ||
        modelFileValidationInProgress ||
        modelSubmitInProgress ||
        modelReplaceConfirmationInProgress)
    ) {
      return;
    }
    const allowedTypes = categoryMediaTypes(site.category);

    if (!allowedTypes.includes(type)) {
      const labels = {
        photo: "photographs",
        map: "site maps",
        model3d: "3D models",
        video: "videos",
        audio: "audio",
        link: "links",
      };
      showToast(
        `${site.categoryLabel || MatiAdminStore.categoryLabel(site.category)} only supports ${allowedTypes.map((t) => labels[t] || t).join(", ")}.`,
      );
      return;
    }

    const mediaDateValue = $("#media-date")?.value.trim() || "";
    if (
      ["photo", "video", "audio", "link"].includes(type) &&
      mediaDateValue &&
      !isValidMediaDate(mediaDateValue)
    ) {
      showToast(
        `${type === "photo" ? "Date Taken" : "Date Taken / Published"} must be a year (2022) or full date (2022-12-07).`,
      );
      return;
    }
    if (type === "photo") {
      if (!$("#media-title")?.value.trim()) {
        showToast("Photograph title is required.");
        return;
      }
      if (!$("#media-author")?.value.trim()) {
        showToast("Photographer / Publisher is required.");
        return;
      }
      if (!mediaDateValue) {
        showToast("Date Taken is required.");
        return;
      }
    }

    const fileInput = $("#media-file");
    const files = fileInput?.files ? [...fileInput.files] : [];
    const modelUrl =
      type === "model3d" ? $("#media-model-url")?.value.trim() || "" : "";

    if (isNew && type === "photo" && !files.length) {
      if ($("#media-photo-source-mode")?.value !== "link") {
        showToast(
          "Choose photograph file(s) to upload, or select Use an external image URL.",
        );
        return;
      }
      const photoLink = $("#media-source")?.value.trim() || "";
      if (!/^https?:\/\//i.test(photoLink)) {
        showToast("Enter a valid http(s) direct image URL.");
        return;
      }
      const title = $("#media-title").value.trim();
      if (!title) {
        showToast("Photograph title is required.");
        return;
      }
      const saved = await MatiAdminStore.saveMedia({
        siteId,
        type: "photo",
        title,
        src: photoLink,
        caption: $("#media-caption").value,
        author: $("#media-author")?.value || "",
        year: $("#media-date")?.value || "",
        sourceUrl: photoLink,
      });
      closeMediaModal();
      refreshSiteViews(siteId);
      if ($("#site-modal") && !$("#site-modal").hidden) {
        syncSiteFormSubmitLabel(siteId);
      }
      showToast(
        syncOk(saved)
          ? "Photograph saved successfully."
          : syncFailedMessage(saved, "External photograph saved locally only."),
      );
      return;
    }

    if (type === "model3d" && modelUrl) {
      if (!/^https?:\/\//i.test(modelUrl)) {
        showToast("Enter a valid http(s) model link.");
        return;
      }
      if (
        !sketchfabEmbedUrl(modelUrl) &&
        !/\.glb(?:$|[?#])/i.test(modelUrl)
      ) {
        showToast(
          "Use a direct .glb link or full Sketchfab model URL. For an unsupported skfb.ly short link, open it and copy the full sketchfab.com model URL.",
        );
        return;
      }
      const previousModelSrc = getSiteModelSource(site);
      if (previousModelSrc && previousModelSrc !== modelUrl) {
        modelReplaceConfirmationInProgress = true;
        updateMediaFormUi();
        let confirmed = false;
        try {
          confirmed = await confirmAction({
            title: "Replace 3D model?",
            message: `Replace the current 3D model for ${site.name} with the linked model?`,
            confirmLabel: "Replace model",
          });
        } catch (error) {
          console.error("Could not confirm 3D model replacement:", error);
          showToast("Could not confirm the model replacement.");
          return;
        } finally {
          modelReplaceConfirmationInProgress = false;
          updateMediaFormUi();
        }
        if (!confirmed) return;
      }
      const savedSite = await MatiAdminStore.saveSite({
        ...site,
        modelSrc: modelUrl,
      });
      if (previousModelSrc && previousModelSrc !== modelUrl) {
        try {
          await removeStoredModelObject(siteId, previousModelSrc);
        } catch (error) {
          console.error("Could not remove replaced 3D model file:", error);
        }
      }
      closeMediaModal();
      refreshSiteViews(siteId);
      if ($("#site-modal") && !$("#site-modal").hidden) {
        syncSiteFormSubmitLabel(siteId);
      }
      showToast(
        syncOk(savedSite)
          ? "3D model link saved successfully."
          : syncFailedMessage(savedSite, "3D model link saved locally only."),
      );
      return;
    }

    if (
      isNew &&
      (type === "photo" ||
        type === "map" ||
        type === "model3d" ||
        type === "video" ||
        type === "audio")
    ) {
      if (!files.length) {
        showToast(
          type === "photo"
            ? "Choose a file or paste an image link in Source."
            : type === "video"
              ? "Choose a video file to upload, or select External video link to add a URL."
            : "Choose a file to upload.",
        );
        return;
      }
      if (type === "model3d") {
        modelSubmitInProgress = true;
        updateMediaFormUi();
        let valid = false;
        let validationFailed = false;
        try {
          valid = modelFileIsValid && (await isValidGlbFile(files[0]));
        } catch (error) {
          validationFailed = true;
          console.error("Could not validate 3D model file:", error);
        }
        if (!valid) {
          modelSubmitInProgress = false;
          modelFileIsValid = false;
          updateMediaFormUi();
          showToast(
            validationFailed
              ? "Could not validate the selected GLB file."
              : "Choose a valid GLB 2.0 model file.",
          );
          return;
        }
      }
      if (type === "model3d" && getSiteModelSource(site)) {
        modelReplaceConfirmationInProgress = true;
        updateMediaFormUi();
        let confirmed = false;
        try {
          confirmed = await confirmAction({
            title: "Replace 3D model?",
            message: `Replace the current 3D model for ${site.name} with the selected file?`,
            confirmLabel: "Replace model",
          });
        } catch (error) {
          console.error("Could not confirm 3D model replacement:", error);
          modelSubmitInProgress = false;
          showToast("Could not confirm the model replacement.");
          return;
        } finally {
          modelReplaceConfirmationInProgress = false;
          updateMediaFormUi();
        }
        if (!confirmed) {
          modelSubmitInProgress = false;
          updateMediaFormUi();
          return;
        }
      }

      try {
        if (typeof MatiAdminUploads === "undefined") {
          modelSubmitInProgress = false;
          updateMediaFormUi();
          showToast("Uploads are not available.");
          return;
        }

        const typeTitle =
          type === "model3d"
            ? "Uploading 3D model"
            : files.length > 1 && ["photo", "video", "audio"].includes(type)
            ? `Uploading ${
                type === "photo"
                  ? "photographs"
                  : type === "video"
                    ? "videos"
                    : "audio recordings"
              }…`
              : `Uploading ${TYPE_LABELS[type] || "file"}…`;

        if (type === "model3d") {
          modelSubmitInProgress = false;
          modelUploadInProgress = true;
          updateMediaFormUi();
        }
        activeUploadController = new AbortController();

        await withUploadProgress(
          async ({ setProgress, hideProgress }) => {
            if (type === "map") {
              const fileMeta = {
                fileName: files[0].name,
                totalBytes: files[0].size,
                startedAt: Date.now(),
              };
              setUploadProgress(5, `Uploading map: ${files[0].name}`, fileMeta);
              const cover = await MatiAdminUploads.put(
                `${siteId}/map`,
                files[0],
                {
                  type: "map",
                  siteId,
                  onProgress: (pct, loadedBytes) => {
                    const actualLoaded =
                      loadedBytes || Math.round((pct / 100) * files[0].size);
                    setUploadProgress(
                      Math.round(pct * 0.85),
                      `Uploading map: ${files[0].name}`,
                      {
                        fileName: fileMeta.fileName,
                        totalBytes: fileMeta.totalBytes,
                        startedAt: fileMeta.startedAt,
                        loadedBytes: actualLoaded,
                      },
                    );
                  },
                  signal: activeUploadController.signal,
                },
              );
              if (activeUploadController.signal.aborted) return;
              setUploadProgress(90, "Saving map to database…", {
                fileName: fileMeta.fileName,
                totalBytes: fileMeta.totalBytes,
                startedAt: fileMeta.startedAt,
                loadedBytes: files[0].size,
              });
              const savedSite = await MatiAdminStore.saveSite({
                ...site,
                cover,
              });
              if (!syncOk(savedSite)) {
                showToast(
                  syncFailedMessage(savedSite, "Map uploaded locally only."),
                );
              } else {
                showToast("Site map uploaded successfully.");
              }
            } else if (type === "model3d") {
              const previousModelSrc = getSiteModelSource(site);
              const fileMeta = {
                fileName: files[0].name,
                totalBytes: files[0].size,
                startedAt: Date.now(),
              };

              const modelSrc = await uploadSiteModelFile({
                siteId,
                site,
                file: files[0],
                signal: activeUploadController.signal,
                setProgress,
              });

              if (activeUploadController.signal.aborted) return;
              setUploadProgress(100, "Finalizing upload...", {
                fileName: fileMeta.fileName,
                totalBytes: fileMeta.totalBytes,
                startedAt: fileMeta.startedAt,
                loadedBytes: files[0].size,
              });
              const savedSite = await MatiAdminStore.saveSite({
                ...site,
                modelSrc,
              });
              if (!syncOk(savedSite)) {
                showToast(
                  syncFailedMessage(
                    savedSite,
                    "3D model uploaded locally only.",
                  ),
                );
              } else {
                let cleanupFailed = false;
                if (previousModelSrc && previousModelSrc !== modelSrc) {
                  try {
                    await removeStoredModelObject(siteId, previousModelSrc);
                  } catch (error) {
                    cleanupFailed = true;
                    console.error(
                      "Could not remove replaced 3D model file:",
                      error,
                    );
                  }
                }
                showToast(
                  cleanupFailed
                    ? "3D model replaced, but the previous file could not be deleted."
                    : "3D model uploaded successfully.",
                );
              }
            } else if (
              type === "photo" ||
              type === "video" ||
              type === "audio"
            ) {
              const mediaFiles = files.filter((file) =>
                mediaFileMatchesType(type, file),
              );
              if (!mediaFiles.length || mediaFiles.length !== files.length) {
                throw new Error(
                  `Choose valid ${type === "photo" ? "image" : type} files to upload.`,
                );
              }

              const singular = TYPE_LABELS[type] || "File";
              const plural =
                type === "photo"
                  ? "Photographs"
                  : type === "video"
                    ? "Videos"
                    : "Audio recordings";
              const folder =
                type === "photo"
                  ? "photos"
                  : type === "video"
                    ? "videos"
                    : "audio";
              const uploadedIds = [];
              const totalBytes = mediaFiles.reduce(
                (sum, file) => sum + file.size,
                0,
              );
              let uploadedBytes = 0;
              let lastSaved = null;

              for (const [i, file] of mediaFiles.entries()) {
                const fileMeta = {
                  fileName:
                    mediaFiles.length > 1
                      ? `${file.name} (${i + 1}/${mediaFiles.length})`
                      : file.name,
                  totalBytes,
                  startedAt: Date.now(),
                };
                const key = `${siteId}/${folder}/${MatiAdminStore.slugId(file.name)}-${Date.now()}-${i}`;
                const src = await MatiAdminUploads.put(key, file, {
                  type,
                  siteId,
                  onProgress: (pct, loadedBytes) => {
                    const currentFileLoaded =
                      loadedBytes ?? Math.round((pct / 100) * file.size);
                    setUploadProgress(
                      totalBytes
                        ? ((uploadedBytes + currentFileLoaded) / totalBytes) *
                            100
                        : 100,
                      `Uploading ${singular.toLowerCase()} ${i + 1} of ${mediaFiles.length}…`,
                      {
                        fileName: fileMeta.fileName,
                        totalBytes,
                        startedAt: fileMeta.startedAt,
                        loadedBytes: uploadedBytes + currentFileLoaded,
                      },
                    );
                  },
                  signal: activeUploadController.signal,
                });

                if (activeUploadController.signal.aborted) return;
                setUploadProgress(
                  totalBytes
                    ? ((uploadedBytes + file.size) / totalBytes) * 100
                    : 100,
                  `Saving ${singular.toLowerCase()} ${i + 1} of ${mediaFiles.length}…`,
                  {
                    fileName: fileMeta.fileName,
                    totalBytes,
                    startedAt: fileMeta.startedAt,
                    loadedBytes: uploadedBytes + file.size,
                  },
                );
                const perFileTitle =
                  type === "photo"
                    ? (
                        mediaFileTitleOverrides.get(
                          `${file.name}|${file.size}|${file.lastModified}`,
                        ) || ""
                      ).trim()
                    : "";
                const sharedTitle = $("#media-title")?.value.trim() || "";
                const saved = await MatiAdminStore.saveMedia({
                  siteId,
                  type,
                  title:
                    type === "photo"
                      ? perFileTitle || sharedTitle || mediaTitleFromFile(file)
                      : type === "video" && mediaFiles.length === 1
                        ? sharedTitle || mediaTitleFromFile(file)
                        : perFileTitle || mediaTitleFromFile(file),
                  src,
                  caption: $("#media-caption")?.value || "",
                  author: $("#media-author")?.value || "",
                  year: $("#media-date")?.value || "",
                  sourceUrl: $("#media-source")?.value || "",
                  fileSize: file.size,
                  lyrics:
                    type === "audio"
                      ? parseAudioLyricsText($("#media-lyrics")?.value)
                      : undefined,
                });
                if (!saved) {
                  throw new Error(`Could not save ${singular.toLowerCase()}.`);
                }
                uploadedBytes += file.size;
                lastSaved = saved;
                uploadedIds.push(saved.id);
              }

              if (uploadedIds.length > 1) {
                const ordered = MatiAdminStore.getOrderedSiteMedia(
                  siteId,
                  type,
                ).map((item) => item.id);
                const rest = ordered.filter((id) => !uploadedIds.includes(id));
                MatiAdminStore.reorderSiteMedia(siteId, type, [
                  ...uploadedIds,
                  ...rest,
                ]);
              }
              if (lastSaved && !syncOk(lastSaved)) {
                showToast(
                  syncFailedMessage(
                    lastSaved,
                    `${plural} saved locally only.`,
                  ),
                );
              } else {
                showToast(
                  `${plural} uploaded successfully.`,
                );
              }
            }
          },
          {
            title: typeTitle,
            detail: "Starting upload…",
            doneDetail: "Upload complete.",
            onCancel: (controller) => {
              controller?.abort();
              hideUploadProgress();
              showToast("Upload cancelled.");
            },
          },
        );
      } catch (error) {
        const message = error?.message || "";
        if (/row-level security|RLS|policy/i.test(message)) {
          showToast(
            "Upload blocked by Supabase. Run the deployment heritage writes SQL first.",
          );
        } else {
          showToast(message || "Could not upload file.");
        }
        return;
      } finally {
        if (type === "model3d") {
          modelSubmitInProgress = false;
          modelUploadInProgress = false;
          updateMediaFormUi();
        }
      }

      closeMediaModal();
      refreshSiteViews(siteId);
      if ($("#site-modal") && !$("#site-modal").hidden) {
        syncSiteFormSubmitLabel(siteId);
      }
      return;
    }

    if (!isNew && type === "photo") {
      const mediaId = $("#media-id").value.trim();
      const item = MatiAdminStore.getAllMedia().find((m) => m.id === mediaId);
      if (!item) {
        showToast("Could not find this photograph.");
        return;
      }
      const title = $("#media-title").value.trim();
      if (!title) {
        showToast("Title is required.");
        return;
      }

      // A replacement file may be selected to swap a linked photo for an
      // uploaded image (or replace an existing upload).
      const replaceFiles = getSelectedMediaFiles().filter((file) =>
        mediaFileMatchesType("photo", file),
      );
      if (getSelectedMediaFiles().length && !replaceFiles.length) {
        showToast("Choose a valid image file to replace the photograph.");
        return;
      }

      let src = item.src;
      let fileSize = item.fileSize ?? null;
      if (replaceFiles.length) {
        const file = replaceFiles[0];
        const key = `${siteId}/photos/${MatiAdminStore.slugId(file.name)}-${Date.now()}-0`;
        try {
          src = await MatiAdminUploads.put(key, file, {
            type: "photo",
            siteId,
          });
          fileSize = file.size;
        } catch (error) {
          showToast(
            error?.message || "Could not upload the replacement photograph.",
          );
          return;
        }
        if (item.src && item.src !== src) {
          try {
            await MatiSupabaseApi?.removeSiteMediaObject?.(
              siteId,
              "photo",
              item.src,
            );
          } catch (cleanupError) {
            console.warn(
              "Could not remove replaced photograph file:",
              cleanupError,
            );
          }
        }
      }

      const saved = await MatiAdminStore.saveMedia({
        id: item.id,
        siteId,
        type: "photo",
        title,
        src,
        caption: $("#media-caption").value,
        author: $("#media-author")?.value || "",
        year: $("#media-date")?.value || "",
        sourceUrl: $("#media-source")?.value || "",
        fileSize,
      });

      closeMediaModal();
      refreshSiteViews(siteId);
      if ($("#site-modal") && !$("#site-modal").hidden) {
        syncSiteFormSubmitLabel(siteId);
      }
      showToast(
        syncOk(saved)
          ? "Photograph updated successfully."
          : syncFailedMessage(saved, "Photograph updated locally only."),
      );
      return;
    }

    let src = $("#media-src").value.trim();
    const title = $("#media-title").value.trim();
    if (!src || !title) {
      showToast(
        type === "link"
          ? "Video title and external video URL are required."
          : "Title and file path or URL are required.",
      );
      return;
    }
    if (type === "link") {
      src = facebookVideoSourceUrl(src) || src;
      if (!/^https?:\/\//i.test(src)) {
        showToast("Enter a valid video link or Facebook video embed code.");
        return;
      }
      const isFacebook = /facebook\.com|fb\.watch/i.test(src);
      const isSingleFacebookVideo =
        /\/videos?\//i.test(src) ||
        /\/watch\//i.test(src) ||
        /\/reel\//i.test(src);
      if (isFacebook && !isSingleFacebookVideo) {
        showToast(
          "Use the video's direct link (facebook.com/.../videos/...) so it plays as a single video.",
        );
        return;
      }
    }

    const existingMedia = $("#media-id").value.trim()
      ? MatiAdminStore.getAllMedia().find(
          (m) => m.id === $("#media-id").value.trim(),
        )
      : null;
    const saved = await MatiAdminStore.saveMedia({
      id: $("#media-id").value.trim() || undefined,
      siteId,
      type,
      title,
      src,
      caption: $("#media-caption").value,
      author: $("#media-author")?.value || "",
      year: $("#media-date")?.value || "",
      sourceUrl: type === "link" ? src : $("#media-source")?.value || "",
      fileSize: existingMedia?.fileSize ?? null,
      lyrics:
        type === "audio"
          ? parseAudioLyricsText($("#media-lyrics")?.value)
          : undefined,
    });

    closeMediaModal();
    refreshSiteViews(siteId);
    if ($("#site-modal") && !$("#site-modal").hidden) {
      syncSiteFormSubmitLabel(siteId);
    }
    if (!syncOk(saved)) {
      showToast(
        syncFailedMessage(
          saved,
          type === "link"
            ? "External video link saved locally only."
            : "Multimedia saved locally only.",
        ),
      );
      return;
    }
    showToast(
      isNew
        ? type === "link"
          ? "External video link saved successfully."
          : "Multimedia saved successfully."
        : type === "link"
          ? "External video link updated successfully."
          : "Multimedia updated successfully.",
    );
  }

  const HERITAGE_REPORT_HEADERS_NATURAL = [
    { key: "name", label: "Site name" },
    { key: "location", label: "Location" },
    { key: "photos", label: "Photos" },
    { key: "videos", label: "Videos" },
    { key: "links", label: "Links" },
  ];

  const HERITAGE_REPORT_HEADERS_INTANGIBLE = [
    { key: "name", label: "Site name" },
    { key: "location", label: "Location" },
    { key: "photos", label: "Photos" },
    { key: "videos", label: "Videos" },
    { key: "audio", label: "Audio" },
    { key: "links", label: "Links" },
  ];

  const HERITAGE_REPORT_HEADERS_BUILT = [
    { key: "name", label: "Site name" },
    { key: "heritageType", label: "Heritage type" },
    { key: "ownership", label: "Ownership" },
    { key: "location", label: "Location" },
    { key: "photos", label: "Photos" },
    { key: "models", label: "3D Model" },
  ];

  function isHeritageReportKey(report) {
    return (
      report === "built" || report === "natural" || report === "intangible"
    );
  }

  function reportAssetUrl(path) {
    try {
      return new URL(path, window.location.href).href;
    } catch {
      return path;
    }
  }

  async function fetchReportImageDataUrl(path) {
    const response = await fetch(reportAssetUrl(path));
    if (!response.ok) throw new Error("image fetch failed");
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function getReportPrintStyles() {
    return `
    @page { size: A4; margin: 10mm; }
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      height: 100%;
      margin: 0;
    }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 11pt;
      color: #111;
      background: #f1f5f9;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .report-shell {
      display: flex;
      justify-content: center;
      padding: 1.25rem 1rem 2rem;
      min-height: calc(100vh - 3.5rem);
    }
    .report-page {
      width: 100%;
      max-width: 297mm;
      min-height: 210mm;
      margin: 0 auto;
      padding: 10mm 12mm 8mm;
      background: #fff;
      box-shadow: 0 8px 30px rgba(15, 23, 42, 0.08);
      display: flex;
      flex-direction: column;
    }
    .report-body {
      flex: 1 1 auto;
      width: 100%;
    }
    .report-letterhead {
      display: grid;
      grid-template-columns: 180px 1fr 180px;
      align-items: center;
      gap: 0.75rem 1.25rem;
      margin-bottom: 0.65rem;
    }
    .report-letterhead__logo {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 148px;
    }
    .report-letterhead__logo img {
      display: block;
      width: auto;
      height: 148px;
      max-height: 148px;
      object-fit: contain;
    }
    .report-letterhead__text {
      text-align: center;
      line-height: 1.35;
    }
    .report-letterhead__text p {
      margin: 0;
      font-size: 10.5pt;
    }
    .report-letterhead__gov {
      font-size: 11pt !important;
      font-weight: 700;
    }
    .report-letterhead__office {
      margin-top: 0.2rem !important;
      font-size: 11pt !important;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .report-letterhead__lci-title {
      margin: 0 0 0.65rem;
      font-size: 12pt;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      text-align: center;
    }
    .report-compliance,
    .report-intro {
      margin: 0 0 0.65rem;
      font-size: 8.5pt;
      line-height: 1.45;
      text-align: center;
    }
    .report-compliance {
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }
    .report-intro {
      margin-bottom: 0.85rem;
      font-style: italic;
    }
    .report-rule {
      border: 0;
      border-top: 1.5px solid #111;
      margin: 0 0 0.85rem;
    }
    .lci-inventory-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 0.85rem;
      table-layout: fixed;
    }
    .lci-inventory-table th,
    .lci-inventory-table td {
      border: 1px solid #222;
      padding: 0.35rem 0.4rem;
      text-align: left;
      vertical-align: top;
      word-break: break-word;
      font-size: 7.25pt;
      line-height: 1.35;
    }
    .lci-inventory-table th {
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      background: #f8f8f8;
    }
    .lci-inventory-table .col-no { width: 4%; }
    .lci-inventory-table .col-name { width: 11%; }
    .lci-inventory-table .col-location { width: 11%; }
    .lci-inventory-table .col-type { width: 8%; }
    .lci-inventory-table .col-category { width: 9%; }
    .lci-inventory-table .col-ownership { width: 8%; }
    .lci-inventory-table .col-description { width: 22%; }
    .lci-inventory-table .col-media { width: 5%; text-align: center; }
    .lci-inventory-table .col-area,
    .lci-inventory-table .col-year,
    .lci-inventory-table .col-declaration,
    .lci-inventory-table .col-reference { width: 7%; }
    .lci-details {
      margin-top: 0.5rem;
      font-size: 8.5pt;
      line-height: 1.5;
    }
    .lci-details p {
      margin: 0 0 0.35rem;
    }
    .lci-year {
      margin-top: 0.65rem !important;
      text-align: right;
      font-weight: 700;
    }
    .report-body-title {
      display: none;
    }
    .report-body-subtitle {
      display: none;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 1.1rem;
    }
    th, td {
      border: 1px solid #222;
      padding: 0.45rem 0.65rem;
      text-align: left;
      vertical-align: top;
    }
    th {
      width: 30%;
      font-size: 9pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      background: #fafafa;
    }
    td { font-size: 10.5pt; }
    .report-section h2 {
      margin: 0 0 0.5rem;
      font-size: 10pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .report-section p {
      margin: 0;
      line-height: 1.65;
      text-align: justify;
    }
    .report-footer {
      flex-shrink: 0;
      margin-top: auto;
      padding-top: 0.85rem;
      padding-bottom: 0;
      border-top: 1.5px solid #111;
      font-size: 9.5pt;
      line-height: 1.45;
      color: #111;
    }
    .report-footer p {
      margin: 0;
    }
    @media print {
      .no-print { display: none !important; }
      html, body {
        height: auto;
        background: #fff;
      }
      .report-shell {
        display: block;
        padding: 0;
        min-height: 0;
      }
      .report-page {
        width: auto;
        max-width: none;
        height: 210mm;
        min-height: 210mm;
        margin: 0;
        padding: 10mm 12mm 8mm;
        box-shadow: none;
        page-break-after: avoid;
      }
      .report-body {
        flex: 1 1 auto;
        min-height: 0;
      }
      .report-footer {
        margin-top: auto;
        padding-top: 0.85rem;
      }
    }`;
  }

  function buildSiteReportFooterHtml() {
    return `
    <footer class="report-footer">
      <p>City of Mati</p>
      <p>Province of Davao Oriental</p>
      <p>Region XI</p>
    </footer>`;
  }

  function buildSiteReportPrintHtml(site, sealLogo, tourismLogo) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>&#8203;</title>
  <style>${getReportPrintStyles()}</style>
</head>
<body>
  ${buildSiteReportPageMarkup(site, sealLogo, tourismLogo)}
  <script>
    document.title = "\\u200b";
  </script>
</body>
</html>`;
  }

  function buildLciLetterheadHtml(sealLogo, tourismLogo) {
    return `
    <header class="report-letterhead">
      <div class="report-letterhead__logo report-letterhead__logo--left">
        <img src="${escapeAttr(sealLogo)}" alt="City of Mati seal" />
      </div>
      <div class="report-letterhead__text">
        <p>Republic of the Philippines</p>
        <p>Province of Davao Oriental</p>
        <p>City of Mati</p>
        <p class="report-letterhead__office">City Tourism and Promotions Office</p>
      </div>
      <div class="report-letterhead__logo report-letterhead__logo--right">
        <img src="${escapeAttr(tourismLogo)}" alt="City of Mati Tourism and Promotions Office" />
      </div>
    </header>
    <hr class="report-rule" />
    <p class="report-letterhead__lci-title">Local Cultural Inventory</p>
    <p class="report-compliance">
      In compliance with Section 14 of Republic Act No. 10066 (National Cultural Heritage Act)
      as amended by Republic Act No. 11961
    </p>
    <p class="report-intro">Provided are the available information on cultural properties:</p>`;
  }

  function buildLciInventoryTableHtml(row) {
    return `
    <div class="lci-property-card">
      <div class="lci-property-header">
        <div class="lci-property-number">${row.no}</div>
        <div class="lci-property-name">${escapeHtml(row.name)}</div>
      </div>
      
      <div class="lci-property-section">
        <h3 class="lci-section-title">Location</h3>
        <div class="lci-section-content">
          <div class="lci-field">
            <span class="lci-field-label">Barangay:</span>
            <span class="lci-field-value">${escapeHtml(row.barangay)}</span>
          </div>
          <div class="lci-field">
            <span class="lci-field-label">Geographical Coordinates:</span>
            <span class="lci-field-value lci-field-value--coordinates">${escapeHtml(row.coordinates).replace(/\n/g, "<br>")}</span>
          </div>
        </div>
      </div>
      
      <div class="lci-property-section">
        <h3 class="lci-section-title">Classification</h3>
        <div class="lci-section-content">
          <div class="lci-field">
            <span class="lci-field-label">Type:</span>
            <span class="lci-field-value">${escapeHtml(row.propertyType)}</span>
          </div>
          <div class="lci-field">
            <span class="lci-field-label">Category:</span>
            <span class="lci-field-value">${escapeHtml(row.category)}</span>
          </div>
          <div class="lci-field">
            <span class="lci-field-label">Ownership:</span>
            <span class="lci-field-value">${escapeHtml(row.ownership)}</span>
          </div>
        </div>
      </div>
      
      <div class="lci-property-section">
        <h3 class="lci-section-title">Description</h3>
        <div class="lci-section-content">
          <p class="lci-description">${escapeHtml(row.description).replace(/\n/g, "<br>")}</p>
        </div>
      </div>
      
      <div class="lci-property-section">
        <h3 class="lci-section-title">Physical Details</h3>
        <div class="lci-section-content">
          <div class="lci-field">
            <span class="lci-field-label">Area Occupied:</span>
            <span class="lci-field-value">${escapeHtml(row.areaHa)}</span>
          </div>
          <div class="lci-field">
            <span class="lci-field-label">Year Constructed/Started:</span>
            <span class="lci-field-value">${escapeHtml(row.yearStarted)}</span>
          </div>
          <div class="lci-field">
            <span class="lci-field-label">Multimedia Items:</span>
            <span class="lci-field-value">${escapeHtml(row.multimedia)}</span>
          </div>
        </div>
      </div>
      
      <div class="lci-property-section">
        <h3 class="lci-section-title">Declaration Status</h3>
        <div class="lci-section-content">
          <div class="lci-field">
            <span class="lci-field-label">Local:</span>
            <span class="lci-field-value">${escapeHtml(row.declarationLocal)}</span>
          </div>
          <div class="lci-field">
            <span class="lci-field-label">National:</span>
            <span class="lci-field-value">${escapeHtml(row.declarationNational)}</span>
          </div>
          <div class="lci-field">
            <span class="lci-field-label">International:</span>
            <span class="lci-field-value">${escapeHtml(row.declarationInternational)}</span>
          </div>
          <div class="lci-field lci-field--full">
            <span class="lci-field-label">Details:</span>
            <span class="lci-field-value">${escapeHtml(row.declarationDetails).replace(/\n/g, "<br>")}</span>
          </div>
        </div>
      </div>
      
      <div class="lci-property-section">
        <h3 class="lci-section-title">References</h3>
        <div class="lci-section-content">
          <div class="lci-field lci-field--full">
            <span class="lci-field-label">Key Informant(s):</span>
            <span class="lci-field-value">${escapeHtml(row.keyInformants).replace(/\n/g, "<br>")}</span>
          </div>
          <div class="lci-field lci-field--full">
            <span class="lci-field-label">References:</span>
            <span class="lci-field-value">${escapeHtml(row.references).replace(/\n/g, "<br>")}</span>
          </div>
        </div>
      </div>
    </div>`;
  }

  function buildSiteReportBodyHtml(site, sealLogo, tourismLogo) {
    const inventoryNumber = MatiAdminStore.getLciInventoryNumber(site.id);
    const row = MatiAdminStore.buildLciInventoryRow(
      site,
      inventoryNumber ? inventoryNumber - 1 : 0,
    );

    return `
    <div class="report-container">
      ${buildLciLetterheadHtml(sealLogo, tourismLogo)}
      ${buildLciInventoryTableHtml(row)}
    </div>`;
  }

  async function loadSiteReportLogos() {
    let sealLogo = reportAssetUrl(
      "assets/logos/Flag_of_Mati,_Davao_Oriental.png",
    );
    let tourismLogo = reportAssetUrl(
      "assets/logos/City of Mati Tourism and Promotions Office.png",
    );

    try {
      [sealLogo, tourismLogo] = await Promise.all([
        fetchReportImageDataUrl(
          "assets/logos/Flag_of_Mati,_Davao_Oriental.png",
        ),
        fetchReportImageDataUrl(
          "assets/logos/City of Mati Tourism and Promotions Office.png",
        ),
      ]);
    } catch {
      /* use direct URLs if embedding fails */
    }

    return { sealLogo, tourismLogo };
  }

  function buildSiteReportPageMarkup(site, sealLogo, tourismLogo) {
    return `
    <div class="report-shell">
      <div class="report-page">
        <div class="report-body">
          ${buildSiteReportBodyHtml(site, sealLogo, tourismLogo)}
        </div>
        ${buildSiteReportFooterHtml()}
      </div>
    </div>`;
  }

  function siteReportFilename(site) {
    return `${site.name.replace(/[^\w.-]+/g, "_")}_heritage_record.pdf`;
  }

  function renderSiteReportActions(siteId) {
    return `
      <div class="admin-report-row-actions">
        <button type="button" class="admin-report-action" data-print-site-report="${escapeAttr(siteId)}" title="Print report">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M7 17h10v4H7zM7 7V3h10v4M5 7h14v8H5z"/>
          </svg>
          <span>Print</span>
        </button>
        <button type="button" class="admin-report-action admin-report-action--pdf" data-download-site-report="${escapeAttr(siteId)}" title="Download PDF">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" d="M12 4v10m0 0l-3-3m3 3l3-3M5 20h14"/>
          </svg>
          <span>PDF</span>
        </button>
      </div>`;
  }

  async function createSiteReportPageElement(site) {
    const { sealLogo, tourismLogo } = await loadSiteReportLogos();
    let host = document.getElementById("admin-report-pdf-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "admin-report-pdf-host";
      host.setAttribute("aria-hidden", "true");
      document.body.appendChild(host);
    }

    host.style.cssText =
      "position:fixed;left:-10000px;top:0;width:210mm;background:#fff;z-index:-1;pointer-events:none";
    host.innerHTML =
      `<style>${getReportPrintStyles()}</style>` +
      buildSiteReportPageMarkup(site, sealLogo, tourismLogo);

    await waitForReportImages(host);
    return { host, page: host.querySelector(".report-page") };
  }

  function waitForReportImages(root) {
    const images = [...root.querySelectorAll("img")];
    if (!images.length) return Promise.resolve();
    return Promise.all(
      images.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete) resolve();
            else {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            }
          }),
      ),
    );
  }

  async function printSiteReport(siteId) {
    const site = MatiAdminStore.getSiteById(siteId);
    if (!site) {
      showToast("Site not found.");
      return;
    }

    const { sealLogo, tourismLogo } = await loadSiteReportLogos();
    const html = buildSiteReportPrintHtml(site, sealLogo, tourismLogo);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const printWin = window.open(blobUrl, "_blank", "width=920,height=760");
    if (!printWin) {
      URL.revokeObjectURL(blobUrl);
      showToast("Allow pop-ups to print the report.");
      return;
    }

    const openPrintDialog = async () => {
      URL.revokeObjectURL(blobUrl);
      const doc = printWin.document;
      if (!doc) return;

      await waitForReportImages(doc);
      doc.title = "\u200b";
      printWin.focus();
      printWin.print();
    };

    if (printWin.document?.readyState === "complete") {
      void openPrintDialog();
    } else {
      printWin.addEventListener("load", () => void openPrintDialog(), {
        once: true,
      });
    }
  }

  async function downloadSiteReportPdf(siteId) {
    const site = MatiAdminStore.getSiteById(siteId);
    if (!site) {
      showToast("Site not found.");
      return;
    }

    if (typeof html2pdf === "undefined") {
      showToast("PDF library not loaded. Check your connection and refresh.");
      return;
    }

    const { host, page } = await createSiteReportPageElement(site);
    if (!page) {
      showToast("Could not prepare the report.");
      return;
    }

    try {
      await html2pdf()
        .set({
          margin: 0,
          filename: siteReportFilename(site),
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            logging: false,
            width: 1123,
            windowWidth: 1123,
          },
          jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
        })
        .from(page)
        .save();
      showToast("PDF downloaded.");
    } catch (error) {
      console.error("PDF export failed:", error);
      showToast("PDF export failed. Please try again.");
    } finally {
      host.innerHTML = "";
    }
  }

  const REPORT_CATEGORIES = [
    { key: "built", label: "Built Heritage" },
    { key: "intangible", label: "Intangible Cultural Heritage" },
    { key: "natural", label: "Natural Heritage" },
    { key: "users", label: "Registered Users" },
    { key: "leaderboard", label: "Leaderboard Records" },
  ];

  let generatedReport = null;
  let reportExportReady = false;
  let silentNextReportGeneration = false;
  let reportGenerationRunning = false;
  let reportHeritageChart = null;
  let reportUsersChart = null;
let reportLeaderboardChart = null;

  async function fetchReportData(onProgress) {
    const progress = (percent, message) => {
      if (typeof onProgress === "function") onProgress(percent, message);
    };

    progress(5, "Verifying administrator access...");
    if (
      typeof MatiAdminAuth?.isAdmin !== "function" ||
      !(await MatiAdminAuth.isAdmin())
    ) {
      throw new Error("Only authorized City Tourism Office personnel can generate reports.");
    }

    progress(15, "Refreshing heritage catalog...");
    const catalogRefresh = await MatiAdminStore.initFromSupabase();
    if (!catalogRefresh?.ok) {
      throw new Error(
        catalogRefresh?.error?.message ||
          "Could not refresh heritage records from the database.",
      );
    }

    progress(35, "Compiling heritage statistics...");
    const [builtRows, intangibleRows, naturalRows] = await Promise.all([
      MatiAdminStore.heritageReportRows("built"),
      MatiAdminStore.heritageReportRows("intangible"),
      MatiAdminStore.heritageReportRows("natural"),
    ]);

    progress(60, "Loading registered users...");
    let users;
    if (
      typeof MatiSupabaseAuth !== "undefined" &&
      MatiSupabaseAuth.enabled?.()
    ) {
      users = await MatiSupabaseAuth.getAllUsers();
      if (!Array.isArray(users)) {
        throw new Error("Could not load registered users from the database.");
      }
    } else {
      users = await MatiAdminStore.getRegisteredUsers();
    }

    if (!Array.isArray(users)) {
      throw new Error("Could not load registered users.");
    }

    progress(85, "Refreshing leaderboard and totals...");

    const leaderboardRows = await MatiSupabaseApi.getLeaderboard(50);
    if (!Array.isArray(leaderboardRows)) {
      throw new Error("Could not load leaderboard records.");
    }

    progress(95, "Finalizing report...");
    const leaderboard = leaderboardRows
      .map((entry) => ({
        username: entry.username || entry.displayName || "User",
        points: Number(entry.points ?? entry.heritagePoints) || 0,
      }))
      .filter((user) => user.points > 0)
      .sort((a, b) => b.points - a.points);
    const nonAdminUsers = users.filter(
      (user) => String(user.role || "").trim().toLowerCase() !== "admin",
    );
    const counts = {
      built: builtRows.length,
      intangible: intangibleRows.length,
      natural: naturalRows.length,
      users: nonAdminUsers.length,
      leaderboard: leaderboard.length,
    };

    return {
      counts,
      heritageSites: {
        built: builtRows,
        intangible: intangibleRows,
        natural: naturalRows,
      },
      users: nonAdminUsers,
      leaderboard,
      generatedAt: new Date(),
    };
  }

  function monthlyRegistrationData(users, now) {
    const months = [];
    const monthCounts = new Map();
    const monthFormatter = new Intl.DateTimeFormat(undefined, {
      month: "short",
      year: "numeric",
    });

    for (let offset = 11; offset >= 0; offset -= 1) {
      const month = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${month.getFullYear()}-${String(
        month.getMonth() + 1,
      ).padStart(2, "0")}`;
      months.push({ key, label: monthFormatter.format(month) });
      monthCounts.set(key, 0);
    }

    let hasHistory = false;
    users.forEach((user) => {
      if (!user.createdAt) return;
      const registeredAt = new Date(user.createdAt);
      if (Number.isNaN(registeredAt.getTime())) return;
      hasHistory = true;
      const key = `${registeredAt.getFullYear()}-${String(
        registeredAt.getMonth() + 1,
      ).padStart(2, "0")}`;
      if (monthCounts.has(key)) {
        monthCounts.set(key, monthCounts.get(key) + 1);
      }
    });

    return {
      hasHistory,
      labels: months.map((month) => month.label),
      values: months.map((month) => monthCounts.get(month.key)),
    };
  }

  function renderReport(
    counts,
    users,
    leaderboard,
    generatedAt,
    heritageSites,
  ) {
    $("#stat-built").textContent = counts.built.toLocaleString();
    $("#stat-intangible").textContent = counts.intangible.toLocaleString();
    $("#stat-natural").textContent = counts.natural.toLocaleString();
    $("#stat-users").textContent = counts.users.toLocaleString();
    $("#stat-leaderboard").textContent = counts.leaderboard.toLocaleString();
    renderReportUsers(users);
    $("#report-skeleton").hidden = true;
    $("#report-results").hidden = false;
    $("#report-initial-empty").hidden = true;

    const history = monthlyRegistrationData(users, generatedAt);
    renderReportHeritageChart(counts);
    renderReportUsersChart(history);
    renderReportLeaderboard(leaderboard);
    renderReportLeaderboardChart(leaderboard);
    renderReportHeritageInventory(heritageSites);

    const timestamp = $("#report-generated-at");
    timestamp.dateTime = generatedAt.toISOString();
    timestamp.textContent = `Generated ${generatedAt.toLocaleString()}`;
    timestamp.hidden = false;
  }

  function renderReportHeritageInventory(heritageSites) {
    const inventory = $("#report-heritage-inventory");
    if (!inventory) return;

    const categories = [
      { key: "built", label: "Built Heritage" },
      { key: "intangible", label: "Intangible Cultural Heritage" },
      { key: "natural", label: "Natural Heritage" },
    ];

    inventory.innerHTML = categories
      .map(({ key, label }) => {
        const sites = heritageSites?.[key] || [];
        const rows = sites.length
          ? sites
              .map(
                (site) => `
                  <tr>
                    <td>${escapeHtml(site.name || "Untitled site")}</td>
                    <td>${escapeHtml(site.location || "—")}</td>
                  </tr>
                `,
              )
              .join("")
          : `<tr><td colspan="2" class="admin-reports__table-empty">No ${escapeHtml(label.toLowerCase())} records.</td></tr>`;

        return `
          <section class="admin-reports__inventory-group" aria-label="${escapeHtml(label)}">
            <h4 class="admin-reports__inventory-heading">
              <span>${escapeHtml(label)}</span>
              <span class="admin-reports__count">${sites.length.toLocaleString()}</span>
            </h4>
            <div class="admin-reports__table-wrap">
              <table class="admin-reports__table admin-reports__inventory-table">
                <thead>
                  <tr>
                    <th scope="col">Heritage site</th>
                    <th scope="col">Barangay / location</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
          </section>
        `;
      })
      .join("");
  }

  function renderReportHeritageChart(counts) {
    const values = [counts.built, counts.intangible, counts.natural];
    const hasRecords = values.some((value) => value > 0);
    const canvas = $("#report-heritage-chart");
    $("#report-heritage-empty").hidden = hasRecords;
    canvas.hidden = !hasRecords;

    if (reportHeritageChart) {
      reportHeritageChart.destroy();
      reportHeritageChart = null;
    }
    if (!hasRecords) return;

    reportHeritageChart = new Chart(canvas.getContext("2d"), {
      type: "bar",
      data: {
        labels: REPORT_CATEGORIES.slice(0, 3).map((category) => category.label),
        datasets: [
          {
            label: "Heritage records",
            data: values,
            backgroundColor: ["#00296b", "#00509d", "#93c5fd"],
            borderRadius: 5,
            maxBarThickness: 58,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { enabled: true },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0 },
            grid: { color: "#edf1ef" },
          },
          x: {
            grid: { display: false },
            ticks: { maxRotation: 0 },
          },
        },
      },
    });
  }

  function renderReportUsersChart(history) {
    const canvas = $("#report-users-chart");
    $("#report-users-empty").hidden = history.hasHistory;
    canvas.hidden = !history.hasHistory;

    if (reportUsersChart) {
      reportUsersChart.destroy();
      reportUsersChart = null;
    }
    if (!history.hasHistory) return;

    reportUsersChart = new Chart(canvas.getContext("2d"), {
      type: "line",
      data: {
        labels: history.labels,
        datasets: [
          {
            label: "New registrations",
            data: history.values,
            borderColor: "#00509d",
            backgroundColor: "rgba(0, 80, 157, 0.1)",
            fill: true,
            tension: 0.25,
            pointRadius: 3,
            pointHoverRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0 },
            grid: { color: "#edf1ef" },
          },
          x: {
            grid: { display: false },
            ticks: { maxTicksLimit: 6, maxRotation: 0 },
          },
        },
      },
    });
  }

  function renderReportLeaderboard(leaderboard) {
    const rows = $("#report-leaderboard-rows");
    const empty = $("#report-leaderboard-empty");
    const topEntries = leaderboard.slice(0, 10);
    rows.innerHTML = topEntries
      .map(
        (entry, index) => `
          <tr>
            <td><span class="report-rank">${index + 1}</span></td>
            <td>${escapeHtml(entry.username)}</td>
            <td>${entry.points.toLocaleString()}</td>
          </tr>
        `,
      )
      .join("");
    empty.hidden = topEntries.length > 0;
  }
  function renderReportLeaderboardChart(leaderboard) {
    const topEntries = leaderboard.slice(0, 10);
    const hasRecords = topEntries.length > 0;
    const canvas = $("#report-leaderboard-chart");
    const empty = $("#report-leaderboard-chart-empty");
    if (empty) empty.hidden = hasRecords;
    if (canvas) canvas.hidden = !hasRecords;

    if (reportLeaderboardChart) {
      reportLeaderboardChart.destroy();
      reportLeaderboardChart = null;
    }
    if (!hasRecords || !canvas) return;

    const rankColors = [
      "#00296b",
      "#003f88",
      "#00509d",
      "#1d6fb8",
      "#4a7fd4",
      "#6f9fe0",
      "#93b7ec",
      "#b3cff5",
      "#cfe0fa",
      "#e3edfb",
    ];
    reportLeaderboardChart = new Chart(canvas.getContext("2d"), {
      type: "bar",
      data: {
        labels: topEntries.map((entry) => entry.username),
        datasets: [
          {
            label: "Heritage points",
            data: topEntries.map((entry) => entry.points),
            backgroundColor: topEntries.map(
              (_, index) => rankColors[index] || "#4a7fd4",
            ),
            hoverBackgroundColor: topEntries.map(
              (_, index) => rankColors[index] || "#00296b",
            ),
            borderRadius: 6,
            maxBarThickness: 24,
            barPercentage: 0.72,
            categoryPercentage: 0.9,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { right: 44 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => `#${items[0].dataIndex + 1} · ${items[0].label}`,
              label: (context) =>
                `${context.parsed.x.toLocaleString()} heritage points`,
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { precision: 0 },
            grid: { color: "#edf1ef" },
          },
          y: {
            grid: { display: false },
            ticks: {
              autoSkip: false,
              font: { size: 11, weight: 600 },
              color: "#334155",
            },
          },
        },
      },
      plugins: [
        {
          id: "leaderboardValueLabels",
          afterDatasetsDraw(chart) {
            const { ctx } = chart;
            const meta = chart.getDatasetMeta(0);
            ctx.save();
            ctx.fillStyle = "#334155";
            ctx.font = "600 11px sans-serif";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            meta.data.forEach((bar, index) => {
              const value = chart.data.datasets[0].data[index];
              ctx.fillText(value.toLocaleString(), bar.x + 8, bar.y);
            });
            ctx.restore();
          },
        },
      ],
    });
  }

  function setReportStatus(message, state = "") {
    const status = $("#report-status");
    const panel = $("#report-status-panel");
    if (!status || !panel) return;
    status.textContent = message;
    panel.classList.toggle("is-error", state === "error");
    panel.classList.toggle("is-success", state === "success");
    panel.classList.toggle("is-loading", state === "loading");
  }

  function reportCsvValue(value) {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  }

  function buildCurrentReportRows() {
    const {
      counts,
      heritageSites,
      users,
      leaderboard,
      generatedAt,
    } = generatedReport;
    const registrationHistory = monthlyRegistrationData(users, generatedAt);
    const inventoryRows = [];
    [
      { key: "built", label: "BUILT HERITAGE" },
      { key: "intangible", label: "INTANGIBLE CULTURAL HERITAGE" },
      { key: "natural", label: "NATURAL HERITAGE" },
    ].forEach(({ key, label }) => {
      const sites = heritageSites?.[key] || [];
      inventoryRows.push([label], ["Heritage site", "Barangay / location"]);
      if (sites.length) {
        sites.forEach((site) => {
          inventoryRows.push([site.name || "Untitled site", site.location || "—"]);
        });
      } else {
        inventoryRows.push(["No records", "—"]);
      }
      inventoryRows.push([]);
    });

    return [
      ["REPORT SUMMARY"],
      ["Category", "Total records"],
      ...REPORT_CATEGORIES.map(({ key, label }) => [label, counts[key]]),
      [],
      ["USER REGISTRATION TREND"],
      ["Month", "Registrations"],
      ...registrationHistory.labels.map((label, index) => [
        label,
        registrationHistory.values[index],
      ]),
      [],
      ["HERITAGE INVENTORY"],
      ...inventoryRows,
      ["REGISTERED USERS"],
      ["Username", "Email", "Registered Date"],
      ...users.map((user) => [
        user.username || user.displayName || "—",
        user.email || "—",
        user.createdAt
          ? new Date(user.createdAt).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })
          : "—",
      ]),
      [],
      ["LEADERBOARD RECORDS"],
      ["Rank", "Username", "Heritage points"],
      ...leaderboard.map((entry, index) => [
        index + 1,
        entry.username,
        entry.points,
      ]),
    ];
  }

  async function exportCurrentReport() {
    if (!generatedReport || !reportExportReady) {
      setReportStatus("Generate a report before exporting it.", "error");
      return;
    }

    let url;
    let link;
    try {
      if (
        typeof MatiAdminAuth?.isAdmin !== "function" ||
        !(await MatiAdminAuth.isAdmin())
      ) {
        throw new Error(
          "Only authorized City Tourism Office personnel can export reports.",
        );
      }

      const { generatedAt } = generatedReport;
      const rows = buildCurrentReportRows();
      const csvContent = `\uFEFF${rows
        .map((row) => row.map(reportCsvValue).join(","))
        .join("\r\n")}`;
      const date = [
        generatedAt.getFullYear(),
        String(generatedAt.getMonth() + 1).padStart(2, "0"),
        String(generatedAt.getDate()).padStart(2, "0"),
      ].join("-");
      const blob = new Blob([csvContent], {
        type: "text/csv;charset=utf-8;",
      });
      url = URL.createObjectURL(blob);
      link = document.createElement("a");
      link.href = url;
      link.download = `tourism_report_${date}.csv`;
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      setReportStatus("CSV report exported successfully.", "success");
      showToast("CSV report exported successfully.");
    } catch (error) {
      console.error("CSV report export failed:", error);
      setReportStatus(
        error?.message || "Could not export the CSV report. Please try again.",
        "error",
      );
      showToast(error?.message || "Could not export the CSV report. Please try again.");
    } finally {
      link?.remove();
      if (url) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, "&#39;");
  }

  function truncate(str, len) {
    const s = String(str ?? "");
    return s.length > len ? `${s.slice(0, len)}…` : s;
  }

  function bindMediaFileDrop() {
    const field = $("#media-file-field");
    const input = $("#media-file");
    if (!field || !input) return;

    field.addEventListener("dragover", (e) => {
      const mediaType = $("#media-type")?.value;
      if (
        (mediaType !== "photo" &&
          mediaType !== "video" &&
          mediaType !== "audio" &&
          mediaType !== "model3d" &&
          mediaType !== "map") ||
        $("#media-id")?.value?.trim()
      ) {
        return;
      }
      e.preventDefault();
      field.classList.add("is-dragover");
    });

    field.addEventListener("dragleave", (e) => {
      if (!field.contains(e.relatedTarget)) {
        field.classList.remove("is-dragover");
      }
    });

    field.addEventListener("drop", (e) => {
      field.classList.remove("is-dragover");
      const mediaType = $("#media-type")?.value;
      if (
        (mediaType !== "photo" &&
          mediaType !== "video" &&
          mediaType !== "audio" &&
          mediaType !== "model3d" &&
          mediaType !== "map") ||
        $("#media-id")?.value?.trim()
      ) {
        return;
      }
      e.preventDefault();

      let files = [];
      let rejectedPhotoCount = 0;
      const droppedFiles = [...(e.dataTransfer?.files || [])];
      if (mediaType === "photo") {
        files = droppedFiles.filter((file) =>
          mediaFileMatchesType(mediaType, file),
        );
        rejectedPhotoCount = droppedFiles.length - files.length;
        if (!files.length && rejectedPhotoCount) {
          mediaFileValidationMessage = mediaFileValidationSummary(
            mediaType,
            rejectedPhotoCount,
          );
          updateMediaFormUi();
          return;
        }
      } else if (mediaType === "video" || mediaType === "audio") {
        files = droppedFiles.filter((file) =>
          mediaFileMatchesType(mediaType, file),
        );
        if (!files.length || files.length !== droppedFiles.length) {
          const allowed =
            mediaType === "photo"
              ? "image"
              : mediaType === "video"
                ? "video"
                : "audio";
          showToast(`Drop only supported ${allowed} files.`);
          return;
        }
      } else if (mediaType === "model3d") {
        files = droppedFiles.filter(
          (file) =>
            file.name.toLowerCase().endsWith(".glb") ||
            file.type === "model/gltf-binary",
        );
        if (!files.length || files.length !== droppedFiles.length) {
          showToast("Drop .glb 3D model files only.");
          return;
        }
        if (files.length > 1) {
          showToast("Drop only one 3D model file.");
          return;
        }
      } else if (mediaType === "map") {
        files = droppedFiles.filter((file) =>
          mediaFileMatchesType("photo", file),
        );
        if (!files.length || files.length !== droppedFiles.length) {
          showToast("Drop image files only for site map.");
          return;
        }
        if (files.length > 1) {
          showToast("Drop only one image file for site map.");
          return;
        }
      }

      const transfer = new DataTransfer();
      // For batch uploads, append to existing files; for single uploads, replace
      const existingFiles = input.files ? [...input.files] : [];
      const isBatchUpload = ["photo", "video", "audio"].includes(mediaType);
      const filesToAdd = isBatchUpload ? [...existingFiles, ...files] : files;
      filesToAdd.forEach((file) => transfer.items.add(file));
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      if (mediaType === "photo" && rejectedPhotoCount) {
        mediaFileValidationMessage = mediaFileValidationSummary(
          mediaType,
          rejectedPhotoCount,
        );
      }
      updateMediaFormUi();
    });
  }

  function bindEvents() {
    syncAdminProfile(
      typeof MatiAuth !== "undefined" ? MatiAuth.getSession?.() || {} : {},
    );

    $("#admin-profile-edit")?.addEventListener(
      "click",
      openAdminProfileEditor,
    );
    $("#admin-profile-cancel")?.addEventListener(
      "click",
      closeAdminProfileEditor,
    );
    $("#admin-profile-edit-form")?.addEventListener(
      "submit",
      saveAdminProfile,
    );
    $("#admin-profile-view-button")?.addEventListener(
      "click",
      openAdminProfileView,
    );
    $("#admin-profile-view-close")?.addEventListener("click", () => {
      $("#admin-profile-view-dialog")?.close();
    });
    $("#admin-profile-view-dialog")?.addEventListener("click", (event) => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    });
    $("#admin-profile-view-dialog")?.addEventListener("close", () => {
      const preview = $("#admin-profile-view-avatar");
      if (preview) preview.removeAttribute("src");
    });
    $("#admin-profile-avatar-upload")?.addEventListener(
      "change",
      async (event) => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        if (!file) return;

        input.disabled = true;
        showToast("Uploading profile picture...");
        try {
          const result = await MatiAuth.updateAvatar(file);
          if (!result?.ok || !result.user?.avatarUrl) {
            throw new Error(
              result?.message || "Could not update your profile picture.",
            );
          }

          syncSettings();
          showToast("Profile picture updated.");
        } catch (error) {
          console.error("Could not update administrator profile picture.", error);
          showToast(error?.message || "Could not update your profile picture.");
        } finally {
          input.disabled = false;
          input.value = "";
        }
      },
    );

    ["#admin-logout", "#admin-logout-legacy"].forEach((selector) => {
      $(selector)?.addEventListener("click", (event) => {
        event.preventDefault();
        startLogout(event.currentTarget);
      });
    });

    $$(".admin-nav__btn").forEach((btn) => {

      btn.addEventListener("click", async () => {

        if (btn.id === "admin-logout-legacy") return;

        const view = btn.dataset.view;

        const category = btn.dataset.category;

        const siteModal = $("#site-modal");
        if (siteModal && !siteModal.hidden) {
          await requestCloseSiteModal();
          if (!siteModal.hidden) return;
        }

        setView(view, category ? { category } : {});

      });

    });



    document.addEventListener("click", async (event) => {
      const categoryCrumb = event.target.closest("#site-editor-category");
      if (categoryCrumb) {
        const siteModal = $("#site-modal");
        if (siteModal && !siteModal.hidden) {
          await requestCloseSiteModal();
          if (!siteModal.hidden) return;
        }
        setView("heritage", {
          category: categoryCrumb.dataset.category || currentCategory,
        });
        return;
      }

      const retryButton = event.target.closest("[data-retry-admin-catalog]");
      if (retryButton) {
        retryButton.disabled = true;
        await refreshDashboardFromSupabase();
        return;
      }

      const btn = event.target.closest("#btn-import-built-supabase");
      if (!btn) return;
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Importing…";
      }

      const result = await MatiAdminStore.importBuiltCatalogToSupabase();

      if (btn.isConnected) {
        btn.disabled = false;
        btn.textContent = "Import built heritage";
      }

      if (result.ok) {
        showToast(
          `Imported ${result.count} built heritage sites into Supabase.`,
        );
        await refreshDashboardFromSupabase();
        renderHeritage();
        return;
      }

      showToast(
        result.message || "Could not import built heritage into Supabase.",
      );
    });

    $("#view-dashboard")?.addEventListener("click", (event) => {
      const heritageCard = event.target.closest("[data-go-heritage]");
      if (heritageCard) {
        setView("heritage", { category: heritageCard.dataset.goHeritage });
        return;
      }

      const communityCard = event.target.closest("[data-go-view]");
      if (!communityCard) return;

      const view = communityCard.dataset.goView;
      const report = communityCard.dataset.goReport;
      setView(view, report ? { report } : {});
    });

    $("#view-gallery")?.addEventListener("click", (event) => {
      const addButton = event.target.closest("[data-admin-add-site-category]");
      if (!addButton) return;
      currentCategory = addButton.dataset.adminAddSiteCategory || "natural";
      openSiteModal(null);
    });

    $("#view-heritage")?.addEventListener("click", (event) => {
      const addButton = event.target.closest("[data-admin-add-site-category]");
      if (!addButton) return;
      currentCategory = addButton.dataset.adminAddSiteCategory || currentCategory;
      openSiteModal(null);
    });

    $("#heritage-search")?.addEventListener("input", (e) => {
      const other = $("#heritage-search-other");
      if (other) other.value = e.target.value;
      renderHeritage();
    });
    $("#heritage-search-other")?.addEventListener("input", (e) => {
      const built = $("#heritage-search");
      if (built) built.value = e.target.value;
      renderHeritage();
    });
    $("#built-heritage-barangay")?.addEventListener("change", () => {
      builtHeritagePage = 1;
      renderHeritage();
    });
    $("#other-heritage-barangay")?.addEventListener("change", () => {
      renderHeritage();
    });
    $("#heritage-built-pagination")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-built-page]");
      if (!button || button.disabled) return;
      builtHeritagePage = Number(button.dataset.builtPage) || 1;
      renderHeritage();
    });

    $("#site-lat")?.addEventListener("input", syncMapPickMode);
    $("#site-lng")?.addEventListener("input", syncMapPickMode);
    $("#site-category-select")?.addEventListener("change", syncSiteCategoryUi);
    $("#site-barangay")?.addEventListener(
      "change",
      syncSiteLocationFromBarangay,
    );
    $("#site-name")?.addEventListener("input", () => {
      if ($("#site-modal") && !$("#site-modal").hidden) {
        syncSiteMediaControls();
      }
    });

    $("#media-type")?.addEventListener("change", () => {
      const input = $("#media-file");
      if (input) input.value = "";
      mediaFileValidationMessage = "";
      modelFileValidationId += 1;
      modelFileIsValid = false;
      modelFileValidationInProgress = false;
      updateMediaFormUi();
    });

    $("#media-photo-source-mode")?.addEventListener("change", () => {
      const input = $("#media-file");
      if (input) input.value = "";
      mediaFileValidationMessage = "";
      updateMediaFormUi();
    });

    $("#media-source")?.addEventListener("input", () => {
      updateMediaFormUi();
    });

    const mediaDateInput = $("#media-date");
    mediaDateInput?.addEventListener("input", () => {
      const previousValue = mediaDateInput.value;
      const selectionStart =
        mediaDateInput.selectionStart == null
          ? previousValue.length
          : mediaDateInput.selectionStart;
      const digitsBeforeCaret = previousValue
        .slice(0, selectionStart)
        .replace(/\D/g, "").length;
      const normalizedValue = normalizeMediaDateInput(previousValue);
      if (normalizedValue !== previousValue) {
        mediaDateInput.value = normalizedValue;
        const caretPosition =
          digitsBeforeCaret <= 4
            ? digitsBeforeCaret
            : digitsBeforeCaret <= 6
              ? digitsBeforeCaret + 1
              : digitsBeforeCaret + 2;
        mediaDateInput.setSelectionRange(
          Math.min(caretPosition, normalizedValue.length),
          Math.min(caretPosition, normalizedValue.length),
        );
      }
      const raw = mediaDateInput.value.trim();
      mediaDateInput.classList.toggle(
        "admin-input--invalid",
        Boolean(raw) && !isValidMediaDate(raw),
      );
    });
    mediaDateInput?.addEventListener("blur", () => {
      if (/^\d{8}$/.test(mediaDateInput.value)) {
        mediaDateInput.value = normalizeMediaDateInput(mediaDateInput.value);
      }
      const raw = mediaDateInput.value.trim();
      mediaDateInput.classList.toggle(
        "admin-input--invalid",
        Boolean(raw) && !isValidMediaDate(raw),
      );
    });

    $("#media-model-url")?.addEventListener("input", () => {
      updateMediaFormUi();
    });

    $("#media-lyrics")?.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "b") return;
      e.preventDefault();
      const ta = e.target;
      const { selectionStart: start, selectionEnd: end, value } = ta;
      const selected = value.slice(start, end);
      const marker = "**";
      const before = value.slice(0, start);
      const after = value.slice(end);
      if (selected) {
        const wrapped = `${marker}${selected}${marker}`;
        ta.value = before + wrapped + after;
        ta.selectionStart = start + marker.length;
        ta.selectionEnd = start + marker.length + selected.length;
      } else {
        ta.value = before + marker + marker + after;
        ta.selectionStart = ta.selectionEnd = start + marker.length;
      }
    });

    bindMediaFileDrop();

    $("#btn-choose-model-file")?.addEventListener("click", () => {
      if (
        !modelFileValidationInProgress &&
        !modelSubmitInProgress &&
        !modelReplaceConfirmationInProgress &&
        !modelUploadInProgress
      ) {
        $("#media-file")?.click();
      }
    });

    $("#btn-choose-media-files")?.addEventListener("click", () => {
      const type = $("#media-type")?.value;
      if (
        ["photo", "video", "audio"].includes(type) &&
        !$("#media-file")?.disabled
      ) {
        $("#media-file")?.click();
      }
    });

    $("#btn-clear-model-file")?.addEventListener("click", () => {
      if (
        modelFileValidationInProgress ||
        modelSubmitInProgress ||
        modelReplaceConfirmationInProgress ||
        modelUploadInProgress
      ) {
        return;
      }
      const input = $("#media-file");
      if (input) input.value = "";
      modelFileValidationId += 1;
      modelFileIsValid = false;
      updateMediaFormUi();
    });

    $("#btn-remove-current-model")?.addEventListener("click", () => {
      void removeCurrentModel();
    });

    $("#media-file")?.addEventListener("change", async (e) => {
      const type = $("#media-type")?.value;
      const input = e.target;
      const file = input.files?.[0];
      if (type === "model3d") {
        const validationId = ++modelFileValidationId;
        modelFileIsValid = false;
        modelFileValidationInProgress = Boolean(file);
        updateMediaFormUi();
        if (!file) return;

        try {
          const valid = await isValidGlbFile(file);
          if (
            validationId !== modelFileValidationId ||
            input.files?.[0] !== file
          ) {
            return;
          }
          modelFileIsValid = valid;
          if (!valid) {
            input.value = "";
            showToast("Choose a valid GLB 2.0 model file.");
          }
        } catch (error) {
          console.error("Could not validate 3D model file:", error);
          if (
            validationId === modelFileValidationId &&
            input.files?.[0] === file
          ) {
            input.value = "";
            showToast("Could not validate the selected GLB file.");
          }
        } finally {
          if (validationId === modelFileValidationId) {
            modelFileValidationInProgress = false;
            updateMediaFormUi();
          }
        }
        return;
      }
      if (["photo", "video", "audio"].includes(type)) {
        const selected = [...(input.files || [])];
        if (type === "photo") {
          const validFiles = selected.filter((item) =>
            mediaFileMatchesType(type, item),
          );
          const rejectedFiles = selected.filter(
            (item) => !mediaFileMatchesType(type, item),
          );
          mediaFileValidationMessage = rejectedFiles.length
            ? mediaFileValidationSummary(type, rejectedFiles.length)
            : "";
          if (rejectedFiles.length) {
            const transfer = new DataTransfer();
            validFiles.forEach((item) => transfer.items.add(item));
            input.files = transfer.files;
          }
          updateMediaFormUi();
          return;
        }
        if (selected.some((file) => !mediaFileMatchesType(type, file))) {
          input.value = "";
          showToast(
            type === "photo"
              ? "Choose image files only."
              : type === "video"
                ? "Choose supported video files only."
                : "Choose supported audio files only.",
          );
          return;
        }
        updateMediaFormUi();
        return;
      }
      const wrap = $("#media-file-preview-wrap");
      const img = $("#media-file-preview");
      if (type === "map" && file && wrap && img) {
        img.src = URL.createObjectURL(file);
        wrap.hidden = false;
      } else if (wrap) {
        wrap.hidden = true;
        if (img) img.removeAttribute("src");
      }
      updateMediaFormUi();
    });

    const markMediaPreviewLoaded = (el) => {
      el?.closest?.(".admin-media-list__preview")?.classList.add("is-loaded");
    };
    document.addEventListener(
      "load",
      (e) => {
        const el = e.target;
        if (
          el?.classList?.contains("admin-media-list__image") ||
          el?.classList?.contains("admin-media-list__player")
        ) {
          markMediaPreviewLoaded(el);
        }
      },
      true,
    );
    document.addEventListener(
      "loadeddata",
      (e) => {
        const el = e.target;
        if (el?.classList?.contains("admin-media-list__player")) {
          markMediaPreviewLoaded(el);
        }
      },
      true,
    );
    document.addEventListener(
      "error",
      (e) => {
        const el = e.target;
        if (
          el?.classList?.contains("admin-media-list__image") ||
          el?.classList?.contains("admin-media-list__player")
        ) {
          markMediaPreviewLoaded(el);
        }
      },
      true,
    );

    document.addEventListener("click", (e) => {
      if (
        mediaBrowserSuggestOpen &&
        !e.target.closest(".admin-search")
      ) {
        mediaBrowserSuggestOpen = false;
        mediaBrowserSuggestIndex = -1;
        document
          .querySelector(".admin-search__dropdown")
          ?.setAttribute("hidden", "");
      }
    });

    document.addEventListener("click", async (e) => {
      const mediaMenuTrigger = e.target.closest(
        ".admin-media-list__menu-trigger",
      );
      if (mediaMenuTrigger) {
        e.preventDefault();
        const menu = mediaMenuTrigger.closest(".admin-media-list__menu");
        const panel = menu?.querySelector(".admin-media-list__menu-panel");
        const shouldOpen = panel?.hidden;
        $$(".admin-media-list__menu-panel").forEach((openPanel) => {
          openPanel.hidden = true;
          openPanel
            .closest(".admin-media-list__menu")
            ?.querySelector(".admin-media-list__menu-trigger")
            ?.setAttribute("aria-expanded", "false");
        });
        if (panel && shouldOpen) {
          panel.hidden = false;
          mediaMenuTrigger.setAttribute("aria-expanded", "true");
        }
        return;
      }

      if (!e.target.closest(".admin-media-list__menu")) {
        $$(".admin-media-list__menu-panel:not([hidden])").forEach((panel) => {
          panel.hidden = true;
          panel
            .closest(".admin-media-list__menu")
            ?.querySelector(".admin-media-list__menu-trigger")
            ?.setAttribute("aria-expanded", "false");
        });
      }

      const viewer = $("#admin-media-viewer");
      if (viewer && !viewer.hidden) {
        if (
          e.target.closest("[data-close-admin-media-viewer]") ||
          e.target === viewer
        ) {
          e.preventDefault();
          closeAdminMediaViewer();
          return;
        }
        const viewerNav = e.target.closest("[data-admin-media-viewer-nav]");
        if (viewerNav) {
          e.preventDefault();
          navigateAdminMediaViewer(
            viewerNav.dataset.adminMediaViewerNav === "prev" ? -1 : 1,
          );
          return;
        }
      }

      const mediaViewerTarget = e.target.closest("[data-admin-viewer-index]");
      if (
        mediaViewerTarget &&
        !e.target.closest("audio, video") &&
        (!e.target.closest("button") ||
          e.target.closest(".admin-media-list__view-title"))
      ) {
        e.preventDefault();
        const rawIndex = mediaViewerTarget.dataset.adminViewerIndex;
        let viewerIndex = Number(rawIndex);
        if (typeof rawIndex === "string" && rawIndex.includes(":")) {
          const [viewerKey, pos] = rawIndex.split(":");
          siteMediaViewerItems = libraryViewerItems[viewerKey] || [];
          viewerIndex = Number(pos);
        }
        openAdminMediaViewer(
          viewerIndex,
          mediaViewerTarget.matches("button")
            ? mediaViewerTarget
            : mediaViewerTarget
                .closest(".admin-media-list__item")
                ?.querySelector(".admin-media-list__view-title"),
        );
        return;
      }

      const mediaBrowserBack = e.target.closest("[data-media-browser-back]");
      if (mediaBrowserBack) {
        e.preventDefault();
        closeInlineMediaBrowser();
        return;
      }

      const mediaShowMore = e.target.closest("[data-media-show-more]");
      if (mediaShowMore) {
        e.preventDefault();
        mediaBrowserVisible += MEDIA_BROWSER_PAGE;
        const siteId = $("#site-id")?.value?.trim();
        const list = $("#site-media-list");
        if (siteId && list) renderInlineMediaBrowser(siteId, list);
        return;
      }

      const openMediaFolder = e.target.closest("[data-open-media-folder]");
      if (openMediaFolder) {
        e.preventDefault();
        openInlineMediaBrowser(openMediaFolder.dataset.openMediaFolder);
        return;
      }

      const addMediaType = e.target.closest("[data-add-media-type]");
      if (addMediaType) {
        e.preventDefault();
        e.stopPropagation();
        handleOpenAddMedia(addMediaType.dataset.addMediaType);
        return;
      }

      const viewModel = e.target.closest("[data-view-model]");
      if (viewModel) {
        e.preventDefault();
        e.stopPropagation();
        void openModelViewerModal(viewModel.dataset.viewModel);
        return;
      }

      const viewMap = e.target.closest("[data-view-map]");
      if (viewMap) {
        e.preventDefault();
        e.stopPropagation();
        const siteId = viewMap.dataset.viewMap;
        const site = MatiAdminStore.getSiteById(siteId);
        if (site && site.cover) {
          const cover = site.cover;
          const mapUrl =
            typeof MatiAdminUploads !== "undefined" &&
            MatiAdminUploads.isUploadUri?.(cover)
              ? await MatiAdminUploads.createObjectUrl(cover)
              : adminMediaUrl(cover);
          window.open(mapUrl || cover, "_blank");
        } else {
          showToast("No site map to view.");
        }
        return;
      }

      const closeLightbox = e.target.closest(
        "#galLightboxClose, .gal-lightbox-backdrop",
      );
      if (closeLightbox) {
        e.preventDefault();
        e.stopPropagation();
        const box = $("#galLightbox");
        const media = $("#galLightboxMedia");
        if (media) {
          media.innerHTML = "";
        }
        if (box) {
          box.classList.remove("active");
          document.body.style.overflow = "";
          document.body.style.overflowY = "auto";
        }
        // Return to photo collection modal if it exists
        const photoModal = $("#photoCollectionModal");
        if (photoModal && !photoModal.hidden) {
          document.body.style.overflow = "hidden";
        } else {
          // Clear global lightbox state only if photo modal is not open
          window.currentLightboxPhotos = null;
          window.currentLightboxIndex = 0;
          window.currentLightboxSiteName = null;
        }
        return;
      }

      const closePhotoCollection = e.target.closest(
        "[data-close-photo-collection], .admin-modal-backdrop",
      );
      if (closePhotoCollection) {
        e.preventDefault();
        e.stopPropagation();
        const modal = $("#photoCollectionModal");
        if (modal) {
          modal.hidden = true;
          modal.classList.remove("active");
          document.body.style.overflow = "";
          document.body.style.overflowY = "auto";
          window.currentLightboxPhotos = null;
          window.currentLightboxSiteName = null;
        }
        return;
      }

      const photoItem = e.target.closest(".photo-collection-item");
      if (photoItem && window.currentLightboxPhotos) {
        e.preventDefault();
        e.stopPropagation();
        const index = parseInt(photoItem.dataset.photoIndex, 10);
        window.currentLightboxIndex = index;
        showAdminLightbox();
        return;
      }

      const viewPhotos = e.target.closest("[data-view-photos]");
      if (viewPhotos) {
        e.preventDefault();
        e.stopPropagation();
        const siteId = viewPhotos.dataset.viewPhotos;
        const site = MatiAdminStore.getSiteById(siteId);
        if (site) {
          const photos = MatiAdminStore.getSiteMedia(siteId).filter(
            (m) => m.type === "photo",
          );
          if (photos.length > 0) {
            // Show photo collection modal
            showPhotoCollectionModal(site, photos);
          } else {
            showToast("No photographs to view.");
          }
        }
        return;
      }

      // Lightbox navigation handlers
      const lightboxPrev = e.target.closest("#galLightboxPrev");
      if (lightboxPrev && window.currentLightboxPhotos) {
        e.preventDefault();
        e.stopPropagation();
        window.currentLightboxIndex =
          (window.currentLightboxIndex -
            1 +
            window.currentLightboxPhotos.length) %
          window.currentLightboxPhotos.length;
        showAdminLightbox();
        return;
      }

      const lightboxNext = e.target.closest("#galLightboxNext");
      if (lightboxNext && window.currentLightboxPhotos) {
        e.preventDefault();
        e.stopPropagation();
        window.currentLightboxIndex =
          (window.currentLightboxIndex + 1) %
          window.currentLightboxPhotos.length;
        showAdminLightbox();
        return;
      }

      const manageSite = e.target.closest("button[data-edit-site]");
      if (manageSite) {
        e.preventDefault();
        e.stopPropagation();
        openSiteModal(manageSite.dataset.editSite);
        return;
      }

      const heritageCard = e.target.closest(
        ".admin-heritage-card[data-edit-site]",
      );
      if (heritageCard && !e.target.closest("button")) {
        openSiteModal(heritageCard.dataset.editSite);
        return;
      }

      const closeModelViewer = e.target.closest("[data-close-model-viewer]");
      if (closeModelViewer) {
        e.preventDefault();
        e.stopPropagation();
        closeModelViewerModal();
        return;
      }
      if (e.target.id === "model-viewer-modal") {
        closeModelViewerModal();
        return;
      }
      const addBuilt = e.target.closest("[data-add-built-site]");
      if (addBuilt) {
        openSiteModal(null);
        return;
      }
      const editMedia = e.target.closest("[data-edit-media]");
      if (editMedia) {
        const siteId = $("#site-id").value.trim();
        openMediaModal(editMedia.dataset.editMedia, siteId);
        return;
      }
      const deleteMedia = e.target.closest("[data-delete-media]");
      if (deleteMedia) {
        const media = MatiAdminStore.getAllMedia().find(
          (item) => item.id === deleteMedia.dataset.deleteMedia,
        );
        if (!media) {
          showToast("Could not find that media item.");
          return;
        }
        const mediaTypeLabel =
          media.type === "photo"
            ? "photograph"
            : TYPE_LABELS[media.type] || "media item";
        const confirmed = await confirmAction({
          title: `Remove ${mediaTypeLabel}?`,
          message: `Remove “${media.title || mediaTypeLabel}” from this heritage site?`,
          confirmLabel: "Remove",
        });
        if (!confirmed) return;
        const result = await MatiAdminStore.deleteMedia(media.id);
        if (typeof result !== "number" || result < 1) {
          showToast("Could not remove the media item.");
          return;
        }
        refreshSiteViews(media.siteId);
        showToast(
          media.type === "photo"
            ? "Photograph removed."
            : "Media item removed.",
        );
        return;
      }
      if (e.target.closest("[data-close-modal]")) {
        if (e.target.closest("#media-modal")) {
          void requestCloseMediaModal();
        } else if (e.target.closest("#site-media-browser-modal")) {
          closeSiteMediaBrowser();
        } else if (e.target.closest("#site-modal")) {
          void requestCloseSiteModal();
        } else {
          closeAllModals();
        }
        return;
      }
      if (e.target.id === "admin-confirm-modal") {
        closeConfirmModal(false);
        return;
      }
      if (e.target.id === "media-modal") {
        void requestCloseMediaModal();
        return;
      }
      if (e.target.id === "site-media-browser-modal") {
        closeSiteMediaBrowser();
        return;
      }
      if (
        e.target.id === "site-modal" &&
        $("#site-media-browser-modal") &&
        !$("#site-media-browser-modal").hidden
      ) {
        return;
      }
      if (
        e.target.id === "site-modal" &&
        $("#media-modal") &&
        !$("#media-modal").hidden
      ) {
        return;
      }
      if (e.target.id === "site-unsaved-modal") {
        closeSiteUnsavedModal("cancel");
        return;
      }
      if (e.target.id === "site-modal") {
        void requestCloseSiteModal();
        return;
      }
      if (e.target.classList.contains("admin-modal")) {
        closeAllModals();
      }
    });

    $("#btn-add-site")?.addEventListener("click", () => openSiteModal(null));

    $("#site-form")?.addEventListener("submit", saveSiteForm);
    $("#btn-delete-site")?.addEventListener("click", async () => {
      const siteId = $("#site-id")?.value?.trim();
      if (!siteId || MatiAdminStore.isDraftSiteId(siteId)) return;

      const removed = await removeSiteFromGallery(siteId);
      if (!removed) return;

      editingSiteId = null;
      closeAllModals();
    });

    // Prevent Enter inside fields from implicitly submitting the form —
    // site info must only save via the Save and Update button.
    $("#site-form")?.addEventListener("keydown", (e) => {
      if (
        e.key === "Enter" &&
        e.target.tagName !== "TEXTAREA" &&
        e.target.type !== "submit"
      ) {
        e.preventDefault();
      }
    });

    $("#btn-retry-site")?.addEventListener("click", () => {
      $("#site-form")?.requestSubmit();
    });

    $("#media-form")?.addEventListener("submit", saveMediaForm);

    $("#media-form")?.addEventListener("keydown", (e) => {
      const target = e.target;
      const nonTextInputTypes = [
        "button",
        "checkbox",
        "file",
        "hidden",
        "radio",
        "reset",
        "submit",
      ];
      if (
        e.key !== "Enter" ||
        target.tagName !== "INPUT" ||
        nonTextInputTypes.includes(target.type)
      ) {
        return;
      }

      e.preventDefault();
      const form = e.currentTarget;
      const saveButton = form.querySelector('button[type="submit"]');
      if (saveButton?.disabled) return;
      if (saveButton) form.requestSubmit(saveButton);
      else form.requestSubmit();
    });
    $("#admin-confirm-cancel")?.addEventListener("click", () => {
      closeConfirmModal(false);
    });
    $("#admin-confirm-ok")?.addEventListener("click", () => {
      closeConfirmModal(true);
    });
    $("#site-unsaved-save")?.addEventListener("click", () => {
      closeSiteUnsavedModal("save");
    });
    $("#site-unsaved-discard")?.addEventListener("click", () => {
      closeSiteUnsavedModal("discard");
    });
    $("#site-unsaved-keep")?.addEventListener("click", () => {
      closeSiteUnsavedModal("cancel");
    });
    document.addEventListener("keydown", (e) => {
      const mediaViewer = $("#admin-media-viewer");
      if (mediaViewer && !mediaViewer.hidden) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeAdminMediaViewer();
          return;
        }
        if (e.key === "Tab") {
          const focusable = [
            ...mediaViewer.querySelectorAll(
              'button:not(:disabled), audio[controls], video[controls]',
            ),
          ].filter((element) => element.offsetParent !== null);
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
          return;
        }
        if (!e.target.closest("audio, video")) {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            navigateAdminMediaViewer(-1);
            return;
          }
          if (e.key === "ArrowRight") {
            e.preventDefault();
            navigateAdminMediaViewer(1);
            return;
          }
        }
      }
      if (e.key !== "Escape") return;
      const confirmRoot = $("#admin-confirm-modal");
      if (confirmRoot && !confirmRoot.hidden) {
        e.preventDefault();
        closeConfirmModal(false);
        return;
      }
      const unsavedRoot = $("#site-unsaved-modal");
      if (unsavedRoot && !unsavedRoot.hidden) {
        e.preventDefault();
        closeSiteUnsavedModal("cancel");
        return;
      }
      if ($("#media-modal") && !$("#media-modal").hidden) {
        e.preventDefault();
        closeMediaModal();
        return;
      }
      if (
        $("#site-media-browser-modal") &&
        !$("#site-media-browser-modal").hidden
      ) {
        e.preventDefault();
        closeSiteMediaBrowser();
        return;
      }
      if ($("#site-modal") && !$("#site-modal").hidden) {
        e.preventDefault();
        void requestCloseSiteModal();
      }
    });

    $("#report-generate-modal-close")?.addEventListener("click", () => {
      const modal = $("#report-generate-modal");
      if (modal) modal.hidden = true;
    });

    async function runGenerateReport(useModal = true) {
      if (reportGenerationRunning) return;
      reportGenerationRunning = true;
      const generateButton = $("#btn-generate-report");
      const exportButton = $("#btn-export-csv");
      const loadingIndicator = $("#report-loading-indicator");
      const modal = $("#report-generate-modal");
      const modalDialog = modal?.querySelector(".admin-report-modal__dialog");
      const modalStatus = $("#report-generate-modal-status");
      const modalBar = $("#report-generate-modal-bar");
      const modalPercent = $("#report-generate-modal-percent");
      const modalError = $("#report-generate-modal-error");
      const modalActions = $("#report-generate-modal-actions");
      const modalProgress = modal?.querySelector(
        ".admin-report-modal__progress",
      );
      const setModalProgress = (percent) => {
        const clamped = Math.min(100, Math.max(0, percent));
        if (modalBar) modalBar.style.width = `${clamped}%`;
        if (modalPercent) modalPercent.textContent = `${Math.round(clamped)}%`;
        modalProgress?.setAttribute("aria-valuenow", String(Math.round(clamped)));
      };
      const setModalStatus = (message) => {
        if (modalStatus) modalStatus.textContent = message;
      };

      try {
        if (generateButton) {
          generateButton.disabled = true;
          generateButton.setAttribute("aria-busy", "true");
          if (useModal) {
            generateButton.classList.add("is-generating");
            if (loadingIndicator) loadingIndicator.hidden = false;
          }
        }
        generatedReport = null;
        reportExportReady = false;
        exportButton.disabled = true;
        $("#report-results").hidden = true;
        $("#report-not-generated").hidden = true;
        $("#report-skeleton").hidden = false;
        $("#report-initial-empty").hidden = true;
        $("#report-generated-at").hidden = true;

        if (useModal && modal) {
          modalDialog?.classList.remove("is-success", "is-error");
          if (modalError) {
            modalError.hidden = true;
            modalError.textContent = "";
          }
          if (modalActions) modalActions.hidden = true;
          setModalStatus("Preparing report data...");
          setModalProgress(0);
          modal.hidden = false;
        }
        setReportStatus("Generating report...", "loading");
        const report = await fetchReportData((percent, message) => {
          if (useModal) {
            setModalProgress(percent);
            if (message) setModalStatus(message);
          }
          if (message) setReportStatus(message, "loading");
        });
        if (useModal) setModalProgress(100);
        renderReport(
          report.counts,
          report.users,
          report.leaderboard,
          report.generatedAt,
          report.heritageSites,
        );
        generatedReport = report;
        reportExportReady = useModal;
        exportButton.disabled = !reportExportReady;
        $("#report-skeleton").hidden = true;
        $("#report-results").hidden = false;
        if (useModal) {
          setModalStatus("Report generated successfully.");
          modalDialog?.classList.add("is-success");
          window.setTimeout(() => {
            if (modal) modal.hidden = true;
            setModalProgress(0);
          }, 900);
        }
        setReportStatus("Report generated successfully.", "success");
        if (useModal) showToast("Report generated successfully.");
      } catch (error) {
        console.error("Error generating report:", error);
        $("#report-results").hidden = true;
        $("#report-skeleton").hidden = true;
        $("#report-initial-empty").hidden = false;
        const message =
          error?.message || "Could not generate the report. Please try again.";
        if (useModal) {
          setModalStatus("Report generation failed.");
          modalDialog?.classList.add("is-error");
          if (modalError) {
            modalError.textContent = message;
            modalError.hidden = false;
          }
          if (modalActions) modalActions.hidden = false;
        }
        setReportStatus(message, "error");
        showToast("Could not generate the report. Please try again.");
      } finally {
        reportGenerationRunning = false;
        if (generateButton) {
          generateButton.disabled = false;
          generateButton.removeAttribute("aria-busy");
          generateButton.classList.remove("is-generating");
        }
        if (loadingIndicator) loadingIndicator.hidden = true;
        const skeleton = $("#report-skeleton");
        if (skeleton) skeleton.hidden = true;
      }
    }

    $("#btn-generate-report")?.addEventListener("click", () => {
      const silent = silentNextReportGeneration;
      silentNextReportGeneration = false;
      void runGenerateReport(!silent);
    });

    $("#btn-export-csv")?.addEventListener("click", () => {
      void exportCurrentReport();
    });

    window.addEventListener("beforeprint", () => {
      window.dispatchEvent(new Event("resize"));
    });

    $("#btn-print-report")?.addEventListener("click", () => {
      if (!generatedReport) {
        setReportStatus(
          reportGenerationRunning
            ? "Report data is still loading. Please try printing again shortly."
            : "Report data is unavailable. Reopen Reports and try again.",
          reportGenerationRunning ? "loading" : "error",
        );
        return;
      }
      window.dispatchEvent(new Event("resize"));
      window.print();
    });

    $("#report-panel")?.addEventListener("click", (event) => {
      const printBtn = event.target.closest("[data-print-site-report]");
      if (printBtn) {
        void printSiteReport(printBtn.dataset.printSiteReport);
        return;
      }

      const pdfBtn = event.target.closest("[data-download-site-report]");
      if (pdfBtn) {
        void downloadSiteReportPdf(pdfBtn.dataset.downloadSiteReport);
      }
    });
  }

  function bindModelCardDragDrop(container) {
    const cards = container.querySelectorAll(".admin-model-card--empty");
    if (!cards.length) return;

    cards.forEach((card) => {
      if (card.dataset.dragBound) return;
      card.dataset.dragBound = "true";

      const cardType = card.dataset.addMediaType || "model3d";
      const isMap = cardType === "map";
      const isModel = cardType === "model3d";
      const isPhoto = cardType === "photo";
      const isVideo = cardType === "video";
      const isAudio = cardType === "audio";

      const titleEl = card.querySelector(".admin-model-card__title");
      const originalTitle =
        titleEl?.textContent ||
        (isMap
          ? "No Site Map Available"
          : isPhoto
            ? "No Photographs Available"
            : isVideo
              ? "No Videos Available"
              : isAudio
                ? "No Audio Recordings Available"
                : "No 3D Model Available");
      const dropLabel = card.querySelector(".admin-model-card__drop-label");
      const descEl = card.querySelector(".admin-model-card__desc");
      const uploadIcon = card.querySelector(".admin-model-card__drop-icon");
      const defaultBtnIcon = card.querySelector(
        "button > svg:not(.admin-model-card__drop-icon)",
      );

      const isValidFile = (file) => {
        if (isMap) {
          return file.type.startsWith("image/");
        }
        if (isModel) {
          return file.name.toLowerCase().endsWith(".glb");
        }
        if (isPhoto) {
          return file.type.startsWith("image/");
        }
        if (isVideo) {
          return (
            file.type.startsWith("video/") ||
            /\.(mp4|webm|mov)$/i.test(file.name)
          );
        }
        if (isAudio) {
          return (
            file.type.startsWith("audio/") ||
            /\.(mp3|wav|ogg|m4a)$/i.test(file.name)
          );
        }
        return false;
      };

      const updateDropState = (isOver, isValid = false) => {
        const state = isOver ? (isValid ? "valid" : "invalid") : "idle";
        if (card.dataset.dropState === state) return;
        card.dataset.dropState = state;

        card.classList.toggle("is-dragover", isOver && isValid);
        const isInvalid = isOver && !isValid;
        card.classList.toggle("is-dragover-invalid", isInvalid);
        if (isInvalid) {
          card.classList.remove("is-dragover-invalid");
          void card.offsetWidth;
          card.classList.add("is-dragover-invalid");
        }

        if (titleEl) {
          titleEl.textContent = isInvalid ? "Invalid file type" : originalTitle;
        }
        if (descEl) {
          descEl.textContent = isInvalid
            ? isMap
              ? "Please drop a valid image file for the site map."
              : isPhoto
                ? "Please drop valid image files for photographs."
                : isVideo
                  ? "Please drop a valid video file."
                  : isAudio
                    ? "Please drop a valid audio file."
                    : "Please drop a valid .glb 3D model file."
            : isMap
              ? "Upload a site map to preview and manage it here."
              : isPhoto
                ? "Upload photographs to preview and manage them here."
                : isVideo
                  ? "Upload videos to preview and manage them here."
                  : isAudio
                    ? "Upload audio recordings to preview and manage them here."
                    : "Upload a 3D model to preview and manage it here.";
        }
        if (dropLabel && descEl) {
          dropLabel.style.display = isOver && isValid ? "block" : "none";
        }
        if (uploadIcon) {
          uploadIcon.style.display =
            isOver && isValid ? "inline-block" : "none";
        }
        if (defaultBtnIcon) {
          defaultBtnIcon.style.display =
            isOver && isValid ? "none" : "inline-block";
        }
      };

      card.addEventListener("dragover", (e) => {
        e.preventDefault();
        const hasFile = e.dataTransfer.types.includes("Files");
        const file = hasFile ? e.dataTransfer.items[0]?.getAsFile() : null;
        updateDropState(true, file ? isValidFile(file) : hasFile);
      });

      card.addEventListener("dragleave", (e) => {
        if (!card.contains(e.relatedTarget)) {
          updateDropState(false);
        }
      });

      card.addEventListener("drop", async (e) => {
        e.preventDefault();
        updateDropState(false);

        const droppedFiles = [...(e.dataTransfer?.files || [])];
        const acceptsMultiple = isPhoto || isVideo || isAudio;
        const acceptedFiles = acceptsMultiple
          ? droppedFiles.filter((file) => mediaFileMatchesType(cardType, file))
          : droppedFiles.filter(isValidFile).slice(0, 1);
        if (
          !acceptedFiles.length ||
          (!acceptsMultiple && droppedFiles.length !== 1) ||
          (acceptsMultiple && acceptedFiles.length !== droppedFiles.length)
        ) {
          card.classList.add("is-dragover-invalid");
          if (titleEl) titleEl.textContent = "Invalid file type";
          if (descEl)
            descEl.textContent = isMap
              ? "Please drop a valid image file for the site map."
              : isPhoto
                ? "Please drop valid image files for photographs."
                : isVideo
                  ? "Please drop a valid video file."
                  : isAudio
                    ? "Please drop a valid audio file."
                    : "Please drop a valid .glb 3D model file.";
          setTimeout(() => card.classList.remove("is-dragover-invalid"), 1200);
          return;
        }

        let siteId =
          $("#media-site-id").value ||
          editingSiteId ||
          $("#site-id")?.value?.trim();
        if (!siteId) {
          const saved = await ensureSiteDraft();
          if (!saved) {
            showToast("Could not prepare this site for upload.");
            return;
          }
          siteId = saved.id;
        }

        const site = MatiAdminStore.getSiteById(siteId);
        if (!site) {
          showToast("Could not find this site. Save the site and try again.");
          return;
        }

        const transfer = new DataTransfer();
        acceptedFiles.forEach((file) => transfer.items.add(file));

        openMediaModal(null, siteId, cardType);

        const fileInput = $("#media-file");
        if (!fileInput) return;
        fileInput.files = transfer.files;
        const mediaTypeSelect = $("#media-type");
        if (mediaTypeSelect) mediaTypeSelect.value = cardType;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        updateMediaFormUi();
      });
    });
  }

  function init() {
    const mediaModal = $("#media-modal");
    removeUnusedDashboardSections();
    injectStyles(["photoPile", "modelCard"]);
    if (mediaModal) document.body.appendChild(mediaModal);

    bindEvents();
    bindSiteFormUi();

    if (typeof MatiAdminMap !== "undefined") {
      MatiAdminMap.setSiteSelectHandler((siteId) => {
        openSiteModal(siteId);
      });
    }

    const boot = async () => {
      if (typeof MatiAdminAuth?.requireAdmin === "function") {
        const allowed = await MatiAdminAuth.requireAdmin();
        if (!allowed) return;
      }
      syncAdminProfile(
        typeof MatiAuth !== "undefined" ? MatiAuth.getSession?.() || {} : {},
      );

      await loadAdminCatalog();
      // Push any existing admin drag/reorder so visitor gallery matches.
      if (typeof MatiAdminStore?.syncAllMediaOrdersToSupabase === "function") {
        const orderSync = await MatiAdminStore.syncAllMediaOrdersToSupabase();
        if (orderSync && orderSync.ok === false && orderSync.synced === 0) {
          if (orderSync.reason !== "not_configured") {
            console.warn("Gallery media order sync failed", orderSync.error);
            showToast(
              "Could not sync gallery photo order. Run the sort_order migration in Supabase.",
            );
          }
        }
      }
      if (typeof MatiAdminStore?.refreshLeaderboard === "function") {
        await MatiAdminStore.refreshLeaderboard({ force: true });
      }
      ensureCatalogLive();
      ensureLeaderboardLive();
      ensureVisitorLive();

      // Check for URL query parameters for direct site focus
      const urlParams = new URLSearchParams(window.location.search);
      const focusSiteId = urlParams.get("focusSite");
      const userNavigated = currentView !== "dashboard";

      if (focusSiteId && !userNavigated) {
        // Navigate to map view and focus on the site
        setView("location");
        if (typeof MatiAdminMap !== "undefined") {
          MatiAdminMap.setCategoryFilter("built");
          void MatiAdminMap.refresh().then(() => {
            setTimeout(() => {
              MatiAdminMap.focusSite(focusSiteId);
            }, 300);
          });
        }
        // Clean up URL parameter
        urlParams.delete("focusSite");
        const newUrl = new URL(window.location);
        newUrl.search = urlParams.toString();
        window.history.replaceState({}, "", newUrl);
      } else if (!userNavigated) {
        setView("dashboard", {}, { skipDashboardRefresh: true });
      }
    };

    void boot();
  }

  window.MatiAdminUi = {
    openGalleryMediaModal(mediaId, siteId, presetType) {
      openMediaModal(mediaId, siteId, presetType);
    },
    showToast(message) {
      showToast(message);
    },
    confirmAction(options) {
      return confirmAction(options);
    },
    runDeleteProgress(task, options) {
      return runDeleteProgress(task, options);
    },
    onMediaDeleted(siteId) {
      void renderDashboard();
      renderHeritage();
      if (siteId) renderSiteMediaList(siteId);
    },
    removeSite(siteId) {
      return removeSiteFromGallery(siteId);
    },
  };

  function showPhotoCollectionModal(site, photos) {
    // Create or get the photo collection modal
    let modal = $("#photoCollectionModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "photoCollectionModal";
      modal.className = "admin-modal";
      modal.innerHTML = `
        <div class="admin-modal-backdrop" style="background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(8px);"></div>
        <div class="admin-modal-content" style="max-width: 1400px; height: 85vh; overflow-y: auto; background: rgba(255, 255, 255, 0.95); border-radius: 12px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); position: relative;">
          <button type="button" class="admin-modal-close" data-close-photo-collection style="position: absolute; top: 16px; right: 16px; z-index: 10; font-size: 28px; line-height: 1; color: #6b7280; transition: color 0.2s; background: white; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border: none; cursor: pointer;">&times;</button>
          <div class="admin-modal-header" style="border-bottom: 1px solid #e5e7eb; padding: 20px 24px; padding-right: 60px; display: flex; justify-content: space-between; align-items: center;">
            <h2 class="admin-modal-title" id="photoCollectionTitle" style="font-family: 'Source Sans 3', sans-serif; font-size: 22px; font-weight: 600; color: #1f2937; margin: 0;"></h2>
            <span id="photoCollectionCount" style="font-family: 'Source Sans 3', sans-serif; font-size: 14px; font-weight: 500; color: #6b7280; margin-right: 50px;"></span>
          </div>
          <div class="admin-modal-body" style="padding: 24px;">
            <div class="photo-collection-grid" id="photoCollectionGrid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px;"></div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    // Set title and count
    const titleEl = $("#photoCollectionTitle");
    const countEl = $("#photoCollectionCount");
    if (titleEl) {
      titleEl.textContent = escapeHtml(site.name);
    }
    if (countEl) {
      countEl.textContent = `${photos.length} photograph${photos.length !== 1 ? "s" : ""}`;
    }

    // Build photo grid with gallery-style design
    const gridEl = $("#photoCollectionGrid");
    if (gridEl) {
      gridEl.innerHTML = photos
        .map(
          (photo, index) => `
        <div class="photo-collection-item" data-photo-index="${index}" style="cursor: pointer; position: relative; overflow: hidden; border-radius: 8px; aspect-ratio: 1; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); transition: transform 0.2s, box-shadow 0.2s; background: #f3f4f6;">
          ${instagramEmbedOnly(photo.src) ? instagramIframeHtml(photo.src, "admin-instagram-embed") : `<img src="${escapeHtml(instagramPhotoSrc(photo.src))}" alt="${escapeHtml(photo.title || "Photograph")}" ${mediaImgAttrs}${instagramImgExtras(photo.src)} style="width: 100%; height: 100%; object-fit: cover; transition: transform 0.3s;" />`}
          <div style="position: absolute; bottom: 0; left: 0; right: 0; padding: 10px; background: linear-gradient(to top, rgba(0, 0, 0, 0.7), transparent); color: white; font-size: 12px; font-weight: 500; opacity: 0; transition: opacity 0.2s;">
            ${escapeHtml(photo.title || `Photo ${index + 1}`)}
          </div>
        </div>
      `,
        )
        .join("");

      // Add hover effects via inline styles
      gridEl.querySelectorAll(".photo-collection-item").forEach((item) => {
        item.addEventListener("mouseenter", () => {
          item.querySelector("img").style.transform = "scale(1.05)";
          item.querySelector("div:last-child").style.opacity = "1";
        });
        item.addEventListener("mouseleave", () => {
          item.querySelector("img").style.transform = "scale(1)";
          item.querySelector("div:last-child").style.opacity = "0";
        });
      });
    }

    // Store photos for lightbox navigation
    window.currentLightboxPhotos = photos;
    window.currentLightboxSiteName = site.name;

    // Show modal
    modal.hidden = false;
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function showAdminLightbox() {
    const photos = window.currentLightboxPhotos;
    if (!photos || !photos[window.currentLightboxIndex]) return;

    const photo = photos[window.currentLightboxIndex];
    const box = $("#galLightbox");
    const media = $("#galLightboxMedia");
    const title = $("#galLightboxTitle");
    const meta = $("#galLightboxMeta");
    const prevBtn = $("#galLightboxPrev");
    const nextBtn = $("#galLightboxNext");

    if (!box || !media) return;

    // Set lightbox content using gallery-style HTML
    media.innerHTML = instagramEmbedOnly(photo.src)
      ? `<div class="gal-lightbox-player-wrap">${instagramIframeHtml(photo.src, "admin-instagram-embed admin-instagram-embed--lightbox")}</div>`
      : `<div class="gal-lightbox-player-wrap"><img src="${escapeHtml(instagramPhotoSrc(photo.src))}" alt="${escapeHtml(photo.title || "Photograph")}" decoding="async" ${mediaImgAttrs}${instagramImgExtras(photo.src)} /></div>`;

    if (title) {
      title.textContent = `${escapeHtml(window.currentLightboxSiteName || "Site")} - Photograph ${window.currentLightboxIndex + 1} of ${photos.length}`;
    }

    if (meta) {
      meta.textContent = photo.title ? escapeHtml(photo.title) : "";
      meta.hidden = !photo.title;
    }

    // Show/hide navigation buttons
    const showNav = photos.length > 1;
    if (prevBtn) prevBtn.classList.toggle("is-hidden", !showNav);
    if (nextBtn) nextBtn.classList.toggle("is-hidden", !showNav);

    // Activate lightbox using gallery pattern
    box.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
