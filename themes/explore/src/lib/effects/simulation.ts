// Runs an effect: its emitters send out particles, and every particle moves, turns and ages as its
// emitter says. The steps and their order are the game's own, as the LoL Meta Wiki tells them.
import { type Matrix, multiply } from "../scene/matrix.ts";
import type { Effect, Emitter, Field, Spawn } from "./definition.ts";
import {
  cross,
  dot,
  identity,
  lengthOf,
  type Place,
  placeAt,
  setLookAlong,
  setMove,
  setTurn,
  turnAbout,
  turnBy,
  unit,
} from "./space.ts";
import { type Curve, type Draw, sample, sampleRandom } from "./values.ts";

/** the game's own step on its highest setting, in seconds */
const LONGEST_STEP = 1 / 30;
/** an emitter holds no more than this, whatever its rate */
const MOST_PARTICLES = 1500;
/** an effect inside an effect inside an effect: no deeper */
const DEEPEST = 3;
/** the spin over a particle's life counts in 60ths of a second */
const SPIN_RATE = 60;
const RADIAN = 180 / Math.PI;

/** how a texture layer of one particle moves, drawn at its birth */
export interface UvStart {
  offset: number[];
  scroll: number[];
  spin: number;
}

export interface Particle {
  age: number;
  /** seconds, Infinity for one that stays until its emitter ends */
  life: number;
  /** the random number several of its looks share */
  random: number;

  // ---- fixed at its birth ----
  birthPosition: number[];
  birthVelocity: number[];
  acceleration: number[];
  drag: number[];
  turn: number[];
  spin: number[];
  spinUp: number[];
  orbit: number[];
  size: number[];
  color: number[];
  base: UvStart;
  mult: UvStart;
  frameRate: number;
  tiling: number[];
  /** how far the emitter had come when it was born, for the texture of a trail */
  travelled: number;
  /** from the emitter's space to the world's */
  frame: Matrix;

  // ---- now ----
  /** in the emitter's space */
  position: number[];
  velocity: number[];
  /** how far it has gone along with what carries the effect */
  carried: number[];
  world: Matrix;
  /** degrees about each axis */
  angles: number[];
  /** the way it goes in the world, and how fast */
  heading: number[];
  speed: number;
  kicks: number;
  /** its age when its emitter ended */
  lingersFrom: number | undefined;
  children: EffectRun[];
}

export interface EmitterRun {
  emitter: Emitter;
  /** the oldest first */
  particles: Particle[];
  /** the effect's time when the last particle was born */
  lastBirth: number;
  hasEmitted: boolean;
  travelled: number;
  lastPosition: number[] | undefined;
}

export interface EffectRun {
  effect: Effect;
  emitters: EmitterRun[];
  time: number;
  /** no new particles, and the ones there are fade as their emitter says */
  isStopping: boolean;
  place: Place;
  scale: number;
  /** what every colour in it is multiplied with */
  tint: number[];
  draw: Draw;
  /** the effects particles carried when they died */
  orphans: EffectRun[];
  context: RunContext;
  depth: number;
}

/** what a run needs from outside */
export interface RunContext {
  /** an effect a particle carries, by its name; undefined for one that is not there */
  effectOf(name: string): Effect | undefined;
  /** where a joint of a particle's mesh is at an age, in the particle's space */
  jointOf(emitter: Emitter, joint: string, age: number): Matrix | undefined;
}

const NO_TINT = [1, 1, 1, 1];

/** starts an effect at a place; the same seed gives the same particles. `buildUp` is how long it has run
 *  when it shows: what the effect says, or 0 for who does that in parts */
export function startEffect(
  effect: Effect,
  place: Place,
  context: RunContext,
  { seed = 1, scale = 1, tint = NO_TINT, depth = 0, buildUp = effect.buildUp } = {},
): EffectRun {
  const run: EffectRun = {
    effect,
    emitters: effect.emitters.map((emitter) => ({
      emitter,
      particles: [],
      lastBirth: emitter.delay,
      hasEmitted: false,
      travelled: 0,
      lastPosition: undefined,
    })),
    time: 0,
    isStopping: false,
    place,
    scale,
    tint,
    draw: randomFrom(seed),
    orphans: [],
    context,
    depth,
  };
  if (buildUp > 0) {
    advance(run, buildUp, place);
  }
  return run;
}

/** the same numbers for the same seed (mulberry32), so going back in time shows the same */
function randomFrom(seed: number): Draw {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** nothing left to see and nothing to come */
export const isOver = (run: EffectRun): boolean =>
  run.orphans.length === 0 &&
  run.emitters.every((source) => source.particles.length === 0 && isDone(run, source));

/** moves the effect on by some seconds, to where what carries it is now. Without `isLooked` nobody sees
 *  it yet: where its particles are is then not worked out, only how they move on */
export function advance(run: EffectRun, seconds: number, place: Place, isLooked = true) {
  const steps = Math.max(1, Math.ceil(seconds / LONGEST_STEP - 0.001));
  const from = run.place.position;
  for (let step = 1; step <= steps; step += 1) {
    const share = step / steps;
    const position = from.map((value, k) => value + (place.position[k] - value) * share);
    // which way a particle goes comes from its last two places
    const isShown = isLooked && step >= steps - 1;
    takeStep(run, { seconds: seconds / steps, isShown }, { ...place, position });
  }
}

/** `isShown` is false for a step on the way to the one that is drawn */
interface Step {
  seconds: number;
  isShown: boolean;
}

function takeStep(run: EffectRun, step: Step, place: Place) {
  const { seconds, isShown } = step;
  const moved = place.position.map((value, k) => value - run.place.position[k]);
  run.place = place;
  run.time += seconds;
  for (const source of run.emitters) {
    for (const particle of source.particles) {
      particle.age += seconds;
      linger(run, source, particle);
      if (particle.age < particle.life) {
        moveParticle(run, source.emitter, particle, step, moved);
      }
    }
    bury(run, source);
    emit(run, source, seconds, moved);
  }

  for (const orphan of run.orphans) {
    advance(orphan, seconds, orphan.place, isShown);
  }
  run.orphans = run.orphans.filter((orphan) => !isOver(orphan));
}

// ---- when ----

/** whether an emitter has sent out its last particle */
function isDone({ time, isStopping }: EffectRun, { emitter, hasEmitted }: EmitterRun) {
  return (
    time >= emitter.end ||
    (emitter.isBurst && hasEmitted) ||
    (isStopping && time >= emitter.emitterLinger)
  );
}

/** how far the emitter is, for the values it gives new particles. It may go past 1 */
function phaseOf({ time }: EffectRun, { delay, end, activeFor, period }: Emitter) {
  const span = Math.min(end, activeFor, period);
  return Number.isFinite(span) && span > 0 ? (time - delay) / span : 0;
}

export const fractionOf = ({ age, life }: Particle) =>
  Number.isFinite(life) && life > 0 ? Math.min(1, age / life) : 0;

/** cuts a particle's life once its emitter is done */
function linger(run: EffectRun, source: EmitterRun, particle: Particle) {
  const { linger: seconds, lingerType } = source.emitter;
  if (lingerType > 2 || !(run.isStopping || lingerType === 2) || !isDone(run, source)) {
    return;
  }
  if (lingerType === 0) {
    particle.life = Math.min(particle.life, seconds);
  } else if (particle.lingersFrom === undefined) {
    particle.life = particle.age + seconds;
  }
  particle.lingersFrom ??= particle.age;
}

/** takes the dead particles away; what they carried plays on without them */
function bury(run: EffectRun, source: EmitterRun) {
  const dead = source.particles.filter(({ age, life }) => age >= life);
  if (dead.length === 0) {
    return;
  }
  source.particles = source.particles.filter(({ age, life }) => age < life);
  for (const particle of dead) {
    if (source.emitter.children?.isOnDeath) {
      particle.children = startChildren(run, source.emitter, particle);
    } else {
      for (const child of particle.children) {
        child.isStopping = true;
      }
    }
    run.orphans.push(...particle.children);
  }
}

// ---- birth ----

function emit(run: EffectRun, source: EmitterRun, seconds: number, moved: number[]) {
  const { emitter } = source;
  const { time } = run;
  if (
    isDone(run, source) ||
    time < emitter.delay ||
    time % emitter.period >= emitter.activeFor ||
    source.particles.length >= MOST_PARTICLES
  ) {
    return;
  }

  const phase = phaseOf(run, emitter);
  const rate = rateOf(run, emitter, phase, lengthOf(moved) / Math.max(seconds, 0.001));
  const due = Math.trunc((time - source.lastBirth) * rate);
  if (emitter.isBurst || !source.hasEmitted) {
    const least = emitter.isBurst || !emitter.hasLateStart ? 1 : 0;
    const count = Math.max(least, emitter.isBurst ? Math.trunc(rate) : due);
    for (let i = 0; i < Math.min(count, MOST_PARTICLES); i += 1) {
      giveBirth(run, source, { phase, age: 0, place: run.place, since: [0, 0, 0] });
    }
    source.hasEmitted ||= count > 0;
    source.lastBirth = count > 0 ? time : source.lastBirth;
    return;
  }

  const count = Math.min(due, Math.floor(rate * 0.33 + 1));
  for (let i = 1; i <= count; i += 1) {
    // spread over the step, as if each came at its own moment and where the emitter was then
    const age = Math.min(seconds, time - source.lastBirth - i / rate);
    const since = moved.map((value) => (value * age) / seconds);
    const position = run.place.position.map((value, k) => value - since[k]);
    giveBirth(run, source, { phase, age, place: { ...run.place, position }, since });
  }
  source.lastBirth = count < due ? time : source.lastBirth + count / Math.max(rate, 0.001);
}

function rateOf(run: EffectRun, emitter: Emitter, phase: number, speed: number) {
  if (emitter.rateBySpeed) {
    const { factors, most } = emitter.rateBySpeed;
    return Math.min(most, speed * factors[0] + factors[1]);
  }
  return sampleRandom(emitter.rate, phase, run.draw)[0];
}

/** when and where a particle is born: how far its emitter is, how old the particle is already, and how
 *  far the effect went since */
interface Birth {
  phase: number;
  age: number;
  place: Place;
  since: number[];
}

function giveBirth(run: EffectRun, source: EmitterRun, { phase, age, place, since }: Birth) {
  const { emitter } = source;
  const { draw } = run;
  const at = (curve: Curve) => sampleRandom(curve, phase, draw);
  const [life] = at(emitter.life);
  let velocity = at(emitter.birthVelocity);
  let acceleration = at(emitter.birthAcceleration);
  const position = at(emitter.position);
  if (emitter.spawn) {
    const { offset, turn } = pickSpot(emitter.spawn, phase, draw);
    turn(offset).forEach((value, k) => {
      position[k] += value * run.scale;
    });
    velocity = turn(velocity);
    acceleration = turn(acceleration);
  }

  const random = draw();
  /** the looks that share one random number */
  const shared = (curve: Curve) => sampleRandom(curve, phase, () => random);
  const uvStart = (motion: Emitter["baseMotion"]): UvStart => ({
    offset: shared(motion.offset),
    scroll: shared(motion.scroll),
    spin: shared(motion.spin)[0],
  });

  const particle: Particle = {
    age: 0,
    life: life < 0 ? Number.POSITIVE_INFINITY : life,
    random,
    birthPosition: position.slice(),
    birthVelocity: velocity,
    acceleration,
    drag: at(emitter.birthDrag),
    turn: at(emitter.birthTurn),
    spin: at(emitter.birthSpin),
    spinUp: at(emitter.birthSpinUp),
    orbit: at(emitter.orbit),
    size: at(emitter.birthSize),
    color: at(emitter.birthColor),
    base: uvStart(emitter.baseMotion),
    mult: uvStart(emitter.multMotion),
    frameRate: emitter.frames.rate * shared(emitter.frames.birthRate)[0],
    tiling: at(emitter.ribbon.tiling),
    travelled: 0,
    frame: frameOf(emitter, place),
    position,
    velocity: velocity.slice(),
    carried: [0, 0, 0],
    world: identity(),
    angles: [0, 0, 0],
    heading: [0, 0, 0],
    speed: lengthOf(velocity),
    kicks: draw(),
    lingersFrom: undefined,
    children: [],
  };

  moveParticle(run, emitter, particle, { seconds: 0, isShown: true }, [0, 0, 0]);
  const born = Array.from(particle.world.subarray(12, 15));
  const { lastPosition = born } = source;
  source.travelled += lengthOf(born.map((value, k) => value - lastPosition[k]));
  source.lastPosition = born;
  particle.travelled = source.travelled;
  if (!emitter.children?.isOnDeath) {
    particle.children = startChildren(run, emitter, particle);
  }
  if (age > 0) {
    particle.age = age;
    moveParticle(run, emitter, particle, { seconds: age, isShown: true }, since);
  }
  source.particles.push(particle);
}

/** from the space a particle is born in to the world's */
function frameOf(emitter: Emitter, { position, turn }: Place): Matrix {
  const { move, turn: angles, scale } = emitter.override;
  const own = setMove(setTurn(identity(), angles), move);
  for (let k = 0; k < 12; k += 1) {
    own[k] *= scale[k >> 2];
  }
  const carrier = emitter.isTurnedAtBirth ? turn.slice() : identity();
  const frame = multiply(setMove(carrier, position), own);
  if (!emitter.isTurnedAlways) {
    return frame;
  }
  // it is turned anew at every step instead
  return setMove(identity(), Array.from(frame.subarray(12, 15)));
}

/** a random spot of the shape, and the turn that also sends the particle that way */
function pickSpot(spawn: Spawn, phase: number, draw: Draw) {
  const about = (axis: number[], degrees: number) => (vector: number[]) =>
    turnAbout(axis, degrees, vector);
  const [upAxis, aheadAxis] = [
    [0, 1, 0],
    [0, 0, 1],
  ];
  const within = (size: number) => (draw() * 2 - 1) * size;

  switch (spawn.kind) {
    case "sphere": {
      const [round, over] = [about(upAxis, draw() * 360), about(aheadAxis, draw() * 360)];
      const radius = spawn.isFilled ? draw() * spawn.radius : spawn.radius;
      return { offset: [radius, 0, 0], turn: (vector: number[]) => over(round(vector)) };
    }
    case "cylinder": {
      const radius = spawn.isFilled ? within(spawn.radius) : spawn.radius;
      return { offset: [radius, draw() * spawn.height, 0], turn: about(upAxis, draw() * 360) };
    }
    case "box": {
      const [x, y, z] = spawn.size;
      if (spawn.isFilled) {
        return { offset: [within(x), within(y), within(z)], turn: (vector: number[]) => vector };
      }
      const round = about(upAxis, Math.floor(draw() * 4) * 90);
      const over = about(aheadAxis, Math.floor(draw() * 2) * 90);
      return { offset: [within(x), within(y), z], turn: (vector: number[]) => over(round(vector)) };
    }
    default: {
      const turns = spawn.turns
        .map(({ angle, axis }) => ({ axis, degrees: sampleRandom(angle, phase, draw)[0] }))
        .filter(({ degrees }) => Math.abs(degrees) > 0.000001);
      return {
        offset: sampleRandom(spawn.offset, phase, draw),
        turn: (vector: number[]) =>
          turns.reduce((turned, { axis, degrees }) => turnAbout(axis, degrees, turned), vector),
      };
    }
  }
}

function startChildren(run: EffectRun, emitter: Emitter, particle: Particle): EffectRun[] {
  const { children } = emitter;
  if (!children || run.depth >= DEEPEST) {
    return [];
  }
  const { context, scale, tint, depth } = run;
  const start = (name: string, place: Place) => {
    const effect = context.effectOf(name);
    const seed = Math.floor(run.draw() * 0x7fffffff);
    return effect
      ? [startEffect(effect, place, context, { seed, scale, tint, depth: depth + 1 })]
      : [];
  };
  if (children.joints.length > 0) {
    return children.names.flatMap((name, i) => start(name, childPlace(run, emitter, particle, i)));
  }
  const index = Math.trunc(sampleRandom(children.index, 0, run.draw)[0]);
  const name = children.names[Math.min(Math.max(0, index), children.names.length - 1)];
  return start(name, childPlace(run, emitter, particle, 0));
}

/** where the effect a particle carries is: on the particle, or on a joint of its mesh */
function childPlace(run: EffectRun, emitter: Emitter, particle: Particle, i: number): Place {
  const joint = emitter.children?.joints[i];
  const local = joint ? run.context.jointOf(emitter, joint, particle.age) : undefined;
  let { world } = particle;
  if (local) {
    const [size] = sizeOf(emitter, particle, run.scale);
    const moved = setMove(
      local.slice(),
      Array.from(local.subarray(12, 15), (value) => value * size),
    );
    world = multiply(world, moved);
  }
  return placeAt(world, run.place.target);
}

// ---- motion ----

const [pushed, extra, slowed, spunNow, fell, bound]: number[][] = [[], [], [], [], [], []];
const [local, turned]: Matrix[] = [identity(), identity()];

/** one step of a particle: its motion, then where that puts it in the world */
function moveParticle(
  run: EffectRun,
  emitter: Emitter,
  particle: Particle,
  { seconds, isShown }: Step,
  moved: number[],
) {
  const fraction = fractionOf(particle);
  const { position, velocity, drag, carried } = particle;
  const isEased = run.effect.isEased && drag.some((value) => value !== 0);

  if (isEased) {
    for (let k = 0; k < 3; k += 1) {
      const eased = drag[k] > 0 ? (1 - Math.exp(-drag[k] * particle.age)) / drag[k] : 0;
      position[k] = particle.birthPosition[k] + particle.birthVelocity[k] * eased;
      velocity[k] = particle.birthVelocity[k] * Math.exp(-drag[k] * particle.age);
    }
    particle.speed = lengthOf(velocity);
  } else {
    sample(emitter.acceleration, fraction, pushed);
    sample(emitter.velocity, fraction, extra);
    sample(emitter.drag, fraction, slowed);
    for (let k = 0; k < 3; k += 1) {
      velocity[k] += (particle.acceleration[k] + pushed[k]) * seconds;
      // drag can stop a particle and never turns it back
      const step = velocity[k] + extra[k];
      velocity[k] -= step * Math.min(1, Math.max(0, (drag[k] + slowed[k]) * seconds));
    }
    for (const field of emitter.fields) {
      applyField(run, emitter, particle, field, seconds);
    }
    for (let k = 0; k < 3; k += 1) {
      position[k] += (velocity[k] + extra[k]) * seconds;
      pushed[k] = velocity[k] + extra[k];
    }
    particle.speed = lengthOf(pushed);
  }

  const weight = sample(emitter.bind, fraction, bound)[0];
  for (let k = 0; k < 3; k += 1) {
    carried[k] += moved[k] * weight;
  }
  const isCarrying = particle.children.length > 0;
  // what turns along its way needs all of it: one that stopped keeps the turn it had
  const isFollowed = isCarrying || emitter.children?.isOnDeath || emitter.isAlongMotion;
  if (isShown || isFollowed) {
    placeParticle(run, emitter, particle, fraction);
  }
  if (isCarrying) {
    particle.children.forEach((child, i) => {
      advance(child, seconds, childPlace(run, emitter, particle, i), isShown);
    });
  }
}

function applyField(
  run: EffectRun,
  emitter: Emitter,
  particle: Particle,
  field: Field,
  seconds: number,
) {
  const { position, velocity } = particle;
  const phase = phaseOf(run, emitter);
  const vector = sample(field.vector, phase, []);
  if (field.kind === "push") {
    vector.forEach((value, k) => {
      velocity[k] += value * seconds;
    });
    return;
  }
  if (field.kind === "orbit") {
    circle(velocity, position, unit(vector));
    return;
  }

  const away = vector.map((value, k) => value - position[k]);
  const distance = lengthOf(away);
  if (distance > sample(field.radius, phase, [])[0]) {
    return;
  }
  const [strength] = sample(field.strength, phase, []);
  if (field.kind === "pull") {
    unit(away).forEach((value, k) => {
      velocity[k] += value * strength * seconds;
    });
  } else if (field.kind === "drag") {
    for (let k = 0; k < 3; k += 1) {
      velocity[k] -= velocity[k] * Math.min(1, strength * seconds);
    }
  } else {
    particle.kicks += sample(field.frequency, phase, [])[0] * seconds;
    for (; particle.kicks >= 1; particle.kicks -= 1) {
      field.axes.forEach((share, k) => {
        velocity[k] += strength * share * (run.draw() * 2 - 1);
      });
    }
  }
}

/** bends the part of a velocity that is not along the axis into a circle round it */
function circle(velocity: number[], position: number[], axis: number[]) {
  const along = dot(velocity, axis);
  const across = lengthOf(velocity.map((value, k) => value - axis[k] * along));
  const round = unit(cross(axis, position));
  if (lengthOf(round) > 0) {
    round.forEach((value, k) => {
      velocity[k] = axis[k] * along + value * across;
    });
  }
}

/** builds the particle's matrix: its own turn, its place, then everything that carries it */
function placeParticle(run: EffectRun, emitter: Emitter, particle: Particle, fraction: number) {
  const { age, life, angles, world, carried } = particle;
  for (let k = 0; k < 3; k += 1) {
    angles[k] = particle.turn[k] + particle.spin[k] * age + 0.5 * particle.spinUp[k] * age * age;
  }
  if (emitter.spun && Number.isFinite(life)) {
    sample(emitter.spun, fraction, spunNow);
    for (let k = 0; k < 3; k += 1) {
      angles[k] += spunNow[k] * SPIN_RATE * life;
    }
  }

  setTurn(local, angles);
  if (emitter.afterTurn) {
    setMove(local, [0, 0, 0]);
    local.set(multiply(setTurn(identity(), emitter.afterTurn), local, turned));
  }
  setMove(local, particle.position);
  if (emitter.isTurnedAlways) {
    local.set(multiply(run.place.turn, local, turned));
  }
  if (particle.orbit.some((value) => value !== 0)) {
    const round = setTurn(
      identity(),
      particle.orbit.map((value) => value * age * RADIAN),
    );
    local.set(multiply(round, local, turned));
  }
  if (run.effect.transform) {
    local.set(multiply(run.effect.transform, local, turned));
  }

  const x = world[12];
  const y = world[13];
  const z = world[14];
  multiply(particle.frame, local, world);
  const reach = Number.isFinite(life) ? life * life : 0;
  sample(emitter.fallen, fraction, fell);
  for (let k = 0; k < 3; k += 1) {
    world[12 + k] += carried[k] + fell[k] * reach;
  }
  point(emitter, particle, [world[12] - x, world[13] - y, world[14] - z]);
}

/** the way the particle goes, and its mesh or quad turned that way when its emitter wants so */
function point(emitter: Emitter, particle: Particle, step: number[]) {
  const { world, age } = particle;
  if (age > 0 && lengthOf(step) > 0.0001) {
    particle.heading = unit(step);
  } else if (age === 0) {
    particle.heading = unit(turnBy(particle.frame, particle.velocity));
  }
  const isTurned = emitter.shape === "quad" || emitter.shape === "mesh";
  if (emitter.isAlongMotion && isTurned && lengthOf(particle.heading) > 0) {
    setLookAlong(world, particle.heading);
  }
}

/** a particle's size along each axis */
export function sizeOf(emitter: Emitter, particle: Particle, scale: number): number[] {
  const size = sampleRandom(emitter.size, fractionOf(particle), () => particle.random);
  return particle.size.map((value, k) =>
    emitter.isUniform ? particle.size[0] * size[0] * scale : value * size[k] * scale,
  );
}
