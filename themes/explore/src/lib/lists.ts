// The JSON string lists kept in localStorage (cd.pins, cd.recent).

/** a JSON string list read through CD.getStored; [] when absent or broken */
export const readList = (key: string): string[] => {
  try {
    return JSON.parse(window.CD.getStored(key) || "[]");
  } catch {
    return [];
  }
};
