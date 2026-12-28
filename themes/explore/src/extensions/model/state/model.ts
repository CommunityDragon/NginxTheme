// Loads what the viewer shows: a model of a skin, or a mesh that no skin names.
import {
  type Figure,
  keepTextures,
  type LoadTexture,
  loadFigure,
} from "../../../lib/character/figure.ts";
import type { SkinModel } from "../../../lib/character/skin.ts";
import { type Downloads, ifPresent } from "../../../lib/scene/downloads.ts";

/** a texture as the file the .glb gets and the picture the viewer draws */
export interface Texture {
  png: Uint8Array<ArrayBuffer>;
  image: ImageBitmap | undefined;
}

export type Model = Figure<Texture>;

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
export function loadModel(request: ModelRequest, downloads: Downloads): Promise<Model | undefined> {
  const { root, character, skin, file } = request;
  const pick = (looks: SkinModel[]) =>
    pickLook(looks, request) ?? (file ? bareLook(file) : undefined);
  const load: LoadTexture<Texture> = (path) =>
    ifPresent(downloads.bytes(root + path).then(readTexture));
  return loadFigure({ root, character, skin, pick }, downloads, keepTextures(load));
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
  material: undefined,
  textures: new Map(),
  materials: new Map(),
  hidden: new Set(),
  scale: 1,
  order: [],
});

async function readTexture(bytes: ArrayBuffer): Promise<Texture> {
  const png = new Uint8Array(bytes);
  const image = await createImageBitmap(new Blob([png]), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  }).catch(() => undefined);
  return { png, image };
}
