// What decides most fights, for the comparison of weapons: how many hits to the body from close up it takes to kill
// somebody with the strongest shield, and how long that is.
import type { SideRow } from "../../../components/NumberSides";
import type { Translate } from "../../../lib/dict";
import { amountText } from "../../../lib/match-units";
import type { AgentsState } from "../state/agents";
import type { Weapon } from "../state/files";
import { hitPlaces, secondsBetween, shotsToKill } from "../state/kills";
import type { Rules } from "../state/number-files";
import { NONE, roughSeconds } from "../state/units";

/** none for a version whose files do not have the shields */
export function killRows(t: Translate, state: AgentsState, weapons: Weapon[]): SideRow[] {
  const rules = state.rules.value;
  const [shield] = [...(rules?.shields ?? [])].sort((a, b) => b.amount - a.amount);
  if (!rules || !shield) {
    return [];
  }

  const kills = weapons.map((weapon) => killWith(weapon, { health: rules.health, shield }));
  const times = kills.flatMap((kill) => kill?.seconds ?? []);
  const best = new Set(times).size > 1 ? Math.min(...times) : undefined;
  return [
    {
      id: "kill",
      name: t("bodyKill", { n: rules.health + shield.amount }),
      cells: kills.map((kill) => ({
        value: kill ? amountText(t, kill.shots) : NONE,
        about: kill?.seconds === undefined ? undefined : roughSeconds(kill.seconds),
        isBest: kill?.seconds !== undefined && kill.seconds === best,
      })),
    },
  ];
}

function killWith(
  { stats }: Weapon,
  target: Pick<Rules, "health"> & { shield: Rules["shields"][number] },
) {
  const button = stats?.primary;
  if (!button?.damage.length) {
    return undefined;
  }
  const places = hitPlaces(button, button.damage[0]);
  const { damage } = places.find(({ id }) => id === "body") ?? places[0];
  const shots = shotsToKill(damage, target);
  return { shots, seconds: secondsBetween(button, shots) };
}
