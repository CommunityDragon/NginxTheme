// Game modes: which ones a page can show, and their names.
import type { Translate } from "../../../lib/dict";
import type { Ability, Described } from "./files";

/** Summoner's Rift, whose numbers are the ones without a mode */
export const USUAL_MODE = "CLASSIC";

/** the modes with a name people know, in the order they are offered */
const KNOWN = [
  USUAL_MODE,
  "SWIFTPLAY",
  "ARAM",
  "KIWI",
  "CHERRY",
  "URF",
  "ONEFORALL",
  "ULTBOOK",
  "NEXUSBLITZ",
  "BRAWL",
  "JADE",
  "KIWI_JADE",
];

/** the modes that have a number or a text of their own for something */
export const differentIn = (thing: Described): string[] =>
  KNOWN.filter((mode) => thing.modes?.[mode] !== undefined);

/** something that is in some modes only */
interface Played {
  playedIn: string[];
  /** false for an item nobody can buy */
  inStore?: boolean;
}

/** the modes to choose from: the usual one and those where one of the things is different, or, for a
 *  whole list, those that have any of it */
export function modesOf(things: (Described | Ability)[], list?: Played[]): string[] {
  if (list) {
    return KNOWN.filter((mode) => list.some((one) => isIn(one, mode)));
  }
  const all = things.flatMap((thing) => [
    thing,
    ...("shapes" in thing && thing.shapes ? thing.shapes : []),
  ]);
  const different = new Set(all.flatMap(differentIn));
  different.delete(USUAL_MODE);
  return different.size > 0 ? [USUAL_MODE, ...KNOWN.filter((mode) => different.has(mode))] : [];
}

/** modes with items of their own, which a champion can be worked out with */
const WITH_ITEMS = [USUAL_MODE, "ARAM", "CHERRY"];

/** the modes to work a champion out in */
export function modesForChampion(abilities: Ability[]) {
  const different = modesOf(abilities);
  return KNOWN.filter((mode) => different.includes(mode) || WITH_ITEMS.includes(mode));
}

/** whether a mode has it */
export const isIn = ({ playedIn, inStore = true }: Played, mode: string) =>
  inStore && playedIn.includes(mode);

/** the modes with a name that have it */
export const knownModes = ({ playedIn }: Played) => KNOWN.filter((mode) => playedIn.includes(mode));

export const modeName = (mode: string, t: Translate) => t(`mode_${mode.toLowerCase()}`);
