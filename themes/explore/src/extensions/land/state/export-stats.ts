// What an update's line and the spotlight say about an export: its counts, size and duration
import GAMES from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import type { Ex } from "./digest";
import { unit } from "./format";

export const exLine = (e: Ex | undefined) =>
  e?.f
    ? t("land.fCount", {
        f: tn("list.nFiles", e.f),
        i: tn("land.nImages", e.i || 0),
      })
    : "";
export const size = (b: number, l: string) =>
  b > 1e9
    ? unit("gigabyte", l, "short", 1).format(b / 1e9)
    : unit("megabyte", l, "short", 1).format(b / 1e6);
// "21m53s" -> "22 min", "1h4m2s" -> "64 min"
export const took = (s: string, l: string) => {
  const m = /(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/.exec(s) || [];
  const n = Math.max(1, Math.round((+(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +(m[3] || 0)) / 60));
  return unit("minute", l, "short").format(n);
};

/** what an export adds, as ghost text (a bar the size of the words) while home's data still loads
 *  after the early draw, so the spotlight's stats and an update's counts take their room already:
 *  about the game's export today (home.ghost.export) */
export const ghostEx = (k: string): Ex | undefined => {
  const x = GAMES[k].ghostExport;
  // the digest's short keys (Ex): it is cached in localStorage, so its shape stays put
  return x && { f: x.files, b: x.bytes, i: x.images, d: x.took, n: x.build };
};
