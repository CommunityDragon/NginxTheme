// Reads a skin's animation graph (game/data/characters/<name>/animations/skin<n>.bin.json): its clips,
// each a name for an .anm file, and what else the game does while one plays.
import { filePath } from "./materials/material.ts";
import type { BinJson } from "./skin.ts";

/** a part of the mesh shown or hidden for some frames of a clip */
export interface PartChange {
  from: number;
  to: number;
  /** in small letters */
  shown: string[];
  hidden: string[];
}

/** a joint that takes another one's place for some frames of a clip */
export interface JointSnap {
  from: number;
  to: number;
  joint: string;
  target: string;
}

/** an effect a clip starts at one of its frames */
export interface ClipEffect {
  from: number;
  /** the frame it stops at, Infinity for one that goes on until it is over */
  to: number;
  /** the skin's name for it */
  key: string;
  /** a joint for each copy of it, "" for the model itself, and the joint its beams go to */
  places: { joint: string; target: string }[];
  scale: number;
  /** starts again every time the clip does */
  isRepeated: boolean;
  /** stops when another clip plays */
  isStopped: boolean;
  /** stays where it started instead of following its joint */
  isLeft: boolean;
}

/** an animation of a skin */
export interface Clip {
  /** the game's name for it ("Attack1_ToIdle"), else its file's */
  name: string;
  /** the name as words ("Attack 1 to idle") */
  label: string;
  /** its .anm, under game/ */
  file: string;
  /** the frames of the file it plays */
  from: number;
  to: number;
  /** seconds a frame, 0 for what the file says */
  frameTime: number;
  partChanges: PartChange[];
  snaps: JointSnap[];
  effects: ClipEffect[];
  /** the frames from which the effects a skin always has are shown or hidden, in order */
  idleSwitches: { from: number; isShown: boolean }[];
}

/** the clips of a skin, the ones people look for first at the top */
export interface ClipList {
  clips: Clip[];
  /** the one to play first */
  idle: Clip | undefined;
}

/** the fields of the graph this reads; everything is optional, as the game leaves out defaults */
interface GraphEvent {
  __type?: string;
  mStartFrame?: number;
  mEndFrame?: number;
  mShowSubmeshList?: string[];
  mHideSubmeshList?: string[];
  mJointNameToOverride?: string;
  mJointNameToSnapTo?: string;
  mEffectKey?: string;
  mParticleEventDataPairList?: { mBoneName?: string; mTargetBoneName?: string }[];
  scale?: number;
  mIsLoop?: boolean;
  mIsKillEvent?: boolean;
  mIsDetachable?: boolean;
  mShow?: boolean;
}

interface GraphClip {
  mAnimationResourceData?: { mAnimationFilePath?: string };
  mEventDataMap?: Record<string, GraphEvent>;
  mTickDuration?: number;
  startFrame?: number;
  EndFrame?: number;
  /** clips made of others: one after another, by chance, or by what the champion is doing */
  mClipNameList?: string[];
  mSelectorPairDataList?: { mClipName?: string; mProbability?: number }[];
  mConditionFloatPairDataList?: { mClipName?: string }[];
  mParametricPairDataList?: { mClipName?: string }[];
  mFalseConditionClipName?: string;
}

type Graph = Record<string, GraphClip>;

/** the clip of a skin at rest, by the names it goes under */
const IDLE_NAMES = ["Idle1", "Idle_Base", "Idle1_Base", "Idle", "Idle2"];

/** what the list starts with, in this order; everything else follows by name */
const ORDER = [
  /^idle/,
  /^run/,
  /^attack|^crit/,
  /^spell/,
  /^passive/,
  /^dance|^joke|^taunt|^laugh/,
  /^recall/,
  /^death|^respawn/,
];

/** the keys the first four spells are cast with */
const SPELL_KEYS = ["Q", "W", "E", "R"];

/** a graph that goes round in circles is given up on after this many steps */
const MAX_STEPS = 8;

/** the graph's clips; `character` is the name its files start with ("ahri") */
export function readClips(bin: BinJson, character: string): ClipList {
  const graph = Object.values(bin)
    .map((object) => (object as { mClipDataMap?: Graph } | null)?.mClipDataMap)
    .find((clips) => clips !== undefined);
  if (graph === undefined) {
    return { clips: [], idle: undefined };
  }

  const byKey = new Map<string, Clip>();
  const bySource = new Map<string, Clip>();
  // named clips first: a file that several clips play is listed under a name people can read
  const entries = Object.entries(graph).sort(([a], [b]) => Number(isHash(a)) - Number(isHash(b)));
  for (const [key, data] of entries) {
    const clip = readClip(key, data, character);
    if (clip === undefined) {
      continue;
    }
    const source = `${clip.file} ${clip.from} ${clip.to}`;
    const known = bySource.get(source) ?? clip;
    bySource.set(source, known);
    byKey.set(key, known);
  }

  const clips = [...bySource.values()].sort(byOrder);
  numberTwins(clips);
  return { clips, idle: findIdle(graph, byKey, clips) };
}

/** "{1efabc75}": a name nobody has found yet */
const isHash = (name: string) => name.startsWith("{");

function readClip(key: string, data: GraphClip, character: string): Clip | undefined {
  const path = data.mAnimationResourceData?.mAnimationFilePath;
  if (!path) {
    return undefined;
  }
  const file = filePath(path, "anm");
  const name = isHash(key) ? nameOfFile(file, character) : key;

  const events = Object.values(data.mEventDataMap ?? {});
  const eventsOf = (type: string) => events.filter((event) => event.__type === type);
  return {
    name,
    label: labelOf(name),
    file,
    from: data.startFrame ?? 0,
    to: data.EndFrame ?? Number.POSITIVE_INFINITY,
    frameTime: data.mTickDuration ?? 0,
    partChanges: eventsOf("SubmeshVisibilityEventData").map(partChange),
    snaps: eventsOf("JointSnapEventData").map(jointSnap),
    effects: eventsOf("ParticleEventData").map(clipEffect),
    idleSwitches: eventsOf("IdleParticlesVisibilityEventData")
      .map(({ mStartFrame = 0, mShow = false }) => ({ from: mStartFrame, isShown: mShow }))
      .sort((one, other) => one.from - other.from),
  };
}

/** the frames an event lasts: from the first one and to the last one unless it says so */
function framesOf({ mStartFrame = 0, mEndFrame = -1 }: GraphEvent) {
  return { from: mStartFrame, to: mEndFrame < 0 ? Number.POSITIVE_INFINITY : mEndFrame };
}

const partChange = (event: GraphEvent): PartChange => ({
  ...framesOf(event),
  shown: (event.mShowSubmeshList ?? []).map((part) => part.toLowerCase()),
  hidden: (event.mHideSubmeshList ?? []).map((part) => part.toLowerCase()),
});

const jointSnap = (event: GraphEvent): JointSnap => ({
  ...framesOf(event),
  joint: event.mJointNameToOverride ?? "",
  target: event.mJointNameToSnapTo ?? "",
});

const clipEffect = (event: GraphEvent): ClipEffect => ({
  ...framesOf(event),
  key: event.mEffectKey ?? "",
  places: (event.mParticleEventDataPairList ?? []).map((pair) => ({
    joint: pair.mBoneName ?? "",
    target: pair.mTargetBoneName ?? "",
  })),
  scale: event.scale ?? 1,
  isRepeated: event.mIsLoop ?? true,
  isStopped: event.mIsKillEvent ?? true,
  isLeft: event.mIsDetachable ?? false,
});

/** ".../lux_skin07_transform_water.anm" as "transform_water": without the character and the skin */
function nameOfFile(file: string, character: string) {
  const stem =
    file
      .split("/")
      .at(-1)
      ?.replace(/\.anm$/, "") ?? file;
  const short = stem.replace(new RegExp(`^${character}_`), "").replace(/^(base|skin_?\d+)_/, "");
  return short || stem;
}

/** a clip's name as words: "Spell1_ToIdle" is "Spell 1 (Q) to idle" */
export function labelOf(name: string) {
  const words = name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d)/g, "$1 $2")
    .replace(/(\d)([a-zA-Z])/g, "$1 $2")
    .split(/[\s_]+/)
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    // words the game's animators wrote as one, or without their vowels
    .replace(/\bto(idle|run|haste|dash)/g, "to $1")
    .replace(/\bwndup\b/g, "windup")
    .replace(/\bspell ([1-4])\b/, (spell, slot) => `${spell} (${SPELL_KEYS[Number(slot) - 1]})`);
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function byOrder(clip: Clip, other: Clip) {
  const rank = ({ name }: Clip) => {
    const place = ORDER.findIndex((pattern) => pattern.test(name.toLowerCase()));
    return place < 0 ? ORDER.length : place;
  };
  return rank(clip) - rank(other) || clip.label.localeCompare(other.label, "en", { numeric: true });
}

/** two clips may come out with the same words: the later ones get a number */
function numberTwins(clips: Clip[]) {
  const seen = new Map<string, number>();
  for (const clip of clips) {
    const count = (seen.get(clip.label) ?? 0) + 1;
    seen.set(clip.label, count);
    if (count > 1) {
      clip.label += ` (${count})`;
      clip.name += `_${count}`;
    }
  }
}

/** the clip that plays while the champion stands still: the one named so, else the one the graph
 *  plays for it */
function findIdle(graph: Graph, byKey: Map<string, Clip>, clips: Clip[]) {
  const named = clips.find((clip) => /^idle_?1?(_base)?$/i.test(clip.name));
  if (named !== undefined) {
    return named;
  }
  for (const name of IDLE_NAMES) {
    const clip = resolve(graph, byKey, name);
    if (clip !== undefined) {
      return clip;
    }
  }
  return clips.find((clip) => clip.name.toLowerCase().startsWith("idle")) ?? clips[0];
}

/** the clip a name stands for: of a sequence the last one, which goes on; of a draw the likeliest;
 *  of a choice the first */
function resolve(graph: Graph, byKey: Map<string, Clip>, start: string): Clip | undefined {
  let name: string | undefined = start;
  for (let step = 0; step < MAX_STEPS && name !== undefined; step += 1) {
    const clip = byKey.get(name);
    if (clip !== undefined) {
      return clip;
    }
    const data: GraphClip | undefined = graph[name];
    name =
      data?.mClipNameList?.at(-1) ??
      data?.mFalseConditionClipName ??
      likeliest(data?.mSelectorPairDataList) ??
      data?.mConditionFloatPairDataList?.[0]?.mClipName ??
      data?.mParametricPairDataList?.[0]?.mClipName;
  }
  return undefined;
}

function likeliest(draw: GraphClip["mSelectorPairDataList"] = []) {
  const [first] = [...draw].sort((a, b) => (b.mProbability ?? 0) - (a.mProbability ?? 0));
  return first?.mClipName;
}
