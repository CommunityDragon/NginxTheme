// Reads the files that say how a character looks: a skin's own, and the one that all its skins share. Most of both are
// effects that nobody plays, 18 MB of them for some. So a file is read as it arrives, and what is kept stays text until
// somebody asks for it.
import { type Downloads, ifPresent, piecesOf } from "../scene/downloads.ts";
import { classOf, textsOf } from "./entries.ts";
import type { BinJson } from "./skin.ts";

export const EFFECT_CLASS = "VfxSystemDefinitionData";

/** objects of a .bin.json as text, by name */
export type Texts = ReadonlyMap<string, string>;

/** where an effect names those it is made of */
const CHILD = /"effect(?:key|name)?":\s*"([^"]+)"/gi;
/** any text in an object, for the names of others in it */
const TEXT = /"((?:[^"\\]|\\.)*)"/g;

/** a skin's file without its effects, and those */
export async function loadSkinFile(url: string, downloads: Downloads) {
  const bin: BinJson = {};
  const effects = new Map<string, string>();
  for await (const [name, text] of textsOf(piecesOf(downloads, url), () => true)) {
    if (classOf(text) === EFFECT_CLASS) {
      effects.set(name, text);
    } else {
      bin[name] = JSON.parse(text);
    }
  }
  return { bin, effects };
}

/** what a skin names, some of which is in the files that the character's skins share */
export function namesWanted({ bin, effects }: { bin: BinJson; effects?: Texts }) {
  const wanted = namesIn(JSON.stringify(bin), TEXT);
  addNames(wanted, effects?.values() ?? []);
  return [...wanted];
}

/** what the character's skins share, as far as `names` or what they stand for ask for it by name */
export async function collectDefinitions(
  folder: string,
  names: string[],
  downloads: Downloads,
): Promise<Texts> {
  const character = folder.split("/").at(-2) ?? "";
  const files = ["_multi", ""].map((kind) => `${folder}${character}${kind}.bin.json`);
  const wanted = new Set(names);
  const found = new Map<string, string>();
  await Promise.all(files.map((file) => ifPresent(collect(file))));
  return found;

  /** goes through a file once more when something in it turned out to need what came before it */
  async function collect(file: string) {
    const passed = new Set<string>();
    for await (const [name, text] of textsOf(piecesOf(downloads, file), isWanted)) {
      found.set(name, text);
      addNames(wanted, [text]);
    }
    if ([...wanted].some((name) => passed.has(name))) {
      await collect(file);
    }

    function isWanted(name: string) {
      const isNew = !found.has(name);
      if (isNew && !wanted.has(name)) {
        passed.add(name);
      }
      return isNew && wanted.has(name);
    }
  }
}

function addNames(names: Set<string>, effects: Iterable<string>) {
  for (const text of effects) {
    for (const name of namesIn(text, CHILD)) {
      names.add(name);
    }
  }
}

const namesIn = (text: string, pattern: RegExp) =>
  new Set([...text.matchAll(pattern)].map(([, name]) => name));
