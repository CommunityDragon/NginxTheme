// What patches changed about a monster, a minion or a turret, as lines to read.
import { type ChangedNumber, numbersOf, written } from "../../../lib/changed-numbers.ts";
import type { Translate } from "../../../lib/dict";
import { ownText, spelledOut } from "../../../lib/words.ts";
import { modeName } from "./modes.ts";
import { statName } from "./names.ts";

export interface UnitChange extends ChangedNumber {
  /** a game mode with numbers of its own */
  mode?: string;
}

/** its base stats, or one of its abilities: those have a letter or only the files' name */
export interface UnitPart {
  slot?: string;
  name?: { en?: string };
  changes?: UnitChange[];
}

/** a patch that changed it */
export interface Moment {
  patch: string;
  parts?: UnitPart[];
}

export interface Line {
  /** the ability, "" for a base stat */
  part: string;
  name: string;
  /** "" on a side where there was none */
  from: string;
  to: string;
}

const PER_LEVEL = "PerLevel";

/** a name that nobody has found yet is a hash, and says nothing */
const isHash = (name: string) => name.startsWith("{");

/** the stats of a ratio have short names in the changes files */
const STATS: Record<string, string> = {
  ad: "attackDamage",
  ap: "abilityPower",
  mr: "magicResist",
};

/** the lines of one patch; a value without a name of any kind is left out */
export const linesOf = ({ parts = [] }: Moment, t: Translate): Line[] =>
  parts.flatMap(({ slot, name, changes = [] }) =>
    changes
      .filter(({ what }) => !isHash(what.split(".")[1] ?? ""))
      .map((change) => ({
        part: slot === "base" ? "" : (slot ?? spelledOut(name?.en ?? "")),
        name: nameOf(change, t),
        from: side(change, change.from),
        to: side(change, change.to),
      })),
  );

const side = (change: UnitChange, value: unknown) =>
  numbersOf(value).length > 0 ? written(change, value) : "";

function nameOf({ what, mode }: UnitChange, t: Translate) {
  const [kind, name = "", stat = ""] = what.split(".");
  const inMode = mode ? ` (${modeName(mode, t)})` : "";
  if (kind === "stat") {
    return nameOfStat(name, t) + inMode;
  }
  if (kind === "ratio" && stat !== "number") {
    return `${spelledOut(name)}, ${statName(STATS[stat] ?? stat, t)}${inMode}`;
  }
  // a value of an old patch has a number for a name
  return spelledOut(/^\D/.test(name) ? name : `${kind} ${name}`) + inMode;
}

/** some stats have a text for their growth, the others are said with the stat's */
function nameOfStat(name: string, t: Translate) {
  const own = ownText(t, `stat_${name}`);
  return !own && name.endsWith(PER_LEVEL)
    ? t("perLevel", { stat: statName(name.slice(0, -PER_LEVEL.length), t) })
    : statName(name, t);
}
