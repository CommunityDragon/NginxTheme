// What a search finds by name next to files: champions, abilities, items, runes and augments, League's skins,
// skin lines, icons, emotes and wards, the traits of Teamfight Tactics, the cards, relics, powers,
// adventures and collectibles of Legends of Runeterra, 2XKO's fighters, moves, skins and collectibles, and
// VALORANT's agents, skins and collectibles. Pure: the names come from the server's lists (./use-things.ts reads them).
import type { Span } from "./types";

/** one entry of cdragon/names/<language>.json, or of cdragon/collectibles/ for what players of League collect */
export interface Thing {
  kind:
    | "champion"
    | "ability"
    | "trait"
    | "item"
    | "rune"
    | "augment"
    | "card"
    | "relic"
    | "power"
    | "adventure"
    | "guardian"
    | "board"
    | "cardback"
    | "fighter"
    | "move"
    | "skin"
    | "taunt"
    | "sticker"
    | "title"
    | "clothes"
    | "emote"
    | "finisher"
    | "stage"
    | "fuse"
    | "agent"
    | "weapon"
    | "theme"
    | "spray"
    | "buddy"
    | "border"
    | "flex"
    | "map"
    | "mode"
    | "rank"
    | "shield"
    | "currency"
    | "line"
    | "icon"
    | "ward"
    | "banner"
    | "trophy";
  /** "ahri", "3078", "01DE012"; an ability has its champion's, a move its fighter's in front of its own:
   *  "ahri/foxfire_blast", and so has an agent's ability: "wushu/Q" */
  key: string;
  /** an ability's key, P for a passive; Teamfight Tactics has one for each champion, without a key */
  slot?: string;
  name: string;
  /** when that is another name */
  english?: string;
  /** a champion's title or traits, the champion of an ability, the tree of a rune, the regions of a card,
   *  the collection of a guardian, the nickname of a fighter, the fighter of a move, a skin or a collectible, an agent's role */
  about?: string;
  /** of an augment of Teamfight Tactics, a skin or a collectible of 2XKO */
  tier?: string;
  icon?: string;
  /** what players of League collect, which has pages of its own */
  isCollected?: boolean;
}

/** a thing whose name fits, and how it shows */
export interface Match {
  thing: Thing;
  name: Span;
}

/** a text without what people leave out: accents, apostrophes, capitals */
interface Folded {
  text: string;
  /** where each letter was in the text before */
  from: number[];
  /** where the words start */
  starts: Set<number>;
}

interface Entry {
  thing: Thing;
  name: Folded;
  english: Folded;
  about: Folded;
}

/** the list, ready to be searched */
export type Names = Entry[];

const LETTER = /[\p{L}\p{N}]/u;
const JOINS = /['’`.]/;
/** scripts that write no spaces between words */
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

/** "Kai'Sa" is "kaisa", one word; "Nunu & Willump" is "nunuwillump" with two */
function fold(text = ""): Folded {
  const from: number[] = [];
  const starts = new Set<number>();
  let folded = "";
  let isInside = false;

  for (let at = 0; at < text.length; at++) {
    if (!LETTER.test(text[at])) {
      isInside &&= JOINS.test(text[at]);
      continue;
    }
    if (!isInside) {
      starts.add(folded.length);
    }
    isInside = true;

    const plain = text[at].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    for (const letter of plain) {
      folded += letter;
      from.push(at);
    }
  }
  return { text: folded, from, starts };
}

/** what is found with the name of whom it belongs to in front: "ahri charm", "ahri foxfire" */
const isOfSomebody = ({ kind }: Thing) => kind === "ability" || kind === "move";

export const readNames = (things: Thing[]): Names =>
  things.map((thing) => ({
    thing,
    name: fold(thing.name),
    english: fold(thing.english),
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

/** VALORANT's names say an ability's key only in its id, and a skin line that came back is there once for each
 *  time: the first one leads to the others */
export function readyForSearch(things: Thing[]): Thing[] {
  const lines = new Set<string>();
  return things.flatMap((thing) => {
    const { kind, key, name } = thing;
    if (kind === "ability") {
      const [, slot] = key.split("/");
      return [{ ...thing, slot: slot === "passive" ? "P" : slot }];
    }
    if (kind !== "theme") {
      return [thing];
    }
    const isKnown = lines.has(name);
    lines.add(name);
    return isKnown ? [] : [thing];
  });
}

/** a part of a folded text, [start, end) */
type Part = [number, number];

/** where a word of the query is in a name: at the start of a word, or anywhere without spaces */
function partOf(name: Folded, word: string): Part | undefined {
  const isAnywhere = NO_SPACES.test(word);
  for (let at = name.text.indexOf(word); at >= 0; at = name.text.indexOf(word, at + 1)) {
    if (isAnywhere || name.starts.has(at)) {
      return [at, at + word.length];
    }
  }
  return undefined;
}

/** how well a name fits, the lowest best */
interface Fit {
  rank: number;
  parts: Part[];
}

const WHOLE = 0;
const START = 1;
const WORDS = 2;

/** the name is the text, starts with it, or has all its words */
function fitOf(name: Folded, words: string[]): Fit | undefined {
  const asked = words.join("");
  if (name.text.startsWith(asked)) {
    return { rank: name.text === asked ? WHOLE : START, parts: [[0, asked.length]] };
  }
  const parts = words.map((word) => partOf(name, word));
  return parts.every((part) => part !== undefined) ? { rank: WORDS, parts } : undefined;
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
  if (fit) {
    return { rank: fit.rank, parts: [] };
  }
  const asked = words.join("");
  if (thing.kind === "card" && thing.key.toLowerCase() === asked) {
    return { rank: WHOLE, parts: [] };
  }
  const isAlias = thing.kind === "champion" && thing.key.startsWith(asked);
  return isAlias ? { rank: START, parts: [] } : undefined;
}

const bestFit = (entry: Entry, words: string[]) =>
  fitOf(entry.name, words) ?? otherFit(entry, words) ?? abilityFit(entry, words);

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
/** one letter fits too much, unless it is a whole syllable */
const LEAST_LETTERS = 2;
/** the files stay in sight below them */
const MOST = 4;

/** what people look for most comes first */
const KINDS = [
  "champion",
  "fighter",
  "agent",
  "weapon",
  "theme",
  "line",
  "move",
  "skin",
  "fuse",
  "stage",
  "finisher",
  "card",
  "trait",
  "relic",
  "item",
  "rune",
  "ability",
  "augment",
  "power",
  "adventure",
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
  KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.name.length - b.name.length;

/** the few things that fit a search best */
export function thingsFor(names: Names, query: string): Match[] {
  const words = query
    .split(/\s+/)
    .map((word) => fold(word).text)
    .filter((word) => word !== "");
  const letters = words.join("");
  const isTooShort = letters.length < LEAST_LETTERS && !NO_SPACES.test(letters);
  if (isTooShort || IS_PATH.test(query)) {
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
