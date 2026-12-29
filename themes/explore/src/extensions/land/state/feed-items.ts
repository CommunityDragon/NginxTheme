// Home's recent updates: every game's patches, channel changes and backfills, newest first

import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import { t, tn } from "../../../api";
import type { Champion, Digest, ExportStats, Folder, PatchEntry, PatchHistory } from "./digest";
import { capitalize, DAY_MS, days } from "./format";
import { patchOf } from "./patch-history";

/** one update of home's feed */
export interface FeedItem {
  time: number;
  game: string;
  href: string;
  title: string;
  meta: string;
  /** the main game: champions that came with it, and on which channel their art is */
  champions?: [Champion[], string];
  stats?: ExportStats;
  /** past the first screenful: behind "Show older patches" */
  isOld?: boolean;
  /** another game's live folder: its build and counts come with home's data */
  isLive?: boolean;
  /** older patches exported later, with no release date: never the spotlight */
  isBackfill?: boolean;
}

/** the newest updates: the ones after them are behind "Show older patches" */
const RECENT_COUNT = 9;

/** every game's updates from the digest, newest first */
export function feedItems(digest: Digest, lang: string): FeedItem[] {
  const feed = [
    ...mainPbeItem(digest),
    ...mainPatchItems(digest, lang),
    ...OTHER.flatMap((game) => otherGameItems(digest, game, lang)),
  ];

  // a stable sort: updates at the same time keep the order above
  feed.sort(newestFirst);
  return feed.map((item, i) => ({ ...item, isOld: i >= RECENT_COUNT }));
}

/** the main game's pbe/, once it has a version and a date */
function mainPbeItem({ pbe, home }: Digest): FeedItem[] {
  if (!pbe.changedAt || !pbe.version) {
    return [];
  }
  return [
    {
      time: pbe.changedAt,
      game: MAIN,
      href: `/${MAIN}/pbe/`,
      title: t("land.fPbe"),
      meta: [`pbe/ → ${pbe.version}`, buildText(pbe.build)].filter(Boolean).join(" · "),
      champions: home && [home.newOnPbe, "pbe"],
    },
  ];
}

/** "build 5893614", or nothing without a build */
function buildText(build?: string) {
  return build ? t("land.fBuild", { b: build }) : "";
}

/** the main game's patches: the live one, and each earlier one until the next came out */
function mainPatchItems(digest: Digest, lang: string): FeedItem[] {
  return digest.patches.flatMap(([version, time], i) => {
    const newer = digest.patches[i - 1];
    if (!newer) {
      return mainLiveItem(digest, version, time);
    }

    // a folder that was written again later, to repair it, does not say when its patch came out
    if (time > newer[1]) {
      return [];
    }

    return {
      time,
      game: MAIN,
      href: `/${MAIN}/${version}/`,
      title: t("land.fOld", { v: version }),
      meta: untilNext(time, newer, lang),
    };
  });
}

/** the main game's live patch, with the champions new on it */
function mainLiveItem({ live, home }: Digest, version: string, time: number): FeedItem {
  return {
    time,
    game: MAIN,
    href: `/${MAIN}/latest/`,
    title: t("land.fLive", { v: version }),
    meta: [`latest/ → ${version}`, buildText(live.build)].filter(Boolean).join(" · "),
    champions: home && [home.newOnLive, "latest"],
  };
}

/** frozen when the next patch came out, after so many days live */
function untilNext(time: number, newer: Folder | PatchEntry, lang: string) {
  return t("land.fOldMeta", {
    next: newer[0],
    n: days(Math.round((newer[1] - time) / DAY_MS), lang),
  });
}

/** another game's live folder, pbe/, earlier patches and backfills */
function otherGameItems(digest: Digest, game: string, lang: string): FeedItem[] {
  const liveFolder = digest.liveFolders[game];
  if (!liveFolder) {
    return [];
  }

  const items = [otherLiveItem(digest, game, liveFolder)];
  const history = digest.histories[game];
  if (!history) {
    return items;
  }

  if (history.pbeFolder) {
    items.push(otherPbeItem(game, history.pbeFolder));
  }
  const livePatch = patchOf(game, liveFolder[0]);
  items.push(
    ...earlierPatchItems({ game, history, livePatch, lang }),
    ...backfillItem(game, history),
  );
  return items;
}

/** another game's live folder, with its build and its export's counts */
function otherLiveItem(digest: Digest, game: string, [folderName, publishedAt]: Folder): FeedItem {
  const stats = digest.home?.exports[game];
  // a folder that ends in its build (version.build): before home's data (or without its
  // export), that is it
  const build = stats?.build || GAMES[game].buildPattern?.exec(folderName)?.[1];
  return {
    time: publishedAt,
    game,
    href: `/${game}/latest/`,
    title: t("land.fUpd", { v: patchOf(game, folderName) }),
    meta: liveFolderMeta(folderName, build),
    stats,
    isLive: true,
  };
}

/** where latest/ points and the build */
function liveFolderMeta(folderName: string, build: string | undefined) {
  // its folder already ends in its build ("13.10.00.5893614")
  if (build && folderName.endsWith(build)) {
    return capitalize(buildText(build));
  }
  return [`latest/ → ${folderName}`, buildText(build)].filter(Boolean).join(" · ");
}

/** another game's pbe/, while it serves a folder that is not live */
function otherPbeItem(game: string, [pbeFolder, changedAt]: Folder): FeedItem {
  return {
    time: changedAt,
    game,
    href: `/${game}/pbe/`,
    title: t("land.fPbe"),
    meta: `pbe/ → ${pbeFolder}`,
  };
}

/** what earlierPatchItems lists */
interface EarlierPatches {
  game: string;
  history: PatchHistory;
  /** the patch the live folder serves: its own item stands for it */
  livePatch: string;
  lang: string;
}

/** another game's earlier patches, each until the next one came out */
function earlierPatchItems({ game, history, livePatch, lang }: EarlierPatches): FeedItem[] {
  const items: FeedItem[] = [];
  history.dated.forEach(([version, time, folder], i) => {
    const newer = history.dated[i - 1];
    if (version === livePatch || !newer) {
      return;
    }
    items.push({
      time,
      game,
      href: `/${game}/${folder}/`,
      title: t("land.fOld", { v: version }),
      meta: untilNext(time, newer, lang),
    });
  });
  return items;
}

/** patches exported after newer ones: one line, when they were added */
function backfillItem(game: string, { backfilled }: PatchHistory): FeedItem[] {
  if (backfilled.length === 0) {
    return [];
  }

  const [newestPatch] = backfilled[0];
  const [oldestPatch] = backfilled[backfilled.length - 1];
  return [
    {
      time: Math.max(...backfilled.map(([, shippedAt]) => shippedAt)),
      game,
      href: `/${game}/`,
      title: t("land.fAdded", {
        v: backfilled.length > 1 ? `${oldestPatch} – ${newestPatch}` : newestPatch,
      }),
      meta: tn("land.fAddedN", backfilled.length),
      isBackfill: true,
    },
  ];
}

/** for sort: the newest update first */
function newestFirst(item: FeedItem, other: FeedItem) {
  return other.time - item.time;
}
