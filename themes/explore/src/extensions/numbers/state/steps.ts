// The patches that changed something, out of what it was in each of them.
import type { Ability, Augment, Item, Rune } from "./files";
import {
  abilityBefore,
  abilitySince,
  forms,
  isSame,
  type KnownChampion,
  type Since,
  statsSince,
  thingSince,
} from "./since.ts";

/** what something was from a patch on, null when the patch did not have it */
export interface Version<T> {
  patch: string;
  data: T | null;
}

/** what a patch changed */
export interface Step {
  patch: string;
  since: Since;
}

/** the steps of a champion's base stats; those of an ability are under its name in the files */
export const STATS_STEPS = "stats";
/** the steps of an item, a rune or an augment */
export const THING_STEPS = "thing";

export type Thing = Item | Rune | Augment;

const asIs = <T>(thing: T) => thing;

/** each version with the one before it, the newest first */
const pairs = <T>(versions: T[]) =>
  versions.slice(0, -1).map((now, index) => [now, versions[index + 1]] as const);

const changed = (steps: Step[]) => steps.filter(({ since }) => !isSame(since));

/** that the oldest version was the start, unless nothing is known from before `first` either */
const start = (versions: Version<unknown>[], first: string): Step[] => {
  const { patch, data } = versions[versions.length - 1];
  return data && patch !== first ? [{ patch, since: { rows: [], isNew: true } }] : [];
};

interface Known {
  patch: string;
  data: KnownChampion;
}

/** follows an ability back through the patches, until one did not have it */
function abilitySteps(ability: Ability, versions: Known[], first: string): Step[] {
  const steps: Step[] = [];
  let form = ability;
  for (const [now, then] of pairs(versions)) {
    const before = abilityBefore(form, now.data, then.data);
    steps.push({ patch: now.patch, since: abilitySince(form, before) });
    if (!before) {
      return changed(steps);
    }
    form = before;
  }
  return [...changed(steps), ...start(versions, first)];
}

/** `versions` has the newest first, `first` is the oldest patch there are files of */
export function championSteps(versions: Version<KnownChampion>[], first: string) {
  const known = versions.filter((version): version is Known => version.data !== null);
  const steps = new Map<string, Step[]>();
  if (known.length === 0) {
    return steps;
  }
  const stats = pairs(known).map(
    ([now, then]): Step => ({
      patch: now.patch,
      since: { rows: statsSince(now.data, then.data) },
    }),
  );
  steps.set(STATS_STEPS, [...changed(stats), ...start(known, first)]);
  for (const ability of known[0].data.abilities.flatMap(forms)) {
    steps.set(ability.spell, abilitySteps(ability, known, first));
  }
  return steps;
}

/** the same for an item, a rune or an augment */
export function thingSteps(versions: Version<Thing>[], first: string) {
  const steps = pairs(versions).map(([now, then]): Step => {
    if (now.data === null) {
      return { patch: now.patch, since: { rows: [], isGone: then.data !== null } };
    }
    return { patch: now.patch, since: thingSince(now.data, then.data ?? undefined, asIs) };
  });
  return new Map([[THING_STEPS, [...changed(steps), ...start(versions, first)]]]);
}
