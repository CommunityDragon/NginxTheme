// Where the 3D models of Teamfight Tactics are (src/extensions/models), for the pages that link to them.

/** the versions that have them; the extension's manifest has the same list */
const VERSIONS = /^tft\/(?:latest|pbe|19\.(?:[2-9]|\d\d+)|[2-9]\d\.\d+)$/;

/** whether the version ("tft/latest") has them and the visitor did not turn the page off */
export const hasModels = (version: string) =>
  VERSIONS.test(version) && !window.CD.disabledExtensions.models;

/** the page of one of them: of a model by its key, or of a champion by the one it has on the page of the set */
export const modelPageUrl = (version: string, key: string) =>
  `/${version}/?view=models&model=${key}`;
