// The new, changed and removed texts of a patch: what the filters leave of them, and how they stand on the
// page, by what they are about.
import { folded } from "../../../lib/fold.ts";
import { isGenerated, type Subject, type TextGroup } from "./text-keys.ts";
import { plainText } from "./text-markup.ts";

export const TEXT_FATES = ["added", "changed", "removed"] as const;

/** what happened to a text */
export type TextFate = (typeof TEXT_FATES)[number];

/** cdragon/texts/changes/lol/<language>.json */
export interface TextsFile {
  added: Record<string, string>;
  changed: Record<string, { from: string; to: string }>;
  removed: Record<string, string>;
}

export interface TextEntry {
  key: string;
  fate: TextFate;
  /** "" for a new text */
  from: string;
  /** "" for a removed one */
  to: string;
  subject: Subject;
  /** the game puts it together from other texts */
  isGenerated: boolean;
}

/** what a champion, an ability, an item and so on is called, and its picture */
export interface Title {
  name: string;
  picture?: string;
  /** nobody knows its name, only its number */
  isNumber?: boolean;
}

/** titles by titleId */
export type Titles = ReadonlyMap<string, Title>;

/** "champions/ahri", "champions/ahri/Q", "items/3078" */
export const titleId = (group: TextGroup, ...parts: string[]) => [group, ...parts].join("/");

/** the picked filters; "" and false for all of them */
export interface TextFilters {
  group: TextGroup | "";
  fate: TextFate | "";
  hasGenerated: boolean;
}

/** every text of the file */
export function readTexts(file: TextsFile, subjectOf: (key: string) => Subject): TextEntry[] {
  const entry = (key: string, fate: TextFate, from: string, to: string): TextEntry => ({
    key,
    fate,
    from,
    to,
    subject: subjectOf(key),
    isGenerated: isGenerated(key),
  });
  return [
    ...Object.entries(file.added).map(([key, text]) => entry(key, "added", "", text)),
    ...Object.entries(file.changed).map(([key, { from, to }]) => entry(key, "changed", from, to)),
    ...Object.entries(file.removed).map(([key, text]) => entry(key, "removed", text, "")),
  ];
}

/** a key that ends like this holds the name of what it is about */
const NAME_KEY = /^(?:perk_displayname|game_item_displayname|item_\d+_name|.*_(?:name|title)$)/;

/** the titles of what the names of the patch do not have, from the texts themselves */
export function withOwnTitles(entries: TextEntry[], titles: Titles): Titles {
  const all = new Map(titles);
  for (const { key, from, to, subject, isGenerated: isDouble } of entries) {
    const { group, thing } = subject;
    if (!thing || isDouble || !NAME_KEY.test(key)) {
      continue;
    }
    const id = titleId(group, thing);
    const name = plainText(to || from);
    if (name && !name.includes("\n") && !all.has(id)) {
      all.set(id, { name });
    }
  }
  return all;
}

/** what the things are called that an entry is about */
function namesOf({ subject }: TextEntry, titles: Titles) {
  const { group, champion, slot, thing } = subject;
  const own = thing ? titles.get(titleId(group, thing)) : undefined;
  const person = champion ? titles.get(titleId("champions", champion)) : undefined;
  const ability = champion && slot ? titles.get(titleId("champions", champion, slot)) : undefined;
  return [own, person, ability].map((title) => title?.name ?? "");
}

const TAGS = /<[^<>]*>/g;

/** a search in the keys, the texts and the names of what they are about */
export function createTextSearch(entries: TextEntry[], titles: Titles) {
  let places: string[] | undefined;

  const placeOf = (entry: TextEntry) => {
    const texts = [entry.from, entry.to].map((text) => text.replace(TAGS, " "));
    return folded([entry.key, ...namesOf(entry, titles), ...texts].join("\n"));
  };

  return function found(typed: string) {
    const word = folded(typed.trim());
    if (word === "") {
      return entries;
    }
    places ??= entries.map(placeOf);
    const all = places;
    return entries.filter((_, index) => all[index].includes(word));
  };
}

/** the entries that fit, and how many there would be with another choice of each filter */
export function narrowed(entries: TextEntry[], filters: TextFilters) {
  const { group, fate, hasGenerated } = filters;
  const groups = new Map<TextGroup, number>();
  const fates = new Map<TextFate, number>();
  let generated = 0;
  const more = <Key>(counts: Map<Key, number>, key: Key) =>
    counts.set(key, (counts.get(key) ?? 0) + 1);

  const shown = entries.filter((entry) => {
    const isInGroup = group === "" || entry.subject.group === group;
    const isOfFate = fate === "" || entry.fate === fate;
    if (entry.isGenerated) {
      generated += isInGroup && isOfFate ? 1 : 0;
      if (!hasGenerated) {
        return false;
      }
    }
    if (isOfFate) {
      more(groups, entry.subject.group);
    }
    if (isInGroup) {
      more(fates, entry.fate);
    }
    return isInGroup && isOfFate;
  });
  return { shown, groups, fates, generated };
}
