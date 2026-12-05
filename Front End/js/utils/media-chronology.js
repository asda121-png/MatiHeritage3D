/* Shared year extraction and chronological ordering for heritage media.
 * Year filters share metadata, title, and filename fallbacks. Photographs
 * sort newest -> oldest by Date Taken / Published; undated items stay last.
 */
(function () {
  const MONTH_NAMES = {
    january: 1,
    february: 2,
    march: 3,
    april: 4,
    may: 5,
    june: 6,
    july: 7,
    august: 8,
    september: 9,
    october: 10,
    november: 11,
    december: 12,
  };
  const UNKNOWN_YEAR = "__year_unknown__";

  function yearOf(item) {
    const meta = item?.year || item?.date || "";
    const fromText = (text) => {
      const match = String(text || "").match(/\b(19|20)\d{2}s?\b/);
      return match ? match[0] : "";
    };
    if (meta) return fromText(meta);
    const srcName = String(item?.src || "").split("/").pop();
    return fromText(item?.title) || fromText(srcName);
  }

  function matchesYear(item, yearFilter) {
    if (!yearFilter) return true;
    const year = yearOf(item);
    return yearFilter === UNKNOWN_YEAR ? !year : year === yearFilter;
  }

  function compareYearLabels(a, b) {
    if (a === UNKNOWN_YEAR) return 1;
    if (b === UNKNOWN_YEAR) return -1;
    return parseInt(b, 10) - parseInt(a, 10);
  }

  function dateSortKey(item) {
    const raw = String(item?.year || item?.date || "").trim();
    if (!raw) return null;

    let year = 0;
    let month = 1;
    let day = 1;

    let match = raw.match(/(\d{4})\s*[-/.]\s*(\d{1,2})(?:\s*[-/.]\s*(\d{1,2}))?/);
    if (match) {
      // YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD (also YYYY-MM)
      year = Number(match[1]);
      month = Number(match[2]);
      day = Number(match[3] || 1);
    } else {
      match = raw.match(/(\d{1,2})\s*[-/]\s*(\d{1,2})\s*[-/]\s*((?:19|20)\d{2})/);
      if (match) {
        // MM/DD/YYYY or DD-MM-YYYY style
        month = Number(match[1]);
        day = Number(match[2]);
        year = Number(match[3]);
      } else {
        match = raw.match(
          /([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+((?:19|20)\d{2})/,
        );
        if (match && MONTH_NAMES[match[1].toLowerCase()]) {
          month = MONTH_NAMES[match[1].toLowerCase()];
          day = Number(match[2]);
          year = Number(match[3]);
        } else {
          const parsed = Date.parse(raw);
          if (!Number.isNaN(parsed)) {
            const d = new Date(parsed);
            year = d.getUTCFullYear();
            month = d.getUTCMonth() + 1;
            day = d.getUTCDate();
          } else {
            const yearOnly = raw.match(/(?:19|20)\d{2}/);
            if (!yearOnly) return null;
            year = Number(yearOnly[0]);
          }
        }
      }
    }

    if (!year || year < 1800 || year > 2200) return null;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return year * 10000 + month * 100 + day;
  }

  function compare(a, b) {
    const ka = dateSortKey(a);
    const kb = dateSortKey(b);
    if (ka == null && kb == null) return 0;
    if (ka == null) return 1;
    if (kb == null) return -1;
    return kb - ka;
  }

  function sort(items) {
    return [...(items || [])].sort(compare);
  }

  window.MatiMediaChronology = {
    UNKNOWN_YEAR,
    compare,
    compareYearLabels,
    dateSortKey,
    matchesYear,
    sort,
    yearOf,
  };
})();
