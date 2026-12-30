// Plays the effects of a map. Loaded once a map with some is on screen. The Rift has a thousand, so an
// effect starts when it first comes into view, and only the largest there run on.
import { openLibrary } from "../../../lib/effects/library.ts";
import { createPainter, type Painter } from "../../../lib/effects/painter.ts";
import { reachOf } from "../../../lib/effects/reach.ts";
import { advance, type EffectRun, isOver, startEffect } from "../../../lib/effects/simulation.ts";
import { type Place, placeAt } from "../../../lib/effects/space.ts";
import type { Downloads } from "../../../lib/scene/downloads.ts";
import { inLine } from "../../../lib/scene/in-line.ts";
import type { Box, IsSeen } from "../../../lib/scene/sight.ts";
import type { View } from "../../../lib/scene/view.ts";
import type { Allowance } from "../../../lib/tiles/machines.ts";
import { type MapEffects, type PlacedEffect, readMasks, scaleOf } from "./placed-effects.ts";

/** an effect has run at least this long when it shows, in seconds */
const HEAD_START = 1.5;
/** it is worked out in parts this long */
const PART = 0.25;
/** starting some takes this share of the time between two pictures, and at least and at most so many ms:
 *  the rest comes with the next picture */
const START_TIME = { share: 0.2, least: 6, most: 40 };
/** a computer that is too slow for this many gets a still picture */
const FEWEST = 15;
/** an effect that reaches less far than this share of its distance is a dot, and is left out */
const SMALLEST = 0.01;
/** how far one reaches that has not started */
const UNKNOWN_REACH = 1000;
/** how far one reaches is looked up again after so many seconds, for so many in one picture */
const MEASURED_FOR = 1;
const MEASURED_AT_ONCE = 24;
/** the longest step, in seconds, for effects that were switched off for a while */
const LONGEST_STEP = 0.1;
/** so many of their files are fetched at once: the map's own pictures matter more */
const AT_ONCE = 6;

/** a place on the map with an effect */
interface Spot {
  effect: PlacedEffect;
  place: Place;
  /** undefined until it was in view, and for an effect that is not there */
  run: EffectRun | undefined;
  /** the seconds it has yet to run before it shows; Infinity until it was in view */
  ahead: number;
  reach: number;
  box: Box;
  /** when its reach was looked up, and how many files were here then */
  measured: { seconds: number; files: number };
}

/** what a picture shows */
export interface Look {
  view: View;
  isSeen: IsSeen;
  stands(effect: PlacedEffect): boolean;
  /** the map's clock */
  seconds: number;
  /** the number the masks of an arena are compared with (arena.ts) */
  written: number;
}

export type EffectStage = ReturnType<typeof createEffectStage>;

interface Options {
  /** the patch's game folder */
  root: string;
  effects: MapEffects;
  downloads: Downloads;
  /** how many of them this machine may play */
  allowance: Allowance;
  /** a file arrived that changes the picture */
  onFile(): void;
}

export function createEffectStage(gl: WebGL2RenderingContext, options: Options) {
  const { root, downloads, allowance, onFile } = options;
  const { placed, definitions } = options.effects;
  const smallest = Math.max(SMALLEST, allowance.smallest);
  let files = 0;
  const library = openLibrary(
    { root, bin: definitions, texts: [], side: allowance.effectSide },
    inLine(downloads, AT_ONCE),
    () => {
      files += 1;
      onFile();
    },
  );
  const spots = placed.map(spotOf);
  let most = allowance.effects;
  let last = 0;
  let drawnAt = 0;
  let playing: Spot[] = [];
  let isWaiting = false;
  let painter: Painter | undefined;

  const canShow = readMasks(definitions);

  /** those a picture has room for, the farthest first */
  function choose({ view: { eye }, isSeen, stands, written }: Look) {
    const seen = spots.flatMap((spot) => {
      const { effect, place, reach, box } = spot;
      if (!stands(effect) || !canShow(effect, written)) {
        return [];
      }
      const [x, y, z] = place.position;
      // the eye is in the mirrored space
      const away = Math.hypot(x + eye[0], y - eye[1], z - eye[2]);
      return reach > away * smallest && isSeen(box) ? [{ spot, away, share: reach / away }] : [];
    });
    return seen
      .sort((one, other) => other.share - one.share)
      .slice(0, most)
      .sort((one, other) => other.away - one.away)
      .map(({ spot }) => spot);
  }

  /** brings those that do not show yet nearer to it, until the time for that is up */
  function start(chosen: Spot[]) {
    const { share, least, most: longest } = START_TIME;
    const now = performance.now();
    const until = now + Math.min(longest, Math.max(least, (now - drawnAt) * share));
    drawnAt = now;
    for (const spot of chosen.filter(({ ahead }) => ahead > 0)) {
      do {
        prepare(spot);
        if (performance.now() > until) {
          return;
        }
      } while (spot.ahead > 0);
    }
  }

  function prepare(spot: Spot) {
    const { effect, place, run } = spot;
    if (run) {
      const seconds = Math.min(PART, spot.ahead);
      advance(run, seconds, place);
      spot.ahead -= seconds;
      return;
    }

    const definition = library.effectOf(effect.system);
    if (definition) {
      const seed = spots.indexOf(spot) + 1;
      const [scale, { tint }] = [scaleOf(effect), effect];
      spot.run = startEffect(definition, place, library, { seed, scale, tint, buildUp: 0 });
    }
    spot.ahead = definition ? Math.max(HEAD_START, definition.buildUp) : 0;
  }

  /** whether how far it reaches may have changed since it was looked up */
  const isOld = ({ ahead, measured }: Spot, seconds: number) =>
    ahead === 0 && (seconds > measured.seconds + MEASURED_FOR || files !== measured.files);

  function measure(spot: Spot, seconds: number) {
    const { run, place } = spot;
    spot.reach = run ? reachOf(run, library) : 0;
    spot.box = boxOf(place, spot.reach);
    spot.measured = { seconds, files };
  }

  return {
    /** draws the effects in view as they are at that time */
    draw(look: Look) {
      const { view, seconds, written } = look;
      const chosen = choose(look);
      start(chosen);
      const passed = Math.min(LONGEST_STEP, seconds - last);
      last = seconds;
      playing = chosen.filter(({ run, ahead }) => run && ahead === 0 && !isOver(run));
      const runs = playing.flatMap(({ run }) => run ?? []);
      if (passed > 0) {
        for (const run of runs) {
          advance(run, passed, run.place);
        }
      }

      const old = chosen.filter((spot) => isOld(spot, seconds));
      for (const spot of old.slice(0, MEASURED_AT_ONCE)) {
        measure(spot, seconds);
      }
      isWaiting = old.length > MEASURED_AT_ONCE || chosen.some(({ ahead }) => ahead > 0);

      if (runs.length > 0) {
        painter ??= createPainter(gl);
        const scene = { runs, assets: library, view, wearer: undefined, written };
        painter.drawGround(scene);
        painter.drawAir(scene);
      }
    },

    isLively: () => playing.length > 0,
    /** whether some in view are not ready yet */
    isWaiting: () => isWaiting,
    /** plays fewer of them; false when so few are left that it would not help */
    ease() {
      most = Math.floor(Math.min(most, playing.length) / 2);
      return most >= FEWEST;
    },
  };
}

function spotOf(effect: PlacedEffect): Spot {
  const place = placeAt(effect.world);
  return {
    effect,
    place,
    run: undefined,
    ahead: Number.POSITIVE_INFINITY,
    reach: UNKNOWN_REACH,
    box: boxOf(place, UNKNOWN_REACH),
    measured: { seconds: 0, files: -1 },
  };
}

const boxOf = ({ position }: Place, reach: number): Box => ({
  low: position.map((value) => value - reach),
  high: position.map((value) => value + reach),
});
