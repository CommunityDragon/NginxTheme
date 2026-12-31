// A character of League on the stage: the player with the game's effects round it, the skin and the form it has, and
// the address that says so. The page has its lists and files besides (viewer.ts); a frame on somebody else's page has
// only this (../embed.tsx).
import { signal } from "@preact/signals";
import { loadMotion } from "../../../lib/character/figure.ts";
import type { Skeleton } from "../../../lib/character/skl.ts";
import type { StageOptions, ViewHost } from "../../../lib/embed-view.ts";
import { pageAddress } from "../../../lib/page-address.ts";
import { createModelPlayer } from "../../../lib/viewer/player.ts";
import { type Picks, picksHash, readPicks, subjectOf } from "./address.ts";
import { createEffects, type Effects } from "./effects.ts";
import { loadModel, type Model } from "./model.ts";

export function createChampion(host: ViewHost, { address = pageAddress }: StageOptions = {}) {
  const { search, hash } = address.now();
  const subject = subjectOf(host.route.prefix, search);
  const patch = host.route.patch || host.route.home;
  const root = `/${patch}/game/`;
  const first = readPicks(hash);
  const skin = signal(first.skin ?? subject.skin);

  const effects: Effects = createEffects({
    root,
    character: subject.character,
    signal: host.signal,
    redraw: () => player.redraw(),
    now: () => player.now(),
  });
  const player = createModelPlayer<Model>({
    ended: host.signal,
    company: effects,
    loadMotion: (clip, { skeleton }, downloads) =>
      loadMotion(root, clip, skeleton as Skeleton, downloads),
    onPlay: writeAddress,
    onFailed: ({ label }) => host.toast(host.t("clipFailed", { name: label })),
  });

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
    address.write(picksHash(picks));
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

  return {
    ...player,
    patch,
    root,
    character: subject.character,
    skin,
    effects,
    pick,
    /** what the address asks for: ?file= is the mesh until the visitor picks a skin */
    start: () => open({ ...first, file: first.skin === undefined ? subject.file : "" }),
    retry: () => pick({ skin: skin.value }),
  };
}
