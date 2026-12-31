// What a changed number is called, and what it goes with.
import { LEVELS, numbersOf } from "../../../lib/changed-numbers.ts";
import type { Translate } from "../../../lib/dict";
import { ownText, spelledOut } from "../../../lib/words.ts";
import type { Change, Entry } from "./files";
import { matchBasis, matchLabel } from "./match-numbers.ts";
import { basisOfRule } from "./match-rules.ts";
import { nameOf } from "./names.ts";
import { numberName } from "./riot-names.ts";

/** what a card is called; Riot's name in the files is better than none: monsters have no other */
export const entryName = ({ name, key = "" }: Pick<Entry, "name" | "key">) =>
  nameOf(name) || spelledOut(key);

/** TFT writes +15% as a factor of 1.15 and as what that adds: "AttackSpeedMinusOne" is 0.15 */
const PLUS_ONE = /MinusOne$/;

/** what a change is called: "Cooldown", "Base damage", "Total damage" */
export function labelOf(change: Change, t: Translate) {
  if (change.name) {
    return matchLabel(change, t);
  }
  const [kind, riotName = ""] = change.what.split(".");
  const name = riotName.replace(PLUS_ONE, "");
  // a name nobody knows yet is a hash
  const isUnnamed = name.startsWith("{");
  switch (kind) {
    case "stat":
      return ownText(t, `stat_${name}`) ?? (isUnnamed ? t("unnamed") : spelledOut(name));
    case "value":
    case "ratio":
      return isUnnamed ? t("unnamed") : numberName(name);
    case "effect":
      return t("effect", { n: name });
    default:
      return ownText(t, `what_${kind}`) ?? spelledOut(kind);
  }
}

/** what the number goes with: "bonus attack damage", "at level 18", "levels 1 to 18" */
export function basisOf(change: Change, t: Translate) {
  if (change.name) {
    return matchBasis(change, t);
  }
  const ofRule = basisOfRule(change, t);
  if (ofRule !== undefined) {
    return ofRule;
  }
  if (change.per === "star") {
    return t("perStar");
  }
  if (change.per === "units") {
    return t("withUnits", { n: (change.units ?? []).join(" / ") });
  }

  const stat = change.by ?? change.what.split(".")[2] ?? "";
  const isPerLevel = [change.from, change.to].some((side) => numbersOf(side).length === LEVELS);
  if (isPerLevel || stat.startsWith("levels")) {
    return t("perLevel");
  }
  const atLevel = /^level (\d+)/.exec(stat);
  if (atLevel) {
    return t("atLevel", { n: atLevel[1] });
  }

  // a second one in the same formula is counted: "ap2"
  const match = /^(?:(base|bonus) )?([a-zA-Z ]+?)\d*$/.exec(stat);
  if (!match || match[2] === "number" || match[2] === "stat") {
    return "";
  }
  const [, part, word] = match;
  const base = ownText(t, `by_${word.replace(" ", "_")}`) ?? word;
  return part ? t(`by_${part}`, { stat: base }) : base;
}
