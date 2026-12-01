// The ranked tiers, lowest first, and whether the wings video may play.

/** the tiers in ladder order: the ones this folder has an emblem-<tier>.png for are shown */
export const TIERS = [
  "iron",
  "bronze",
  "silver",
  "gold",
  "platinum",
  "emerald",
  "diamond",
  "master",
  "grandmaster",
  "challenger",
];

/** the wings video plays only where reduced motion is not asked for */
export const allowsMotion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
