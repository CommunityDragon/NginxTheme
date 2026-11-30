// The root of a game other than the main one (/tft/, /val/, ...): its export folders and the last
// export, cached per game (cd.feed.<game>)
import GAMES from "virtual:cd-games-land";
import { dirs, type Entry, json, versions } from "./util";

export interface Export {
  meta?: { pin?: string; version?: string };
  started_at?: string;
  duration?: string;
  files?: number;
  bytes?: number;
  /** files written, by extension: {".png": 123437, ...} */
  outputs?: Record<string, number>;
}
export interface Game {
  v: 1;
  at: number;
  /** export folders, newest first: [name, published at] */
  p: [string, number][];
  /** latest/ changed at */
  lt?: number;
  /** latest/'s top folders ("set_18", ...), fetched only for a game whose popular files use {set} */
  f: string[];
  e?: Export;
  /** pbe/, once the test client is exported too: changed at, its export */
  pt?: number;
  pe?: Export;
}
/** a game's export folders and when latest/ and pbe/ changed (each a symlink: its folder's mtime) */
export type Vs = Pick<Game, "p" | "lt" | "pt">;
export const gkey = (g: string) => `cd.feed.${g}`;
// [path, label when the file name alone is ambiguous: a land.c.* caption, or a shorter path]
export type Groups = [string, ([string] | [string, string])[]][];
/** its popular files use {set} (api.ts Game popular): only those need latest/'s folders */
export const sets = (g: string) => !!GAMES[g].popular[0]?.[1].some(([p]) => p.includes("{set}"));

export function readGame(CD: CDGlobal, g: string): Game | null {
  try {
    const x = JSON.parse(CD.getStored(gkey(g)) || "null");
    return x?.v === 1 && x.p?.length ? x : null;
  } catch {
    return null;
  }
}

export async function fetchGame(g: string): Promise<Game> {
  const [root, top, e] = await Promise.all([
    dirs(`/json/${g}/`),
    // latest/'s folders only for its set_N: LoR's latest/ alone lists ~400 KB of loose files
    sets(g) ? dirs(`/json/${g}/latest/`).catch(() => [] as Entry[]) : ([] as Entry[]),
    json<Export>(`/${g}/latest/cdragon/export.json`).catch(() => undefined),
  ]);
  const lt = Date.parse(root.find((x) => x.name === "latest")?.mtime || "");
  const pd = root.find((x) => x.name === "pbe");
  const pe = pd ? await json<Export>(`/${g}/pbe/cdragon/export.json`).catch(() => ({})) : undefined;
  return {
    v: 1,
    at: Date.now(),
    p: versions(root),
    lt: lt || undefined,
    f: top.map((x) => x.name),
    e,
    pt: Date.parse(pd?.mtime || "") || undefined,
    pe,
  };
}

/** the folder latest/ serves, which need not be the newest (TFT's pbe/ export, 19.1.0, is newer than
 *  live's 18.7.0): the one named for the version its export was built from, else the one published
 *  with latest/ (same mtime), else the newest that is not pbe/'s */
export function liveDir(o: Vs, e?: Export): [string, number] | undefined {
  const v = e && build(e, "")[0];
  return (
    (v && o.p.find(([n]) => build(undefined, n)[0] === v)) ||
    o.p.find(([, ts]) => ts === o.lt) ||
    o.p.find(([, ts]) => ts !== o.pt) ||
    o.p[0]
  );
}

/** the client version and build of an export: "18.7.0" + "5964148" from TFT's pin
 *  (tft-live-windows-rls-18.7.0-5964148-…), "1.3.3" + "5920664" from 2XKO's, which dashes its
 *  version (2xko-live-windows-rls-patch-1-3-3-5920664-…), "13.10.00" + "5893614" from VALORANT's version;
 *  LoR's pin (lor-live-windows-AFA47ECCE73C3171) and export carry no version: the folder's name ("7.11.16") */
export function build(e: Export | undefined, dir: string): [string, string?] {
  const pin = /-(?:patch-)?(\d+(?:[.-]\d+)+?)-(\d{5,})-/.exec(e?.meta?.pin || "");
  if (pin) return [pin[1].replace(/-/g, "."), pin[2]];
  const v = /^(\d+(?:\.\d+)+)\.(\d{5,})$/.exec(e?.meta?.version || dir);
  return v ? [v[1], v[2]] : [e?.meta?.version || dir];
}
