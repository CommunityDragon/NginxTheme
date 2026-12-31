// The viewer of a League character: the stage with its player (champion.ts), and beside it the skins and the .glb that
// the browser makes of what shows (save.ts, which is loaded for the first one).
import { signal } from "@preact/signals";
import type { PageExt } from "../../../api";
import { loadSkins, type SkinList } from "../../../lib/champion-skins";
import type { EffectEntry } from "../../../lib/effects/library.ts";
import { startDownloads } from "../../../lib/scene/downloads.ts";
import type { Made, Order } from "../../../lib/snapshot/snapshot.ts";
import { showSubject } from "../../../lib/view-subject";
import { createChampion } from "./champion.ts";
import type { Model } from "./model.ts";
import { fetchFiles } from "./pictures.ts";

export type Viewer = ReturnType<typeof createViewer>;

export function createViewer(ext: PageExt) {
  const champion = createChampion(ext);
  const { root, character, skin, effects, ...player } = champion;
  const skins = signal<SkinList | undefined>(undefined);

  // ---- saving ----

  /** a .glb of the parts as they show now, with the animation that plays or with all of them */
  async function makeModel(which: "one" | "all", { stopped, onProgress }: Order): Promise<Made> {
    const shown = player.model.value as Model;
    const clip = player.clip.value;
    const current = clip ? [clip] : [];
    const wanted = which === "all" ? shown.clips.clips : current;
    const name = [character || "model", `skin${skin.value}`, shown.look.name]
      .filter(Boolean)
      .join("_");
    const parts = player.partsNow();
    const worn = new Set(parts.flatMap((part) => shown.textures.get(part) ?? []));

    const { makeGlb } = await import("./save.ts");
    const downloads = startDownloads(stopped, () => {});
    const files = await fetchFiles([...worn], root, downloads);
    const { file, missing } = await makeGlb({
      name,
      model: shown,
      parts,
      clips: wanted,
      motionOf: player.motionOf,
      onProgress: (done) => onProgress(done / wanted.length),
      signal: stopped,
    });
    files.drop();
    if (missing > 0) {
      ext.toast(ext.t("partial", { n: missing }));
    }
    return { file, ending: ".glb" };
  }

  // ---- the start ----

  loadSkins(player.patch, character).then((list) => {
    skins.value = list;
    if (list.owner) {
      showSubject({ name: list.owner, params: {} });
    }
  });
  player.start();

  return {
    ...champion,
    skins,
    makeModel,
    toast: ext.toast,
    /** plays one of the skin's effects over and over, or stops it */
    pickEffect(entry: EffectEntry) {
      player.playing.value = true;
      effects.pick(entry);
      player.redraw();
    },
  };
}
