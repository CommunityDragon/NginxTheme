// Loads one model of a skin: its .bin.json, then the mesh, the skeleton, the textures and the list of
// animations it names.

import { type Animation, parseAnm } from "../../../lib/character/anm.ts";
import { type Clip, type ClipList, readClips } from "../../../lib/character/clips.ts";
import { fitMotion, type Motion } from "../../../lib/character/motion.ts";
import {
  type BinJson,
  hasMaterialsElsewhere,
  readSkin,
  type SkinModel,
} from "../../../lib/character/skin.ts";
import { parseSkl, type Skeleton } from "../../../lib/character/skl.ts";
import { type Mesh, type MeshPart, parseSkn } from "../../../lib/character/skn.ts";
import { type Downloads, ifPresent } from "../../../lib/scene/downloads.ts";
import { objectNamed } from "./effects/objects.ts";
import { loadDefinitions } from "./files.ts";
import type { Dress } from "./materials/painter.ts";
import { isWhole, lookOf, picturesOf } from "./materials/shader.ts";
import { readStates, type SkinState } from "./states.ts";

/** a texture as the file the .glb gets and the picture the viewer draws */
export interface Texture {
  png: Uint8Array<ArrayBuffer>;
  image: ImageBitmap | undefined;
}

export interface Model {
  /** the skin's .bin.json, which also names its effects; empty for a mesh no skin names */
  bin: BinJson;
  look: SkinModel;
  /** every model of the skin, this one included */
  looks: SkinModel[];
  mesh: Mesh;
  /** none on the patches that don't have the skeletons */
  skeleton: Skeleton | undefined;
  textures: Map<MeshPart, Texture>;
  /** the parts with a texture whose alpha does not say how see-through they are */
  solid: Set<MeshPart>;
  /** the parts that are drawn with more than a texture */
  dresses: Map<MeshPart, Dress>;
  /** what it shows only while something is so */
  states: SkinState[];
  clips: ClipList;
}

/** which model to load */
export interface ModelRequest {
  /** the patch's game folder: "/lol/latest/game/" */
  root: string;
  character: string;
  skin: number;
  /** a mesh to show, whatever the skin names, "" for the skin's own */
  file: string;
  /** one of the skin's models by name, "" for the first */
  form: string;
}

/** the skin's model; undefined when there is none */
export async function loadModel(
  request: ModelRequest,
  downloads: Downloads,
): Promise<Model | undefined> {
  const { root, character, skin, file } = request;
  const folder = `${root}data/characters/${character}/`;
  const bin = await ifPresent(downloads.json<BinJson>(`${folder}skins/skin${skin}.bin.json`));
  const shared =
    bin && hasMaterialsElsewhere(bin) ? await loadDefinitions(root, character, downloads) : [];
  const known = bin && readSkin(bin, (link) => firstNamed(shared, link));
  const looks = known?.models ?? [];
  const look = pickLook(looks, request) ?? (file ? bareLook(file) : undefined);
  if (look === undefined) {
    return undefined;
  }

  const [mesh, skeleton, clips] = await Promise.all([
    ifPresent(downloads.bytes(root + look.mesh)).then((bytes) => bytes && parseSkn(bytes)),
    ifPresent(downloads.bytes(root + look.skeleton)).then((bytes) => bytes && parseSkl(bytes)),
    loadClips(root, known?.animations ?? "", character, downloads),
  ]);
  if (mesh === undefined) {
    return undefined;
  }
  const load = keepTextures(root, downloads);
  const [textures, dresses] = await Promise.all([
    loadTextures({ root, look, parts: mesh.parts, downloads }, load),
    loadDresses(look, mesh.parts, load),
  ]);
  return {
    bin: bin ?? {},
    look,
    looks,
    mesh,
    skeleton,
    textures,
    solid: new Set(
      mesh.parts.filter((part) => {
        const material = materialOf(look, part);
        return material && isWhole(material);
      }),
    ),
    dresses,
    states: readStates(bin ?? {}, character),
    clips: skeleton ? clips : { clips: [], idle: undefined },
  };
}

const firstNamed = (texts: string[], name: string) => {
  for (const text of texts) {
    const found = objectNamed(text, name);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
};

function pickLook(looks: SkinModel[], { file, form }: ModelRequest) {
  if (form) {
    return looks.find(({ name }) => name === form) ?? looks[0];
  }
  return file ? looks.find(({ mesh }) => mesh === file) : looks[0];
}

/** a mesh no skin names: its skeleton has its name, as they all do */
const bareLook = (file: string): SkinModel => ({
  name: "",
  mesh: file,
  skeleton: file.replace(/\.skn$/, ".skl"),
  texture: "",
  material: undefined,
  textures: new Map(),
  materials: new Map(),
  hidden: new Set(),
  order: [],
});

async function loadClips(root: string, path: string, character: string, downloads: Downloads) {
  const graph = path && (await ifPresent(downloads.json<BinJson>(root + path)));
  return graph ? readClips(graph, character) : { clips: [], idle: undefined };
}

type LoadTexture = (path: string) => Promise<Texture | undefined>;

/** loads each texture once: several parts often share one */
function keepTextures(root: string, downloads: Downloads): LoadTexture {
  const loaded = new Map<string, Promise<Texture | undefined>>();
  return (path) => {
    const found = loaded.get(path) ?? ifPresent(downloads.bytes(root + path).then(readTexture));
    loaded.set(path, found);
    return found;
  };
}

interface TextureRequest {
  root: string;
  look: SkinModel;
  parts: MeshPart[];
  downloads: Downloads;
}

/** each part's texture */
async function loadTextures({ root, look, parts, downloads }: TextureRequest, load: LoadTexture) {
  const pathOf = ({ name }: MeshPart) => look.textures.get(name.toLowerCase()) || look.texture;
  const isUnknown = parts.some((part) => pathOf(part) === "");
  const spare = isUnknown ? await findTexture(root, look.mesh, downloads) : "";
  const textures = new Map<MeshPart, Texture>();
  const work = parts.map(async (part) => {
    const path = pathOf(part) || spare;
    const texture = path ? await load(path) : undefined;
    if (texture) {
      textures.set(part, texture);
    }
  });
  await Promise.all(work);
  return textures;
}

/** a part's own material, or the whole mesh's for a part that has nothing of its own */
function materialOf(look: SkinModel, part: MeshPart) {
  const name = part.name.toLowerCase();
  return look.materials.get(name) ?? (look.textures.has(name) ? undefined : look.material);
}

/** the parts whose material the viewer can draw, with the pictures it takes */
async function loadDresses(look: SkinModel, parts: MeshPart[], load: LoadTexture) {
  const dresses = new Map<MeshPart, Dress>();
  const work = parts.map(async (part, i) => {
    const material = materialOf(look, part);
    const shown = material && lookOf(material);
    if (!shown) {
      return;
    }
    const images = new Map<string, ImageBitmap>();
    const sources = picturesOf(shown, material).flatMap((picture) => picture.sources);
    const paths = new Set(sources.map(({ path }) => path).filter(Boolean));
    const loading = [...paths].map(async (path) => {
      const image = (await load(path))?.image;
      if (image) {
        images.set(path, image);
      }
    });
    await Promise.all(loading);

    // a part the game's order does not name comes before the ones it does
    const place = look.order.indexOf(part.name.toLowerCase());
    const turn = place < 0 ? i - parts.length : place;
    dresses.set(part, { material, look: shown, images, turn });
  });
  await Promise.all(work);
  return dresses;
}

async function readTexture(bytes: ArrayBuffer): Promise<Texture> {
  const png = new Uint8Array(bytes);
  const image = await createImageBitmap(new Blob([png]), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  }).catch(() => undefined);
  return { png, image };
}

/** some skins keep their materials in a file that is not exported: the texture is then the one in the
 *  mesh's folder that is named like one ("evelynn_base_tx_cm.png"), the shortest name first */
async function findTexture(root: string, mesh: string, downloads: Downloads) {
  const folder = mesh.slice(0, mesh.lastIndexOf("/") + 1);
  const files = await ifPresent(downloads.json<{ name: string }[]>(`/json${root}${folder}`));
  const [found] = (files ?? [])
    .map(({ name }) => name)
    .filter((name) => /_(tx_cm|cm_tx|cm|tx)\.png$/.test(name) && !name.includes("loadscreen"))
    .sort((a, b) => a.length - b.length);
  return found ? folder + found : "";
}

/** a clip's animation, fitted to the model's skeleton */
export async function loadMotion(
  root: string,
  clip: Clip,
  skeleton: Skeleton,
  downloads: Downloads,
): Promise<Motion> {
  const load = async (file: string): Promise<Animation> =>
    parseAnm(await downloads.bytes(root + file));
  const [animation, ...along] = await Promise.all([
    load(clip.file),
    ...clip.along.map(async ({ file, weights }) => {
      const part = await ifPresent(load(file));
      return part && { animation: part, weights };
    }),
  ]);
  const parts = along.filter((part) => part !== undefined);
  return fitMotion(animation, clip, skeleton, parts);
}
