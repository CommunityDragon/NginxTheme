// The rune data the view reads (perkstyles.json, perks.json), the paths' order and their tints.

/** a rune, as perks.json has it */
export interface Perk {
  id: number;
  name: string;
  iconPath: string;
  shortDesc: string;
  longDesc: string;
}

/** a row of runes in a path */
export interface Slot {
  type: string;
  slotLabel: string;
  perks: number[];
}

/** a path (Precision, Domination...), as perkstyles.json has it */
export interface Style {
  id: number;
  name: string;
  tooltip: string;
  iconPath: string;
  slots: Slot[];
}

/** the paths in the client's order; any other path goes last */
export const PATH_ORDER = [8000, 8100, 8200, 8400, 8300];

/** each path's colour (--sc); var(--g) for one not listed */
export const PATH_TINTS: Record<number, string> = {
  8000: "#c8aa6e",
  8100: "#d44242",
  8200: "#9faafc",
  8400: "#a1d586",
  8300: "#49aab9",
};
