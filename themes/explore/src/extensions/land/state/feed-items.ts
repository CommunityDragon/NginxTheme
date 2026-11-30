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
  const homeData = digest.hm;
  const buildText = (build?: string) => (build ? t("land.fBuild", { b: build }) : "");
  const feed: FeedItem[] = [];
  if (digest.pt && digest.pv)
    feed.push({
      time: digest.pt,
      game: MAIN,
      href: `/${MAIN}/pbe/`,
      title: t("land.fPbe"),
      meta: [`pbe/ → ${digest.pv}`, buildText(digest.pb)].filter(Boolean).join(" · "),
      champions: homeData && [homeData.np, "pbe"],
    });
  digest.p.forEach(([version, time], i) => {
    const newer = digest.p[i - 1];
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
            meta: [`latest/ → ${version}`, buildText(digest.lb)].filter(Boolean).join(" · "),
            champions: homeData && [homeData.nl, "latest"],
          },
    );
  });
  for (const game of OTHER) {
    const live = digest.x[game];
    if (!live) continue;
    const stats = homeData?.e[game];
    // a folder that ends in its build (version.build): before home's data (or without its
    // export), that is it
    const build = stats?.n || GAMES[game].buildPattern?.exec(live[0])?.[1];
    const livePatch = patchOf(game, live[0]);
    feed.push({
      time: live[1],
      game,
      href: `/${game}/latest/`,
      title: t("land.fUpd", { v: livePatch }),
      // its folder already ends in its build ("13.10.00.5893614")
      meta:
        build && live[0].endsWith(build)
          ? capitalize(buildText(build))
          : [`latest/ → ${live[0]}`, buildText(build)].filter(Boolean).join(" · "),
      stats,
      isLive: true,
    });
    const history = digest.y?.[game];
    if (!history) continue;
    if (history.pb)
      feed.push({
        time: history.pb[1],
        game,
        href: `/${game}/pbe/`,
        title: t("land.fPbe"),
        meta: `pbe/ → ${history.pb[0]}`,
      });
    // its earlier patches, each until the next one came out
    history.h.forEach(([version, time, folder], i) => {
      const newer = history.h[i - 1];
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
    const backfills = history.u;
    if (backfills.length)
      feed.push({
        time: Math.max(...backfills.map((patch) => patch[1])),
        game,
        href: `/${game}/`,
        title: t("land.fAdded", {
          v:
            backfills.length > 1
              ? `${backfills[backfills.length - 1][0]} – ${backfills[0][0]}`
              : backfills[0][0],
        }),
        meta: tn("land.fAddedN", backfills.length),
        isBackfill: true,
      });
  }
  return feed.sort((a, b) => b.time - a.time).map((item, i) => ({ ...item, isOld: i > 8 }));
}
