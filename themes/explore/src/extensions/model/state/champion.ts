// A character of League on the stage: the player with the game's effects round it, the skin and the form it has, and
// the address that says so. The page has its lists and files besides (viewer.ts); a frame on somebody else's page has
// only this (../embed.tsx).
import { signal } from "@preact/signals";
import { loadMotion } from "../../../lib/character/figure.ts";
import type { Skeleton } from "../../../lib/character/skl.ts";
import type { StageOptions, ViewHost } from "../../../lib/embed-view.ts";
import { pageAddress } from "../../../lib/page-address.ts";
import { createModelPlayer } from "../../../lib/viewer/player.ts";
import { type Picks, picksHash, readPicks, type Subject, subjectOf } from "./address.ts";
import { createEffects, type Effects } from "./effects.ts";
import { loadModel, type Model } from "./model.ts";

export function createChampion(host: ViewHost, { address = pageAddress }: StageOptions = {}) {
  const asked = () => subjectOf(host.route.prefix, address.now().search);
  const { character } = asked();
  const patch = host.route.patch || host.route.home;
  const root = `/${patch}/game/`;
  const skin = signal(0);

  const effects: Effects = createEffects({
    root,
    character,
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

  const open = ({ form = "", clip, file = "", animation = "" }: Picks & Partial<Subject>) =>
    player.open(
      (downloads) =>
        loadModel({ root, character, skin: skin.value, file, form, animation }, downloads),
      // one that was picked since has its name in the address
      clip ?? (animation ? (each) => each.file === animation : undefined),
    );

  /** what the address asks for: its file counts until the visitor picks something else */
  function start() {
    const picks = readPicks(address.now().hash);
    const subject = asked();
    skin.value = picks.skin ?? subject.skin;
    return open({
      ...picks,
      file: picks.skin === undefined ? subject.file : "",
      animation: subject.animation,
    });
  }

  /** The address asks for something else of the same character. An animation plays on the skin that is there, when
   *  that has it, and for no file at all everything stays */
  function follow() {
    const { animation } = asked();
    const clip = player.model.value?.clips.clips.find(({ file }) => file === animation);
    if (clip) {
      player.play(clip);
    } else if (new URLSearchParams(address.now().search).has("file")) {
      start();
    } else {
      writeAddress();
    }
  }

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
    character,
    skin,
    effects,
    pick,
    start,
    follow,
    retry: () => pick({ skin: skin.value }),
  };
}
