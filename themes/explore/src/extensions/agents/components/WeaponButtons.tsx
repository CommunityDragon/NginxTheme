// What the two mouse buttons of a weapon do, beside each other: the damage by distance, how fast they shoot and
// how far from the middle.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { amountText } from "../../../lib/match-units";
import { wordFor } from "../../../lib/words";
import { buttonFacts } from "../state/facts";
import type { DamageRange, WeaponButton, WeaponStats } from "../state/number-files";
import { rangeText } from "../state/units";
import { FactRows } from "./FactRows";

/** WeaponButtons' props */
export interface WeaponButtonsProps {
  t: Translate;
  stats: WeaponStats;
}

/** a gun without a right button has one card */
export const WeaponButtons: FunctionComponent<WeaponButtonsProps> = ({ t, stats }) => (
  <section class="numbers-group">
    <h3>{t("n_damage")}</h3>
    <div class="button-cards">
      <ButtonCard t={t} title={t("primary")} button={stats.primary} />
      {stats.secondary && <ButtonCard t={t} title={t("secondary")} button={stats.secondary} />}
    </div>
  </section>
);

if (import.meta.env.MODE === "development") {
  WeaponButtons.displayName = "WeaponButtons";
}

/** what the numbers of the damage are of, when that is not a whole shot, and where the distance begins */
function notesAbout(t: Translate, { type, pellets, burstDistance }: WeaponButton) {
  const notes: string[] = [];
  if (pellets !== null && pellets > 1) {
    notes.push(t(type === "burst" ? "perBullet" : "perPellet", { n: pellets }));
  }
  if (burstDistance) {
    notes.push(t("fromBurst", { n: amountText(t, burstDistance, "metres") }));
  }
  return notes.join(" ");
}

/** ButtonCard's props */
interface ButtonCardProps {
  t: Translate;
  title: string;
  button: WeaponButton;
}

function ButtonCard({ t, title, button }: ButtonCardProps) {
  const notes = notesAbout(t, button);
  return (
    <article class="numbers-card">
      <header class="button-card__header">
        <h4>{title}</h4>
        {button.type && <span>{wordFor(t, "type", button.type)}</span>}
      </header>
      {button.damageFromBehind === null ? (
        <DamageTable t={t} ranges={button.damage} />
      ) : (
        <FactRows
          facts={[
            { id: "front", name: t("front"), value: amountText(t, button.damage[0].body) },
            { id: "behind", name: t("behind"), value: amountText(t, button.damageFromBehind) },
          ]}
        />
      )}
      {notes && <p class="about-text is-small">{notes}</p>}
      <FactRows facts={buttonFacts(t, button)} />
    </article>
  );
}

const PLACES = ["head", "body", "legs"] as const;

function DamageTable({ t, ranges }: { t: Translate; ranges: DamageRange[] }) {
  return (
    <table class="hit-table">
      <thead>
        <tr>
          <th scope="col">{t("distance")}</th>
          {PLACES.map((place) => (
            <th key={place} scope="col">
              {t(place)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ranges.map((range) => (
          <tr key={range.from}>
            <th scope="row">{rangeText(t, range)}</th>
            {PLACES.map((place) => (
              <td key={place} class="num">
                {amountText(t, range[place])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
