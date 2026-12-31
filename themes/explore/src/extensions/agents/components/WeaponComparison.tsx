// A few weapons side by side: a column for each, the best value of every number in bold. The name over a column
// opens the list of all weapons to put another one there.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Weapon } from "../state/files";
import { hitPlaces, secondsBetween, shotsToKill } from "../state/kills";
import { amountText, NONE, roughSeconds } from "../state/units";
import {
  bestOf,
  comparedIn,
  MOST_COMPARED,
  WEAPON_NUMBERS,
  type WeaponNumber,
} from "../state/weapon-table";
import { columnName, columnText } from "./columns";

/** WeaponComparison's props */
export interface WeaponComparisonProps {
  t: Translate;
  state: AgentsState;
}

const PLACES = Array.from({ length: MOST_COMPARED }, (_, place) => place);

/** its rows are there before the numbers */
export const WeaponComparison: FunctionComponent<WeaponComparisonProps> = ({ t, state }) => {
  const all = state.lists.weapons.value;
  const compared = comparedIn(all, state.filters.value.compare);
  const columns = PLACES.map((place): Weapon | undefined => compared[place]);

  function put(place: number, id: string) {
    const ids = columns.map((weapon, index) => (index === place ? id : (weapon?.id ?? "")));
    state.pickFilter("compare", ids.filter(Boolean));
  }

  return (
    <>
      <table class="numbers-card weapon-sides">
        <thead>
          <tr>
            <td />
            {columns.map((weapon, place) => (
              <th key={PLACES[place]} scope="col">
                <WeaponSlot state={state} weapon={weapon} />
                <FilterSelect
                  label={t("addWeapon")}
                  choices={all.filter(
                    ({ id }) => id === weapon?.id || !compared.some((one) => one.id === id),
                  )}
                  picked={weapon?.id ?? ""}
                  onPick={(id) => put(place, id)}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WEAPON_NUMBERS.map((number) => (
            <NumberRow key={number.id} t={t} number={number} columns={columns} />
          ))}
          <KillRow t={t} state={state} columns={columns} />
        </tbody>
      </table>
      <p class="about-text is-small">{t("tableAbout")}</p>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  WeaponComparison.displayName = "WeaponComparison";
}

/** the picture leads to the page of the weapon */
function WeaponSlot({ state, weapon }: { state: AgentsState; weapon?: Weapon }) {
  if (!state.hasPictures) {
    return null;
  }
  const source = weapon && pictureOf(state.version, weapon.picture, 320);
  return weapon ? (
    <PageLink
      state={state}
      to={{ kind: "weapons", key: weapon.id }}
      class="weapon-sides__picture"
      title={weapon.name}
    >
      {source && <img src={source} alt={weapon.name} />}
    </PageLink>
  ) : (
    <span class="weapon-sides__picture" />
  );
}

/** Row's props */
interface RowProps {
  name: string;
  cells: { value: string; about?: string; isBest: boolean }[];
}

/** on a phone the name of the number stands over its values */
function Row({ name, cells }: RowProps) {
  return (
    <tr>
      <th scope="row">{name}</th>
      {cells.map(({ value, about, isBest }, place) => (
        <td key={PLACES[place]} class={isBest ? "num is-best" : "num"}>
          {value}
          {about && <small>{about}</small>}
        </td>
      ))}
    </tr>
  );
}

/** NumberRow's props */
interface NumberRowProps {
  t: Translate;
  number: WeaponNumber;
  columns: (Weapon | undefined)[];
}

function NumberRow({ t, number, columns }: NumberRowProps) {
  const values = columns.map((weapon) => (weapon ? number.read(weapon) : null));
  const best = bestOf(number, values);
  return (
    <Row
      name={columnName(t, number.id)}
      cells={values.map((value, place) => ({
        value: columns[place] ? columnText(t, number, value) : nothingIn(),
        isBest: value !== null && value === best,
      }))}
    />
  );
}

/** a weapon without the number has a dash, a column without a weapon has nothing */
const nothingIn = (weapon?: Weapon) => (weapon ? NONE : "");

/** hits to the body from close up against the strongest shield: what decides most fights */
function KillRow({ t, state, columns }: Omit<NumberRowProps, "number"> & { state: AgentsState }) {
  const rules = state.rules.value;
  const [shield] = [...(rules?.shields ?? [])].sort((a, b) => b.amount - a.amount);
  if (!rules || !shield) {
    return null;
  }

  const kills = columns.map((weapon) => {
    const button = weapon?.stats?.primary;
    if (!button?.damage.length) {
      return undefined;
    }
    const places = hitPlaces(button, button.damage[0]);
    const { damage } = places.find(({ id }) => id === "body") ?? places[0];
    const shots = shotsToKill(damage, { health: rules.health, shield });
    return { shots, seconds: secondsBetween(button, shots) };
  });
  const times = kills.flatMap((kill) => kill?.seconds ?? []);
  const best = new Set(times).size > 1 ? Math.min(...times) : undefined;

  return (
    <Row
      name={t("bodyKill", { n: rules.health + shield.amount })}
      cells={kills.map((kill, place) => ({
        value: kill ? amountText(t, kill.shots) : nothingIn(columns[place]),
        about: kill?.seconds === undefined ? undefined : roughSeconds(kill.seconds),
        isBest: kill?.seconds !== undefined && kill.seconds === best,
      }))}
    />
  );
}
