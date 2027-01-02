// Draws a map of League from its tiles (lib/tiles): it stands after the first few of them, on any machine. The tiles
// are in metres, and the rest of the viewer is in League's units.
import { startDownloads } from "../../../lib/scene/downloads.ts";
import { METRES } from "../../../lib/scene/glb-file.ts";
import { IDENTITY } from "../../../lib/scene/matrix.ts";
import { type Shot, viewFrom } from "../../../lib/scene/view.ts";
import type { Machine } from "../../../lib/tiles/machines.ts";
import {
  createPaintedRenderer,
  type GroundColors,
  type PaintedLook,
} from "../../../lib/tiles/painted-renderer.ts";
import type { Tree } from "../../../lib/tiles/protocol.ts";
import type { CanvasLook } from "../../../lib/tiles/renderer.ts";
import { createTiles } from "../../../lib/tiles/tiles.ts";
import type { Extras } from "./extras.ts";
import { loadThings } from "./files.ts";
import type { Ground } from "./flight.ts";
import { type Choices, type Layers, writtenIn } from "./layers.ts";
import type { Bounds } from "./settings.ts";
import type { Host, MapScene, Way } from "./way.ts";

/** what the cooker writes about a map of League beside its tiles */
interface About {
  choices: Choices;
  /** the layers and pits that belong to each state of the map (`Top.states`) */
  modes: Layers[];
  /** the picture with the colours of the bushes for each layer; 0 has the one for all others */
  grass: Record<string, number>;
  /** what that is a picture of, in League's units */
  grassBounds: Bounds;
  /** where the game is played, in metres */
  ground: Ground;
}

/** the stage's own background (map.css), as the card wants it */
const BACKDROP: PaintedLook["backdrop"] = {
  middle: [0x23, 0x26, 0x2f].map((part) => part / 255),
  edge: [0x12, 0x13, 0x17].map((part) => part / 255),
};

interface Options {
  /** the patch's folder */
  root: string;
  /** what this machine can do, once the card is known */
  machineFor(card: { isSoftware: boolean }): Machine;
  look: CanvasLook;
  extras: Extras;
  host: Host;
}

/** undefined for a browser without WebGL 2 */
export function createTiledWay(canvas: HTMLCanvasElement, options: Options): Way | undefined {
  const { root, extras, host } = options;
  const renderer = createPaintedRenderer(canvas, options.look);
  if (!renderer) {
    return undefined;
  }
  const machine = options.machineFor(renderer);
  const { allowance } = machine;
  extras.attach(renderer.context, allowance);
  let about: About | undefined;
  let id = "";
  let stopped = new AbortController().signal;
  let isStanding = false;

  // what stands on the map has a share of the memory
  const pictureBytes = machine.pictureBytes - allowance.pictureBytes;
  const tiles = createTiles(
    renderer,
    { ...machine, pictureBytes },
    {
      startWorker: () =>
        new Worker(new URL("../../../workers/tiles/worker.ts", import.meta.url), {
          type: "module",
        }),
      onTree(tree) {
        about = aboutOf(tree);
        const { choices, ground } = about;
        host.onMap({ id, choices, ground: inUnits(ground), isEmpty: tree.vertices.length === 0 });
      },
      onStands() {
        isStanding = true;
        host.onStands();
        // what is on the map comes after the map
        const downloads = startDownloads(stopped, () => undefined);
        extras.open(downloads, (finder, hasEffects) =>
          loadThings({ root, id }, finder, hasEffects),
        );
      },
      onProgress: host.onProgress,
      onFailed: (isMissing) => host.onTrouble(isMissing ? "untiled" : "failed"),
      onWalk: () => undefined,
      redraw: host.redraw,
    },
  );

  // the canvas is black until something is drawn on it
  const density = Math.min(1, devicePixelRatio || 1);
  renderer.resize(density, density);
  renderer.draw(undefined, IDENTITY, { backdrop: BACKDROP });

  return {
    open(wanted, until) {
      id = wanted;
      stopped = until;
      about = undefined;
      isStanding = false;
      extras.clear();
      tiles.open(`${root}cdragon/tiles/${id}/`);
    },
    draw({ shot, layers, seconds }: MapScene) {
      if (!about || !isStanding) {
        return false;
      }

      const near = inMetres(shot);
      const moment = {
        view: viewFrom(shot),
        seconds,
        written: writtenIn(about.choices, layers),
      };
      const ground = groundColors(about, layers.layer);
      return tiles.draw({
        shot: near,
        matrix: viewFrom(near).viewProjection,
        sky: {
          backdrop: BACKDROP,
          ground,
          drawFigures: () => extras.drawFigures(moment),
          drawEffects: () => extras.drawEffects(moment),
        },
        hasDistant: true,
        state: stateOf(about, layers),
        ground: ground && { picture: ground.picture, metres: 1 / Math.abs(ground.place[0]) },
        isLively: extras.isChanged(),
      });
    },
    rest: tiles.rest,
    dispose() {
      tiles.clear();
      renderer.dispose();
    },
  };
}

const aboutOf = ({ painted }: Tree) => {
  if (!painted) {
    throw new Error("not the tiles of a map of League");
  }
  return painted.about as unknown as About;
};

const inUnits = ({ low, high, height, far }: Ground): Ground => ({
  low: low.map((value) => value / METRES),
  high: high.map((value) => value / METRES),
  height: height / METRES,
  far: far / METRES,
});

const inMetres = ({ target, distance, near = 0, far = 0, ...shot }: Shot): Shot => ({
  ...shot,
  target: target.map((value) => value * METRES),
  distance: distance * METRES,
  near: near * METRES,
  far: far * METRES,
});

/** the number of the state in which these layers show */
const stateOf = ({ modes }: About, { layer, pit }: Layers) =>
  Math.max(
    0,
    modes.findIndex((mode) => mode.layer === layer && mode.pit === pit),
  );

/** where the picture with the colours of the bushes lies on the map. The game's x goes the other way, and its north is
 *  the top of the picture */
function groundColors({ grass, grassBounds }: About, layer: number): GroundColors | undefined {
  const picture = grass[layer] ?? grass[0];
  if (picture === undefined) {
    return undefined;
  }
  const { low, high } = grassBounds;
  const [wide, deep] = [high[0] - low[0], high[1] - low[1]];
  return {
    picture,
    place: [-1 / (METRES * wide), -1 / (METRES * deep), -low[0] / wide, 1 + low[1] / deep],
  };
}
