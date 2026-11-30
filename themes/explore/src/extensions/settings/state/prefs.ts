// cd.prefs: the row density and header art switches, as the boot script reads them.

/** the stored switches (persisted in cd.prefs: keep the keys); a switch that is off is left out */
export type Prefs = { compact?: boolean; noart?: boolean };

/** cd.prefs, or no switches when it is missing or unreadable */
export function readPrefs(CD: CDGlobal): Prefs {
  try {
    return JSON.parse(CD.getStored("cd.prefs") || "{}") || {};
  } catch {
    return {};
  }
}
