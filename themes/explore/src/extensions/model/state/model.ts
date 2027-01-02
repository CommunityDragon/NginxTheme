// Loads what the viewer shows: a model of a skin, or a mesh that no skin names.
import { loadClipWords, nameClips } from "../../../lib/character/clip-names.ts";
import { clipOfFile } from "../../../lib/character/clips.ts";
import { type Figure, loadFigure } from "../../../lib/character/figure.ts";
import { bareLook, type SkinModel } from "../../../lib/character/skin.ts";
import type { Downloads } from "../../../lib/scene/downloads.ts";
import type { StagedFigure, StagedPictures } from "../../../lib/viewer/player.ts";
import { createLists } from "./lists.ts";
import { createPictures, type Texture } from "./pictures.ts";

export interface Model extends Figure<Texture> {
  pictures: StagedPictures;
  shortLists: StagedFigure["shortLists"];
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
  /** an .anm that it has among its clips, whether the game plays it or not, "" for none */
  animation: string;
}

/** the skin's model; undefined when there is none */
export async function loadModel(
  request: ModelRequest,
  downloads: Downloads,
): Promise<Model | undefined> {
  const { root, character, skin, file, animation } = request;
  // a mesh no skin names: its skeleton has its name, as they all do
  const pick = (looks: SkinModel[]) =>
    pickLook(looks, request) ?? (file ? bareLook(file, file.replace(/\.skn$/, ".skl")) : undefined);
  const pictures = createPictures(root, downloads);
  const [figure] = await Promise.all([
    loadFigure({ root, character, skin, pick }, downloads, pictures.load),
    loadClipWords(),
  ]);
  if (!figure) {
    return undefined;
  }

  const { clips } = figure.clips;
  if (animation && figure.skeleton && !clips.some(({ file }) => file === animation)) {
    clips.push(clipOfFile(animation, character));
  }
  nameClips(clips);
  pictures.wornBy(figure);
  return {
    ...figure,
    pictures: pictures.staged,
    shortLists: createLists(figure.mesh, downloads.signal),
  };
}

function pickLook(looks: SkinModel[], { file, form }: ModelRequest) {
  if (form) {
    return looks.find(({ name }) => name === form) ?? looks[0];
  }
  return file ? looks.find(({ mesh }) => mesh === file) : looks[0];
}
