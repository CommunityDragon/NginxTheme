// The page's words for kinds of things and for links. A link that the service has since yesterday has none here:
// it shows with the service's own English ones.
import type { Translate } from "../../../lib/dict";
import type { GameFacts } from "../state/games/facts";
import type { Link } from "../state/service-links";
import type { ThingLink } from "../state/thing-links";

/** a text that may not be there */
function known(t: Translate, key: string) {
  const text = t(key);
  return text === key ? undefined : text;
}

const ownKindName = (t: Translate, { kinds, doors }: GameFacts, kind: string) =>
  known(t, `kinds.${(kinds[kind] ?? doors[kind])?.label ?? kind}`);

/** "Agents"; `kind` is a word of the links, or a way to a part of another thing */
export const kindName = (t: Translate, facts: GameFacts, kind: string) =>
  ownKindName(t, facts, kind) ?? kind;

/** the heading over the links of a kind and their names below it; those of a kind that is new have the service's
 *  words, which say what they are of */
export function namesOfKind(t: Translate, facts: GameFacts, [link]: Link[]) {
  const title = ownKindName(t, facts, link.kind);
  return title === undefined
    ? { title: link.group, nameOf: ({ summary }: Link) => summary }
    : { title, nameOf: (one: Link) => patternName(t, one) };
}

/** what comes after the thing in a link, without what changes there: "colour/swatch" */
const wordsOf = ({ rest }: Link) => rest.replace("/skin/{skinId}", "").replace(/\/?\{\w+\}/g, "");

/** a link with nothing after the thing leads to its picture, or to the model it is */
const ownName = (t: Translate, link: Link) =>
  known(
    t,
    `links.${wordsOf(link).replaceAll("/", "_") || (link.type === "model" ? "model" : "whole")}`,
  );

/** "Square icon" */
export const linkName = (t: Translate, link: Link) => ownName(t, link) ?? link.summary;

/** the list of the things of a kind, which stands under the name of the kind */
export const listName = (t: Translate, link: Link) => ownName(t, link) ?? t("all_of_them");

/** the same where the links of skins stand beside those without one */
export const patternName = (t: Translate, link: Link) =>
  link.rest.endsWith("/skin/{skinId}") ? `${linkName(t, link)} (${t("skin")})` : linkName(t, link);

/** the headings over the links of a thing, in this order; a model may turn out not to be there, so nothing comes
 *  after it */
export const GROUPS = [
  "pictures",
  "chromas",
  "abilities",
  "levels",
  "colours",
  "swatches",
  "teams",
  "sounds",
  "files",
] as const;

export type GroupName = (typeof GROUPS)[number];

/** links of which there are several of the same: they have their own heading */
const SETS: [start: RegExp, group: GroupName][] = [
  [/^chroma\//, "chromas"],
  [/^ability-icon\//, "abilities"],
  [/^level\//, "levels"],
  [/^colour\/[^/]+\/swatch$/, "swatches"],
  [/^colour\//, "colours"],
  [/^team\//, "teams"],
];

const BY_TYPE = { picture: "pictures", sound: "sounds", model: "files", data: "files" } as const;

export const groupOf = ({ key, link }: ThingLink): GroupName =>
  SETS.find(([start]) => start.test(key))?.[1] ?? BY_TYPE[link.type];

/** the names on a tile: in a set, what is different is the ability's name or the level */
export function tileNames(t: Translate, one: ThingLink) {
  const name = linkName(t, one.link);
  const isOfSet = SETS.some(([start]) => start.test(one.key));
  if (!isOfSet) {
    return { title: name, about: one.about };
  }
  const word = one.key.replace(/^[^/]+\//, "").replace(/\/.*$/, "");
  const short =
    word.length === 1 ? word.toUpperCase() : (known(t, `links.ability-icon_${word}`) ?? word);
  return one.about ? { title: one.about, about: short } : { title: short, about: name };
}
