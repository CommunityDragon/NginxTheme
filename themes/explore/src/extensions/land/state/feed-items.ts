// Home's recent updates: every game's patches, channel changes and backfills, newest first

import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import type { Ch, Digest, Ex } from "./digest";
import { DAY, days } from "./format";
import { patchOf } from "./patch-history";
import { cap } from "./util";

export interface FeedItem {
  ts: number;
  k: string;
  href: string;
  t: string;
  s: string;
  /** the main game: champions that came with it, and on which channel their art is */
  hl?: [Ch[], string];
  e?: Ex;
  /** past the first screenful: behind "Show older patches" */
  old?: boolean;
  /** another game's live folder: its build and counts come with home's data */
  lv?: boolean;
  /** older patches exported later, with no release date: never the spotlight */
  bf?: boolean;
}

export function items(g: Digest, l: string): FeedItem[] {
  const hm = g.hm;
  const bd = (b?: string) => (b ? t("land.fBuild", { b }) : "");
  const it: FeedItem[] = [];
  if (g.pt && g.pv)
    it.push({
      ts: g.pt,
      k: MAIN,
      href: `/${MAIN}/pbe/`,
      t: t("land.fPbe"),
      s: [`pbe/ → ${g.pv}`, bd(g.pb)].filter(Boolean).join(" · "),
      hl: hm && [hm.np, "pbe"],
    });
  g.p.forEach(([v, ts], i) => {
    const nx = g.p[i - 1];
    it.push(
      nx
        ? {
            ts,
            k: MAIN,
            href: `/${MAIN}/${v}/`,
            t: t("land.fOld", { v }),
            s: t("land.fOldMeta", {
              next: nx[0],
              n: days(Math.round((nx[1] - ts) / DAY), l),
            }),
          }
        : {
            ts,
            k: MAIN,
            href: `/${MAIN}/latest/`,
            t: t("land.fLive", { v }),
            s: [`latest/ → ${v}`, bd(g.lb)].filter(Boolean).join(" · "),
            hl: hm && [hm.nl, "latest"],
          },
    );
  });
  for (const k of OTHER) {
    const x = g.x[k];
    if (!x) continue;
    const e = hm?.e[k];
    // a folder that ends in its build (version.build): before home's data (or without its
    // export), that is it
    const b = e?.n || GAMES[k].buildPattern?.exec(x[0])?.[1];
    const lp = patchOf(k, x[0]);
    it.push({
      ts: x[1],
      k,
      href: `/${k}/latest/`,
      t: t("land.fUpd", { v: lp }),
      // its folder already ends in its build ("13.10.00.5893614")
      s:
        b && x[0].endsWith(b)
          ? cap(bd(b))
          : [`latest/ → ${x[0]}`, bd(b)].filter(Boolean).join(" · "),
      e,
      lv: true,
    });
    const y = g.y?.[k];
    if (!y) continue;
    if (y.pb)
      it.push({
        ts: y.pb[1],
        k,
        href: `/${k}/pbe/`,
        t: t("land.fPbe"),
        s: `pbe/ → ${y.pb[0]}`,
      });
    // its earlier patches, each until the next one came out
    y.h.forEach(([v, ts, f], i) => {
      const nx = y.h[i - 1];
      if (v !== lp && nx)
        it.push({
          ts,
          k,
          href: `/${k}/${f}/`,
          t: t("land.fOld", { v }),
          s: t("land.fOldMeta", {
            next: nx[0],
            n: days(Math.round((nx[1] - ts) / DAY), l),
          }),
        });
    });
    // patches exported after newer ones: one line, when they were added
    const u = y.u;
    if (u.length)
      it.push({
        ts: Math.max(...u.map((p) => p[1])),
        k,
        href: `/${k}/`,
        t: t("land.fAdded", {
          v: u.length > 1 ? `${u[u.length - 1][0]} – ${u[0][0]}` : u[0][0],
        }),
        s: tn("land.fAddedN", u.length),
        bf: true,
      });
  }
  return it.sort((a, b) => b.ts - a.ts).map((x, i) => ({ ...x, old: i > 8 }));
}
