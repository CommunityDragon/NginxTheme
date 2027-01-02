// What the page shows, and its address: ?view=changes for a patch, and &game=tft for Teamfight Tactics in a
// patch of League (places.ts). &show=files and &show=champions are its other lists, and &part=new-skins one part
// of the first one. &champion=ahri has everything patches did to a champion, &of=items/3153 what
// they did to anything else, &build=2026-12-18 one build of the test server, &files=game/assets a folder of
// changed files, and &texts=all the new, changed and removed texts: &texts=items&fate=changed&find=boots are
// those of items that changed and have "boots" in them, &generated=1 adds those the game puts together.

import { folderOf, isGuestIn } from "../../../lib/changes-url.ts";
import { addressWords } from "../../../lib/page-address.ts";
import { viewRoot } from "../../../lib/view-root.ts";
import { isOtherGame } from "./other-games.ts";
import { TEXT_GROUPS } from "./text-keys.ts";
import { TEXT_FATES, type TextFilters } from "./texts.ts";
import { thingIn } from "./thing.ts";

/** what the visitor picked */
export interface Picks {
  /** a champion's name in the files, "" for the patch */
  champion: string;
  /** another thing whose history shows: "items/3153", "agents/rift" */
  thing: string;
  /** a build of the test server, "" for all of the patch */
  build: string;
  /** the folder of the changed files that is open, "" for the top */
  files: string;
  /** the filters of the texts, while those show in place of everything else */
  texts?: TextFilters;
  /** another list in the place of what changed */
  list?: "files" | "champions";
  /** the only part that shows of what changed: "new-skins" */
  part?: string;
}

/** the lists of a patch, in the order of their names on the page */
export const TABS = ["overview", "texts", "files", "champions"] as const;
export type Tab = (typeof TABS)[number];

export const tabOf = ({ texts, list }: Picks): Tab => (texts ? "texts" : (list ?? "overview"));

/** all groups, in the address */
const ALL = "all";
export const EVERY_TEXT: TextFilters = { group: "", fate: "", hasGenerated: false };

/** the texts of every patch are there for League only */
export const gameHasTexts = (game: string) => game === "lol";

/** so are what patches did to each champion, the builds of a test server and the files: for League and TFT */
export const gameHasChampions = (game: string) => !isOtherGame(game);

/** the picks in the page's address */
export function picksInAddress(game: string): Picks {
  const params = addressWords();
  const thing = thingIn(params.get("of") ?? "");
  const part = params.get("part") ?? undefined;
  if (!gameHasChampions(game)) {
    return { champion: "", thing, build: "", files: "", part };
  }

  const champion = (params.get("champion") ?? "").toLowerCase();
  const build = params.get("build") ?? "";
  // a build of the test server has no list of its texts
  const hasTexts = gameHasTexts(game) && params.has("texts") && !champion && !thing && !build;
  const files = params.get("files") ?? "";
  const shown = files ? "files" : params.get("show");
  return {
    champion,
    thing: champion ? "" : thing,
    build,
    files,
    texts: hasTexts ? textsIn(params) : undefined,
    list: hasTexts ? undefined : LISTS.find((one) => one === shown),
    part,
  };
}

const LISTS = ["files", "champions"] as const;

const textsIn = (params: URLSearchParams): TextFilters => ({
  group: TEXT_GROUPS.find((one) => one === params.get("texts")) ?? "",
  fate: TEXT_FATES.find((one) => one === params.get("fate")) ?? "",
  hasGenerated: params.has("generated"),
});

/** where the history of what the visitor picked is, "" when a patch shows: "champions/ahri" */
export const historyOf = ({ champion, thing }: Picks) =>
  champion ? `champions/${champion}` : thing;

/** what is looked for in the texts */
export const wordInAddress = () => addressWords().get("find") ?? "";

/** the address of the picks on a page's folder, without the site; `word` is looked for in the texts, and
 *  `guest` is the game when the folder is another one's */
export function addressOf(picks: Partial<Picks>, word = "", guest = "") {
  const { champion, thing, build, files, texts, list, part } = picks;
  const params = new URLSearchParams({ view: "changes" });
  if (guest) {
    params.set("game", guest);
  }

  if (champion) {
    params.set("champion", champion);
  } else if (thing) {
    params.set("of", thing);
  } else if (texts) {
    params.set("texts", texts.group || ALL);
    if (texts.fate) {
      params.set("fate", texts.fate);
    }
    if (texts.hasGenerated) {
      params.set("generated", "1");
    }
    if (word.trim()) {
      params.set("find", word.trim());
    }
  } else {
    if (build) {
      params.set("build", build);
    }
    if (files) {
      params.set("files", files);
    } else if (list) {
      params.set("show", list);
    } else if (part) {
      params.set("part", part);
    }
  }

  // a folder reads better with its slashes
  return `?${params.toString().replaceAll("%2F", "/")}`;
}

/** the page of a version with the picks */
export function pageAt(game: string, version: string, picks: Partial<Picks> = {}, word = "") {
  const folder = folderOf(game, version);
  return `${viewRoot(folder)}${addressOf(picks, word, isGuestIn(folder, game) ? game : "")}`;
}
