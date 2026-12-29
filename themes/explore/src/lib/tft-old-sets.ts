// The sets of Teamfight Tactics from before it had a client of its own, when it was a part of League's: their
// files are below the patches of League. They do not change any more, so the list is here.

/** a set and its patches, both the newest first; there are no files of 12.24 and 13.2 */
const PATCHES_OF: [set: string, patches: string][] = [
  ["17", "16.16 16.15 16.14 16.13 16.12 16.11 16.10 16.9 16.8"],
  ["16", "16.7 16.6 16.5 16.4 16.3 16.2 16.1 15.24"],
  ["15", "15.23 15.22 15.21 15.20 15.19 15.18 15.17 15.16 15.15"],
  ["14", "15.14 15.13 15.12 15.11 15.10 15.9 15.8 15.7"],
  ["13", "15.6 15.5 15.4 15.3 15.2 15.1 14.24 14.23"],
  ["12", "14.22 14.21 14.20 14.19 14.18 14.17 14.16 14.15"],
  ["11", "14.14 14.13 14.12 14.11 14.10 14.9 14.8 14.7 14.6"],
  ["10", "14.5 14.4 14.3 14.2 14.1 13.24 13.23"],
  ["9.5", "13.22 13.21 13.20 13.19 13.18"],
  ["9", "13.17 13.16 13.15 13.14 13.13 13.12"],
  ["8.5", "13.11 13.10 13.9 13.8 13.7 13.6"],
  ["8", "13.5 13.4 13.3 13.1 12.23"],
  ["7.5", "12.22 12.21 12.20 12.19 12.18 12.17"],
  ["7", "12.16 12.15 12.14 12.13 12.12 12.11"],
  ["6.5", "12.10 12.9 12.8 12.7 12.6 12.5 12.4"],
  ["6", "12.3 12.2 12.1 11.24 11.23 11.22"],
  ["5.5", "11.21 11.20 11.19 11.18 11.17 11.16 11.15"],
  ["5", "11.14 11.13 11.12 11.11 11.10 11.9"],
  ["4.5", "11.8 11.7 11.6 11.5 11.4 11.3 11.2"],
  ["4", "11.1 10.25 10.24 10.23 10.22 10.21 10.20 10.19"],
];

export interface OldSet {
  /** "6.5" is the second half of set 6 */
  set: string;
  patches: string[];
}

export const OLD_SETS: OldSet[] = PATCHES_OF.map(([set, patches]) => ({
  set,
  patches: patches.split(" "),
}));

const SETS = new Map(
  OLD_SETS.flatMap(({ set, patches }) => patches.map((patch) => [`lol/${patch}`, set])),
);

/** the set a patch of League had ("lol/12.4"), "" for any other version */
export const oldSetOf = (version: string) => SETS.get(version) ?? "";

/** where a version of Teamfight Tactics is: "lol/12.4", "tft/19.2" */
export const tftFolder = (version: string) =>
  SETS.has(`lol/${version}`) ? `lol/${version}` : `tft/${version}`;
