// What every version changed, as the pages need it: how a version is called, which of them somebody looks for, and
// what stands before and after one.
import { folded } from "../../../lib/fold.ts";
import type { PatchNumbers } from "./number-files.ts";

/** "13.6" is written 13.06 by the game: "13.06.00.5590001", and the oldest ones are 01.07 */
export const patchLabel = (version: string) => /^0?(\d+\.\d+)/.exec(version)?.[1] ?? version;

/** versions with the same first number, which is a year or half of one */
export interface PatchGroup {
  /** "13" */
  id: string;
  patches: PatchNumbers[];
}

type NameOfRule = (rule: string) => string | undefined;

/** the version's own, and those of the things and abilities that it changed */
export const namesIn = (
  { version, agents, weapons, rules }: PatchNumbers,
  nameOf: NameOfRule,
): string[] => [
  patchLabel(version),
  ...[...agents, ...weapons].flatMap(({ name, changes }) => [
    name,
    ...changes.map(({ ability = "" }) => ability),
  ]),
  ...rules.map(({ of }) => (of ? (nameOf(of) ?? of) : "")),
];

/** the versions with the typed text in one of their names */
export function patchesWith(patches: PatchNumbers[], text: string, nameOf: NameOfRule) {
  const word = folded(text.trim());
  return patches.filter((patch) =>
    namesIn(patch, nameOf).some((name) => folded(name).includes(word)),
  );
}

/** the newest first, as they are in the file */
export function patchGroups(patches: PatchNumbers[]): PatchGroup[] {
  const groups = new Map<string, PatchNumbers[]>();
  for (const patch of patches) {
    const [id] = patchLabel(patch.version).split(".");
    groups.set(id, [...(groups.get(id) ?? []), patch]);
  }
  // numbers would come first in an object, in their own order
  return [...groups].map(([id, own]) => ({ id, patches: own }));
}

/** the version with this address: it can be typed as players write it, "13.06" */
export const patchAt = (patches: PatchNumbers[], key: string) =>
  patches.find(({ version }) => version === key) ??
  patches.find(({ version }) => patchLabel(version) === patchLabel(key));

/** the ones that lie beside a version */
export function patchesBeside(patches: PatchNumbers[], patch: PatchNumbers) {
  const place = patches.indexOf(patch);
  return { newer: patches[place - 1], older: patches[place + 1] };
}
