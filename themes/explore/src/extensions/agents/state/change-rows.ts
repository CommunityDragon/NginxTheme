// What a version changed as rows to read: a name, what it was and what it is. The damage of a gun is a list by
// distance in the files: it gets a row for each distance at which it is another one.
import type { Translate } from "../../../lib/dict.ts";
import type { AnyChange, ChangedValue, DamageRange } from "./number-files.ts";
import { type NumberName, numberName } from "./number-names.ts";
import { damageText, distanceText, NONE, valueText } from "./units.ts";
import { type Worth, worthOf, worthOfDamage } from "./worth.ts";

export interface ChangeRow extends NumberName {
  id: string;
  /** the mouse button or the distance that it is about */
  about: string[];
  from: string;
  to: string;
  worth?: Worth;
}

/** the rows of an ability, a mode or a shield; those of a weapon and of a normal match have no `name` */
export interface ChangeGroup {
  id: string;
  name?: string;
  /** it came or went */
  fate?: "new" | "gone";
  rows: ChangeRow[];
}

/** the damage at a distance, undefined where there is none */
const damageAt = (ranges: DamageRange[], distance: number) =>
  ranges.find(({ from, to }) => from <= distance && (to === null || distance < to));

const isRanges = (value: ChangedValue): value is DamageRange[] =>
  Array.isArray(value) && typeof value[0] === "object";

/** two neighbours that changed in the same way are one */
interface Stretch {
  from: number;
  to: number | null;
  before?: DamageRange;
  after?: DamageRange;
}

const damageOrNone = (range: DamageRange | undefined) => (range ? damageText(range) : NONE);

/** the distances at which the damage is another one */
function stretchesOf(before: DamageRange[], after: DamageRange[]): Stretch[] {
  const starts = [...new Set([...before, ...after].map(({ from }) => from))].sort((a, b) => a - b);
  const stretches: Stretch[] = [];
  for (const [index, from] of starts.entries()) {
    const stretch: Stretch = {
      from,
      to: starts[index + 1] ?? null,
      before: damageAt(before, from),
      after: damageAt(after, from),
    };
    const last = stretches.at(-1);
    const isSame =
      last?.to === from &&
      damageOrNone(last.before) === damageOrNone(stretch.before) &&
      damageOrNone(last.after) === damageOrNone(stretch.after);
    if (last && isSame) {
      last.to = stretch.to;
    } else if (damageOrNone(stretch.before) !== damageOrNone(stretch.after)) {
      stretches.push(stretch);
    }
  }
  return stretches;
}

function rowsOf(t: Translate, change: AnyChange, id: string, about: string[]): ChangeRow[] {
  const { from, to, unit, key } = change;
  const name = numberName(t, change);
  if (isRanges(from) || isRanges(to)) {
    const ranges = [from, to].map((value) => (isRanges(value) ? value : []));
    return stretchesOf(ranges[0], ranges[1]).map(({ before, after, ...stretch }) => ({
      ...name,
      id: `${id}/${stretch.from}`,
      about: [...about, distanceText(t, stretch)],
      from: damageOrNone(before),
      to: damageOrNone(after),
      worth: before && after && worthOfDamage(before, after),
    }));
  }

  // lists of damage are done above
  const values = [from, to] as Exclude<ChangedValue, DamageRange[]>[];
  const [before, now] = values.map((value) => valueText(t, value, { key, unit }));
  return [{ ...name, id, about, from: before, to: now, worth: worthOf(change) }];
}

const isSameValue = (one: AnyChange, other: AnyChange) =>
  one.key === other.key &&
  JSON.stringify([one.from, one.to]) === JSON.stringify([other.from, other.to]);

/** the changes of a weapon: one that is the same for both mouse buttons is told once, of none of them */
export function weaponRows(t: Translate, changes: AnyChange[]): ChangeRow[] {
  const isTwin = (change: AnyChange, mode: AnyChange["mode"]) =>
    changes.some((other) => other.mode === mode && isSameValue(other, change));
  return changes.flatMap((change) => {
    const { key, mode } = change;
    if (mode === "secondary" && isTwin(change, "primary")) {
      return [];
    }
    const isOfOne = mode && !(mode === "primary" && isTwin(change, "secondary"));
    return rowsOf(t, change, `${mode ?? ""}/${key}`, isOfOne ? [t(mode)] : []);
  });
}

/** what says in the place of a number that an ability, a mode or a shield came or went */
const FATES = ["ability", "modes", "shields"];

function fateOf(changes: AnyChange[]): ChangeGroup["fate"] {
  const fate = changes.find(({ key }) => FATES.includes(key));
  if (!fate) {
    return undefined;
  }
  return fate.from === null ? "new" : "gone";
}

/** the changes under what they are about, which `ownerOf` reads from them */
function grouped(
  changes: AnyChange[],
  ownerOf: (change: AnyChange) => string,
  rowsIn: (change: AnyChange) => ChangeRow[],
): ChangeGroup[] {
  const ids = [...new Set(changes.map(ownerOf))];
  return ids.map((id) => {
    const own = changes.filter((change) => ownerOf(change) === id);
    return {
      id,
      name: id || undefined,
      fate: fateOf(own),
      rows: own.filter(({ key }) => !FATES.includes(key)).flatMap(rowsIn),
    };
  });
}

/** the changes of an agent under their abilities */
export const abilityGroups = (t: Translate, changes: AnyChange[]) =>
  grouped(
    changes,
    ({ ability = "" }) => ability,
    (change) => rowsOf(t, change, change.key, []),
  );

/** "For a win" says only beside other money what it is */
const aboutRule = (t: Translate, { key }: AnyChange) =>
  key.startsWith("money.") ? [t("money")] : [];

/** the changed rules under the mode or the shield that they are about; `nameOf` knows what that is called. No
 *  rule is better or worse: it is the same for everybody */
export const ruleGroups = (
  t: Translate,
  changes: AnyChange[],
  nameOf: (id: string) => string | undefined,
) =>
  grouped(
    changes,
    ({ of }) => of ?? "",
    (change) =>
      rowsOf(t, change, change.key, aboutRule(t, change)).map((row) => ({
        ...row,
        worth: undefined,
      })),
  ).map((group) => ({ ...group, name: group.name && (nameOf(group.id) ?? group.name) }));
