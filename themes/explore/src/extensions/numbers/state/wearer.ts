// For whom an ability is worked out: the champion's stats, and what no build says, such as stacks or
// the target's health, which the visitor fills in.
import type { Ability, Described, Item } from "./files.ts";
import { isFinished, type Stats, statIn } from "./stats.ts";
import { statsIn, type Wearer } from "./work-out.ts";

/** what a formula asks for that is no stat of the champion */
export interface Question {
  /** the strings have it under this: "stacks", "targetHealth" */
  name: string;
  /** where the answer is kept: stacks are an ability's own, a target is the same for all */
  key: string;
}

/** the questions by the formulas' name for them, and what counts until there is an answer */
const QUESTIONS: Record<string, { name: string; usual: number; isShared?: boolean }> = {
  stacks: { name: "stacks", usual: 0 },
  elapsed: { name: "elapsed", usual: 0 },
  "missing health": { name: "missingHealth", usual: 0, isShared: true },
  "target's health": { name: "targetHealth", usual: 1000, isShared: true },
  "target's current health": { name: "targetCurrentHealth", usual: 1000, isShared: true },
  "target's missing health": { name: "targetMissingHealth", usual: 0, isShared: true },
};

/** counted from the build */
const FINISHED_ITEMS = "legendary items";

const keyOf = (owner: string, stat: string) =>
  QUESTIONS[stat].isShared ? QUESTIONS[stat].name : `${owner} ${stat}`;

const NAMED = /\bof="([^"]+)"/g;

/** the formulas a text shows */
const shownFormulas = ({ markup = "", formulas = {} }: Described) =>
  [...markup.matchAll(NAMED)].flatMap(([, name]) => formulas[name] ?? []);

/** what a text's formulas ask for */
export function questionsOf(owner: string, thing: Described): Question[] {
  const stats = shownFormulas(thing).flatMap(({ parts }) => parts.flatMap(statsIn));
  return [...new Set(stats)]
    .filter((stat) => QUESTIONS[stat])
    .map((stat) => ({ name: QUESTIONS[stat].name, key: keyOf(owner, stat) }));
}

/** what a question counts as before it is answered */
export const usualAnswer = (name: string) =>
  Object.values(QUESTIONS).find((question) => question.name === name)?.usual ?? 0;

/** what a champion is worked out with */
export interface Setup {
  level: number;
  stats: Stats;
  worn: Item[];
  /** answers by their key */
  given: Record<string, number>;
}

/** the wearer of an ability at a rank, or of an item */
export function wearerOf(owner: string, setup: Setup, rank = 1, ranks = 1): Wearer {
  const { level, stats, worn, given } = setup;
  const has = (stat: string) => {
    if (QUESTIONS[stat]) {
      return given[keyOf(owner, stat)] ?? QUESTIONS[stat].usual;
    }
    if (stat === FINISHED_ITEMS) {
      return worn.filter(isFinished).length;
    }
    return statIn(stats, stat) ?? 0;
  };
  return { rank, ranks, level, has };
}

/** an ability with what its key does in other forms */
export const formsOf = (ability: Ability) => [ability, ...(ability.shapes ?? [])];
