// The numbers of a VALORANT match that a version changed: of weapons, abilities, modes and shields. The file has a
// name and a unit for each, so one that is new shows without its name being anywhere here.
import type { Translate } from "../dict.ts";
import { amountText, distanceText } from "../match-units.ts";
import { ownText } from "../words.ts";
import type { Change, Part, Value } from "./files.ts";
import { nameLang, nameOf } from "./names.ts";
import { isText } from "./value-shapes.ts";

/** "For a win" and "Added by running" say only under another word what they are about */
const UNDER = /^(money|spread)\.(?!standing$|crouching$)/;

/** the page's own word for those that every player knows */
const ownName = ({ what }: Change, t: Translate) => ownText(t, `n_${what}`);

/** League has a name with some of its numbers too: those have no unit, and the page no word of this kind for them */
export const isMatchNumber = (change: Change, t: Translate) =>
  Boolean(change.name && (change.unit || change.distance || ownName(change, t) !== undefined));

/** "Fire rate", "Money"; the name in the files where the page has no word */
export function matchLabel(change: Change, t: Translate) {
  const own = ownName(change, t);
  const [, group] = UNDER.exec(change.what) ?? [];
  return own && group ? t(group) : (own ?? nameOf(change.name));
}

/** its lang attribute when it is not in the page's language */
export const labelLang = (change: Change, t: Translate) =>
  change.name && isMatchNumber(change, t) && ownName(change, t) === undefined
    ? nameLang(change.name)
    : undefined;

/** what a number goes with: "For a win", "head / body / legs · 0–30 m" */
export function matchBasis(change: Change, t: Translate) {
  const { distance, per } = change;
  return [
    UNDER.test(change.what) && ownName(change, t),
    per === "hit" &&
      [change.from, change.to].some(isPerPlace) &&
      ["head", "body", "legs"].map((place) => t(place)).join(" / "),
    distance && distanceText(t, ...distance),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** a knife does the same everywhere */
const isPerPlace = (side: Value) => Array.isArray(side) && side.length > 1;

/** "Air burst" is airBurst in the page's words */
const wordKey = (word: string) =>
  word.toLowerCase().replace(/ (\w)/g, (_, letter: string) => letter.toUpperCase());

/** "7/s", "34 / 17 / 14", or a word: "High" */
export function matchValue({ what, unit }: Change, side: Value, t: Translate) {
  if (isText(side)) {
    const key = wordKey(side.en ?? "");
    return ownText(t, `${what}_${key}`) ?? ownText(t, `value_${key}`) ?? nameOf(side);
  }
  return ((side ?? []) as number[]).map((value) => amountText(t, value, unit)).join(" / ");
}

const sidesOf = ({ what, distance, from, to }: Change) =>
  JSON.stringify([what, distance, from, to]);

/** the parts of a weapon: what is the same for both mouse buttons is told once, of none of them */
export function buttonsTogether(parts: Part[]): Part[] {
  const [left, right] = ["primary", "secondary"].map((id) => parts.find(({ slot }) => slot === id));
  if (!left || !right) {
    return parts;
  }
  const ofRight = new Set(right.changes.map(sidesOf));
  const ofBoth = left.changes.filter((change) => ofRight.has(sidesOf(change)));
  const isTold = new Set(ofBoth.map(sidesOf));

  const whole = parts.find(({ slot }) => !slot) ?? { changes: [] };
  const rest = parts
    .filter((part) => part !== whole)
    .map((part) =>
      part === left || part === right
        ? { ...part, changes: part.changes.filter((change) => !isTold.has(sidesOf(change))) }
        : part,
    );
  return [{ ...whole, changes: [...whole.changes, ...ofBoth] }, ...rest].filter(
    ({ changes }) => changes.length > 0,
  );
}
