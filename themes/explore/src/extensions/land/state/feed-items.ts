// Home's recent updates: every game's patches, channel changes and backfills, newest first

import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import type { Champion, Digest, ExportStats } from "./digest";
import { DAY_MS, days } from "./format";
import { patchOf } from "./patch-history";
import { capitalize } from "./util";

/** one update of home's feed */
export interface FeedItem {
  ts: number;
  k: string;
  href: string;
  t: string;
  s: string;
  /** the main game: champions that came with it, and on which channel their art is */
  hl?: [Champion[], string];
  e?: ExportStats;
  /** past the first screenful: behind "Show older patches" */
  old?: boolean;
  /** another game's live folder: its build and counts come with home's data */
  lv?: boolean;
  /** older patches exported later, with no release date: never the spotlight */
  bf?: boolean;
}

/** every game's updates from the digest, newest first */
export function feedItems(digest: Digest, lang: string): FeedItem[] {
  const homeData = digest.hm;
  const buildText = (build?: string) => (build ? t("land.fBuild", { b: build }) : "");
  const feed: FeedItem[] = [];
  if (digest.pt && digest.pv)
    feed.push({
      ts: digest.pt,
      k: MAIN,
      href: `/${MAIN}/pbe/`,
      t: t("land.fPbe"),
      s: [`pbe/ → ${digest.pv}`, buildText(digest.pb)].filter(Boolean).join(" · "),
      hl: homeData && [homeData.np, "pbe"],
    });
  digest.p.forEach(([version, time], i) => {
    const newer = digest.p[i - 1];
    feed.push(
      newer
        ? {
            ts: time,
            k: MAIN,
            href: `/${MAIN}/${version}/`,
            t: t("land.fOld", { v: version }),
            s: t("land.fOldMeta", {
              next: newer[0],
              n: days(Math.round((newer[1] - time) / DAY_MS), lang),
            }),
          }
        : {
            ts: time,
            k: MAIN,
            href: `/${MAIN}/latest/`,
            t: t("land.fLive", { v: version }),
            s: [`latest/ → ${version}`, buildText(digest.lb)].filter(Boolean).join(" · "),
            hl: homeData && [homeData.nl, "latest"],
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
      ts: live[1],
      k: game,
      href: `/${game}/latest/`,
      t: t("land.fUpd", { v: livePatch }),
      // its folder already ends in its build ("13.10.00.5893614")
      s:
        build && live[0].endsWith(build)
          ? capitalize(buildText(build))
          : [`latest/ → ${live[0]}`, buildText(build)].filter(Boolean).join(" · "),
      e: stats,
      lv: true,
    });
    const history = digest.y?.[game];
    if (!history) continue;
    if (history.pb)
      feed.push({
        ts: history.pb[1],
        k: game,
        href: `/${game}/pbe/`,
        t: t("land.fPbe"),
        s: `pbe/ → ${history.pb[0]}`,
      });
    // its earlier patches, each until the next one came out
    history.h.forEach(([version, time, folder], i) => {
      const newer = history.h[i - 1];
      if (version !== livePatch && newer)
        feed.push({
          ts: time,
          k: game,
          href: `/${game}/${folder}/`,
          t: t("land.fOld", { v: version }),
          s: t("land.fOldMeta", {
            next: newer[0],
            n: days(Math.round((newer[1] - time) / DAY_MS), lang),
          }),
        });
    });
    // patches exported after newer ones: one line, when they were added
    const backfills = history.u;
    if (backfills.length)
      feed.push({
        ts: Math.max(...backfills.map((patch) => patch[1])),
        k: game,
        href: `/${game}/`,
        t: t("land.fAdded", {
          v:
            backfills.length > 1
              ? `${backfills[backfills.length - 1][0]} – ${backfills[0][0]}`
              : backfills[0][0],
        }),
        s: tn("land.fAddedN", backfills.length),
        bf: true,
      });
  }
  return feed.sort((a, b) => b.ts - a.ts).map((item, i) => ({ ...item, old: i > 8 }));
}
