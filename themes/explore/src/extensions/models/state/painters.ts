// What draws the models of a game: those in their light form have a painter of their own, and those from a .glb the
// one of their game. Neither is made before there is a model for it.
import { createBodyPainter } from "../../../lib/character/body.ts";
import type { LightCard } from "../../../lib/light-model/reader.ts";
import type { MeshBuffers } from "../../../lib/scene/graphics.ts";
import type { Painter } from "../../../lib/viewer/renderer.ts";
import type { Model, WholeModel } from "./figure.ts";
import type { Game } from "./games.ts";
import type { LightFigure } from "./light.ts";
import { createLightPainter } from "./light-painter.ts";
import { createSurfacePainter } from "./painter.ts";

interface Options {
  game: Pick<Game, "hasSurfaces" | "hasNoContours">;
  isPhone: boolean;
  isLeast: boolean;
  onCard(card: LightCard): void;
  onArrived(): void;
}

export function createModelPainter(
  gl: WebGL2RenderingContext,
  { game: { hasSurfaces = false, hasNoContours = false }, ...options }: Options,
): Painter<Model> {
  const hasContours = hasSurfaces && !hasNoContours;
  const light = createLightPainter(gl, { ...options, hasSurfaces, hasContours });
  let whole: Painter<WholeModel> | undefined;
  let now: Pick<Painter<Model>, "draw" | "clear" | "isWaiting"> | undefined;

  /** the painter that a model is given to draws it from now on */
  function hand<Kind extends Model>(painter: Painter<Kind>, model: Kind): MeshBuffers {
    now = painter;
    return painter.add(model);
  }

  return {
    add(model) {
      if (isLight(model)) {
        return hand(light, model);
      }
      whole ??= hasSurfaces ? createSurfacePainter(gl, { hasContours }) : createBodyPainter(gl);
      return hand(whole, model as WholeModel);
    },
    draw: (body, stance) => now?.draw(body, stance),
    clear: () => now?.clear(),
    isWaiting: () => now?.isWaiting?.() === true,
  };
}

export const isLight = (model: Model): model is LightFigure => "reader" in model;
