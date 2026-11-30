/** a JSON string list kept in localStorage through CD (cd.pins, cd.recent); [] when absent or broken */
export const readList = (k: string): string[] => {
  try {
    return JSON.parse(window.CD.getStored(k) || "[]");
  } catch {
    return [];
  }
};
