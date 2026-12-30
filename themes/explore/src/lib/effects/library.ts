// Finds a character's effects and fetches what they are made of. Their definitions stay text (lib/character/
// definitions.ts): each is read when something wants to play it.

import { type Animation, parseAnm } from "../character/anm.ts";
import { EFFECT_CLASS } from "../character/definitions.ts";
import { classOf } from "../character/entries.ts";
import { durationOf, fitMotion, skinMatrices, worldsAt } from "../character/motion.ts";
import type { BinJson } from "../character/skin.ts";
import { parseSkl } from "../character/skl.ts";
import { parseSkn } from "../character/skn.ts";
import type { Downloads } from "../scene/downloads.ts";
import { nameHash } from "../scene/name-hash.ts";
import { readPicture, type Side, smallBytes } from "../small-picture.ts";
import { type Effect, type Emitter, readEffect } from "./definition.ts";
import { isNamed } from "./names.ts";
import type { Assets, SkinnedMesh } from "./painter.ts";
import { parseScb } from "./scb.ts";
import type { RunContext } from "./simulation.ts";
import { inGame } from "./space.ts";

/** an effect by the name the skin knows it under */
export interface EffectEntry {
  key: string;
  /** the name of its definition, without folders: "Ahri_Base_Q_mis" */
  name: string;
}

export interface Library extends Assets, RunContext {
  entries: EffectEntry[];
  /** fetches everything an effect needs, what it carries included */
  prepare(effect: Effect): Promise<void>;
  /** the card that had the pictures is another one now: they come again */
  forgetImages(): void;
}

/** a file that was asked for: here once `value` is */
interface Pending<Value> {
  value: Value | undefined;
  done: Promise<void>;
}

/** where the effects of a skin or a map are */
interface Source {
  root: string;
  bin: BinJson;
  /** the objects that are not in it, by name */
  texts: Iterable<[name: string, text: string]>;
  /** the longer side of their pictures at most, in pixels; without it they stay as they are */
  side?: number;
  /** they come as the server's small copies of this size; without it the files themselves come */
  served?: Side;
}

/** the effects of a skin. `onFile` runs when a file is there that was not when something wanted it */
export function openLibrary(
  { root, bin, texts: rest, side, served }: Source,
  downloads: Downloads,
  onFile: () => void,
): Library {
  const links = readLinks(bin);
  const texts = new Map(rest);
  const effects = new Map<string, Effect | undefined>();
  const images = new Map<string, Pending<ImageBitmap>>();
  const meshes = new Map<string, Pending<ReturnType<typeof parseScb>>>();
  const skinned = new Map<string, Pending<SkinnedMesh>>();

  const isKnown = (link: string) =>
    isEffect(bin[link]) || classOf(texts.get(link) ?? "") === EFFECT_CLASS;
  const find = (link: string): unknown =>
    isEffect(bin[link]) ? bin[link] : JSON.parse(texts.get(link) ?? "null");

  const effectOf = (key: string) => {
    const link = links.get(nameHash(key))?.link ?? key;
    if (!effects.has(link)) {
      const definition = find(link);
      effects.set(link, isEffect(definition) ? readEffect(definition) : undefined);
    }
    return effects.get(link);
  };

  const ask = <Value>(
    kept: Map<string, Pending<Value>>,
    file: string,
    load: () => Promise<Value>,
  ): Pending<Value> => {
    const known = kept.get(file);
    if (known) {
      return known;
    }
    const pending: Pending<Value> = { value: undefined, done: Promise.resolve() };
    pending.done = load().then(
      (value) => {
        pending.value = value;
        onFile();
      },
      // an effect goes without what is not there
      () => {},
    );
    kept.set(file, pending);
    return pending;
  };
  const bytes = (file: string) => downloads.bytes(root + file);
  const askImage = (file: string) =>
    ask(images, file, async () => {
      const picture = await (served ? smallBytes(root + file, served, downloads) : bytes(file));
      return readPicture(new Blob([picture]), side);
    });
  const askMesh = (file: string) => ask(meshes, file, () => bytes(file).then(parseScb));
  const askSkinned = (emitter: Emitter) => {
    const { skinned: file, animation, parts, partsAlways } = emitter.mesh;
    return ask(skinned, [file, animation, ...parts, ...partsAlways].join(), () =>
      loadSkinned(emitter, bytes),
    );
  };

  /** the effects an effect is made of, itself first */
  const familyOf = (effect: Effect, known = new Set<Effect>()) => {
    if (!known.has(effect)) {
      known.add(effect);
      for (const { children } of effect.emitters) {
        for (const name of children?.names ?? []) {
          const child = effectOf(name);
          if (child) {
            familyOf(child, known);
          }
        }
      }
    }
    return known;
  };

  return {
    // a skin may know one effect under several names
    entries: [...new Map([...links.values()].map((entry) => [entry.link, entry])).values()]
      .filter(({ link }) => isKnown(link))
      .map(({ key, link }) => ({ key, name: link.split("/").at(-1) ?? key })),
    effectOf,
    jointOf(emitter, joint, age) {
      return emitter.mesh.skinned ? askSkinned(emitter).value?.jointAt(joint, age) : undefined;
    },
    image: (file) => askImage(file).value,
    mesh: (file) => (file ? askMesh(file).value : undefined),
    skinned: (emitter) => (emitter.mesh.skinned ? askSkinned(emitter).value : undefined),
    async prepare(effect) {
      const waits = [...familyOf(effect)]
        .flatMap(({ emitters }) => emitters)
        .flatMap((emitter) => {
          const { base, mult, ramp, erosion, palette, mesh } = emitter;
          return [
            ...[base.file, mult.file, ramp.file, erosion?.map.file, palette?.file]
              .filter((file) => file !== undefined && file !== "")
              .map((file) => askImage(file as string).done),
            mesh.plain ? askMesh(mesh.plain).done : undefined,
            mesh.skinned ? askSkinned(emitter).done : undefined,
          ];
        });
      await Promise.all(waits);
    },
    forgetImages: () => images.clear(),
  };
}

const isEffect = (value: unknown) =>
  (value as { __type?: string } | null | undefined)?.__type === EFFECT_CLASS;

/** the skin's names for its effects, by their hash, and the object each stands for */
function readLinks(bin: BinJson) {
  const links = new Map<number, { key: string; link: string }>();
  for (const object of Object.values(bin)) {
    const { resourceMap = {} } = (object ?? {}) as { resourceMap?: Record<string, string> };
    for (const [key, link] of Object.entries(resourceMap)) {
      if (typeof link === "string") {
        links.set(nameHash(key), { key, link });
      }
    }
  }
  return links;
}

/** a mesh whose animation is not there does without it */
const standStill = (): Animation | undefined => undefined;

/** the mesh with joints an emitter's particles wear, with the animation it plays */
async function loadSkinned(
  { mesh: files }: Emitter,
  bytes: (file: string) => Promise<ArrayBuffer>,
): Promise<SkinnedMesh> {
  const [mesh, skeleton, animation] = await Promise.all([
    bytes(files.skinned).then(parseSkn),
    bytes(files.skeleton).then(parseSkl),
    files.animation ? bytes(files.animation).then(parseAnm).catch(standStill) : undefined,
  ]);
  const whole = { from: 0, to: Number.POSITIVE_INFINITY, frameTime: 0, snaps: [] };
  const motion = animation && fitMotion(animation, whole, skeleton);
  const duration = motion ? durationOf(motion) : 0;
  const worlds = (age: number) => worldsAt(skeleton, motion, duration > 0 ? age % duration : 0);

  const wanted = new Set([...files.parts, ...files.partsAlways].map(nameHash));
  return {
    mesh,
    skeleton,
    parts: files.parts.length > 0 ? mesh.parts.filter((part) => isNamed(part, wanted)) : mesh.parts,
    matricesAt: (age) => skinMatrices(skeleton, worlds(age)),
    jointAt(name, age) {
      const place = skeleton.joints.findIndex((joint) => nameHash(joint.name) === nameHash(name));
      return place < 0 ? undefined : inGame(worlds(age)[place]);
    },
  };
}
