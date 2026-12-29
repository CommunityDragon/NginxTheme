// What the page shows, and its address: ?view=changes for a patch, &champion=ahri for everything patches
// did to a champion and &of=items/3153 for what they did to anything else, &build=2026-12-18 for one build of the test server, &files=game/assets for a folder
// of changed files, and &texts=all for the new, changed and removed texts: &texts=items&fate=changed&find=boots
// are those of items that changed and have "boots" in them, &generated=1 adds those the game puts together.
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
}

/** all groups, in the address */
const ALL = "all";
export const EVERY_TEXT: TextFilters = { group: "", fate: "", hasGenerated: false };

/** the texts of every patch are there for League only */
export const gameHasTexts = (game: string) => game === "lol";

/** so are what patches did to each champion, the builds of a test server and the files: for League and TFT */
export const gameHasChampions = (game: string) => !isOtherGame(game);

/** the picks in the page's address */
export function picksInAddress(game: string): Picks {
  const params = new URLSearchParams(location.search);
  const thing = thingIn(params.get("of") ?? "");
  if (!gameHasChampions(game)) {
    return { champion: "", thing, build: "", files: "" };
  }

  const champion = (params.get("champion") ?? "").toLowerCase();
  const build = params.get("build") ?? "";
  // a build of the test server has no list of its texts
  const hasTexts = gameHasTexts(game) && params.has("texts") && !champion && !thing && !build;
  return {
    champion,
    thing: champion ? "" : thing,
    build,
    files: params.get("files") ?? "",
    texts: hasTexts ? textsIn(params) : undefined,
  };
}

const textsIn = (params: URLSearchParams): TextFilters => ({
  group: TEXT_GROUPS.find((one) => one === params.get("texts")) ?? "",
  fate: TEXT_FATES.find((one) => one === params.get("fate")) ?? "",
  hasGenerated: params.has("generated"),
});

/** where the history of what the visitor picked is, "" when a patch shows: "champions/ahri" */
export const historyOf = ({ champion, thing }: Picks) =>
  champion ? `champions/${champion}` : thing;

/** what is looked for in the texts */
export const wordInAddress = () => new URLSearchParams(location.search).get("find") ?? "";

/** the address of the picks on this page's folder, without the site; `word` is looked for in the texts */
export function addressOf(picks: Partial<Picks>, word = "") {
  const { champion, thing, build, files, texts } = picks;
  const params = new URLSearchParams({ view: "changes" });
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
    }
  }

  // a folder reads better with its slashes
  return `?${params.toString().replaceAll("%2F", "/")}`;
}
