// The animations of a model as the player lists them (lib/character/clips), made of what the list of models says
// about them. For the units of Teamfight Tactics those that every unit has come first, and their names are words.
// The makers' own have the unit in front: "AS_PetChibiAhriBaseIdleIn" is "Idle in".
import { nameClips } from "../../../lib/character/clip-names.ts";
import { type Clip, type ClipList, wordsOf } from "../../../lib/character/clips.ts";
import type { ListedModel } from "./files.ts";
import { partsOf } from "./names.ts";

/** the order of those that every unit has */
const ROLES = ["idle", "run", "attack", "death"];

/** what stands in front of an animation's own name, besides the names of the unit */
const PREFIXES = ["as_", "pet", "base", "main", "skin", "_"];

/** the words the makers write as one: "diveouttoidle" */
const ACTS =
  /idle|run|attack|spell|crit|cast|dance|joke|taunt|laugh|death|damaged|damage|hurt|dive|celebrate|greeting|finisher|recall|spawn|fly|haste|fast|slow|loop|cycle|intro|into|in|out|to|variant|var|base/g;

const ONLY_ACTS = new RegExp(`^(?:${ACTS.source})+$`);

/** the clips of a model; the player finds each in the .glb by its name */
export function clipsOf(model: ListedModel): ClipList {
  const { animations = [] } = model;
  const names = [...new Set(animations.map(({ name }) => name))];
  const labels = labelsOf(names, prefixesOf(model));
  const roles = new Map(animations.map(({ name, role }) => [name, role]));
  const placeOf = ({ name }: Clip) => ROLES.indexOf(roles.get(name) ?? "") + 1 || ROLES.length + 1;
  const clips = names
    .map((name, i) => clipOf(name, labels[i]))
    .sort((a, b) => placeOf(a) - placeOf(b) || byLabel(a, b));
  nameClips(clips);

  const idle = animations.find(({ role }) => role === "idle");
  const start = idle ?? animations.find(({ name }) => /idle/i.test(name));
  return clipListOf(clips, start?.name);
}

/** the clips in the order they are listed in; `start` is the name of the one to play first */
export function clipListOf(clips: Clip[], start: string | undefined): ClipList {
  const named = (name: string) => clips.find((clip) => clip.name === name);
  return { clips, idle: start ? named(start) : clips[0], named };
}

/** The clips of a model of the light list, as far as its own file knows them: by their names. `listOf` is the game's
 *  way, which finds the first one by its name too, and may leave out what has no role */
export function clipsByName(
  model: ListedModel,
  names: string[],
  listOf: (model: ListedModel) => ClipList,
): ClipList {
  const roleOf = (name: string) => (name === model.idle ? "idle" : undefined);
  const animations = names.map((name) => ({ name, seconds: 0, role: roleOf(name) }));
  const { clips, idle } = listOf({ ...model, animations });
  const listed = new Set(clips.map(({ name }) => name));
  const others = names.filter((name) => !listed.has(name)).map((name) => clipOf(name, name));
  const all = [...clips, ...others];
  return { clips: all, idle, named: (name) => all.find((clip) => clip.name === name) };
}

/** what a model begins with: the clip that somebody asks for, or standing about */
export const startIn = ({ clips, idle }: ClipList, asked: string | undefined) =>
  clips.find(({ name }) => name === asked) ?? idle;

const byLabel = (one: Clip, other: Clip) =>
  one.label.localeCompare(other.label, "en", { numeric: true });

/** a clip of a .glb has nothing of what the game does along with it */
export const clipOf = (name: string, label: string): Clip => ({
  name,
  label,
  file: "",
  from: 0,
  to: 0,
  frameTime: 0,
  along: [],
  partChanges: [],
  snaps: [],
  effects: [],
  idleSwitches: [],
});

/** the parts of the names of a unit and its mesh, the longest first */
function prefixesOf({ key, mesh = "", package: place = "" }: ListedModel) {
  const own = [key, mesh, place].flatMap(partsOf).map((part) => part.toLowerCase());
  return [...new Set([...own.filter((part) => part.length > 2), ...PREFIXES])].sort(
    (a, b) => b.length - a.length,
  );
}

/** what the animations are called on the page, each in its own way */
export function labelsOf(names: string[], prefixes: string[]) {
  const labels = names.map((name) => labelOf(name, prefixes).split(" "));
  // a word in front of all of them says nothing: "Blue idle", "Blue dance"
  while (labels.length > 1 && labels.every(([first, next]) => next && first === labels[0][0])) {
    for (const words of labels) {
      words.shift();
    }
  }

  const counts = new Map<string, number>();
  return labels.map((words) => {
    const label = capitalized(words.join(" "));
    const count = (counts.get(label) ?? 0) + 1;
    counts.set(label, count);
    return count > 1 ? `${label} (${count})` : label;
  });
}

/** what the makers write after the name of a paint: "Carbine_Oni_MI", "Ahri_Base_Tail_M_2"; Runeterra's parts
 *  have the names of their meshes: "Eyes_MD", "Head_Mesh" */
const PAINT_ENDING = /_(?:m|mi|mat|inst|md|mesh)(?:_?\d+)?$/i;

/** and in front: whose eyes it is for, the player's own or everyone's */
const PAINT_START = /^(?:tp|fp|1p|3p|eq|mi)_/i;

/** the looks that everything has at first: "TP_Wushu_S0_Head_MI" */
const FIRST_LOOK = /_s0(?=_|$)/i;

/** what the parts of a model are called, which have the names of their paints: "Carbine_Oni_Glow_MI" */
export function partNames(names: string[], key: string) {
  const own = names.map((name) => {
    const plain = name.replace(PAINT_ENDING, "").replace(PAINT_START, "").replace(FIRST_LOOK, "");
    return withoutKey(wordsOf(plain.replace("LEDs", "Leds")), key);
  });
  return labelsOf(own, []);
}

/** leaves out the words in front that the key of the model says: "Glow" of the "carbine_oni" */
function withoutKey(name: string, key: string) {
  let rest = key.toLowerCase().replaceAll("_", "");
  const words = name.split(" ");
  const own = words.findIndex((word) => {
    const isSaid = rest.startsWith(word.toLowerCase());
    rest = isSaid ? rest.slice(word.length) : rest;
    return !isSaid;
  });
  const plain = own < 0 ? "" : words.slice(own).join(" ");
  // the main part has the name of the model and at most a number, and nothing else to be called
  return /[a-z]/i.test(plain) ? plain : name;
}

const capitalized = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

function labelOf(name: string, prefixes: string[]) {
  const own = withoutPrefixes(name, prefixes).replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");
  // a name that is all of the unit's stays as it is
  return wordsOf(/[a-z]{3}/i.test(own) ? own : name)
    .replace(/[a-z]+/gi, (word) => {
      const lower = word.toLowerCase();
      return ONLY_ACTS.test(lower) ? (lower.match(ACTS) ?? []).join(" ") : word;
    })
    .replace(/(?<=.) base$/i, "");
}

function withoutPrefixes(name: string, prefixes: string[]) {
  let rest = name;
  for (;;) {
    const lower = rest.toLowerCase();
    const prefix = prefixes.find((one) => lower.startsWith(one) && lower !== one);
    // the number of a skin
    const number = rest === name ? undefined : /^\d+(?=.*[a-z]{3})/i.exec(rest)?.[0];
    const start = prefix ?? number;
    if (start === undefined) {
      return rest;
    }
    rest = rest.slice(start.length);
  }
}
