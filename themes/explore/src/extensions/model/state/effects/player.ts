// Plays the effects of the model on screen: the ones its skin always has, the ones its animation starts
// at some of its frames, and one the visitor picked. Time only passes when the viewer says so, so
// effects stop, slow down and go back together with the animation.

import type { Clip, ClipEffect } from "../../../../lib/character/clips.ts";
import type { MeshPart } from "../../../../lib/character/skn.ts";
import type { SkinState } from "../../../../lib/character/states.ts";
import type { Effect, Emitter } from "../../../../lib/effects/definition.ts";
import type { EffectEntry, Library } from "../../../../lib/effects/library.ts";
import { isNamed } from "../../../../lib/effects/names.ts";
import type { Scene } from "../../../../lib/effects/painter.ts";
import {
  advance,
  type EffectRun,
  isOver,
  startEffect,
} from "../../../../lib/effects/simulation.ts";
import {
  identity,
  inGame,
  type Place,
  placeAt,
  setLookAlong,
  setMove,
} from "../../../../lib/effects/space.ts";
import { nameHash } from "../../../../lib/scene/name-hash.ts";
import { createTurns } from "../../../../lib/turns.ts";
import { FLOOR_HEIGHT } from "../../../../lib/viewer/bounds.ts";
import type { PlayMoment } from "../../../../lib/viewer/player.ts";
import type { Picture } from "../../../../lib/viewer/renderer.ts";
import type { Model } from "../model.ts";

/** the game counts a clip's frames at this rate */
const FRAMES_PER_SECOND = 30;
/** the effects a skin always has started this long before the visitor came */
const HEAD_START = 1.5;
/** the steps in which a clip is played again up to where the visitor moved the slider */
const REPLAY_STEP = 1 / 30;
/** a picked effect that is over starts again after this many seconds */
const REST = 0.6;
/** how a picked missile flies round the model */
const FLIGHT = { speed: 520, radius: 125, height: 100 };

/** an effect on the model */
interface Worn {
  run: EffectRun;
  placeAt(moment: PlayMoment): Place;
  owner: "skin" | "clip" | "pick";
  /** what started it, for the ones of a clip */
  event: ClipEffect | undefined;
}

/** where an effect goes: a joint, "" for the model itself, and the joint its beams go to */
interface Spot {
  joint: string;
  target: string;
}

export interface Player {
  /** time passes; `isAgain` when the clip came to its end and started over */
  move(seconds: number, moment: PlayMoment, isAgain: boolean): void;
  /** plays the clip up to a moment at once: `momentAt` gives its moments on the way */
  replay(time: number, momentAt: (time: number) => PlayMoment): void;
  /** plays one effect on its own, over and over; undefined stops it */
  pick(entry: EffectEntry | undefined): Promise<void>;
  /** something is still to be seen */
  isBusy(): boolean;
  /** what to draw of it all on a picture of the model */
  sceneOf(picture: Picture): Scene;
}

export async function createPlayer(
  library: Library,
  model: Model,
  start: PlayMoment,
): Promise<Player> {
  const joints = new Map(model.skeleton?.joints.map(({ name }, i) => [nameHash(name), i]));
  let worn: Worn[] = [];
  /** the clip's effects that started in this round of it */
  let fired = new Set<ClipEffect>();
  let clip: Clip | undefined;
  let picked: { entry: EffectEntry; effect: Effect; rest: number } | undefined;
  let flown = 0;
  let seed = 1;
  let now = start;

  // ---- where ----

  const matrixOf = ({ worlds }: PlayMoment, joint: string) => {
    const place = joint ? joints.get(nameHash(joint)) : undefined;
    return place === undefined ? undefined : worlds[place];
  };

  /** on a joint, or at the model's feet for one it does not have */
  const spotPlace =
    ({ joint, target }: Spot) =>
    (moment: PlayMoment): Place => {
      const matrix = matrixOf(moment, joint) ?? identity();
      const end = target ? matrixOf(moment, target) : undefined;
      return placeAt(inGame(matrix), end && placeAt(inGame(end)).position);
    };

  const wear = (
    effect: Effect,
    owner: Worn["owner"],
    where: Worn["placeAt"],
    moment: PlayMoment,
    { event, scale = 1 }: { event?: ClipEffect; scale?: number } = {},
  ) => {
    seed += 1;
    const place = where(moment);
    const run = startEffect(effect, place, library, { seed, scale });
    worn.push({ run, owner, event, placeAt: event?.isLeft ? () => place : where });
    return run;
  };

  const stop = (which: (item: Worn) => boolean) => {
    for (const item of worn.filter(which)) {
      item.run.isStopping = true;
    }
  };

  // ---- the skin's ----

  /** what each state that holds has put on */
  const held = new Map<SkinState, EffectRun[]>();

  function followStates(moment: PlayMoment) {
    for (const [state, runs] of held) {
      if (!moment.states.includes(state)) {
        held.delete(state);
        for (const run of runs) {
          run.isStopping = true;
        }
      }
    }
    for (const state of moment.states.filter((candidate) => !held.has(candidate))) {
      const runs = state.effects.flatMap(({ key, scale, ...spot }) => {
        const effect = library.effectOf(key);
        return effect ? [wear(effect, "skin", spotPlace(spot), moment, { scale })] : [];
      });
      held.set(state, runs);
    }
  }

  followStates(start);
  const pause = createTurns();
  for (let passed = 0; passed < HEAD_START; passed += REPLAY_STEP) {
    for (const { run, placeAt: where } of worn) {
      advance(run, REPLAY_STEP, where(start));
      await pause();
    }
  }

  // ---- the clip's ----

  /** starts and stops what the clip's frames say */
  function follow(moment: PlayMoment, isAgain: boolean) {
    if (moment.clip !== clip) {
      stop(({ owner, event }) => owner === "clip" && event?.isStopped === true);
      clip = moment.clip;
      fired = new Set();
    } else if (isAgain) {
      stop(({ event }) => event?.isRepeated === true);
      fired = new Set([...fired].filter(({ isRepeated }) => !isRepeated));
    }

    const frame = moment.time * FRAMES_PER_SECOND;
    for (const event of clip?.effects ?? []) {
      if (frame >= event.from && !fired.has(event)) {
        fired.add(event);
        const effect = library.effectOf(event.key);
        for (const spot of effect ? event.places : []) {
          wear(effect as Effect, "clip", spotPlace(spot), moment, { event, scale: event.scale });
        }
      }
    }
    stop(({ event }) => event !== undefined && fired.has(event) && frame >= event.to);
  }

  function move(seconds: number, moment: PlayMoment, isAgain: boolean) {
    followStates(moment);
    step(seconds, moment, isAgain);
  }

  function step(seconds: number, moment: PlayMoment, isAgain: boolean) {
    now = moment;
    follow(moment, isAgain);
    flown += seconds * FLIGHT.speed;
    for (const { run, placeAt: where } of worn) {
      advance(run, seconds, where(moment));
    }
    worn = worn.filter(({ run }) => !isOver(run));
    if (picked && !worn.some(({ owner, run }) => owner === "pick" && !run.isStopping)) {
      picked.rest -= seconds;
      if (picked.rest <= 0) {
        startPicked(picked, moment);
      }
    }
  }

  // ---- the visitor's ----

  const isMissile = (name: string) => /_(mis|missile)(_|$)/i.test(name);

  /** round the model at half its height, the way a missile flies */
  const flightPlace = (): Place => {
    const angle = flown / FLIGHT.radius;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const matrix = setLookAlong(identity(), [-sin, 0, cos]);
    return placeAt(setMove(matrix, [cos * FLIGHT.radius, FLIGHT.height, sin * FLIGHT.radius]));
  };

  /** where the skin or one of its clips puts an effect, else where its name says it belongs */
  const spotsOf = ({ key, name }: EffectEntry, effect: Effect): Spot[] => {
    const isIt = (other: string) => nameHash(other) === nameHash(key);
    const own = model.states.flatMap(({ effects }) => effects).filter((item) => isIt(item.key));
    const event = model.clips.clips
      .flatMap(({ effects }) => effects)
      .find((item) => isIt(item.key));
    if (own.length > 0 || event) {
      return own.length > 0 ? own : (event as ClipEffect).places;
    }
    const isOnBody =
      /_(tar|hit)(_|$)/i.test(name) || effect.emitters.some(({ shape }) => shape === "beam");
    return [{ joint: isOnBody ? "C_Buffbone_Glb_Center_Loc" : "", target: "" }];
  };

  function startPicked(pick: NonNullable<typeof picked>, moment: PlayMoment) {
    const { entry, effect } = pick;
    pick.rest = REST;
    if (isMissile(entry.name)) {
      wear(effect, "pick", flightPlace, moment);
      return;
    }
    for (const spot of spotsOf(entry, effect)) {
      wear(effect, "pick", spotPlace(spot), moment);
    }
  }

  return {
    move,
    replay(time, momentAt) {
      const others = worn.filter(({ owner }) => owner !== "clip");
      worn = [];
      fired = new Set();
      seed = 1;
      for (let at = 0; at < time; at += REPLAY_STEP) {
        step(Math.min(REPLAY_STEP, time - at), momentAt(at), false);
      }
      now = momentAt(time);
      for (const { run, placeAt: where } of others) {
        advance(run, 0, where(now));
      }
      worn.push(...others);
      followStates(now);
    },
    async pick(entry) {
      stop(({ owner }) => owner === "pick");
      picked = undefined;
      const effect = entry && library.effectOf(entry.key);
      if (entry && effect) {
        // a short flash would be over before its pictures are there: they come first
        const wanted = { entry, effect, rest: Number.POSITIVE_INFINITY };
        picked = wanted;
        await library.prepare(effect);
        wanted.rest = 0;
      }
    },
    isBusy: () => worn.length > 0 || picked !== undefined,
    sceneOf({ view, model: buffers, matrices, parts, effort, placeOf }) {
      const frame = now.time * FRAMES_PER_SECOND;
      const isIdleShown =
        now.clip?.idleSwitches.filter(({ from }) => frame >= from).at(-1)?.isShown ?? true;
      return {
        runs: worn.filter(({ owner }) => owner !== "skin" || isIdleShown).map(({ run }) => run),
        assets: library,
        view,
        floor: FLOOR_HEIGHT,
        // who picked an effect wants to see all of it
        hurry: effort.isMoving && !picked ? { high: effort.high } : undefined,
        wearer: buffers && {
          buffers,
          matrices,
          partsFor: (emitter) => partsFor(emitter, parts, model.mesh.parts).map(placeOf),
        },
      };
    },
  };
}

/** the parts an effect draws of the model: the shown ones it names, and the ones it always draws */
function partsFor({ mesh }: Emitter, shown: MeshPart[], all: MeshPart[]) {
  const wanted = new Set(mesh.parts.map(nameHash));
  const always = new Set(mesh.partsAlways.map(nameHash));
  return all.filter(
    (part) =>
      isNamed(part, always) ||
      (shown.includes(part) && (wanted.size === 0 || isNamed(part, wanted))),
  );
}
