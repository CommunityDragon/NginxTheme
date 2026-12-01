// Home's recent updates: every game's patches, channel changes and backfills, newest first

import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import type { Champion, Digest, ExportStats } from "./digest";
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

/** every game's updates from the digest, newest first */
export function feedItems(digest: Digest, lang: string): FeedItem[] {
  const { live, pbe, home } = digest;
  const buildText = (build?: string) => (build ? t("land.fBuild", { b: build }) : "");
  const feed: FeedItem[] = [];
  if (pbe.changedAt && pbe.version)
    feed.push({
      time: pbe.changedAt,
      game: MAIN,
      href: `/${MAIN}/pbe/`,
      title: t("land.fPbe"),
      meta: [`pbe/ → ${pbe.version}`, buildText(pbe.build)].filter(Boolean).join(" · "),
      champions: home && [home.newOnPbe, "pbe"],
    });
  digest.patches.forEach(([version, time], i) => {
    const newer = digest.patches[i - 1];
    feed.push(
      newer
        ? {
            time,
            game: MAIN,
            href: `/${MAIN}/${version}/`,
            title: t("land.fOld", { v: version }),
            meta: t("land.fOldMeta", {
              next: newer[0],
              n: days(Math.round((newer[1] - time) / DAY_MS), lang),
            }),
          }
        : {
            time,
            game: MAIN,
            href: `/${MAIN}/latest/`,
            title: t("land.fLive", { v: version }),
            meta: [`latest/ → ${version}`, buildText(live.build)].filter(Boolean).join(" · "),
            champions: home && [home.newOnLive, "latest"],
          },
    );
  });
  for (const game of OTHER) {
    const liveFolder = digest.liveFolders[game];
    if (!liveFolder) continue;
    const [folderName, publishedAt] = liveFolder;
    const stats = home?.exports[game];
    // a folder that ends in its build (version.build): before home's data (or without its
    // export), that is it
    const build = stats?.build || GAMES[game].buildPattern?.exec(folderName)?.[1];
    const livePatch = patchOf(game, folderName);
    feed.push({
      time: publishedAt,
      game,
      href: `/${game}/latest/`,
      title: t("land.fUpd", { v: livePatch }),
      // its folder already ends in its build ("13.10.00.5893614")
      meta:
        build && folderName.endsWith(build)
          ? capitalize(buildText(build))
          : [`latest/ → ${folderName}`, buildText(build)].filter(Boolean).join(" · "),
      stats,
      isLive: true,
    });
    const history = digest.histories[game];
    if (!history) continue;
    if (history.pbeFolder) {
      const [pbeFolder, changedAt] = history.pbeFolder;
      feed.push({
        time: changedAt,
        game,
        href: `/${game}/pbe/`,
        title: t("land.fPbe"),
        meta: `pbe/ → ${pbeFolder}`,
      });
    }
    // its earlier patches, each until the next one came out
    history.dated.forEach(([version, time, folder], i) => {
      const newer = history.dated[i - 1];
      if (version !== livePatch && newer)
        feed.push({
          time,
          game,
          href: `/${game}/${folder}/`,
          title: t("land.fOld", { v: version }),
          meta: t("land.fOldMeta", {
            next: newer[0],
            n: days(Math.round((newer[1] - time) / DAY_MS), lang),
          }),
        });
    });
    // patches exported after newer ones: one line, when they were added
    const backfills = history.backfilled;
    if (backfills.length) {
      const [newestPatch] = backfills[0];
      const [oldestPatch] = backfills[backfills.length - 1];
      feed.push({
        time: Math.max(...backfills.map(([, shippedAt]) => shippedAt)),
        game,
        href: `/${game}/`,
        title: t("land.fAdded", {
          v: backfills.length > 1 ? `${oldestPatch} – ${newestPatch}` : newestPatch,
        }),
        meta: tn("land.fAddedN", backfills.length),
        isBackfill: true,
      });
    }
  }
  return feed.sort((a, b) => b.time - a.time).map((item, i) => ({ ...item, isOld: i > 8 }));
}
