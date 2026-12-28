// Finds a character's effects and fetches what they are made of. The definitions of all skins together
// are one large file (14 MB of JSON for Ahri), so it stays text: each effect is looked up in it and read
// when something wants to play it.
import { type Animation, parseAnm } from "../anm.ts";
import { type Downloads, ifPresent } from "../files.ts";
import { durationOf, fitMotion, skinMatrices, worldsAt } from "../motion.ts";
import type { BinJson } from "../skin.ts";
import { parseSkl } from "../skl.ts";
import { parseSkn } from "../skn.ts";
import { type Effect, type Emitter, readEffect } from "./definition.ts";
import { isNamed, nameHash } from "./names.ts";
import { objectNamed } from "./objects.ts";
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
}

/** a file that was asked for: here once `value` is */
interface Pending<Value> {
  value: Value | undefined;
  done: Promise<void>;
}

/** the texts to look in; a character's are the same for all of its skins */
export async function loadDefinitions(root: string, character: string, downloads: Downloads) {
  const folder = `${root}data/characters/${character}/${character}`;
  const texts = await Promise.all(
    ["_multi", ""].map((kind) => ifPresent(downloads.bytes(`${folder}${kind}.bin.json`))),
  );
  return texts.map((bytes) => (bytes ? new TextDecoder().decode(bytes) : ""));
}

/** the effects of a skin. `onFile` runs when a file is there that was not when something wanted it */
export function openLibrary(
  { root, bin, texts }: { root: string; bin: BinJson; texts: string[] },
  downloads: Downloads,
  onFile: () => void,
): Library {
  const links = readLinks(bin);
  const effects = new Map<string, Effect | undefined>();
  const images = new Map<string, Pending<ImageBitmap>>();
  const meshes = new Map<string, Pending<ReturnType<typeof parseScb>>>();
  const skinned = new Map<string, Pending<SkinnedMesh>>();

  const find = (link: string): unknown =>
    isEffect(bin[link]) ? bin[link] : firstOf(texts, (text) => objectNamed(text, link));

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
  const askImage = (file: string) => ask(images, file, () => bytes(file).then(readImage));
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
      .filter(({ link }) => isEffect(find(link)))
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
  };
}

function firstOf<Item, Found>(items: Item[], find: (item: Item) => Found | undefined) {
  for (const item of items) {
    const found = find(item);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

const isEffect = (value: unknown) =>
  (value as { __type?: string } | undefined)?.__type === "VfxSystemDefinitionData";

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

const readImage = (bytes: ArrayBuffer) =>
  createImageBitmap(new Blob([bytes]), { premultiplyAlpha: "none", colorSpaceConversion: "none" });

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
