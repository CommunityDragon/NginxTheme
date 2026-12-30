import { keepTextures, loadFigure, loadMotion, visibleLook } from "../../../lib/character/figure";
import { ifPresent } from "../../../lib/scene/downloads";
import { createModelPlayer } from "../../../lib/viewer/player";

export async function drawUnit(
  canvas: HTMLCanvasElement,
  { patch, character }: { patch: string; character: string },
  ended: AbortSignal,
) {
  const root = `/${patch}/game/`;
  const player = createModelPlayer({
    ended,
    loadMotion: async (clip, model, downloads) => {
      if (!model.skeleton) {
        throw new Error("Missing skeleton");
      }
      return loadMotion(root, clip, model.skeleton, downloads);
    },
    onPlay: () => undefined,
    onFailed: () => undefined,
  });

  player.attach(canvas, ended);
  if (!player.canDraw.value) {
    return "failed";
  }

  await player.open((downloads) =>
    loadFigure(
      { root, character, skin: 0, pick: visibleLook },
      downloads,
      keepTextures((file) =>
        ifPresent(
          downloads.bytes(root + file).then(async (bytes) => ({
            image: await createImageBitmap(new Blob([bytes]), {
              premultiplyAlpha: "none",
              colorSpaceConversion: "none",
            }),
          })),
        ),
      ),
    ),
  );
  return player.status.value;
}
