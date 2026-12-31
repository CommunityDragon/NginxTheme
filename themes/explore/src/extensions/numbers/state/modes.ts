// Game modes: which ones a page can show, and their names.
import type { Translate } from "../../../lib/dict";
import {
  type GameWord,
  inOrder,
  orderIn,
  spelledOut,
  wordFor,
  wordIn,
} from "../../../lib/words.ts";
import type { Ability, Described } from "./files";

/** Summoner's Rift, whose numbers are the ones without a mode */
export const USUAL_MODE = "CLASSIC";

/** the order the modes are offered in; one that came later is after them */
const ORDER = [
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

/** codes of the files that say nothing to a player, as long as the files have no name for them */
const UNTOLD = /^(?:\{|WIP|(?:RUBY|SNOWURF|FIRSTBLOOD|STRAWBERRY)(?:_|$))/;

/** the modes to show of those in the files, each once */
const offered = (modes: string[], words: GameWord[]) =>
  inOrder(orderIn(words, "mode", ORDER), modes).filter(
    (mode) => !UNTOLD.test(mode) || wordIn(words, "mode", mode)?.name,
  );

/** the modes that have a number or a text of their own for something */
export const differentIn = (thing: Described, words: GameWord[] = []) =>
  offered(Object.keys(thing.modes ?? {}), words);

/** something that is in some modes only */
interface Played {
  playedIn: string[];
  /** false for an item nobody can buy */
  inStore?: boolean;
}

/** the modes to choose from: the usual one and those where one of the things is different */
export function modesOf(things: (Described | Ability)[], words: GameWord[] = []): string[] {
  const all = things.flatMap((thing) => [
    thing,
    ...("shapes" in thing && thing.shapes ? thing.shapes : []),
  ]);
  const different = offered(
    all.flatMap(({ modes = {} }) => Object.keys(modes)),
    words,
  ).filter((mode) => mode !== USUAL_MODE);
  return different.length > 0 ? [USUAL_MODE, ...different] : [];
}

/** the modes that have any of the things of a list */
export const modesWith = (list: Played[], words: GameWord[] = []) =>
  offered(
    list.flatMap(({ playedIn, inStore = true }) => (inStore ? playedIn : [])),
    words,
  );

/** modes with items of their own, which a champion can be worked out with */
const WITH_ITEMS = [USUAL_MODE, "ARAM", "CHERRY"];

/** the modes to work a champion out in */
export const modesForChampion = (abilities: Ability[], words: GameWord[] = []) =>
  offered([...WITH_ITEMS, ...modesOf(abilities, words)], words);

/** whether a mode has it */
export const isIn = ({ playedIn, inStore = true }: Played, mode: string) =>
  inStore && playedIn.includes(mode);

/** the modes that have it, for people to read */
export const toldModes = ({ playedIn }: Played, words: GameWord[] = []) => offered(playedIn, words);

/** "Arena" */
export const modeName = (mode: string, t: Translate, words: GameWord[] = []) =>
  wordFor(t, "mode", mode.toLowerCase(), wordIn(words, "mode", mode)?.name || spelledOut(mode));
