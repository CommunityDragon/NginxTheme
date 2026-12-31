// The table of all weapons: a press on the name of a number sorts by it. On a narrow page there is room for three
// numbers: the one that it is sorted by, and those that people ask for most.
import type { FunctionComponent } from "preact";
import { useRef } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { NoMatch } from "../../../components/NoMatch";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Weapon } from "../state/files";
import { langOf } from "../state/library";
import { classesIn } from "../state/versions";
import {
  comparedIn,
  MOST_COMPARED,
  nextOrder,
  type Order,
  sortedWeapons,
  sortOf,
  WEAPON_NUMBERS,
  type WeaponNumber,
} from "../state/weapon-table";
import { columnName, columnText } from "./columns";
import { useMovingRows } from "./moving-rows";

/** WeaponTable's props */
export interface WeaponTableProps {
  t: Translate;
  state: AgentsState;
  order: Order;
}

const ON_NARROW = ["price", "head", "body"];

/** the three numbers of a narrow page */
const narrowOnes = (sorted: string) =>
  [...new Set([sorted, ...ON_NARROW])].slice(0, ON_NARROW.length);

/** as many rows as there will be weapons, until they are there */
export const WeaponTable: FunctionComponent<WeaponTableProps> = ({ t, state, order }) => {
  const body = useRef<HTMLTableSectionElement>(null);
  const isListed = state.isListed.value;
  const found = state.found.value.flatMap(({ kind, thing }) => (kind === "weapons" ? [thing] : []));
  const weapons = sortedWeapons(found, order);
  useMovingRows(body, weapons.map(({ id }) => id).join());
  if (isListed && weapons.length === 0) {
    return (
      <NoMatch
        text={t("noMatch")}
        nearest={state.nearest.value}
        onNearest={state.type}
        clear={t("clear")}
        onClear={state.clearFilters}
      />
    );
  }

  const shown = narrowOnes(order.id);
  const lookOf = ({ id }: WeaponNumber) =>
    [shown.includes(id) ? "" : "is-wide-only", order.id === id ? "is-sorted" : ""].join(" ").trim();
  const count = classesIn(state.version).reduce((sum, one) => sum + one.count, 0);
  return (
    <>
      <table class="weapon-table">
        <thead>
          <tr>
            <th scope="col" class="weapon-table__name">
              {t("filter_of")}
            </th>
            {WEAPON_NUMBERS.map((number) => (
              <SortHead
                key={number.id}
                look={lookOf(number)}
                name={columnName(t, number.id)}
                isMostFirst={order.id === number.id ? order.isMostFirst : undefined}
                onPress={() => state.pickFilter("sort", sortOf(nextOrder(order, number)))}
              />
            ))}
            <th scope="col" class="weapon-table__add" aria-label={t("sideBySide")} />
          </tr>
        </thead>
        <tbody ref={body}>
          {isListed
            ? weapons.map((weapon) => (
                <WeaponRow key={weapon.id} t={t} state={state} weapon={weapon} lookOf={lookOf} />
              ))
            : Array.from({ length: count }, (_, row) => (
                <tr key={row} aria-busy>
                  <td />
                </tr>
              ))}
        </tbody>
      </table>
      <p class="about-text is-small">{t("tableAbout")}</p>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  WeaponTable.displayName = "WeaponTable";
}

/** SortHead's props */
interface SortHeadProps {
  look: string;
  name: string;
  /** undefined for a column that the table is not sorted by */
  isMostFirst?: boolean;
  onPress: () => void;
}

const directionOf = (isMostFirst: boolean) => (isMostFirst ? "descending" : "ascending");

function SortHead({ look, name, isMostFirst, onPress }: SortHeadProps) {
  return (
    <th
      scope="col"
      class={look}
      aria-sort={isMostFirst === undefined ? undefined : directionOf(isMostFirst)}
    >
      <button type="button" onClick={onPress}>
        <Icon name="down" class={isMostFirst ? "sm" : "sm is-up"} />
        <span>{name}</span>
      </button>
    </th>
  );
}

/** WeaponRow's props */
interface WeaponRowProps {
  t: Translate;
  state: AgentsState;
  weapon: Weapon;
  lookOf: (number: WeaponNumber) => string;
}

function WeaponRow({ t, state, weapon, lookOf }: WeaponRowProps) {
  const { id, name, picture } = weapon;
  const source = pictureOf(state.version, picture, 80);
  const { compare } = state.filters.value;
  const compared = comparedIn(state.lists.weapons.value, compare ?? []).map((one) => one.id);
  const isCompared = compared.includes(id);
  const others = compared.filter((one) => one !== id);

  return (
    <tr data-key={id}>
      <th scope="row" class="weapon-table__name">
        <PageLink state={state} to={{ kind: "weapons", key: id }} lang={langOf(state, name)}>
          {state.hasPictures && (
            <span class="weapon-table__picture">
              {source && <img src={source} alt="" loading="lazy" />}
            </span>
          )}
          <b>{name}</b>
        </PageLink>
      </th>
      {WEAPON_NUMBERS.map((number) => (
        <td key={number.id} class={`num ${lookOf(number)}`}>
          {columnText(t, number, number.read(weapon))}
        </td>
      ))}
      <td class="weapon-table__add">
        <button
          type="button"
          aria-pressed={isCompared}
          aria-label={t("compare", { name })}
          title={t("compare", { name })}
          disabled={!isCompared && compared.length >= MOST_COMPARED}
          onClick={() => state.pickFilter("compare", isCompared ? others : [...others, id])}
        >
          <Icon name={isCompared ? "check" : "plus"} class="sm" />
        </button>
      </td>
    </tr>
  );
}
