// Home's own data, fetched after the patch lists: the main game's new champions and every other
// game's last export
import { MAIN, OTHER } from "virtual:cd-games-land";
import type { Ch, Digest, HomeData } from "./digest";
import { build, type Export, liveDir, type Vs } from "./game";
import { hists } from "./patch-history";
import { json } from "./util";

// League's client data, so new champions stay the main game's alone (no manifest field: no other
// game has a list like it)
export const GD = "plugins/rcp-be-lol-game-data/global/default";
type Champ = { id: number; name: string; squarePortraitPath: string };
const champs = (c?: string) =>
  c
    ? json<Champ[]>(`/${MAIN}/${c}/${GD}/v1/champion-summary.json`).catch(() => [] as Champ[])
    : Promise.resolve([] as Champ[]);
/** in a but not in b; nothing when either list is missing */
const added = (a: Champ[], b: Champ[]): Ch[] => {
  if (!a.length || !b.length) return [];
  const k = new Set(b.map((c) => c.id));
  return (
    a
      // ids past 10000 are mode variants of existing champions ("Jade_Urgot"): not new champions
      .filter((c) => c.id > 0 && c.id < 1e4 && !k.has(c.id))
      .slice(0, 12)
      .map((c) => [c.id, c.name, c.squarePortraitPath])
  );
};
/** the home data, and each game's live folder settled by its export's version */
export async function home(
  p: [string, number][],
  vs: Record<string, Vs>,
): Promise<[HomeData, Digest["x"], Digest["y"]]> {
  const [cl, cp, cb, ...es] = await Promise.all([
    champs("latest"),
    champs(p[1]?.[0]),
    champs("pbe"),
    ...OTHER.map((k) =>
      vs[k].p.length
        ? json<Export>(`/${k}/latest/cdragon/export.json`).catch(() => undefined)
        : Promise.resolve(undefined),
    ),
  ]);
  const e: HomeData["e"] = {};
  const lx: Digest["x"] = {};
  OTHER.forEach((k, i) => {
    const x = es[i];
    const lv = liveDir(vs[k], x);
    lx[k] = lv;
    if (x && lv)
      e[k] = {
        f: x.files,
        b: x.bytes,
        i: x.outputs?.[".png"],
        d: x.duration,
        n: build(x, lv[0])[1],
      };
  });
  return [{ e, nl: added(cl, cp), np: added(cb, cl) }, lx, hists(vs, lx)];
}
