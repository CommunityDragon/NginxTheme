// The effects' own part of the viewer, loaded once a model is on screen (../effects.ts): it reads the
// character's effects, plays them on a model and draws them.

import { askWorker } from "../../../../lib/ask-worker.ts";
import { namesWanted } from "../../../../lib/character/definitions.ts";
import { type EffectEntry, type Library, openLibrary } from "../../../../lib/effects/library.ts";
import { createPainter, type Painter } from "../../../../lib/effects/painter.ts";
import { type Downloads, startDownloads } from "../../../../lib/scene/downloads.ts";
import type { PlayMoment } from "../../../../lib/viewer/player.ts";
import type { EffectLayers } from "../../../../lib/viewer/renderer.ts";
import type {
  DefinitionsReply,
  DefinitionsRequest,
} from "../../../../workers/definitions/protocol.ts";
import type { Model } from "../model.ts";
import { effectSizes } from "../pictures.ts";
import { createPlayer, type Player } from "./player.ts";

/** where the character's files are */
export interface StageOptions {
  /** the patch's game folder: "/lol/latest/game/" */
  root: string;
  character: string;
  signal: AbortSignal;
  /** runs when a file arrived that changes the picture */
  onFile(): void;
}

export interface EffectStage extends EffectLayers {
  /** puts the skin's effects on a model; the names of all it has, none on a patch without them */
  open(model: Model, moment: PlayMoment): Promise<EffectEntry[]>;
  player(): Player | undefined;
  /** draws with this context from now on */
  attach(gl: WebGL2RenderingContext): void;
}

export function createStage({ root, character, signal, onFile }: StageOptions): EffectStage {
  const folder = `${root}data/characters/${character}/`;
  const downloads: Downloads = startDownloads(signal, () => {});
  let player: Player | undefined;
  let library: Library | undefined;
  /** the model that is on the stage */
  let worn: Model | undefined;
  let painter: Painter | undefined;
  let gl: WebGL2RenderingContext | undefined;

  return {
    async open(model, moment) {
      player = undefined;
      library = undefined;
      painter?.clear();
      worn = model;
      const { bin, effects = [] } = model;
      const shared = await findDefinitions(folder, model, signal);
      const source = { root, bin, texts: [...shared, ...effects], ...effectSizes() };
      const opened = openLibrary(source, downloads, onFile);
      const ready = await createPlayer(opened, model, moment);
      if (worn === model) {
        library = opened;
        player = ready;
      }
      return opened.entries;
    },
    player: () => player,
    attach(context) {
      gl = context;
      painter = undefined;
      library?.forgetImages();
    },
    drawGround(picture) {
      if (gl && player) {
        painter ??= createPainter(gl);
        painter.drawGround(player.sceneOf(picture));
      }
    },
    drawAir(picture) {
      if (player) {
        painter?.drawAir(player.sceneOf(picture));
      }
    },
  };
}

/** the definitions a skin names in the files that all skins of the character share */
async function findDefinitions(folder: string, model: Model, stopped: AbortSignal) {
  const worker = new Worker(new URL("../../../../workers/definitions/worker.ts", import.meta.url), {
    type: "module",
  });
  const question: DefinitionsRequest = {
    folder: new URL(folder, location.href).href,
    wanted: namesWanted(model),
  };
  return (await askWorker<DefinitionsReply>(worker, question, stopped)) ?? [];
}
