// What the numbers of the table of weapons and of the comparison are called, and how they are written.
import type { Translate } from "../../../lib/dict";
import { amountText, NONE, valueText } from "../state/units";
import { WALLS, type WeaponNumber } from "../state/weapon-table";

/** where a hit lands has a word that the damage has too */
const PLACES = ["head", "body", "legs"];

export const columnName = (t: Translate, id: string) => t(PLACES.includes(id) ? id : `n_${id}`);

/** the value of a weapon in a column */
export function columnText(t: Translate, { id, unit }: WeaponNumber, value: number | null) {
  if (value === null) {
    return NONE;
  }
  return id === "wallPenetration"
    ? valueText(t, WALLS[value], { key: id, unit: null })
    : amountText(t, value, unit);
}
