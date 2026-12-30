// The numbers of a match that are the same for everybody (cdragon/rules.json), and what follows from them.
// The files of League's client have fewer of them: what those can lack is optional here.
import type { Pool } from "./chances.ts";
import type { Champion } from "./files.ts";

/** "players", "monsters", "carousel", "augment", "encounter", or the game's word for a kind that is newer */
export type RoundKind = string;

export interface Level {
  level: number;
  /** from here to the next one, null for the last */
  experience?: number | null;
  /** how likely a slot of the shop has a champion of each cost, from 1 gold up */
  odds: number[];
}

/** what champions of a cost have in common */
export interface CostRules {
  cost: number;
  /** of one champion, for all players together; null when they are not all alike */
  copies: number | null;
  /** with one, two and three stars */
  sellsFor?: number[];
}

export interface Stage {
  stage: number;
  rounds: RoundKind[];
  /** what a lost round costs in health, besides what is left of the enemy's champions */
  damage?: number | null;
}

export interface Player {
  health: number;
  /** there are odds for more levels than this */
  maxLevel: number;
  rerollPrice: number;
  experiencePrice: number;
  experienceBought: number;
  experiencePerRound: number;
}

export interface Rules {
  set: number;
  player?: Player;
  levels: Level[];
  costs: CostRules[];
  /** gold; the last number of each list is for everything after it too */
  income?: {
    /** from round 1-1 on */
    rounds?: number[];
    /** for a streak of one, two … */
    wins: number[];
    losses: number[];
  };
  stages: Stage[];
  /** below the version's folder: the sign the game has over the board while such a round runs */
  roundIcons?: Record<RoundKind, string>;
}

/** the gold for so much experience, which is sold in portions */
export const priceOf = (experience: number, { experiencePrice, experienceBought }: Player) =>
  Math.ceil(experience / experienceBought) * experiencePrice;

/** the gold for a new shop where the files do not say it. A tip in every version of the game does: "It only
 *  costs 2 gold!" */
const USUAL_REROLL_PRICE = 2;

/** the gold for a new shop */
export const rerollPriceOf = ({ player }: Rules) => player?.rerollPrice ?? USUAL_REROLL_PRICE;

/** the round of an index that counts from 1-1 on: "2-1" */
export function roundName(index: number, stages: Stage[]) {
  let before = 0;
  for (const { stage, rounds } of stages) {
    if (index < before + rounds.length) {
      return `${stage}-${index - before + 1}`;
    }
    before += rounds.length;
  }
  return "";
}

/** a champion the shop can offer: some forms of a champion are never in it */
export const isInShop = ({ copies }: Champion) => Boolean(copies);

/** the other champions of the same cost that the shop can offer */
const rivalsOf = (champion: Champion, champions: Champion[]) =>
  champions.filter(({ key, cost }) => cost === champion.cost && key !== champion.key);

/** all copies of the other champions of its cost */
export const copiesOfRivals = (champion: Champion, champions: Champion[]) =>
  rivalsOf(champion, champions).reduce((total, { copies }) => total + (copies ?? 0), 0);

/** what a slot of the shop is filled from at a level while nobody has bought anything */
export const fullPool = (champion: Champion, champions: Champion[], { odds }: Level): Pool => ({
  odds: odds[champion.cost - 1] ?? 0,
  copies: champion.copies ?? 0,
  others: copiesOfRivals(champion, champions),
});

const COSTS = [1, 2, 3, 4, 5];
const LEVELS = 11;
const ROUNDS_OF_STAGES = [4, 7, 7, 7, 7, 7, 7, 7];
/** the lists of the income */
const SIX = [0, 0, 0, 0, 0, 0];

/** as much as a set has, without its numbers: the page is as high before they are there */
export const BLANK_RULES = {
  set: 0,
  player: {
    health: 0,
    maxLevel: LEVELS - 1,
    rerollPrice: 1,
    experiencePrice: 0,
    experienceBought: 1,
    experiencePerRound: 0,
  },
  levels: Array.from({ length: LEVELS }, (_, index) => ({
    level: index + 1,
    experience: index < LEVELS - 2 ? 0 : null,
    odds: COSTS.map(() => 0),
  })),
  costs: COSTS.map((cost) => ({ cost, copies: 0, sellsFor: [0, 0, 0] })),
  income: { rounds: SIX, wins: SIX, losses: SIX },
  stages: ROUNDS_OF_STAGES.map((length, index) => ({
    stage: index + 1,
    damage: 0,
    rounds: Array.from({ length }, (): RoundKind => "players"),
  })),
} satisfies Rules;
