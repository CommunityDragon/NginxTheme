// What is different between two JSON files, value by value. A list whose entries have a name or an id is
// compared entry by entry, wherever they moved to.
import { align } from "./align.ts";
import type { Difference, Fate, Group, Side } from "./protocol.ts";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

/** a step on the way to a value: its name, and the game's word for what is there */
interface Step {
  name: string;
  type?: string;
}

interface Found {
  fate: Fate;
  steps: Step[];
  before?: Json;
  after?: Json;
}

const MOST_DIFFERENCES = 6000;
const LONGEST_VALUE = 4000;
/** a list of so many plain values is one value, such as the damage of each rank */
const SHORT_LIST = 60;
/** a text this long is compared word by word */
const SENTENCE = 24;
const SHORT_VALUE = 12;

/** what tells the entries of a list apart, tried in turn; Riot drops the "m" of its older names */
const IDENTITIES = [
  ["id"],
  ["itemId"],
  ["contentId"],
  ["apiName"],
  ["name", "mName"],
  ["key", "mKey"],
  ["path", "mPath"],
];

/** what people call an entry */
const NAMES = ["name", "translatedName", "title", "mName", "apiName", "alias"];

/** the differences in groups, one for each entry of the file that has some */
export function compareJson(before: Json, after: Json): { groups: Group[]; total: number } {
  const found: Found[] = [];
  compare(before, after, [], found);
  return { groups: grouped(found.slice(0, MOST_DIFFERENCES)), total: found.length };
}

const isObject = (value: Json | undefined): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isPlain = (value: Json) => typeof value !== "object" || value === null;

function compare(before: Json, after: Json, steps: Step[], found: Found[]) {
  if (before === after) {
    return;
  }
  if (isObject(before) && isObject(after)) {
    compareObjects(before, after, steps, found);
  } else if (Array.isArray(before) && Array.isArray(after)) {
    compareLists(before, after, steps, found);
  } else {
    found.push({ fate: "changed", steps, before, after });
  }
}

function compareObjects(before: JsonObject, after: JsonObject, steps: Step[], found: Found[]) {
  const oldNames = renamed(before, after);
  const kept = new Set(oldNames.values());
  for (const [name, value] of Object.entries(before)) {
    if (!Object.hasOwn(after, name) && !kept.has(name)) {
      found.push({ fate: "removed", steps: [...steps, stepTo(name, value)], before: value });
    }
  }
  for (const [name, value] of Object.entries(after)) {
    const way = [...steps, stepTo(name, value)];
    const oldName = oldNames.get(name) ?? name;
    if (Object.hasOwn(before, oldName)) {
      compare(before[oldName], value, way, found);
    } else {
      found.push({ fate: "added", steps: way, after: value });
    }
  }
}

/** a name nobody knows yet: "{0ae80f79}" */
const HASH = /^\{[0-9a-f]+\}$/;

const withoutPrefix = (name: string) =>
  name.replace(/^m([A-Z])/, (_, letter: string) => letter.toLowerCase());

/** new name -> old name, for fields that only have another name: "mValues" is "values" now, or somebody
 *  found out what a hash stands for */
function renamed(before: JsonObject, after: JsonObject): Map<string, string> {
  const gone = Object.keys(before).filter((name) => !Object.hasOwn(after, name));
  const names = new Map<string, string>();
  if (gone.length === 0) {
    return names;
  }
  const byName = new Map(gone.map((name) => [withoutPrefix(name), name]));
  const byValue = onlyOnes(before, gone);
  const came = Object.keys(after).filter((name) => !Object.hasOwn(before, name));
  const cameByValue = onlyOnes(after, came);
  for (const name of came) {
    const value = textOf(after[name]);
    const twin = cameByValue.get(value) === name ? byValue.get(value) : undefined;
    const isKnownNow = twin !== undefined && (HASH.test(twin) || HASH.test(name));
    const oldName = byName.get(withoutPrefix(name)) ?? (isKnownNow ? twin : undefined);
    if (oldName !== undefined) {
      names.set(name, oldName);
    }
  }
  return names;
}

/** value -> the only field with it; short values are the same by chance */
function onlyOnes(object: JsonObject, names: string[]): Map<string, string | undefined> {
  const found = new Map<string, string | undefined>();
  for (const name of names) {
    const value = textOf(object[name]);
    if (value.length > SHORT_VALUE) {
      found.set(value, found.has(value) ? undefined : name);
    }
  }
  return found;
}

function stepTo(name: string, value: Json): Step {
  const type = isObject(value) ? value.__type : undefined;
  return typeof type === "string" ? { name, type } : { name };
}

function compareLists(before: Json[], after: Json[], steps: Step[], found: Found[]) {
  const isShort = Math.max(before.length, after.length) <= SHORT_LIST;
  if (isShort && before.every(isPlain) && after.every(isPlain)) {
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      found.push({ fate: "changed", steps, before, after });
    }
    return;
  }
  const identity = IDENTITIES.find(
    (names) => tellsApart(before, names) && tellsApart(after, names),
  );
  if (identity) {
    compareNamed(before as JsonObject[], after as JsonObject[], identity, steps, found);
  } else {
    compareInOrder(before, after, steps, found);
  }
}

/** the first of these fields that the entry has */
const fieldOf = (entry: JsonObject, names: string[]) =>
  names.map((name) => entry[name]).find((value) => value !== undefined && value !== "");

/** whether each entry has one of the fields, and no two the same value */
function tellsApart(list: Json[], names: string[]) {
  const values = new Set<Json>();
  for (const entry of list) {
    const value = isObject(entry) ? fieldOf(entry, names) : undefined;
    if (value === undefined || !isPlain(value) || values.has(value)) {
      return false;
    }
    values.add(value);
  }
  return true;
}

function compareNamed(
  before: JsonObject[],
  after: JsonObject[],
  identity: string[],
  steps: Step[],
  found: Found[],
) {
  const old = new Map(before.map((entry) => [fieldOf(entry, identity), entry]));
  const now = new Set(after.map((entry) => fieldOf(entry, identity)));
  for (const entry of before) {
    if (!now.has(fieldOf(entry, identity))) {
      const way = [...steps, stepTo(titleOf(entry, identity), entry)];
      found.push({ fate: "removed", steps: way, before: entry });
    }
  }
  for (const entry of after) {
    const way = [...steps, stepTo(titleOf(entry, identity), entry)];
    const was = old.get(fieldOf(entry, identity));
    if (was) {
      compare(was, entry, way, found);
    } else {
      found.push({ fate: "added", steps: way, after: entry });
    }
  }
}

/** "Rabadon's Deathcap (3089)" */
function titleOf(entry: JsonObject, identity: string[]) {
  const id = String(fieldOf(entry, identity)).trim();
  const name = String(fieldOf(entry, NAMES) ?? id).trim();
  return name === id ? id : `${name} (${id})`;
}

/** entries that are the same stay where they are; between them, old and new ones are compared in turn */
function compareInOrder(before: Json[], after: Json[], steps: Step[], found: Found[]) {
  const pairs = align(before.map(textOf), after.map(textOf));
  let i = 0;
  let j = 0;
  for (const [oldPlace, newPlace] of [...pairs, [before.length, after.length] as const]) {
    for (; i < oldPlace || j < newPlace; i += 1, j += 1) {
      const isOld = i < oldPlace;
      const isNew = j < newPlace;
      const entry = isNew ? after[j] : before[i];
      const way = [...steps, stepTo(placeOf(entry, isNew ? j : i), entry)];
      if (isOld && isNew) {
        compare(before[i], after[j], way, found);
      } else if (isOld) {
        found.push({ fate: "removed", steps: way, before: before[i] });
      } else {
        found.push({ fate: "added", steps: way, after: after[j] });
      }
    }
    i = oldPlace + 1;
    j = newPlace + 1;
  }
}

/** "Ghost [17]", or "[17]" for an entry without a name */
function placeOf(entry: Json, index: number) {
  const name = isObject(entry) ? fieldOf(entry, NAMES) : undefined;
  return typeof name === "string" ? `${name.trim()} [${index}]` : `[${index}]`;
}

const textOf = (value: Json) => JSON.stringify(value);

/** what somebody looks for first */
const ORDER: Fate[] = ["changed", "added", "removed"];

/** groups by the first step that is not the same for all */
function grouped(found: Found[]): Group[] {
  let depth = 0;
  const isShared = (at: number) =>
    found.every(({ steps }) => steps.length > at + 1 && steps[at].name === found[0].steps[at].name);
  while (found.length > 0 && isShared(depth)) {
    depth += 1;
  }

  const groups = new Map<string, Group>();
  for (const difference of found) {
    const { steps, fate } = difference;
    const isWhole = steps.length === depth + 1;
    const isEntry = !isWhole || !isPlain(difference.after ?? difference.before ?? null);
    const step = isEntry ? steps[depth] : { name: "" };
    const group = groups.get(step.name) ?? { ...step, fate: "changed", differences: [] };
    group.differences.push(shown(difference, depth + (isEntry ? 1 : 0)));
    if (isEntry && isWhole) {
      group.fate = fate;
    }
    groups.set(step.name, group);
  }
  return merged([...groups.values()]).sort((a, b) => ORDER.indexOf(a.fate) - ORDER.indexOf(b.fate));
}

/** one group for all entries that changed in the same way */
function merged(groups: Group[]): Group[] {
  const first = new Map<string, Group>();
  return groups.filter((group) => {
    if (!group.name || group.fate !== "changed") {
      return true;
    }
    const change = JSON.stringify([group.type, group.differences]);
    const same = first.get(change);
    if (same) {
      same.alike = [...(same.alike ?? []), group.name];
    } else {
      first.set(change, group);
    }
    return same === undefined;
  });
}

/** a difference as the page writes it, its way from `depth` on */
function shown({ fate, steps, before, after }: Found, depth: number): Difference {
  return {
    fate,
    path: steps.slice(depth).map(({ name }) => name),
    ...(before !== undefined && { before: sideOf(before) }),
    ...(after !== undefined && { after: sideOf(after) }),
  };
}

function sideOf(value: Json): Side {
  if (typeof value === "string") {
    return cut(value, value.length > SENTENCE && /\s/.test(value) ? "words" : "value");
  }
  if (Array.isArray(value) && value.every(isPlain)) {
    return cut(value.map(plainText).join(", "), "value");
  }
  return isPlain(value)
    ? cut(plainText(value), "value")
    : cut(
        JSON.stringify(value, (_, one) => (typeof one === "number" ? rounded(one) : one), 2),
        "object",
      );
}

const plainText = (value: Json) => String(typeof value === "number" ? rounded(value) : value);

/** digits that matter in the game's own numbers, which are half as long as JavaScript's */
const DIGITS = 7;

/** 0.4 for 0.4000000059604645 */
const rounded = (value: number) =>
  Math.fround(value) === value ? Number(value.toPrecision(DIGITS)) : value;

function cut(text: string, shape: Side["shape"]): Side {
  return text.length > LONGEST_VALUE
    ? { text: text.slice(0, LONGEST_VALUE), shape, isCut: true }
    : { text, shape };
}
