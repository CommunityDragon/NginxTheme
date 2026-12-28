// Plays the effects of the model on screen: the ones its skin always has, the ones its animation starts
// at some of its frames, and one the visitor picked. Time only passes when the viewer says so, so
// effects stop, slow down and go back together with the animation.
import type { Clip, ClipEffect } from "../clips.ts";
import type { Matrix } from "../matrix.ts";
import type { Model } from "../model.ts";
import type { Picture } from "../renderer.ts";
import type { BinJson } from "../skin.ts";
import type { MeshPart } from "../skn.ts";
import type { Effect, Emitter } from "./definition.ts";
import type { EffectEntry, Library } from "./library.ts";
import { isNamed, nameHash } from "./names.ts";
import type { Scene } from "./painter.ts";
import { advance, type EffectRun, isOver, startEffect } from "./simulation.ts";
import { identity, inGame, type Place, placeAt, setLookAlong, setMove } from "./space.ts";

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

/** the model at one moment */
export interface Moment {
  clip: Clip | undefined;
  /** seconds into the clip */
  time: number;
  /** its joints in the viewer's space, none for a model without a skeleton */
  worlds: Matrix[];
}

/** an effect on the model */
interface Worn {
  run: EffectRun;
  placeAt(moment: Moment): Place;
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
  move(seconds: number, moment: Moment, isAgain: boolean): void;
  /** plays the clip up to a moment at once: `momentAt` gives its moments on the way */
  replay(time: number, momentAt: (time: number) => Moment): void;
  /** plays one effect on its own, over and over; undefined stops it */
  pick(entry: EffectEntry | undefined): Promise<void>;
  /** something is still to be seen */
  isBusy(): boolean;
  /** what to draw of it all on a picture of the model */
  sceneOf(picture: Picture): Scene;
}

export function createPlayer(library: Library, model: Model, start: Moment): Player {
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

  const matrixOf = ({ worlds }: Moment, joint: string) => {
    const place = joint ? joints.get(nameHash(joint)) : undefined;
    return place === undefined ? undefined : worlds[place];
  };

  /** on a joint, or at the model's feet for one it does not have */
  const spotPlace =
    ({ joint, target }: Spot) =>
    (moment: Moment): Place => {
      const matrix = matrixOf(moment, joint) ?? identity();
      const end = target ? matrixOf(moment, target) : undefined;
      return placeAt(inGame(matrix), end && placeAt(inGame(end)).position);
    };

  const wear = (
    effect: Effect,
    owner: Worn["owner"],
    where: Worn["placeAt"],
    moment: Moment,
    { event, scale = 1 }: { event?: ClipEffect; scale?: number } = {},
  ) => {
    seed += 1;
    const place = where(moment);
    const run = startEffect(effect, place, library, { seed, scale });
    worn.push({ run, owner, event, placeAt: event?.isLeft ? () => place : where });
  };

  const stop = (which: (item: Worn) => boolean) => {
    for (const item of worn.filter(which)) {
      item.run.isStopping = true;
    }
  };

  // ---- the skin's ----

  const idle = readIdle(model.bin).flatMap(({ key, ...spot }) => {
    const effect = library.effectOf(key);
    return effect ? [{ effect, spot }] : [];
  });
  for (const { effect, spot } of idle) {
    wear(effect, "skin", spotPlace(spot), start);
  }
  for (let passed = 0; passed < HEAD_START; passed += REPLAY_STEP) {
    for (const { run, placeAt: where } of worn) {
      advance(run, REPLAY_STEP, where(start));
    }
  }

  // ---- the clip's ----

  /** starts and stops what the clip's frames say */
  function follow(moment: Moment, isAgain: boolean) {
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

  function move(seconds: number, moment: Moment, isAgain: boolean) {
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
    const own = readIdle(model.bin, true).filter((item) => isIt(item.key));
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

  function startPicked(pick: NonNullable<typeof picked>, moment: Moment) {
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
        move(Math.min(REPLAY_STEP, time - at), momentAt(at), false);
      }
      now = momentAt(time);
      for (const { run, placeAt: where } of others) {
        advance(run, 0, where(now));
      }
      worn.push(...others);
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
    sceneOf({ view, model: buffers, matrices, parts }) {
      const frame = now.time * FRAMES_PER_SECOND;
      const isIdleShown =
        now.clip?.idleSwitches.filter(({ from }) => frame >= from).at(-1)?.isShown ?? true;
      return {
        runs: worn.filter(({ owner }) => owner !== "skin" || isIdleShown).map(({ run }) => run),
        assets: library,
        view,
        wearer: buffers && {
          buffers,
          matrices,
          partsFor: (emitter) => partsFor(emitter, parts, model.mesh.parts),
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

/** the fields of a skin this reads */
interface SkinFields {
  idleParticlesEffects?: IdleField[];
  PersistentEffectConditions?: {
    OwnerCondition?: { Spell?: string };
    PersistentVfxs?: IdleField[];
  }[];
}

interface IdleField {
  effectKey?: string;
  boneName?: string;
  targetBoneName?: string;
}

/** the effects a skin always has: its idle ones, and the ones that depend on a state of the champion
 *  the game calls idle (Ahri's orb, Thresh's lantern). `isAll` for the ones of every other state too */
export function readIdle(bin: BinJson, isAll = false) {
  const skins = Object.values(bin).map((object) => (object ?? {}) as SkinFields);
  return skins
    .flatMap(({ idleParticlesEffects = [], PersistentEffectConditions = [] }) => [
      ...idleParticlesEffects,
      ...PersistentEffectConditions.filter(
        ({ OwnerCondition }) => isAll || /idle/i.test(OwnerCondition?.Spell ?? ""),
      ).flatMap(({ PersistentVfxs = [] }) => PersistentVfxs),
    ])
    .map(({ effectKey = "", boneName = "", targetBoneName = "" }) => ({
      key: effectKey,
      joint: boneName,
      target: targetBoneName,
    }));
}
