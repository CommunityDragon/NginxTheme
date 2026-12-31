// The numbers of a match as the visitor's language writes them: "2,5 s" and "0–30 m" in German, "2.5초" in Korean.
import type { Translate } from "../../../lib/dict.ts";
import { amountText, distanceText, formatOfUnit } from "../../../lib/match-units.ts";
import { wordFor } from "../../../lib/words.ts";
import type { ChangedValue, DamageRange, Unit } from "./number-files.ts";

const MINUTE = 60;

/** what stands for nothing */
export const NONE = "–";

/** what was worked out from other numbers is not known to a thousandth */
export const roughSeconds = (seconds: number) => formatOfUnit("seconds", 2).format(seconds);

/** seconds as the game's clock has them: 1:40 */
export function clockText(t: Translate, seconds: number) {
  if (seconds < MINUTE) {
    return amountText(t, seconds, "seconds");
  }
  const whole = Math.round(seconds);
  return `${Math.floor(whole / MINUTE)}:${String(whole % MINUTE).padStart(2, "0")}`;
}

/** the distances of a damage: "0–30 m" */
export const rangeText = (t: Translate, { from, to }: Pick<DamageRange, "from" | "to">) =>
  distanceText(t, from, to) || t("anyDistance");

/** head, body and legs in one; the knife has one number for all of them */
export const damageText = ({ head, body, legs }: Pick<DamageRange, "head" | "body" | "legs">) => {
  const isOne = head === body && body === legs;
  return (isOne ? [body] : [head, body, legs]).map((hit) => formatOfUnit().format(hit)).join(" / ");
};

/** a value of any kind; `key` says what its words are about */
export function valueText(
  t: Translate,
  value: Exclude<ChangedValue, DamageRange[]>,
  { key, unit }: { key: string; unit: Unit | null },
) {
  if (value === null || value === "") {
    return NONE;
  }
  if (typeof value === "boolean") {
    return t(value ? "yes" : "no");
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.map((one) => amountText(t, one, unit)).join(" / ") : NONE;
  }
  if (typeof value === "number") {
    return amountText(t, value, unit);
  }
  return key === "wallPenetration" || key === "type" ? wordFor(t, key, value) : value;
}
