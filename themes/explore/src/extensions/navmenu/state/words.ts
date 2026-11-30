// Words and icons the phone menu writes into its markup.

/** a UI word, English until the dictionary is in */
export const word = (key: string, fallback: string) => window.CD?.t?.(key, fallback) ?? fallback;

/** a sprite icon, as markup */
export const icon = (name: string) => `<svg class=i><use href=#i-${name} /></svg>`;
