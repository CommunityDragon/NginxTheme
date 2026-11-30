// The visitor's own lists: pins (the details panel's Pin, cd.pins) and recently opened folders
// (cd.recent)

export const stored = (CD: CDGlobal, k: string): string[] => {
  try {
    const l = JSON.parse(CD.getStored(k) || "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};
export const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
