// The effects' own part of the viewer, loaded once a model is on screen (../effects.ts): it reads the
// character's effects, plays them on a model and draws them.

import { loadDefinitions } from "../../../../lib/character/definitions.ts";
import { type EffectEntry, openLibrary } from "../../../../lib/effects/library.ts";
import { createPainter, type Painter } from "../../../../lib/effects/painter.ts";
import { type Downloads, startDownloads } from "../../../../lib/scene/downloads.ts";
import type { PlayMoment } from "../../../../lib/viewer/player.ts";
import type { EffectLayers } from "../../../../lib/viewer/renderer.ts";
import type { Model } from "../model.ts";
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
  const downloads: Downloads = startDownloads(signal, () => {});
  let texts: Promise<string[]> | undefined;
  let player: Player | undefined;
  let painter: Painter | undefined;
  let gl: WebGL2RenderingContext | undefined;

  return {
    async open(model, moment) {
      player = undefined;
      texts ??= loadDefinitions(root, character, downloads);
      const library = openLibrary({ root, bin: model.bin, texts: await texts }, downloads, onFile);
      player = createPlayer(library, model, moment);
      return library.entries;
    },
    player: () => player,
    attach(context) {
      gl = context;
      painter = undefined;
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
