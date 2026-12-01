// The visitor's own lists: pins (the details panel's Pin, cd.pins) and recently opened folders
// (cd.recent)

/** a list kept in localStorage, [] when it is missing or broken */
export const storedList = (CD: CDGlobal, key: string): string[] => {
  try {
    const list = JSON.parse(CD.getStored(key) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

/** a URL-encoded text decoded, or as it is when it cannot be */
export const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};
