// The numbers of a VALORANT match as the visitor's language writes them: "2,5 s" and "0–30 m" in German, "2.5초"
// in Korean.
import type { Translate } from "./dict.ts";

/** those that a browser knows the words for */
const UNITS: Partial<Record<string, string>> = {
  seconds: "second",
  metres: "meter",
  metresPerSecond: "meter-per-second",
  degrees: "degree",
  percent: "percent",
};

/** as many as the files have */
const DIGITS = 3;

/** how a number of a unit is written; the unit shows when a browser knows the word for it */
export const formatOfUnit = (unit?: string | null, digits = DIGITS) => {
  const word = unit && UNITS[unit];
  return new Intl.NumberFormat(window.CD.lang, {
    maximumFractionDigits: digits,
    ...(word && { style: "unit", unit: word, unitDisplay: "narrow" }),
  });
};

/** a number with its unit; those that the name of the number says already are left out */
export function amountText(t: Translate, value: number, unit?: string | null) {
  const text = formatOfUnit(unit).format(value);
  if (unit === "shotsPerSecond") {
    return t("perSecond", { n: text });
  }
  return unit === "times" ? `${text}×` : text;
}

/** "0–30 m", and "> 50 m" for all that is further away; "" for any distance */
export function distanceText(t: Translate, from: number, to: number | null) {
  if (to !== null) {
    return `${formatOfUnit().format(from)}–${amountText(t, to, "metres")}`;
  }
  return from === 0 ? "" : `> ${amountText(t, from, "metres")}`;
}
