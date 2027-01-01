// What the page has to know of a game to show its links: where the names of its things are, and which field of
// a thing's data has the file behind a link. The links themselves come from the service (../service-links.ts):
// one that is in none of these tables shows too, after the service was asked whether it has it.

/** a list of things, the way one of the site's files has it */
export type ListSource =
  /** a kind in cdragon/names/<language>.json, which has English names beside the others */
  | { names: string }
  /** a kind in cdragon/collectibles/<language>.json */
  | { collectibles: string }
  /** a file of its own, cdragon/<kind>/<language>.json */
  | { file: string }
  /** a file of League's client, below v1/, with a list or an object by id at `at` */
  | ClientList
  /** what the game has no list of: the words that the service says its links take, and these when it says none */
  | { words: readonly string[] };

/** which fields of League's client say what */
export interface ClientList {
  client: string;
  at?: string;
  id?: string;
  /** another id that people have, like a champion's number */
  otherId?: string;
  name?: string;
  about?: string;
  icon?: string;
  /** what else the file has is left out */
  only?: (id: string) => boolean;
}

/** something of which a thing has several, and each its own link: abilities, levels, colours */
export interface PartFacts {
  /** the list in the thing's data, or an object by id */
  in?: string;
  /** the words the link takes; beside a list, the order of what is in it */
  words?: readonly string[];
  /** the field with what the link says; without one it is the place in the list, from 0 */
  id?: string;
}

/** a thing's data as the service sends it */
export type Data = Record<string, unknown>;

/** a kind of things, by its word in the links */
export interface KindFacts {
  /** the first of these that the version has */
  from: readonly ListSource[];
  /** everything of the kind, for a thing that the list leaves out: one card of each name is in the names */
  whole?: ListSource;
  /** the name of the kind in i18n, when another game calls something else that way */
  label?: string;
  /** what comes after the thing in a link, and the field with the file it leads to. A page starts with the first.
   *  A field of a part ("picture" of an ability) is looked up in the part */
  files?: Readonly<Record<string, string>>;
  /** links that all of them have, though no field says so */
  always?: readonly string[];
  parts?: Readonly<Record<string, PartFacts>>;
  /** links of another kind that are about a part of this one: a champion's chromas */
  others?: readonly string[];
  /** kinds whose things say in the line under their name that they are of this one: the skins of a weapon */
  own?: readonly string[];
  /** its forms, of which one is picked at a time, for a champion: the skins */
  variants?: VariantFacts;
  /** listed by name, and not in the order of the file */
  isByName?: boolean;
  /** how its pictures are drawn in a list */
  look?: "is-square" | "is-sign" | "is-wide";
  /** none of its pictures is large: its page keeps less room for them */
  isSmall?: boolean;
  /** where the service has a list for programs, when it is not as the others are */
  list?: { path?: string; in?: string; id?: string; isObject?: boolean };
  /** the kind on this site's other page about it, when it has one */
  page?: string;
}

/** the skins of a champion */
export interface VariantFacts {
  /** the part of a link that says which */
  part: string;
  /** all of them, the first one without that part */
  of: (data: Data) => Variant[];
  /** the data with the picked one in the field `variant` */
  pick: (data: Data, id: string) => Data;
}

/** one skin of a champion */
export interface Variant {
  id: string;
  name: string;
  /** a path in League's client */
  picture: string;
}

/** what people look for by its name, and find on the page of another thing: a champion's skin or ability */
export interface Door {
  from: ListSource;
  /** as for a kind */
  label?: string;
  /** the way there: the thing, and what is picked on its page */
  to: (id: string) => { kind: string; key: string; variant?: string; link?: string };
}

/** a game with short links */
export interface GameFacts {
  /** what stands in front of the version in a link */
  prefix: string;
  /** in the order of the page; the first ones have a shelf on its start */
  kinds: Readonly<Record<string, KindFacts>>;
  /** how many of them have a shelf there */
  shelves: number;
  doors: Readonly<Record<string, Door>>;
  /** the language of the names in a version */
  locale: (version: string) => string;
  /** the service's lists for programs are the things alone, and not an object that has them in a field */
  hasPlainLists?: boolean;
  /** whether the version has 3D models */
  hasModels: (version: string) => boolean;
  /** the page of this site that shows the model of a thing; `variant` is the skin of a champion */
  modelUrl: (version: string, kind: string, key: string, variant: string) => string | undefined;
  /** the page of a thing on this site, for kinds with `page` */
  pageUrl: (version: string, kind: string, key: string) => string | undefined;
}
