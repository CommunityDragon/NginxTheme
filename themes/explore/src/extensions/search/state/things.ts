// What a search finds by name next to files: champions, abilities, items, runes and augments, League's skins,
// skin lines, icons, emotes and wards, the traits and collectibles of Teamfight Tactics, the cards, relics, powers,
// adventures and collectibles of Legends of Runeterra, 2XKO's fighters, moves, skins and collectibles, and
// VALORANT's agents, skins and collectibles. Pure: the names come from the server's lists (./use-things.ts reads them).
import {
  betterFit,
  type Fit,
  type Folded,
  fitOf,
  fold,
  partOf,
  START,
  searchFit,
  WHOLE,
  WORDS,
  wordsOf,
} from "../../../lib/name-fit.ts";
import { nearestName } from "../../../lib/nearest-name.ts";
import { withoutLevel } from "../../../lib/tft-collection.ts";
import { placeIn } from "../../../lib/words.ts";
import type { Span } from "./types";

/** one entry of cdragon/names/<language>.json, or of cdragon/collectibles/ for what players of League and of Teamfight
 *  Tactics collect */
export interface Thing {
  /** "champion", "item": a game can get more of them */
  kind: string;
  /** "ahri", "3078", "01DE012"; an ability has its champion's, a move its fighter's in front of its own:
   *  "ahri/foxfire_blast", and so has an agent's ability: "wushu/Q". A colour of a skin, which only its id
   *  finds (./id-thing.ts), has the skin's */
  key: string;
  /** an ability's key, P for a passive; Teamfight Tactics has one for each champion, without a key */
  slot?: string;
  name: string;
  /** when that is another name */
  english?: string;
  search?: string[];
  /** a champion's title or traits, the champion of an ability, the tree of a rune, the regions of a card,
   *  the collection of a guardian, the nickname of a fighter, the fighter of a move, a skin or a collectible, an agent's role */
  about?: string;
  /** of an augment of Teamfight Tactics, a skin or a collectible of 2XKO */
  tier?: string;
  icon?: string;
  /** it is of cdragon/collectibles/, which has pages of its own */
  isCollected?: boolean;
}

/** a thing whose name fits, and how it shows */
export interface Match {
  thing: Thing;
  name: Span;
}

interface Entry {
  thing: Thing;
  name: Folded;
  english: Folded;
  aliases?: string[];
  about: Folded;
}

/** the list, ready to be searched */
export type Names = Entry[];

/** what is found with the name of whom it belongs to in front: "ahri charm", "ahri foxfire" */
const isOfSomebody = ({ kind }: Thing) => kind === "ability" || kind === "move";

export const readNames = (things: Thing[]): Names =>
  things.map((thing) => ({
    thing,
    name: fold(thing.name),
    english: fold(thing.english),
    aliases: thing.search?.map((word) => fold(word).text),
    about: fold(isOfSomebody(thing) ? thing.about : ""),
  }));

/** the moves and titles of 2XKO have no picture: they get that of the fighter they are of */
export function withFaces(things: Thing[]): Thing[] {
  const faces = new Map(
    things.filter(({ kind }) => kind === "fighter").map(({ name, icon }) => [name, icon]),
  );
  return things.map((thing) =>
    thing.icon ? thing : { ...thing, icon: faces.get(thing.about ?? "") },
  );
}

/** of a legend and a boom of Teamfight Tactics the first level, which leads to the others */
export function withoutLevels(things: Thing[]): Thing[] {
  const looks = new Map<string, Thing>();
  for (const thing of things) {
    const key = withoutLevel(thing.key);
    const id = `${thing.kind} ${key}`;
    looks.set(id, looks.get(id) ?? { ...thing, key });
  }
  return [...looks.values()];
}

/** VALORANT's names say an ability's key only in its id, and a skin line or a bundle that came back is there once for
 *  each time: the first one leads to the others */
export function readyForSearch(things: Thing[]): Thing[] {
  const known = new Set<string>();
  return things.flatMap((thing) => {
    const { kind, key, name } = thing;
    if (kind === "ability") {
      const [, slot] = key.split("/");
      return [{ ...thing, slot: slot === "passive" ? "P" : slot }];
    }
    if (kind !== "theme" && kind !== "bundle") {
      return [thing];
    }
    const said = `${kind} ${name}`;
    const isKnown = known.has(said);
    known.add(said);
    return isKnown ? [] : [thing];
  });
}

/** "ahri q", "ahri charm": the champion or fighter, and the ability's key or a part of its name */
function abilityFit({ thing, name, about }: Entry, words: string[]): Fit | undefined {
  const slot = thing.slot?.toLowerCase();
  const others = words.filter((word) => !partOf(about, word));
  if (others.length === 0 || others.length === words.length) {
    return undefined;
  }
  const parts = others.map((word) => (word === slot ? undefined : partOf(name, word)));
  const fits = others.every((word, index) => word === slot || parts[index] !== undefined);
  return fits ? { rank: WORDS, parts: parts.filter((part) => part !== undefined) } : undefined;
}

/** the English name, a champion's name in the files ("monkeyking"), the code on a card: nothing to mark in
 *  the name */
function otherFit({ thing, english }: Entry, words: string[]): Fit | undefined {
  const fit = fitOf(english, words);
  const other = fit && { rank: fit.rank, parts: [] };
  const asked = words.join("");
  if (thing.kind === "card" && thing.key.toLowerCase() === asked) {
    return { rank: WHOLE, parts: [] };
  }
  if (
    thing.kind === "unit" &&
    thing.key.replaceAll("_", "").startsWith(asked.replaceAll("_", ""))
  ) {
    return betterFit(other, { rank: START, parts: [] });
  }
  const isAlias = thing.kind === "champion" && thing.key.startsWith(asked);
  return isAlias ? betterFit(other, { rank: START, parts: [] }) : other;
}

const bestFit = (entry: Entry, words: string[]) =>
  betterFit(
    betterFit(fitOf(entry.name, words), otherFit(entry, words)),
    searchFit(entry.aliases, words),
  ) ?? abilityFit(entry, words);

/** the parts of the name to mark, in the name as it is written */
const spanOf = ({ thing, name }: Entry, { parts }: Fit): Span => ({
  text: thing.name,
  start: 0,
  end: thing.name.length,
  ranges: parts.flatMap(([start, end]) => [name.from[start], name.from[end - 1] + 1]),
});

/** what only a file's name or path has */
const IS_PATH = /[\\*_]|\.\w/;
/** a path has it too, but so does K/DA */
const SLASH = "/";
/** the files stay in sight below them */
const MOST = 4;

/** what people look for most comes first, and a kind that is new after all others */
const KINDS = [
  "champion",
  "fighter",
  "agent",
  "weapon",
  "theme",
  "line",
  "move",
  "skin",
  "bundle",
  "fuse",
  "stage",
  "finisher",
  "pass",
  "event",
  "season",
  "card",
  "trait",
  "relic",
  "item",
  "rune",
  "ability",
  "augment",
  "power",
  "adventure",
  "legend",
  "arena",
  "boom",
  "portal",
  "guardian",
  "board",
  "cardback",
  "taunt",
  "sticker",
  "icon",
  "emote",
  "ward",
  "title",
  "clothes",
  "map",
  "spray",
  "buddy",
  "flex",
  "rank",
  "mode",
  "border",
  "banner",
  "trophy",
  "shield",
  "currency",
];

const byKind = (a: Thing, b: Thing) =>
  placeIn(KINDS, a.kind) - placeIn(KINDS, b.kind) || a.name.length - b.name.length;

/** the few things that fit a search best */
export function thingsFor(names: Names, query: string): Match[] {
  const words = wordsOf(query);
  if (words.length === 0 || IS_PATH.test(query)) {
    return [];
  }

  const isName = ({ name }: Thing) => !query.includes(SLASH) || name.includes(SLASH);
  const found = names.flatMap((entry) => {
    const fit = isName(entry.thing) && bestFit(entry, words);
    return fit ? [{ entry, fit }] : [];
  });
  found.sort((a, b) => a.fit.rank - b.fit.rank || byKind(a.entry.thing, b.entry.thing));
  return found
    .slice(0, MOST)
    .map(({ entry, fit }) => ({ thing: entry.thing, name: spanOf(entry, fit) }));
}

/** a name that is nearly what was typed, "" for none */
export const nearestThing = (names: Names, query: string) =>
  IS_PATH.test(query)
    ? ""
    : nearestName(
        query,
        names.map(({ thing, name }) => ({ name: thing.name, folded: name })),
      );
