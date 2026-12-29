// The texts as they stand on the page: a section for each group, in it a card for each champion or one for
// all, and in that a part for each ability, item, rune …
import { TEXT_GROUPS, type TextGroup } from "./text-keys.ts";
import { type TextEntry, type TextFate, type Title, type Titles, titleId } from "./texts.ts";

/** a text, with every key that has the same one */
export interface TextRow {
  fate: TextFate;
  from: string;
  to: string;
  keys: string[];
}

/** the texts of one ability, item or rune; without a title what belongs to nothing with a name */
export interface TextPart {
  id: string;
  title?: Title;
  /** of an ability */
  slot?: string;
  rows: TextRow[];
}

export interface TextCard {
  id: string;
  /** a champion */
  title?: Title;
  /** the mode the champion is a copy for */
  mode?: string;
  parts: TextPart[];
}

export interface TextSection {
  group: TextGroup;
  /** the texts in it */
  count: number;
  /** the rows in it: the same text is one row */
  rowCount: number;
  cards: TextCard[];
}

function groupedBy<Thing>(things: Thing[], idOf: (thing: Thing) => string) {
  const groups = new Map<string, Thing[]>();
  for (const thing of things) {
    const id = idOf(thing);
    const group = groups.get(id);
    if (group) {
      group.push(thing);
    } else {
      groups.set(id, [thing]);
    }
  }
  return groups;
}

/** the order of a champion's abilities; what is about the champion as a whole comes first */
const SLOTS = ["", "P", "Q", "W", "E", "R"];

/** where an entry stands: its card and its part, and what they are sorted by */
interface Place {
  card: string;
  part: string;
  cardTitle?: Title;
  title?: Title;
}

function placeOf({ subject }: TextEntry, titles: Titles): Place {
  const { group, champion = "", slot = "", mode = "", thing = "" } = subject;
  const ofChampion = titles.get(titleId("champions", champion));
  if (group === "champions" && champion) {
    return {
      card: `${champion}/${mode}`,
      part: slot,
      cardTitle: ofChampion ?? { name: champion },
      title: slot ? titles.get(titleId(group, champion, slot)) : undefined,
    };
  }
  if (champion) {
    return { card: "", part: champion, title: ofChampion ?? { name: champion } };
  }

  const title = titles.get(titleId(group, thing));
  // an item always has a number, whatever it is called
  const isNumbered = group === "items" && thing !== "";
  return {
    card: "",
    part: title || isNumbered ? thing : "",
    title: title ?? (isNumbered ? { name: thing, isNumber: true } : undefined),
  };
}

/** `byName` compares two names in the language they are in */
export function sectionsOf(
  entries: TextEntry[],
  titles: Titles,
  byName: (one: string, other: string) => number,
): TextSection[] {
  const byGroup = groupedBy(entries, ({ subject }) => subject.group);

  return TEXT_GROUPS.flatMap((group) => {
    const own = byGroup.get(group) ?? [];
    if (own.length === 0) {
      return [];
    }
    const placed = own.map((entry) => ({ entry, place: placeOf(entry, titles) }));
    const cards = [...groupedBy(placed, ({ place }) => place.card)].map(([id, inCard]) => ({
      id,
      title: inCard[0].place.cardTitle,
      mode: id.split("/")[1] || undefined,
      parts: partsOf(inCard, group, byName),
    }));

    // what belongs to nobody comes last
    cards.sort(
      (one, other) =>
        Number(one.id === "") - Number(other.id === "") ||
        byName(one.title?.name ?? "", other.title?.name ?? "") ||
        byName(one.id, other.id),
    );
    const rowCount = cards
      .flatMap(({ parts }) => parts)
      .reduce((sum, { rows }) => sum + rows.length, 0);
    return [{ group, count: own.length, rowCount, cards }];
  });
}

function partsOf(
  placed: { entry: TextEntry; place: Place }[],
  group: TextGroup,
  byName: (one: string, other: string) => number,
): TextPart[] {
  const isAbilities = group === "champions";
  const parts = [...groupedBy(placed, ({ place }) => place.part)].map(([id, inPart]) => ({
    id,
    title: inPart[0].place.title,
    slot: isAbilities && id ? id : undefined,
    rows: rowsOf(inPart.map(({ entry }) => entry)),
  }));
  return parts.sort((one, other) => {
    if (isAbilities) {
      return SLOTS.indexOf(one.id) - SLOTS.indexOf(other.id);
    }
    return (
      lastness(one) - lastness(other) || byName(one.title?.name ?? "", other.title?.name ?? "")
    );
  });
}

/** what has a name comes first, then what has only a number */
function lastness({ id, title }: TextPart) {
  if (id === "") {
    return 2;
  }
  return title?.isNumber ? 1 : 0;
}

/** in the order of the keys; empty texts last */
function rowsOf(entries: TextEntry[]): TextRow[] {
  const rows = new Map<string, TextRow>();
  const sorted = [...entries].sort((one, other) => (one.key < other.key ? -1 : 1));
  for (const { key, fate, from, to } of sorted) {
    const id = `${fate}\n${from}\n\n${to}`;
    const row = rows.get(id);
    if (row) {
      row.keys.push(key);
    } else {
      rows.set(id, { fate, from, to, keys: [key] });
    }
  }

  const isEmpty = ({ from, to }: TextRow) => from.trim() === "" && to.trim() === "";
  const all = [...rows.values()];
  return [...all.filter((row) => !isEmpty(row)), ...all.filter(isEmpty)];
}

/** the first rows of a section, in their cards and parts */
export function firstRows(cards: TextCard[], limit: number): TextCard[] {
  let left = limit;
  const shown: TextCard[] = [];
  for (const card of cards) {
    const parts: TextPart[] = [];
    for (const part of card.parts) {
      if (left <= 0) {
        break;
      }
      parts.push(part.rows.length > left ? { ...part, rows: part.rows.slice(0, left) } : part);
      left -= part.rows.length;
    }
    if (parts.length > 0) {
      shown.push({ ...card, parts });
    }
  }
  return shown;
}
