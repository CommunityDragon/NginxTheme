// The ranked tiers, lowest first, what they are called, and whether the wings video may play.
import { inOrder, ownText, spelledOut } from "../../../lib/words.ts";

/** the ladder as we know it */
const TIERS = [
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

/** those that the folder has an emblem-<tier>.png for; one that the game got later is at the end */
export const tiersIn = (emblems: Iterable<string>) => inOrder(TIERS, emblems);

/** a tier's name in the page's language, or the word in the name of its file */
export const tierName = (translate: (key: string) => string, tier: string) =>
  ownText(translate, `emblem.tier.${tier}`) ?? spelledOut(tier);

/** the wings video plays only where reduced motion is not asked for */
export const allowsMotion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
