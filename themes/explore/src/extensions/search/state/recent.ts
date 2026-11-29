// Recent searches and opened files, kept in localStorage.
const KEY = "cd.search.recent";
const MAX = 6;
export interface Recent {
  q: string[];
  f: string[];
}
export const loadRecent = (): Recent => {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      q: Array.isArray(r.q) ? r.q : [],
      f: Array.isArray(r.f) ? r.f : [],
    };
  } catch {
    return { q: [], f: [] };
  }
};
export const saveRecent = (r: Recent) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {}
};
export const remember = (q: string, url: string) => {
  const r = loadRecent();
  const qs = q.trim();
  if (qs) r.q = [qs, ...r.q.filter((x) => x !== qs)].slice(0, MAX);
  r.f = [url, ...r.f.filter((x) => x !== url)].slice(0, MAX);
  saveRecent(r);
};
