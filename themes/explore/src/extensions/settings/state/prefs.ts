// cd.prefs: the row density and header art switches, as the boot script reads them.

export type Prefs = { compact?: boolean; noart?: boolean };

export function readPrefs(CD: CDGlobal): Prefs {
  try {
    return JSON.parse(CD.getStored("cd.prefs") || "{}") || {};
  } catch {
    return {};
  }
}
