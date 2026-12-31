// What the numbers of the table of weapons and of the comparison are called, and how they are written.
import type { Translate } from "../../../lib/dict";
import { amountText } from "../../../lib/match-units";
import type { NumberColumn, TableThing } from "../../../lib/number-table";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Weapon } from "../state/files";
import { langOf } from "../state/library";
import { valueText } from "../state/units";
import { WALLS, WEAPON_NUMBERS, type WeaponNumber } from "../state/weapon-table";

/** a weapon in the table */
export interface WeaponRow extends TableThing {
  weapon: Weapon;
}

/** a version without pictures has no room for them */
export const rowOf = (state: AgentsState, weapon: Weapon): WeaponRow => ({
  key: weapon.id,
  name: weapon.name,
  lang: langOf(state, weapon.name),
  picture: state.hasPictures ? (pictureOf(state.version, weapon.picture, 80) ?? "") : undefined,
  pictureLarge: pictureOf(state.version, weapon.picture, 320),
  weapon,
});

/** where a hit lands has a word that the damage has too */
const PLACES = ["head", "body", "legs"];

/** the value of a weapon in a column */
const textOf = (t: Translate, { id, unit }: WeaponNumber, value: number) =>
  id === "wallPenetration"
    ? valueText(t, WALLS[value], { key: id, unit: null })
    : amountText(t, value, unit);

/** the numbers in the page's language */
export const weaponColumns = (t: Translate) =>
  WEAPON_NUMBERS.map((number): NumberColumn<WeaponRow> => {
    const { id, isLessBetter, read } = number;
    return {
      id,
      name: t(PLACES.includes(id) ? id : `n_${id}`),
      isLessBetter,
      read: ({ weapon }) => read(weapon),
      write: (value) => textOf(t, number, value),
    };
  });
