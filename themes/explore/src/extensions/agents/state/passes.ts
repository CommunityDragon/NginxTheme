// What a pass gives, as its page shows it, and which pass a thing is from.
import type { Chapter, ListedPass, PassLevel, Reward } from "./files.ts";

/** the types of passes, in the order of their groups */
export const PASS_TYPES = ["battlepass", "event", "agent", "newplayer"];

/** a reward with what it takes to get it; none for what comes with the end of a chapter */
export interface PassReward {
  reward: Reward;
  xp?: number;
}

/** rewards under a heading */
export interface PassPart {
  /** counted from 1; none for the epilogue, and where a pass has no chapters worth the name */
  chapter?: number;
  isEpilogue: boolean;
  rewards: PassReward[];
}

/** the first versions have levels that give nothing */
type MaybeBlank<T> = { [K in keyof T]: T[K] | null };

/** a pass without what gives nothing */
export const withoutBlanks = (pass: ListedPass): ListedPass => ({
  ...pass,
  chapters: pass.chapters.map(
    (chapter): Chapter => ({
      ...chapter,
      levels: chapter.levels.filter(({ reward }: MaybeBlank<PassLevel>) => reward !== null),
      rewards: chapter.rewards.filter((reward: Reward | null) => reward !== null),
    }),
  ),
});

/** a small pass has one chapter, or a level or two in each: a heading over them would say nothing */
const isSmall = ({ chapters }: ListedPass) =>
  chapters.length < 2 || chapters.every(({ levels }) => levels.length < 3);

/** chapter by chapter, what everybody gets at the end of one after its levels */
export function partsOf(pass: ListedPass): PassPart[] {
  const parts = pass.chapters.map(({ isEpilogue, levels, rewards }, index) => ({
    chapter: isEpilogue ? undefined : index + 1,
    isEpilogue,
    rewards: [
      ...levels.map(({ reward, xp }): PassReward => ({ reward, xp })),
      ...rewards.map((reward): PassReward => ({ reward })),
    ],
  }));
  return isSmall(pass)
    ? [{ isEpilogue: false, rewards: parts.flatMap(({ rewards }) => rewards) }]
    : parts;
}

/** all of them, in their order */
export const rewardsOf = (pass: ListedPass) =>
  partsOf(pass).flatMap(({ rewards }) => rewards.map(({ reward }) => reward));

/** nobody has to buy it */
export const isFree = (pass: ListedPass) => rewardsOf(pass).every((reward) => reward.isFree);

/** the reward that stands for a pass in the lists: the last skin before the epilogue, which is the melee
 *  weapon of a battle pass, or else the last player card */
export function mainReward(pass: ListedPass): Reward | undefined {
  const rewards = pass.chapters
    .filter(({ isEpilogue }) => !isEpilogue)
    .flatMap(({ levels }) => levels.map(({ reward }) => reward))
    .filter(({ picture }) => picture)
    .reverse();
  return (
    rewards.find(({ kind }) => kind === "skins") ??
    rewards.find(({ kind }) => kind === "cards") ??
    rewards[0]
  );
}

/** the key of a thing among the rewards */
const keyOf = (kind: string, id: string) => `${kind}/${id}`;

/** finds the pass that a thing is from */
export type PassFinder = (kind: string, id: string) => ListedPass | undefined;

/** every pass has its rewards, but no thing says where it is from */
export function createPassFinder(passes: ListedPass[]): PassFinder {
  const byReward = new Map(
    passes.flatMap((pass) =>
      rewardsOf(pass).flatMap(({ kind, id }): [string, ListedPass][] =>
        // the same few currencies are in all of them
        id && kind !== "currencies" ? [[keyOf(kind, id), pass]] : [],
      ),
    ),
  );
  return (kind, id) => byReward.get(keyOf(kind, id));
}
