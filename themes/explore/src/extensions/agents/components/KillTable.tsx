// How many shots of a weapon it takes to kill somebody, and how long: with each shield, for each place where they
// can be hit, at the distance that is picked (state/kills.ts has the sum).
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { ChoiceBar } from "../../../components/ChoiceBar";
import type { Translate } from "../../../lib/dict";
import { amountText } from "../../../lib/match-units";
import type { AgentsState } from "../state/agents";
import { hasToReload, hitPlaces, secondsBetween, shotsToKill } from "../state/kills";
import { langOf, thingOf } from "../state/library";
import type { Rules, ShieldRule, WeaponButton, WeaponStats } from "../state/number-files";
import { rangeText, roughSeconds } from "../state/units";

/** KillTable's props */
export interface KillTableProps {
  t: Translate;
  state: AgentsState;
  stats: WeaponStats;
  rules: Rules;
}

const BUTTONS = ["primary", "secondary"] as const;

type ButtonName = (typeof BUTTONS)[number];

/** what the sum is made of */
const sumOf = ({ damage, pellets, fireRate, burst = null, damageFromBehind }: WeaponButton) =>
  JSON.stringify([damage, pellets, fireRate, burst, damageFromBehind]);

/** the rows: nobody has no shield but health */
export const KillTable: FunctionComponent<KillTableProps> = ({ t, state, stats, rules }) => {
  const [picked, setPicked] = useState<ButtonName>("primary");
  const [asked, setAsked] = useState(0);
  const { primary, secondary } = stats;
  const button = (picked === "secondary" && secondary) || primary;
  const range = button.damage[asked] ?? button.damage[0];
  const places = hitPlaces(button, range);
  // aiming with some guns only helps to hit
  const hasChoice = secondary !== null && sumOf(primary) !== sumOf(secondary);
  // the cheapest first, after nothing
  const shields = [undefined, ...[...rules.shields].sort((a, b) => a.price - b.price)];

  return (
    <section class="numbers-group">
      <h3>{t("shotsToKill")}</h3>
      <div class="numbers-card">
        {(hasChoice || button.damage.length > 1) && (
          <div class="kill-choices">
            <ChoiceBar
              label={t("button")}
              choices={hasChoice ? BUTTONS.map((id) => ({ id, name: t(id) })) : []}
              picked={picked}
              onPick={(id) => setPicked(id === "secondary" ? id : "primary")}
            />
            <ChoiceBar
              label={t("distance")}
              choices={button.damage.map((one, place) => ({
                id: String(place),
                name: rangeText(t, one),
              }))}
              picked={String(button.damage.indexOf(range))}
              onPick={(place) => setAsked(Number(place))}
            />
          </div>
        )}
        <table class="hit-table kill-table">
          <thead>
            <tr>
              <th scope="col">{t("a_shield")}</th>
              {places.map(({ id }) => (
                <th key={id} scope="col">
                  {t(id)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shields.map((shield) => (
              <tr key={shield?.id ?? ""}>
                <th scope="row">
                  <ShieldName t={t} state={state} shield={shield} />
                  <small class="num">{rules.health + (shield?.amount ?? 0)}</small>
                </th>
                {places.map(({ id, damage }) => (
                  <Kill
                    key={id}
                    t={t}
                    button={button}
                    magazine={stats.magazine}
                    shots={shotsToKill(damage, { health: rules.health, shield })}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p class="about-text is-small">{t(primary.fireRate ? "killAbout" : "killHits")}</p>
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  KillTable.displayName = "KillTable";
}

/** its name is in the list of the shields */
function ShieldName({
  t,
  state,
  shield,
}: Pick<KillTableProps, "t" | "state"> & { shield?: ShieldRule }) {
  const name = shield && (thingOf(state, "shields", shield.id)?.name ?? shield.id);
  return name ? <span lang={langOf(state, name)}>{name}</span> : <span>{t("noShield")}</span>;
}

/** Kill's props */
interface KillProps {
  t: Translate;
  button: WeaponButton;
  magazine: number | null;
  shots: number;
}

/** no time when it takes a reload, and none for a single shot */
function Kill({ t, button, magazine, shots }: KillProps) {
  const seconds = secondsBetween(button, shots);
  const time = seconds ? roughSeconds(seconds) : "";
  return (
    <td class="num">
      <b>{amountText(t, shots)}</b>
      <small>{hasToReload(button, magazine, shots) ? t("reloads") : time}</small>
    </td>
  );
}
