// The numbers of a match as the visitor's language writes them: "2,5 s" and "0–30 m" in German, "2.5초" in Korean.
import type { Translate } from "../../../lib/dict.ts";
import { wordFor } from "../../../lib/words.ts";
import type { ChangedValue, DamageRange, Unit } from "./number-files.ts";

/** those that a browser knows the words for */
const UNITS: Partial<Record<Unit, string>> = {
  seconds: "second",
  metres: "meter",
  metresPerSecond: "meter-per-second",
  degrees: "degree",
  percent: "percent",
};

/** as many as the files have */
const DIGITS = 3;
const MINUTE = 60;

/** what stands for nothing */
export const NONE = "–";

const formatOf = (unit: Unit | null | undefined, digits = DIGITS) => {
  const word = unit && UNITS[unit];
  return new Intl.NumberFormat(window.CD.lang, {
    maximumFractionDigits: digits,
    ...(word && { style: "unit", unit: word, unitDisplay: "narrow" }),
  });
};

/** a number with its unit; those that the name of the number says already are left out */
export function amountText(t: Translate, value: number, unit?: Unit | null) {
  const text = formatOf(unit).format(value);
  if (unit === "shotsPerSecond") {
    return t("perSecond", { n: text });
  }
  return unit === "times" ? `${text}×` : text;
}

/** what was worked out from other numbers is not known to a thousandth */
export const roughSeconds = (seconds: number) => formatOf("seconds", 2).format(seconds);

/** seconds as the game's clock has them: 1:40 */
export function clockText(t: Translate, seconds: number) {
  if (seconds < MINUTE) {
    return amountText(t, seconds, "seconds");
  }
  const whole = Math.round(seconds);
  return `${Math.floor(whole / MINUTE)}:${String(whole % MINUTE).padStart(2, "0")}`;
}

/** "0–30 m", and "> 50 m" for all that is further away */
export function distanceText(t: Translate, { from, to }: Pick<DamageRange, "from" | "to">) {
  if (to !== null) {
    return `${formatOf(null).format(from)}–${amountText(t, to, "metres")}`;
  }
  return from === 0 ? t("anyDistance") : `> ${amountText(t, from, "metres")}`;
}

/** head, body and legs in one; the knife has one number for all of them */
export const damageText = ({ head, body, legs }: Pick<DamageRange, "head" | "body" | "legs">) => {
  const isOne = head === body && body === legs;
  return (isOne ? [body] : [head, body, legs]).map((hit) => formatOf(null).format(hit)).join(" / ");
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
