// The viewer of a League character: what the player of all 3D views does (lib/viewer/player), with its skins
// and their forms, the game's effects round it, the address, and the .glb that the browser makes of it.
import { signal } from "@preact/signals";
import type { PageExt } from "../../../api";
import { patchRoot } from "../../../api";
import { loadSkins, type SkinList } from "../../../lib/champion-skins";
import { loadMotion } from "../../../lib/character/figure.ts";
import type { Skeleton } from "../../../lib/character/skl.ts";
import type { EffectEntry } from "../../../lib/effects/library.ts";
import { startDownloads } from "../../../lib/scene/downloads.ts";
import { offerGlb } from "../../../lib/scene/glb-file.ts";
import { showSubject } from "../../../lib/view-subject";
import { createModelPlayer } from "../../../lib/viewer/player.ts";
import { type Picks, picksHash, readPicks, subjectOf } from "./address.ts";
import { createEffects, type Effects } from "./effects.ts";
import { loadModel, type Model } from "./model.ts";
import { fetchFiles } from "./pictures.ts";
import { makeGlb } from "./save.ts";

export type Viewer = ReturnType<typeof createViewer>;

export function createViewer(ext: PageExt) {
  const subject = subjectOf(ext.route.prefix, location.search);
  const patch = ext.route.patch || ext.route.home;
  const root = `${patchRoot(ext.CD)}game/`;
  const first = readPicks(location.hash);

  const skins = signal<SkinList | undefined>(undefined);
  const skin = signal(first.skin ?? subject.skin);
  /** a download being put together: how many of its animations are in */
  const saving = signal<{ done: number; total: number } | undefined>(undefined);

  const effects: Effects = createEffects({
    root,
    character: subject.character,
    signal: ext.signal,
    redraw: () => player.redraw(),
    now: () => player.now(),
  });
  const player = createModelPlayer<Model>({
    ended: ext.signal,
    company: effects,
    loadMotion: (clip, { skeleton }, downloads) =>
      loadMotion(root, clip, skeleton as Skeleton, downloads),
    onPlay: writeAddress,
    onFailed: ({ label }) => ext.toast(ext.t("clipFailed", { name: label })),
  });

  // ---- what shows ----

  const open = ({ form = "", clip, file = "" }: Picks & { file?: string }) =>
    player.open(
      (downloads) =>
        loadModel({ root, character: subject.character, skin: skin.value, file, form }, downloads),
      clip,
    );

  function writeAddress() {
    const { look, looks, clips } = player.model.value ?? {};
    const clip = player.clip.value;
    const picks: Picks = {
      skin: skin.value,
      form: look && look !== looks?.[0] ? look.name : undefined,
      clip: clip !== clips?.idle ? clip?.name : undefined,
    };
    history.replaceState(history.state, "", picksHash(picks));
  }

  async function pick(picks: Picks) {
    if (picks.skin !== undefined) {
      skin.value = picks.skin;
    }
    await open(picks);
    if (player.status.value === "ready") {
      writeAddress();
    }
  }

  // ---- saving ----

  /** saves the parts as they show now, with the animation that plays or with all of them */
  async function save(which: "one" | "all") {
    const shown = player.model.value as Model;
    const clip = player.clip.value;
    const current = clip ? [clip] : [];
    const wanted = which === "all" ? shown.clips.clips : current;
    const name = [subject.character || "model", `skin${skin.value}`, shown.look.name]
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

  loadSkins(patch, subject.character).then((list) => {
    skins.value = list;
    if (list.owner) {
      showSubject({ name: list.owner, params: {} });
    }
  });
  // ?file= is the mesh until the visitor picks a skin
  open({ ...first, file: first.skin === undefined ? subject.file : "" });

  return {
    ...player,
    character: subject.character,
    skins,
    skin,
    effects,
    saving,
    pick,
    save,
    retry: () => pick({ skin: skin.value }),
    /** plays one of the skin's effects over and over, or stops it */
    pickEffect(entry: EffectEntry) {
      player.playing.value = true;
      effects.pick(entry);
      player.redraw();
    },
  };
}
