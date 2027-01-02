// What the page shows, and its address: ?view=cdn is the start, &show=agent all agents, &agent=wushu one of them,
// with &link=ability-icon/q the link that is picked on its page and &skin=7 the skin of a champion of League. How
// the links are written stands beside it: &fixed=1 with the version's number, &by=id with the thing's id. So does
// the text that is typed over a list: &q=jett.
//
// The page before this one had the link's name after a #: those addresses lead to the same link.

import type { ListPicks, ListPlace } from "../../../lib/list-pages.ts";
import { addressWords, pageAddress } from "../../../lib/page-address.ts";
import type { GameFacts } from "./games/facts.ts";

/** the start, which has some of every kind */
export const START = "";

/** all links of the game, for people who write programs */
export const PATTERNS = "patterns";

/** no list has filters besides the text */
export type NoFilters = Partial<Record<string, string[]>>;
type Place = ListPlace<string, NoFilters>;

/** what is picked on the page of a thing */
export interface Picked {
  /** the link, as it goes on after the thing: "ability-icon/q"; "" for the page's first one */
  link: string;
  /** the skin of a champion, "" for the first one */
  variant: string;
  /** the language of a voice or of texts, "" for the one the service has without asking */
  language: string;
  /** which of the thing's names the links have (LinkName), "" for the first one */
  form: string;
  /** the version's number in place of "latest" */
  isFixed: boolean;
}

/** what the address calls a link that ends with the thing, like that of a spray: "spray/nap-stack-tower-spray" */
export const WHOLE = "-";

/** what is picked as one text, which lib/list-pages keeps with the page */
export function partOf({ link, variant, language, form, isFixed }: Partial<Picked>) {
  const params = new URLSearchParams();
  const words = [
    ["skin", variant],
    ["link", link],
    ["lang", language],
    ["by", form],
    ["fixed", isFixed && "1"],
  ] as const;
  for (const [name, value] of words) {
    if (value) {
      params.set(name, value);
    }
  }
  return String(params);
}

export function pickedIn(part: string): Picked {
  const params = new URLSearchParams(part);
  const textOf = (name: string) => params.get(name) ?? "";
  return {
    link: textOf("link"),
    variant: textOf("skin"),
    language: textOf("lang"),
    form: textOf("by"),
    isFixed: params.has("fixed"),
  };
}

/** what the page before this one had after its #, all of them of Ahri */
const OLD_LINKS: Readonly<Record<string, string>> = {
  square: "square",
  tile: "tile",
  portrait: "portrait",
  centered: "splash-art/centered",
  splash: "splash-art",
  ability: "ability-icon/q",
  data: "data",
};

const OLD_CHAMPION = "ahri";
/** it had one link that is not of a champion */
const OLD_ICON = "profile";

type Target = ListPicks<string> & { part: string };

/** the place that an address of the page before leads to */
function oldPlace(hash: string): Target {
  const link = OLD_LINKS[hash];
  if (link) {
    return { kind: "champion", key: OLD_CHAMPION, part: partOf({ link }) };
  }
  return { kind: hash === OLD_ICON ? "profile-icon" : START, key: "", part: "" };
}

/** a champion's skin or ability is on the page of the champion */
export function throughDoor(
  { doors }: GameFacts,
  { kind, key, part = "" }: Partial<Target>,
): Target {
  const door = doors[kind ?? ""];
  if (!door || !key) {
    return { kind: kind ?? START, key: key ?? "", part };
  }
  const { variant, link, ...picks } = door.to(key);
  return { ...picks, part: partOf({ variant, link }) };
}

/** the address of a game's page */
export function createAddress(facts: GameFacts) {
  const kinds = Object.keys(facts.kinds);
  const doors = Object.keys(facts.doors);
  const isListed = (name: string) =>
    kinds.includes(name) || doors.includes(name) || name === PATTERNS;

  function targetIn(params: URLSearchParams): Target {
    const thing = [...kinds, ...doors].find((kind) => params.get(kind));
    if (thing) {
      const key = params.get(thing) ?? "";
      const picked = pickedIn(String(params));
      // in the other games a skin is a thing of its own
      const variant = kinds.includes("skin") ? "" : picked.variant;
      return throughDoor(facts, { kind: thing, key, part: partOf({ ...picked, variant }) });
    }
    const shown = params.get("show") ?? "";
    return { kind: isListed(shown) ? shown : START, key: "", part: "" };
  }

  function read(): Place {
    const params = addressWords();
    const target = targetIn(params);
    const isPlain = target.kind === START && pageAddress.now().hash !== "";
    return {
      ...(isPlain ? oldPlace(pageAddress.now().hash.slice(1)) : target),
      filters: {},
      text: params.get("q") ?? "",
    };
  }

  function write({ kind, key, text, part }: Place) {
    const params = new URLSearchParams({ view: "cdn" });
    if (key) {
      params.set(kind, key);
      for (const [name, value] of new URLSearchParams(part)) {
        params.set(name, value);
      }
    } else if (kind !== START) {
      params.set("show", kind);
    }
    if (text) {
      params.set("q", text);
    }
    return `?${params}`.replaceAll("%2F", "/");
  }

  return {
    kinds: [START, ...kinds, ...doors, PATTERNS],
    read,
    write,
    isAlike: () => true,
  };
}
