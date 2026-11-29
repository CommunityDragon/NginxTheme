// Words and icons the phone menu writes into its markup.

/** a UI word, English until the dictionary is in */
export const word = (k: string, en: string) => window.CD?.t?.(k, en) ?? en;

/** a sprite icon, as markup */
export const icon = (n: string) => `<svg class=i><use href=#i-${n} /></svg>`;
