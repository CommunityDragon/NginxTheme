// The ranked tiers, lowest first, what they are called, and whether the wings video may play.
import { HttpError } from "../../../lib/http-error.ts";
import { serviceUrl } from "../../../lib/service-url.ts";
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

/** the address of each tier's emblem-<tier>.png in a folder */
export async function readEmblems(folder: string) {
  const url = serviceUrl("json", folder);
  const response = await fetch(url);
  if (!response.ok) {
    throw new HttpError(url, response.status);
  }
  const files: { name: string }[] = await response.json();
  return new Map(
    files.flatMap(({ name }) => {
      const tier = /^emblem-(\w+)\.png$/.exec(name)?.[1].toLowerCase();
      return tier ? [[tier, folder + name] as const] : [];
    }),
  );
}

/** those that the folder has an emblem-<tier>.png for; one that the game got later is at the end */
export const tiersIn = (emblems: Iterable<string>) => inOrder(TIERS, emblems);

/** a tier's name in the page's language, or the word in the name of its file */
export const tierName = (translate: (key: string) => string, tier: string) =>
  ownText(translate, `emblem.tier.${tier}`) ?? spelledOut(tier);

/** the wings video plays only where reduced motion is not asked for */
export const allowsMotion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
