// Recent searches and opened files, kept in localStorage.
const STORAGE_KEY = "cd.search.recent";
const MAX_RECENT = 6;

/** what cd.search.recent holds (stored: keep its fields) */
export interface Recent {
  /** recent searches, newest first */
  q: string[];
  /** recently opened file and folder URLs, newest first */
  f: string[];
}

/** the stored recents (none when missing or unreadable) */
export const loadRecent = (): Recent => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      q: Array.isArray(stored.q) ? stored.q : [],
      f: Array.isArray(stored.f) ? stored.f : [],
    };
  } catch {
    return { q: [], f: [] };
  }
};

/** stores the recents (skipped when storage is not available) */
export const saveRecent = (recent: Recent) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
  } catch {}
};

/** notes a search and the URL it opened ("" for none to keep), newest first, MAX_RECENT of each */
export const remember = (query: string, url: string) => {
  const recent = loadRecent();
  const trimmed = query.trim();
  if (trimmed) {
    recent.q = [trimmed, ...recent.q.filter((earlier) => earlier !== trimmed)].slice(0, MAX_RECENT);
  }
  if (url) {
    recent.f = [url, ...recent.f.filter((earlier) => earlier !== url)].slice(0, MAX_RECENT);
  }
  saveRecent(recent);
};
