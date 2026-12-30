// How a link says which thing it is about: by its name when only one has that name, or by its id.
import type { Link } from "./service-links.ts";
import type { Thing } from "./things.ts";

/** as the service compares names: letters and digits, without capitals */
export const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** "Kai'Sa" is "kaisa", "Miss Fortune" "miss-fortune" */
export const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

/** only what an address shows as it is written */
const IS_READABLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** how often each name and id is there, to know those that can be meant */
const counts = new WeakMap<Thing[], Map<string, number>>();

function countsOf(things: Thing[]) {
  const known = counts.get(things);
  if (known) {
    return known;
  }
  const all = new Map<string, number>();
  for (const { id, name, english, otherId } of things) {
    for (const word of new Set([id, name, english, otherId ?? ""].map(plain))) {
      all.set(word, (all.get(word) ?? 0) + 1);
    }
  }
  counts.set(things, all);
  return all;
}

/** the ways to write a thing in a link, the one to start with first */
export interface LinkName {
  text: string;
  /** "own" is the name in the language of the service in China, which takes it too */
  form: "id" | "name" | "own";
}

/** an example of capitals and digits alone is an id: "3089", "01PZ040", "ARAM" */
const IS_ID = /^[A-Z0-9_]+$/;

/** `things` are all of its kind; the links of a kind have the example that people see in the docs. `isOwn` says
 *  that the service takes the names of the page's language too */
export function linkNames(
  thing: Thing,
  things: Thing[],
  links: Link[],
  isOwn: boolean,
): LinkName[] {
  const slug = slugOf(thing.english);
  const own = slugOf(thing.name);
  const isSingle = (name: string) => countsOf(things).get(plain(name)) === 1;
  const byId: LinkName = { text: thing.otherId ?? thing.id, form: "id" };
  const byOwn: LinkName[] =
    isOwn && own !== slug && isSingle(own) ? [{ text: own, form: "own" }] : [];

  if (!IS_READABLE.test(slug) || !isSingle(slug)) {
    return [byId, ...byOwn];
  }
  const byName: LinkName = { text: slug, form: "name" };
  if (plain(slug) === plain(byId.text)) {
    return [byName, ...byOwn];
  }
  const isIdFirst = links.some(({ parts }) => IS_ID.test(parts[0]?.example ?? ""));
  return [...(isIdFirst ? [byId, byName] : [byName, byId]), ...byOwn];
}
