// The two forms of the address of an extension's page. What the visitor sees and shares is a route behind the # of the
// page it opens over, "/lol/#/champions/ahri?mode=urf"; an extension reads and writes the address of its view,
// "/lol/?view=numbers&champion=ahri&mode=urf", which is also what the page had before there were routes, and what a
// chat shows a picture of. An extension's manifest has the routes (contributes.routes, api/types.ts).
import type { PageRoute } from "../api/types.ts";
import { viewPath } from "./view-root.ts";

/** a route, and the extension and the view it is of */
export interface RouteEntry extends PageRoute {
  owner: string;
  view: string;
}

/** every route of the site, and its games by their folders */
export interface RouteTable {
  games: readonly string[];
  routes: readonly RouteEntry[];
}

/** the parts of an address, as location has them; the path is without the base of the edition */
export interface PageParts {
  pathname: string;
  search: string;
  hash: string;
}

/** where a folder is: its game ("" on the home page), the version whose files a page over it shows, and the folder
 *  in that version, "" or ending in "/" */
export interface PagePlace {
  game: string;
  version: string;
  folder: string;
}

/** what every route begins with */
const START = "#/";
/** the word of a plain hash, such as the part of a page to go to */
const PLAIN_WORD = "to";
/** the rest of the path is the plain hash of the view (PageRoute.thing) */
const PLAIN = "#";
/** what a kind of things in the path is not (PageRoute.kinds) */
const NO_KINDS = ["view", "show", "q"];
const CHANNEL = /^(?:latest|pbe|\d+(?:\.\d+)+)$/;
/** the game whose files a page shows that is in none of them */
const HOME_GAME = "lol";

export const isRoute = (hash: string) => hash.startsWith(START);

export function placeOf(pathname: string, { games }: Pick<RouteTable, "games">): PagePlace {
  const [first = "", channel = "", ...rest] = pathname.split("/").filter(Boolean);
  const game = games.includes(first) ? first : "";
  const isVersion = game !== "" && CHANNEL.test(channel);
  return {
    game,
    version: `${game || HOME_GAME}/${isVersion ? channel : "latest"}`,
    folder: isVersion && rest.length > 0 ? `${rest.join("/")}/` : "",
  };
}

const isIn = ({ games }: RouteEntry, game: string) => games === undefined || games.includes(game);

/** ?bin=ahri.bin says which view it is by itself */
const isNamedByThing = ({ view, thing, here }: RouteEntry) => here === true && view === thing;

// ---- from the route to the view's address -----------------------------------------------------------

/** the view's address for the route of a page, and which route that is; undefined for none of them */
export function fromRoute(
  table: RouteTable,
  { pathname, hash }: Pick<PageParts, "pathname" | "hash">,
) {
  if (!isRoute(hash)) {
    return undefined;
  }
  const [path, ...query] = hash.slice(START.length).split("?");
  const parts = path.split("/").filter(Boolean).map(decoded);
  const place = placeOf(pathname, table);
  const entry = entryAt(table, parts, place.game);
  if (!entry) {
    return undefined;
  }
  const rest = parts.slice(entry.path.split("/").length);
  const thing = rest.join("/") || thingIn(entry, place.folder) || entry.first || "";
  const params = new URLSearchParams(query.join("?"));
  const plain = entry.thing === PLAIN ? thing : params.get(PLAIN_WORD);
  params.delete(PLAIN_WORD);

  const behind = new URLSearchParams();
  for (const name of entry.hash ?? []) {
    for (const value of params.getAll(name)) {
      behind.append(name, value);
    }
    params.delete(name);
  }
  const before = ownWords(entry, rest, thing);
  const address: PageParts = {
    pathname: folderOf(entry, pathname, place, thing),
    search: `?${readable(new URLSearchParams([...before, ...params]))}`,
    hash: plain ? `${PLAIN}${encoded(plain)}` : hashOf(behind),
  };
  return { entry, thing, address };
}

/** the route with the longest path that the address begins with */
function entryAt({ routes }: RouteTable, parts: string[], game: string) {
  const isAt = (entry: RouteEntry) => {
    const path = entry.path.split("/");
    const canGoOn = entry.thing !== undefined || entry.kinds || entry.folder?.includes("{thing}");
    return (
      isIn(entry, game) &&
      path.every((part, i) => part === parts[i]) &&
      (canGoOn || parts.length === path.length)
    );
  };
  return routes
    .filter(isAt)
    .sort((one, other) => other.path.length - one.path.length)
    .at(0);
}

/** what the path says, in the words of the view's address */
function ownWords(entry: RouteEntry, rest: string[], thing: string) {
  const words: [string, string][] = isNamedByThing(entry) ? [] : [["view", entry.view]];
  if (entry.kinds && rest.length > 0) {
    const [kind, ...key] = rest;
    words.push(key.length > 0 ? [kind, key.join("/")] : ["show", kind]);
  } else if (entry.thing && entry.thing !== PLAIN && thing) {
    words.push([entry.thing, thing]);
  } else {
    words.push(...new URLSearchParams(entry.query));
  }
  return words;
}

/** the folder a view reads: the page's own, when that is about the same thing, or the route's */
function folderOf(entry: RouteEntry, pathname: string, place: PagePlace, thing: string) {
  const { folder, here } = entry;
  const found = thingIn(entry, place.folder);
  if (here || found === "" || (found !== undefined && found === thing)) {
    return pathname;
  }
  const inVersion = folder ? folder.replace("{thing}", encodeURIComponent(thing)) : "";
  return `/${place.version}/${inVersion}`;
}

/** the thing that a folder is about: undefined for a folder that the route has nothing to do with, and "" for one
 *  that names none */
function thingIn({ match }: RouteEntry, folder: string) {
  const found = match === undefined ? null : new RegExp(match).exec(folder);
  return found ? decoded(found[1] ?? "") : undefined;
}

// ---- from the view's address to the route -----------------------------------------------------------

/** the route of a view's address, with what it begins with: "#/champions/ahri?mode=urf". Undefined for the address of
 *  a folder, and for a view alone in a frame */
export function toRoute(table: RouteTable, { pathname, search, hash }: PageParts) {
  const params = new URLSearchParams(search);
  const place = placeOf(pathname, table);
  if (isRoute(hash) || params.get("embed") === "1") {
    return undefined;
  }
  const plain = hash.slice(1);
  const found = best(table, params, place, plain);
  if (!found) {
    return undefined;
  }
  const { entry, thing } = found;
  const path = [entry.path, ...pathWords(entry, thing, params, plain)];

  params.delete("view");
  for (const [name, value] of new URLSearchParams(entry.query)) {
    if (params.get(name) === value) {
      params.delete(name);
    }
  }
  if (plain.includes("=")) {
    for (const [name, value] of new URLSearchParams(plain)) {
      params.set(name, value);
    }
  } else if (plain && entry.thing !== PLAIN) {
    params.set(PLAIN_WORD, decoded(plain));
  }
  const query = readable(params);
  return START + path.map(encoded).join("/") + (query && `?${query}`);
}

/** the route that says the most of it */
function best({ routes }: RouteTable, params: URLSearchParams, place: PagePlace, plain: string) {
  const view = params.get("view");
  const scored = routes
    .filter((entry) => isIn(entry, place.game) && isAsked(entry, view, params, place, plain))
    .map((entry) => {
      const words = [...new URLSearchParams(entry.query)];
      const isSaid = words.every(([name, value]) => params.get(name) === value);
      const inFolder = thingIn(entry, place.folder);
      const named = entry.thing && params.get(entry.thing);
      const thing = named || inFolder || "";
      if (!isSaid && !thing) {
        return { entry, thing, score: 0 };
      }
      const score = 1 + (isSaid && words.length > 0 ? 8 : 0) + (thing ? 4 : 0) + (named ? 1 : 0);
      return { entry, thing, score };
    })
    .filter(({ score }) => score > 0);
  return scored.sort((one, other) => other.score - one.score).at(0);
}

function isAsked(
  entry: RouteEntry,
  view: string | null,
  params: URLSearchParams,
  place: PagePlace,
  plain: string,
) {
  if (view) {
    return entry.view === view;
  }
  if (entry.thing === PLAIN) {
    // these had the folder's address and a word behind the #, without one of a view
    return /^[\w/]+$/.test(plain) && thingIn(entry, place.folder) !== undefined;
  }
  return isNamedByThing(entry) && params.has(entry.view);
}

/** what comes after the route's own path, which the parameters then no longer have to say */
function pathWords(entry: RouteEntry, thing: string, params: URLSearchParams, plain: string) {
  if (entry.thing === PLAIN) {
    return plain.split("/").filter(Boolean).map(decoded);
  }
  if (entry.kinds) {
    const shown = params.get("show");
    const [kind, key] = [...params].find(([name]) => !NO_KINDS.includes(name)) ?? [];
    if (kind && key) {
      params.delete(kind);
      return [kind, ...key.split("/")];
    }
    params.delete("show");
    return shown ? [shown] : [];
  }
  if (entry.thing) {
    params.delete(entry.thing);
  }
  return thing ? thing.split("/") : [];
}

/** the address of a link to a view, by the route: "/lol/latest/?view=skins" is "/lol/#/skins", and "?view=skins" on
 *  any page "#/skins". The address of anything else stays as it is */
export function routeLink(table: RouteTable, href: string, page: string) {
  const [, path = "", search = "", hash = ""] = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(href) ?? [];
  const isHere = path === "";
  const pathname = isHere
    ? page
    : new URL(path, `https://explore.communitydragon.org${page}`).pathname;
  const route = toRoute(table, { pathname, search, hash });
  if (route === undefined || (path !== "" && !search)) {
    return href;
  }
  return isHere ? route : overPage(table, pathname, route) + route;
}

/** the page that a route opens over when a link to it is opened on its own: the folder when that says something the
 *  route does not, or else the version's home page */
function overPage(table: RouteTable, pathname: string, route: string) {
  const { version, game } = placeOf(pathname, table);
  const home = game ? `/${version}/` : "/";
  const inHome = fromRoute(table, { pathname: home, hash: route });
  const isSame = inHome?.entry.match ? inHome.address.pathname === pathname : !inHome?.entry.here;
  return viewPath(isSame ? home : pathname);
}

// ---- texts --------------------------------------------------------------------------------------------

const hashOf = (params: URLSearchParams) => (params.size > 0 ? `#${params}` : "");

/** commas, colons and slashes can stand in a query as they are */
const readable = (params: URLSearchParams) =>
  String(params).replaceAll("%2C", ",").replaceAll("%2F", "/").replaceAll("%3A", ":");

const encoded = (text: string) =>
  text
    .split("/")
    .map((part) => encodeURIComponent(part).replaceAll("%2C", ",").replaceAll("%3A", ":"))
    .join("/");

function decoded(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
