// A model in its light form as the player shows it (lib/light-model): the page draws this, and the .glb is what one
// saves. A model without light files is opened from the .glb (figure.ts).
import { NO_CLIPS } from "../../../lib/character/clips.ts";
import { bareLook } from "../../../lib/character/skin.ts";
import type { Joint, Skeleton } from "../../../lib/character/skl.ts";
import type { MeshPart } from "../../../lib/character/skn.ts";
import {
  JOINT_NUMBERS,
  type OpenLightModel,
  type SavedFile,
} from "../../../lib/light-model/protocol.ts";
import { type LightCard, type LightReader, readLight } from "../../../lib/light-model/reader.ts";
import type { CountedDownloads } from "../../../lib/scene/downloads.ts";
import { FROM_THE_PLAYER } from "./arena.ts";
import { startIn } from "./clips.ts";
import type { ClipsOf, Model } from "./figure.ts";

/** a model that is drawn from its light files */
export interface LightFigure extends Model {
  reader: LightReader;
  /** which of its colours it has on */
  colour(): number;
}

/** what is to be opened */
export interface LightRequest {
  /** where the model's light files are */
  folder: string;
  saved: SavedFile | undefined;
  clipsOf: ClipsOf;
  /** the animation and the colour that somebody asks for */
  clip: string | undefined;
  colour: string;
  /** what the card takes, as soon as that is known */
  card: Promise<LightCard | undefined>;
  hasSurfaces: boolean;
}

/** undefined for a model that has none */
export async function openLight(
  { folder, saved, clipsOf, clip, colour, card, hasSurfaces }: LightRequest,
  downloads: CountedDownloads,
): Promise<LightFigure | undefined> {
  let tell: ((share: number) => void) | undefined;
  const source = {
    worker: new Worker(new URL("../../../workers/light-model/worker.ts", import.meta.url), {
      type: "module",
    }),
    folder,
    saved,
    startOf: (names: string[]) => startIn(clipsOf(names), clip)?.name,
    card,
    onProgress(share: number) {
      // only a model that has light files has a share in what is loaded
      tell ??= downloads.follow();
      tell(share);
    },
  };

  const reader = await readLight(source, downloads.signal);
  downloads.signal.throwIfAborted();
  if (!reader) {
    source.worker.terminate();
    return undefined;
  }
  return figureOf(reader, { clipsOf, colour, hasSurfaces });
}

function figureOf(
  reader: LightReader,
  { clipsOf, colour, hasSurfaces }: Pick<LightRequest, "clipsOf" | "colour" | "hasSurfaces">,
): LightFigure {
  const { model } = reader;
  const { rest } = model;
  const skeleton = model.joints.length > 0 ? skeletonOf(model) : undefined;
  const numberOf = (id: string) =>
    Math.max(
      0,
      model.colours.findIndex((one) => one.id === id),
    );
  let worn = numberOf(colour);

  return {
    reader,
    bin: {},
    look: { ...bareLook("", ""), hidden: new Set(model.hidden) },
    looks: [],
    mesh: { ...NO_VERTICES, parts: partsOf(model) },
    skeleton,
    textures: new Map(),
    solid: new Set(),
    dresses: new Map(),
    states: [],
    clips: skeleton ? clipsOf(model.clips.map(({ name }) => name)) : NO_CLIPS,
    outlook: skeleton || hasSurfaces ? undefined : FROM_THE_PLAYER,
    isWhole: hasSurfaces,
    boundsIn(name, isStanding) {
      const bounds = model.clips.find((one) => one.name === name) ?? rest;
      return isStanding ? bounds.standing : bounds.hanging;
    },

    colour: () => worn,
    async wear(id) {
      worn = numberOf(id);
    },
    // the small levels of all colours are there
    prepare: async () => {},
    paintsOf: async (ids) =>
      new Map(ids.map((id) => [id, model.colours.find((one) => one.id === id)?.paints ?? []])),
    async loadMotion(name) {
      const number = model.clips.findIndex((one) => one.name === name);
      const tracks = number < 0 ? undefined : await reader.tracksOf(number);
      if (!tracks) {
        throw new Error(`no animation ${name}`);
      }
      const { frameCount, frameTime } = model.clips[number];
      return { frameCount, frameTime, tracks };
    },
  };
}

/** the vertices are only on the card */
const NO_VERTICES = {
  indices: new Uint32Array(),
  positions: new Float32Array(),
  normals: new Float32Array(),
  uvs: new Float32Array(),
  influences: new Uint16Array(),
  weights: new Float32Array(),
};

const partsOf = ({ parts }: OpenLightModel): MeshPart[] =>
  parts.map(({ name, runs, copies }) => {
    const [, solid, clear] = runs[runs.length - 1];
    return {
      name,
      firstIndex: 0,
      indexCount: solid + clear,
      copies: copies?.map((copy) => Float32Array.from(copy)),
    };
  });

function skeletonOf({ joints, rests, moving }: OpenLightModel): Skeleton {
  return {
    joints: joints.map(({ name, parent }, i): Joint => {
      const own = rests.subarray(i * JOINT_NUMBERS, (i + 1) * JOINT_NUMBERS);
      const rest = {
        translation: [...own.subarray(0, 3)],
        rotation: [...own.subarray(3, 7)],
        scale: [...own.subarray(7, 10)],
      };
      return { name, parent, rest, inverseBind: own.subarray(10) };
    }),
    influences: new Uint16Array(),
    moving,
  };
}
