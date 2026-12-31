// VALORANT, 2XKO and Legends of Runeterra: how their versions are written, what their lists are called,
// and which page or picture a thing has, those of League too.
import type { Translate } from "../../../lib/dict";
import { hasInterface, interfacePageUrl } from "../../../lib/interface-url.ts";
import { TWO_XKO_KINDS, VALORANT_KINDS } from "../../../lib/kind-words.ts";
import { cardsPageUrl, hasCards } from "../../../lib/runeterra.ts";
import { hasSkins, skinsPageUrl } from "../../../lib/skins.ts";
import { fightersPageUrl, hasFighters } from "../../../lib/two-xko.ts";
import { agentsPageUrl, hasAgents } from "../../../lib/valorant.ts";
import { ownText, spelledOut } from "../../../lib/words.ts";
import { setPageOf } from "./places.ts";

/** the games whose finished files the server compares: they have no champions to pick, no builds of a test
 *  server, and no lists of texts and files */
export const isOtherGame = (game: string) => /^(?:val|2xko|lor)$/.test(game);

/** what of a folder's name the game itself writes: VALORANT's 9.10 is in 09.10.00.2953141 */
const WRITTEN: Record<string, RegExp> = { val: /^0?(\d+\.\d+)/ };

/** "13.11" of 13.11.00.6022148, and "11.00 (3635925)" when `all` has another build of it */
export function versionName(game: string, version: string, all: string[] = []) {
  const short = (one: string) => WRITTEN[game]?.exec(one)?.[1] ?? one;
  const name = short(version);
  const hasTwin = all.some((other) => other !== version && short(other) === name);
  return hasTwin ? `${name} (${version.split(".").at(-1)})` : name;
}

/** what stands over the numbers: what people look for first */
const ON_TOP: Record<string, RegExp> = {
  val: /^(?:agents|weapons|maps|modes|skins)$/,
  "2xko": /^(?:fighters|fuses|skins)$/,
  lor: /^(?:champions|cards|regions|sets)$/,
};

const ON_TOP_OF_LEAGUE = /^(?:champions|traits|skins)$/;

export const isTopKind = (game: string, kind: string) =>
  (ON_TOP[game] ?? ON_TOP_OF_LEAGUE).test(kind);

/** words that mean something else in another game: Runeterra's cards, and those players show. In some
 *  languages League's icons are "summoner icons", which no other game has */
const OWN_WORDS: Record<string, string> = {
  "val/cards": "playerCards",
  "2xko/cards": "playerCards",
  "val/modes": "gameModes",
  "val/rules": "matchRules",
  "2xko/emotes": "avatarEmotes",
  "2xko/finishers": "fighterFinishers",
  "lor/icons": "playerIcons",
  "tft/icons": "playerIcons",
};

/** the title of a list: "New player cards" for ("new", "2xko", "cards"), "New: Charms" for a kind that came later */
export function titleOf(t: Translate, what: "new" | "changed", game: string, kind: string) {
  const word = OWN_WORDS[`${game}/${kind}`] ?? kind;
  const things = ownText(t, `changed_${word}`) ?? spelledOut(word);
  if (what === "changed") {
    return things;
  }
  return ownText(t, `new_${word}`) ?? `${t("part_added")}: ${things}`;
}

/** kinds that the pages of the games call something else than one of the list's name */
const ONE_OF: Record<string, string> = {
  colours: "skin",
  created: "card",
  foes: "power",
  avatar: "clothes",
  buddies: "buddy",
  currencies: "currency",
  flex: "flex",
  passes: "pass",
  interfacePictures: "picture",
};

/** "skin" of the skins */
export const oneOf = (kind: string) => ONE_OF[kind] ?? kind.replace(/s$/, "");

/** what the page of Runeterra's cards has */
const WITH_PAGE =
  /^(?:card|champion|relic|power|item|adventure|guardian|board|cardback|emote|icon)$/;

const ONE_OF_VALORANT = new Set<string>(Object.values(VALORANT_KINDS));
const ONE_OF_TWO_XKO = new Set<string>(Object.values(TWO_XKO_KINDS));

/** what players of League collect, by its number; skins are elsewhere (components/NewThings) */
const COLLECTED = /^(?:icon|emote|ward|finisher)$/;

/** what League's interface is made of */
const isDrawn = (one: string): one is "screen" | "picture" => one === "screen" || one === "picture";

/** the page of a thing in a version ("lor/7.11.16"), if there is one; `game` where the folder is another's */
export function pageOf(folder: string, kind: string, key = "", game = folder.split("/")[0]) {
  if (game === "tft") {
    return key ? setPageOf(folder, kind, key) : undefined;
  }
  const one = oneOf(kind);
  if (key && WITH_PAGE.test(one) && hasCards(folder)) {
    return cardsPageUrl(folder, one, key);
  }
  if (key && COLLECTED.test(one) && hasSkins(folder)) {
    return skinsPageUrl(folder, one, key);
  }
  if (key && isDrawn(one) && hasInterface(folder)) {
    return interfacePageUrl(folder, one, key);
  }
  if (key && hasAgents(folder) && ONE_OF_VALORANT.has(one)) {
    return agentsPageUrl(folder, one, key);
  }
  const isFighters = key && hasFighters(folder) && ONE_OF_TWO_XKO.has(one);
  return isFighters ? fightersPageUrl(folder, one, key) : undefined;
}

/** a thing's picture, which may be in another version than the thing */
export function pictureOf(folder: string, thing: { picture?: string; pictureOf?: string }) {
  if (!thing.picture) {
    return "";
  }
  const [game] = folder.split("/");
  return `/${thing.pictureOf ? `${game}/${thing.pictureOf}` : folder}/${thing.picture}`;
}

const WHITE = [
  /^shootergame\/content\/(?:characters|currencies|gamemodes)\//,
  /^shootergame\/content\/ui\/(?:ingame\/hud\/abilities|textures\/icons\/gamemodes)\//,
  /^shootergame\/content\/ui\/(?:shared\/icons\/modes|screens\/shared\/icons\/armor)\//,
  /^lion\/.*\/icons\/fuses\//,
  // the emblems lie between the signs of the traits, and are items in full colour
  /^tft\/.*(?:traiticon(?!s\/iconitem\/)|uniquetrait)/,
  /^game\/assets\/ux\/traiticons\//,
  /^cdragon\/interface\//,
  /\/augments\/icons\/[^/]*_small\.png$/,
];

/** the class of a picture the game drew in white for its dark screens, which gets something dark behind it */
export const signClass = (picture = "") =>
  WHITE.some((place) => place.test(picture)) ? "changes-sign" : undefined;

/** the class of an entry's picture: that of a weapon is five times as wide as it is high */
export const lookOf = (kind: string, picture?: string) =>
  kind === "weapons" ? "is-weapon" : signClass(picture);
