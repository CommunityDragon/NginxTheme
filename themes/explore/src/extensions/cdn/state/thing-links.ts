// Which links one thing has. The data of the thing says it for all links that the game's table has a field for;
// about the others the service is asked.
import { placeIn } from "../../../lib/words.ts";
import { WHOLE } from "./address.ts";
import type { Data, KindFacts, PartFacts } from "./games/facts.ts";
import type { Link } from "./service-links.ts";
import { pathOf, textAt, valueAt } from "./things.ts";

/** the values of a link's parts: { agent: "jett", ability: "q" } */
export type Values = Record<string, string>;

/** a link of the thing that shows */
export interface ThingLink {
  /** by which the page's address finds it, the same for each skin: "ability-icon/q", "splash-art" */
  key: string;
  link: Link;
  /** without the thing, which can be written in several ways */
  values: Values;
  /** the path of its file below the version's folder, "" when nothing says it */
  file: string;
  /** the name of what it shows, when it has one of its own: "Cloudburst" */
  about: string;
  /** the service has to be asked whether it is there */
  isAsked: boolean;
}

/** fills in the parts of a pattern; those without a value stay as they are */
export const fill = (pattern: string, values: Values) =>
  pattern.replace(/\{(\w+)\}/g, (part, name: string) => values[name] ?? part);

/** the parts of a link after the thing itself, whose name is the first one */
const partsAfter = ({ parts, kind }: Link, own: string) => (kind === own ? parts.slice(1) : parts);

/** one of several: an ability, a level */
interface Item {
  /** what the link says for it */
  id: string;
  data: Data;
}

/** all that a part can stand for in this thing */
function itemsOf(facts: PartFacts | undefined, data: Data | undefined): Item[] {
  const words = facts?.words;
  if (words && !facts.in) {
    return words.map((id) => ({ id, data: {} }));
  }
  const list = facts?.in ? valueAt(data, facts.in) : undefined;
  if (Array.isArray(list)) {
    return list.map((item: Data, index) => ({
      id: (facts?.id ? textAt(item, facts.id) : String(index + 1)).toLowerCase(),
      data: item,
    }));
  }
  const items = Object.entries((list ?? {}) as Data).map(([id, value]) => ({
    id: id.toLowerCase(),
    data: { id, value },
  }));
  return words ? items.sort((a, b) => placeIn(words, a.id) - placeIn(words, b.id)) : items;
}

/** the field beside the one with the file has the name of what the file shows: "role.icon", "role.name". That of
 *  the thing itself is on the page already */
function nameBeside(data: unknown, field = "") {
  const name = field.includes(".") ? textAt(data, field.replace(/[^.]+$/, "name")) : "";
  return name === textAt(data, "name") ? "" : name;
}

/** what the page knows of the thing */
export interface Known {
  kind: string;
  facts: KindFacts;
  /** undefined when the service has no data of it */
  data: Data | undefined;
  /** the skin that is picked, "" for the first one */
  variant: string;
  hasModels: boolean;
}

/** the picked skin has links of its own, and the first one those without its number */
function ofVariant(links: Link[], facts: KindFacts, variant: string) {
  const suffix = facts.variants?.part;
  if (!suffix) {
    return links;
  }
  const withSkin = new Set(
    links
      .filter(({ rest }) => rest.endsWith(suffix))
      .map(({ rest }) => rest.slice(0, -suffix.length)),
  );
  return links.filter(({ rest }) =>
    variant === "" ? !rest.endsWith(suffix) : !withSkin.has(rest),
  );
}

/** what the game's table calls a link of a kind: the same for each skin */
export function tableName({ variants }: KindFacts, kind: string, link: Link) {
  const name = link.kind === kind ? link.rest : link.pattern;
  const suffix = variants?.part;
  return suffix && name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
}

/** the links in the order of the game's table, then those that it does not know, and at the end the models */
export function inOrder(links: Link[], facts: KindFacts, kind: string) {
  const { files = {}, always = [] } = facts;
  const order = [...Object.keys(files), ...always];
  const placeOf = (link: Link) => {
    const place = order.indexOf(tableName(facts, kind, link));
    if (link.type === "model") {
      return order.length + 1;
    }
    return place < 0 ? order.length : place;
  };
  return [...links].sort((a, b) => placeOf(a) - placeOf(b));
}

/** all links of a thing that its data does not say no to; `links` are all of the game */
export function linksOfThing(links: Link[], known: Known): ThingLink[] {
  const { kind, facts, data: whole, variant, hasModels } = known;
  const { variants, files = {}, always = [], others = [], parts = {} } = facts;
  const data = whole && variants ? variants.pick(whole, variant || "0") : whole;
  const suffix = variants?.part ?? "";
  const own = links.filter((link) => link.kind === kind || others.includes(link.kind));

  return inOrder(ofVariant(own, facts, variant), facts, kind).flatMap((link) => {
    if (link.type === "model" && !hasModels) {
      return [];
    }
    const name = tableName(facts, kind, link);
    const field: string | undefined = files[name];
    const base = { link, values: suffixValues(link, suffix, variant) };
    const [part] = partsAfter(link, kind).filter((one) => !(one.name in base.values));
    const items: (Item | undefined)[] = part ? itemsOf(parts[part.name], data) : [undefined];

    return items.flatMap((item) => {
      const values = part && item ? { ...base.values, [part.name]: item.id } : base.values;
      const source = item?.data ?? data;
      const file = field === undefined ? undefined : valueAt(source, field);
      if (file === null || file === "") {
        return [];
      }
      const isSure = link.type === "data" || always.includes(name) || file !== undefined;
      return [
        {
          key: fill(name, values) || WHOLE,
          link,
          values,
          file: typeof file === "string" ? pathOf(file) : "",
          about: item ? textAt(item.data, "name") : nameBeside(data, field),
          isAsked: !isSure,
        },
      ];
    });
  });
}

/** { skinId: "7" } for a link that has the picked skin in it */
function suffixValues({ rest }: Link, suffix: string, variant: string): Values {
  const [, name = ""] = /\{(\w+)\}$/.exec(suffix) ?? [];
  return suffix !== "" && rest.endsWith(suffix) ? { [name]: variant } : {};
}
