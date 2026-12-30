// Loads a figure, one model of a character's skin: its .bin.json, then the mesh, the skeleton, the
// textures and the list of animations it names.
import { type Downloads, ifPresent } from "../scene/downloads.ts";
import { serviceUrl } from "../service-url.ts";
import { type Animation, parseAnm } from "./anm.ts";
import { type Clip, type ClipList, NO_CLIPS, readClips } from "./clips.ts";
import { loadDefinitions } from "./definitions.ts";
import { isBlank } from "./material.ts";
import { type Dress, isWhole, lookOf, opacityOf, picturesOf } from "./materials/shader.ts";
import { fitMotion, type Motion } from "./motion.ts";
import { objectNamed } from "./objects.ts";
import {
  type BinJson,
  hasMaterialsElsewhere,
  readSkin,
  type SkinModel,
  withWholePaths,
} from "./skin.ts";
import { parseSkl, type Skeleton } from "./skl.ts";
import { type Mesh, type MeshPart, parseSkn } from "./skn.ts";
import { readStates, type SkinState } from "./states.ts";

/** a texture as a picture to draw with */
export interface Texture {
  image: ImageBitmap | undefined;
}

/** gets a texture by its path under game/, undefined for one that is not there */
export type LoadTexture<T extends Texture> = (path: string) => Promise<T | undefined>;

export interface Figure<T extends Texture = Texture> {
  /** the skin's .bin.json, which also names its effects; empty for a mesh no skin names */
  bin: BinJson;
  look: SkinModel;
  /** every model of the skin, this one included */
  looks: SkinModel[];
  mesh: Mesh;
  /** none on the patches that don't have the skeletons */
  skeleton: Skeleton | undefined;
  textures: Map<MeshPart, T>;
  /** the parts with a texture whose alpha does not say how see-through they are */
  solid: Set<MeshPart>;
  /** the parts that are there or not, nothing between: from how much alpha on they are */
  cuts?: Map<MeshPart, number>;
  /** the parts of which only the front is seen */
  oneSided?: Set<MeshPart>;
  /** where the triangles are sorted already: how many indices of a part let nothing through, which come first */
  solidCounts?: Map<MeshPart, number>;
  /** the parts that are drawn with more than a texture */
  dresses: Map<MeshPart, Dress>;
  /** what it shows only while something is so */
  states: SkinState[];
  clips: ClipList;
}

/** which figure to load */
export interface FigureRequest {
  /** the patch's game folder: "/lol/latest/game/" */
  root: string;
  character: string;
  skin: number;
  /** picks one of the skin's models, the first unless this says so; none for a skin without a file */
  pick?(looks: SkinModel[]): SkinModel | undefined;
  /** its parts wear their textures and no more */
  isPlain?: boolean;
}

/** picks the first model of a skin, unless nobody sees it. A spot to click on has a mesh, but no picture to wear or no
 *  size, and what is only there for effects to start from wears the blank one */
export const visibleLook = ([look]: SkinModel[]) => {
  const isDressed =
    look &&
    (look.material !== undefined ||
      look.materials.size > 0 ||
      [look.texture, ...look.textures.values()].some((path) => path !== "" && !isBlank(path)));
  return isDressed && look.scale > 0 ? look : undefined;
};

/** undefined when there is no such skin, or no model in it */
export async function loadFigure<T extends Texture>(
  { root, character, skin, pick = ([first]) => first, isPlain = false }: FigureRequest,
  downloads: Downloads,
  load: LoadTexture<T>,
): Promise<Figure<T> | undefined> {
  const folder = `${root}data/characters/${character}/`;
  const bin = await ifPresent(downloads.json<BinJson>(`${folder}skins/skin${skin}.bin.json`));
  const shared =
    bin && hasMaterialsElsewhere(bin) ? await loadDefinitions(root, character, downloads) : [];
  const known = bin && readSkin(bin, (link) => firstNamed(shared, link));
  const looks = (known?.models ?? []).map((model) => withWholePaths(model, character, skin));
  const look = pick(looks);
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
  const [textures, dresses] = await Promise.all([
    loadTextures({ root, look, parts: mesh.parts, downloads }, load),
    loadDresses(look, isPlain ? [] : mesh.parts, load),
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
    clips: skeleton ? clips : NO_CLIPS,
  };
}

/** the same figure in another mesh, whose parts are in the same order */
export function inMesh<T extends Texture>(figure: Figure<T>, mesh: Mesh): Figure<T> {
  const places = new Map(figure.mesh.parts.map((part, i) => [part, mesh.parts[i]]));
  const placeOf = (part: MeshPart) => places.get(part) ?? part;
  const moved = <Value>(kept: Map<MeshPart, Value>) =>
    new Map([...kept].map(([part, value]) => [placeOf(part), value]));
  const { textures, solid, dresses, cuts, oneSided } = figure;
  return {
    ...figure,
    mesh,
    textures: moved(textures),
    solid: new Set([...solid].map(placeOf)),
    dresses: moved(dresses),
    cuts: cuts && moved(cuts),
    oneSided: oneSided && new Set([...oneSided].map(placeOf)),
    // the triangles are others
    solidCounts: undefined,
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

async function loadClips(root: string, path: string, character: string, downloads: Downloads) {
  const graph = path && (await ifPresent(downloads.json<BinJson>(root + path)));
  return graph ? readClips(graph, character) : NO_CLIPS;
}

interface TextureRequest {
  root: string;
  look: SkinModel;
  parts: MeshPart[];
  downloads: Downloads;
}

/** each part's texture */
async function loadTextures<T extends Texture>(
  { root, look, parts, downloads }: TextureRequest,
  load: LoadTexture<T>,
) {
  const pathOf = ({ name }: MeshPart) => look.textures.get(name.toLowerCase()) || look.texture;
  const isUnknown = parts.some((part) => pathOf(part) === "");
  const spare = isUnknown ? await findTexture(root, look.mesh, downloads) : "";
  const textures = new Map<MeshPart, T>();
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

/** a part that nothing shows of, whatever it wears: a box that is only there to be clicked on */
export function isUnseen(look: SkinModel, part: MeshPart) {
  const material = materialOf(look, part);
  return material !== undefined && opacityOf(material) === 0;
}

/** the parts whose material can be drawn, with the pictures it takes */
async function loadDresses(look: SkinModel, parts: MeshPart[], load: LoadTexture<Texture>) {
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

/** some skins keep their materials in a file that is not exported: the texture is then the one in the
 *  mesh's folder that is named like one ("evelynn_base_tx_cm.png"), the shortest name first */
async function findTexture(root: string, mesh: string, downloads: Downloads) {
  const folder = mesh.slice(0, mesh.lastIndexOf("/") + 1);
  const files = await ifPresent(
    downloads.json<{ name: string }[]>(serviceUrl("json", root + folder)),
  );
  const [found] = (files ?? [])
    .map(({ name }) => name)
    .filter((name) => /_(tx_cm|cm_tx|cm|tx)\.png$/.test(name) && !name.includes("loadscreen"))
    .sort((a, b) => a.length - b.length);
  return found ? folder + found : "";
}

/** loads each texture once: several parts often share one */
export function keepTextures<T extends Texture>(load: LoadTexture<T>): LoadTexture<T> {
  const loaded = new Map<string, Promise<T | undefined>>();
  return (path) => {
    const found = loaded.get(path) ?? load(path);
    loaded.set(path, found);
    return found;
  };
}

/** a clip's animation, fitted to the figure's skeleton */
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
