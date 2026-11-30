// What an update's line and the spotlight say about an export: its counts, size and duration
import GAMES from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import type { ExportStats } from "./digest";
import { unitFormat } from "./format";

/** "123 files, 45 images" for an export, "" without counts */
export const exportLine = (stats: ExportStats | undefined) =>
  stats?.f
    ? t("land.fCount", {
        f: tn("list.nFiles", stats.f),
        i: tn("land.nImages", stats.i || 0),
      })
    : "";
/** bytes in MB, or GB past a gigabyte */
export const size = (bytes: number, lang: string) =>
  bytes > 1e9
    ? unitFormat("gigabyte", lang, "short", 1).format(bytes / 1e9)
    : unitFormat("megabyte", lang, "short", 1).format(bytes / 1e6);
/** an export's duration in minutes: "21m53s" -> "22 min", "1h4m2s" -> "64 min" */
export const took = (duration: string, lang: string) => {
  const match = /(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/.exec(duration) || [];
  const minutes = Math.max(
    1,
    Math.round((+(match[1] || 0) * 3600 + +(match[2] || 0) * 60 + +(match[3] || 0)) / 60),
  );
  return unitFormat("minute", lang, "short").format(minutes);
};

/** what an export adds, as ghost text (a bar the size of the words) while home's data still loads
 *  after the early draw, so the spotlight's stats and an update's counts take their room already:
 *  about the game's export today (home.ghost.export) */
export const ghostExport = (game: string): ExportStats | undefined => {
  const ghost = GAMES[game].ghostExport;
  // the digest's short keys (Ex): it is cached in localStorage, so its shape stays put
  return (
    ghost && { f: ghost.files, b: ghost.bytes, i: ghost.images, d: ghost.took, n: ghost.build }
  );
};
