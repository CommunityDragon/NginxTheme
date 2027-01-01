// Where the things that a search finds by name lead: to their page, and one of a kind that a game got later, which
// no page of ours knows yet, to its picture.

import { TWO_XKO_KINDS, VALORANT_KINDS } from "../../../lib/kind-words.ts";
import { abilityId, championNumbersUrl } from "../../../lib/numbers-url.ts";
import { cardsPageUrl } from "../../../lib/runeterra.ts";
import { skinsPageUrl } from "../../../lib/skins.ts";
import { COLLECTION, type CollectionWord, collectionPageUrl } from "../../../lib/tft-collection.ts";
import { setPageUrl } from "../../../lib/tft-set.ts";
import { fightersPageUrl } from "../../../lib/two-xko.ts";
import { agentsPageUrl } from "../../../lib/valorant.ts";
import { viewRoot } from "../../../lib/view-root.ts";
import type { Thing } from "./things.ts";

export const isSet = (patch: string) => patch.startsWith("tft/");

export const isRuneterra = (patch: string) => patch.startsWith("lor/");

export const isValorant = (patch: string) => patch.startsWith("val/");

/** some kinds, and the page of one of them */
interface Pages {
  kinds: readonly string[];
  url: (patch: string, thing: Thing) => string;
}

/** what players collect, where that has a list and a page of its own */
const COLLECTED: Record<string, Pages> = {
  lol: {
    kinds: ["skin", "line", "icon", "emote", "ward", "banner", "trophy", "finisher"],
    url: (patch, { kind, key }) => skinsPageUrl(patch, kind, key),
  },
  tft: {
    kinds: Object.values(COLLECTION),
    url: (patch, { kind, key }) => collectionPageUrl(patch, kind as CollectionWord, key),
  },
};

/** an ability is on the page of its champion, a move on that of its fighter */
const PAGES: Record<string, Pages> = {
  lol: {
    kinds: ["champion", "ability", "item", "rune", "augment", "unit"],
    url: numbersPageUrl,
  },
  tft: {
    kinds: ["champion", "ability", "trait", "item", "augment"],
    url: (patch, { kind, key }) => setPageUrl(patch, kind === "ability" ? "champion" : kind, key),
  },
  val: {
    kinds: [...Object.values(VALORANT_KINDS), "ability", "colour"],
    url: (patch, { kind, key }) => agentsPageUrl(patch, kind, key),
  },
  "2xko": {
    kinds: [...Object.values(TWO_XKO_KINDS), "move"],
    url: (patch, { kind, key }) => fightersPageUrl(patch, kind, key),
  },
  lor: {
    kinds: [
      "champion",
      "card",
      "relic",
      "power",
      "item",
      "adventure",
      "guardian",
      "board",
      "cardback",
      "emote",
      "icon",
    ],
    url: (patch, { kind, key }) => cardsPageUrl(patch, kind, key),
  },
};

function numbersPageUrl(patch: string, { kind, key, slot = "" }: Thing) {
  if (kind === "champion") {
    return championNumbersUrl(patch, key);
  }
  return kind === "ability"
    ? `${championNumbersUrl(patch, key)}#${abilityId(slot)}`
    : `${viewRoot(patch)}?view=numbers&${kind}=${key}`;
}

/** Runeterra's words for what cards do and are, and how much skins of VALORANT cost, which its files say of no skin */
const ONLY_WORDS = ["lor/keyword", "lor/rune", "val/tier"];

const gameOf = (patch: string) => patch.split("/")[0];

function pagesOf(patch: string, { kind, isCollected }: Thing) {
  const pages = (isCollected ? COLLECTED : PAGES)[gameOf(patch)];
  return pages?.kinds.includes(kind) ? pages : undefined;
}

/** whether there is something to open */
export const isShown = (patch: string, thing: Thing) =>
  pagesOf(patch, thing) !== undefined ||
  (Boolean(thing.icon) && !ONLY_WORDS.includes(`${gameOf(patch)}/${thing.kind}`));

export const urlOf = (patch: string, thing: Thing) =>
  pagesOf(patch, thing)?.url(patch, thing) ?? `/${patch}/${thing.icon}`;
