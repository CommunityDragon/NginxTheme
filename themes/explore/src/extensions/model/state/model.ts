// Loads one model of a skin: its .bin.json, then the mesh, the skeleton, the textures and the list of
// animations it names.
import { type Animation, parseAnm } from "./anm.ts";
import { type Clip, type ClipList, readClips } from "./clips.ts";
import { type Downloads, ifPresent } from "./files.ts";
import { fitMotion, type Motion } from "./motion.ts";
import { type BinJson, readSkin, type SkinModel } from "./skin.ts";
import { parseSkl, type Skeleton } from "./skl.ts";
import { type Mesh, type MeshPart, parseSkn } from "./skn.ts";

/** a texture as the file the .glb gets and the picture the viewer draws */
export interface Texture {
  png: Uint8Array;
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
  const known = bin && readSkin(bin);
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
  return {
    bin: bin ?? {},
    look,
    looks,
    mesh,
    skeleton,
    textures: await loadTextures(root, look, mesh.parts, downloads),
    clips: skeleton ? clips : { clips: [], idle: undefined },
  };
}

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
  textures: new Map(),
  hidden: new Set(),
});

async function loadClips(root: string, path: string, character: string, downloads: Downloads) {
  const graph = path && (await ifPresent(downloads.json<BinJson>(root + path)));
  return graph ? readClips(graph, character) : { clips: [], idle: undefined };
}

/** each part's texture; several parts often share one */
async function loadTextures(
  root: string,
  look: SkinModel,
  parts: MeshPart[],
  downloads: Downloads,
) {
  const pathOf = ({ name }: MeshPart) => look.textures.get(name.toLowerCase()) || look.texture;
  const isUnknown = parts.some((part) => pathOf(part) === "");
  const spare = isUnknown ? await findTexture(root, look.mesh, downloads) : "";
  const paths = new Map(parts.map((part) => [part, pathOf(part) || spare]));
  const loaded = new Map<string, Promise<Texture | undefined>>();
  for (const path of paths.values()) {
    if (path && !loaded.has(path)) {
      loaded.set(path, ifPresent(downloads.bytes(root + path).then(readTexture)));
    }
  }

  const textures = new Map<MeshPart, Texture>();
  for (const [part, path] of paths) {
    const texture = await loaded.get(path);
    if (texture) {
      textures.set(part, texture);
    }
  }
  return textures;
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
  const animation: Animation = parseAnm(await downloads.bytes(root + clip.file));
  return fitMotion(animation, clip, skeleton);
}
