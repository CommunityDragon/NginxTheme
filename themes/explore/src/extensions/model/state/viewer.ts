// The viewer of a League character: the stage with its player (champion.ts), and beside it the skins and the .glb that
// the browser makes of what shows.
import { signal } from "@preact/signals";
import type { PageExt } from "../../../api";
import { loadSkins, type SkinList } from "../../../lib/champion-skins";
import type { EffectEntry } from "../../../lib/effects/library.ts";
import { startDownloads } from "../../../lib/scene/downloads.ts";
import { offerGlb } from "../../../lib/scene/glb-file.ts";
import { showSubject } from "../../../lib/view-subject";
import { createChampion } from "./champion.ts";
import type { Model } from "./model.ts";
import { fetchFiles } from "./pictures.ts";
import { makeGlb } from "./save.ts";

export type Viewer = ReturnType<typeof createViewer>;

export function createViewer(ext: PageExt) {
  const champion = createChampion(ext);
  const { root, character, skin, effects, ...player } = champion;
  const skins = signal<SkinList | undefined>(undefined);
  /** a download being put together: how many of its animations are in */
  const saving = signal<{ done: number; total: number } | undefined>(undefined);

  // ---- saving ----

  /** saves the parts as they show now, with the animation that plays or with all of them */
  async function save(which: "one" | "all") {
    const shown = player.model.value as Model;
    const clip = player.clip.value;
    const current = clip ? [clip] : [];
    const wanted = which === "all" ? shown.clips.clips : current;
    const name = [character || "model", `skin${skin.value}`, shown.look.name]
      .filter(Boolean)
      .join("_");
    const suffix = which === "one" && clip ? `_${clip.name}` : "";
    const stopped = player.stopped();
    const onProgress = (done: number) => {
      saving.value = { done, total: wanted.length };
    };

    onProgress(0);
    const parts = player.partsNow();
    const worn = new Set(parts.flatMap((part) => shown.textures.get(part) ?? []));
    try {
      const files = await fetchFiles(
        [...worn],
        root,
        startDownloads(stopped, () => {}),
      );
      const { file, missing } = await makeGlb({
        name,
        model: shown,
        parts,
        clips: wanted,
        motionOf: player.motionOf,
        onProgress,
        signal: stopped,
      });
      files.drop();
      offerGlb(file, name + suffix);
      if (missing > 0) {
        ext.toast(ext.t("partial", { n: missing }));
      }
    } catch (error) {
      if (!stopped.aborted) {
        console.error(error);
        ext.toast(ext.t("saveFailed"));
      }
    } finally {
      saving.value = undefined;
    }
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
    saving,
    save,
    /** plays one of the skin's effects over and over, or stops it */
    pickEffect(entry: EffectEntry) {
      player.playing.value = true;
      effects.pick(entry);
      player.redraw();
    },
  };
}
