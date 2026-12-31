// The lists of the page: what the filters and the typed text leave of a kind, under a heading for each game mode.

import type { Translate } from "../../../lib/dict.ts";
import { type Entry, filtered, filtersAmong } from "../../../lib/filtered.ts";
import { folded } from "../../../lib/fold.ts";
import { modeName as nameOfMode } from "../../../lib/mode-names.ts";
import { FILTERS, type FilterName, type Filters, type Kind } from "./address.ts";
import type { Listed, ListedScreen, Lists } from "./files.ts";

/** what belongs to one game mode, or to none of them */
export interface Group {
  /** the makers' folder of the mode, "" for the game itself */
  id: string;
  kind: Kind;
  things: Listed[];
}

/** what a list is asked for */
export interface Question {
  kind: Kind;
  filters: Filters;
  text: string;
  /** the game that the page is about: "lol" or "tft" */
  game: string;
}

/** what the files do not say a game for belongs to League, which had an interface before the other one */
const FIRST_GAME = "lol";

/** what the typed text looks in: a picture is known by its screens too */
const textOf = ({ thing }: Listed) =>
  "screens" in thing ? `${thing.id} ${thing.screens.join(" ")}` : thing.id;

/** the things of a list as the files have them, those that lie beside each other in the game together */
export const entriesOf = <K extends Kind>(kind: K, things: Lists[K]): Entry<Listed>[] =>
  things.map((thing) => {
    const listed = { kind, thing } as Listed;
    const name = folded(thing.name);
    return { thing: listed, name, text: `${name} ${textOf(listed)}` };
  });

/** what each filter compares with */
const valuesOf = ({ thing }: Listed): Record<FilterName, string[]> => ({
  game: [thing.game ?? FIRST_GAME],
  patch: thing.news ? [thing.news] : [],
  mode: thing.mode ? [thing.mode] : [],
  on: "screens" in thing ? thing.screens : [],
});

/** all of the typed words have to be there, in any order. Names with a word that starts like one of them come first */
function matching(entries: Entry<Listed>[], typed: string) {
  const words = folded(typed).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return entries;
  }

  const placeOf = ({ name, text }: Entry<Listed>) => {
    if (words.every((word) => ` ${name}`.includes(` ${word}`))) {
      return 0;
    }
    if (words.every((word) => name.includes(word))) {
      return 1;
    }
    return words.every((word) => text.includes(word)) ? 2 : 3;
  };
  const places: Entry<Listed>[][] = [[], [], [], []];
  for (const entry of entries) {
    places[placeOf(entry)].push(entry);
  }
  return places.slice(0, 3).flat();
}

/** without a filter for the game it is the page's own. A screen can show pictures of the other one */
function foundIn(entries: Entry<Listed>[], { kind, filters, text, game }: Question) {
  const picked = filtersAmong(FILTERS[kind], filters);
  const own = picked.on ? {} : { game: [game] };
  return filtered(matching(entries, text), valuesOf, { filters: { ...own, ...picked }, text: "" });
}

/** the things under their headings, the game's own first; what a text finds is together */
export function groupsOf(entries: Entry<Listed>[], question: Question): Group[] {
  const { kind, text } = question;
  const groups = new Map<string, Group>([["", { id: "", kind, things: [] }]]);
  const isTogether = text.trim() !== "";
  for (const listed of foundIn(entries, question)) {
    const id = isTogether ? "" : (listed.thing.mode ?? "");
    const group = groups.get(id) ?? { id, kind, things: [] };
    group.things.push(listed);
    groups.set(id, group);
  }
  return [...groups.values()].filter(({ things }) => things.length > 0);
}

/** what a filter can have, with those that the other filters leave */
export function choicesOf(entries: Entry<Listed>[], name: FilterName, question: Question) {
  const { [name]: picked = [], ...filters } = question.filters;
  const left = name === "game" ? entries.map(({ thing }) => thing) : undefined;
  const things = left ?? foundIn(entries, { ...question, filters, text: "" });
  return [...new Set([...things.flatMap((listed) => valuesOf(listed)[name]), ...picked])];
}

/** The filters of a list. League's page can show the other game too: the patches from before it had versions of its own
 *  have its interface, and there is no other page for it */
export const filtersOf = (kind: Kind, game: string) =>
  FILTERS[kind].filter((name) => name !== "game" || game === FIRST_GAME);

/** a screen's name, and until the list of them is there what its id says */
export const screenName = (screens: Map<string, ListedScreen>, id: string) =>
  screens.get(id.toLowerCase())?.name ?? id;

/** what a mode is called on the page, "" for none */
export const modeName = (t: Translate, mode = "") => (mode ? nameOfMode(t, mode) : "");

/** what is under the name of a picture or a screen: its game, its mode, and what the patch did to it */
export const aboutThing = (t: Translate, { game, mode, news }: Listed["thing"], before: string) =>
  [
    t(`game_${game ?? FIRST_GAME}`),
    modeName(t, mode),
    news && t(`patch_${news}`, { patch: before }),
  ]
    .filter(Boolean)
    .join(" · ");
