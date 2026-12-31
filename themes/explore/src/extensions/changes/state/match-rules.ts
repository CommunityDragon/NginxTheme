// What a patch of TFT changed for everybody in a match: the shop, levels and rounds. Most of it is one
// number, or one for each cost of a champion or for each stage.
import type { Translate } from "../../../lib/dict";
import { wordFor } from "../../../lib/words.ts";
import type { Change, Text } from "./files";

const ROUNDS = /^rounds\./;

/** a stage's rounds are a list of words; VALORANT's rounds have numbers with names */
export const isRounds = ({ what, name }: Change) => !name && ROUNDS.test(what);

/** what a rule goes with: "in stage 3", "by cost"; undefined for everything that is no such rule */
export function basisOfRule({ what }: Change, t: Translate) {
  const [kind, which = ""] = what.split(".");
  switch (kind) {
    case "copies":
      return t("perCost");
    case "sells":
      return `${"★".repeat(Number(which))} ${t("perCost")}`;
    case "stageDamage":
      return t("perStage");
    case "rounds":
      return t("inStage", { n: which });
    default:
      return undefined;
  }
}

/** the server has them in English and Chinese, always with the same words: "Stage 3: players, augment" */
const LIST = /^[^:]*: /;

/** a stage's rounds in the page's language: "Players, Augment"; "" when there was no such stage */
export function roundsOf(side: Text | null, t: Translate) {
  const names = (side?.en ?? "").replace(LIST, "").split(", ").filter(Boolean);
  const comma = /^(?:zh|ja)/.test(window.CD.lang) ? "、" : ", ";
  return names.map((name) => wordFor(t, "round", name)).join(comma);
}
