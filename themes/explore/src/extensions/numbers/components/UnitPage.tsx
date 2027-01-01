// A unit: its numbers, where it stands, its model and what the patches changed.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Unit } from "../../../lib/league-units";
import { modeName as nameOfMode } from "../../../lib/mode-names";
import { wordFor } from "../../../lib/words";
import { fileOf } from "../state/files";
import { modeName } from "../state/modes";
import { statName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { campLink } from "../state/units";
import { Choice } from "./Choice";
import { Notice } from "./Notice";
import { PageHeader } from "./PageHeader";
import { UnitChanges } from "./UnitChanges";
import { UnitModel } from "./UnitModel";

/** UnitPage's props */
export interface UnitPageProps {
  t: Translate;
  state: NumbersState;
}

/** or that the patch does not have it */
export const UnitPage: FunctionComponent<UnitPageProps> = ({ t, state }) => {
  const { patch, picks, units } = state;
  const unit = units.all.value.find(({ id }) => id === picks.value.key);
  if (!unit) {
    return <Notice t={t} state={state} />;
  }
  const about = [
    wordFor(t, "unit", unit.kind),
    unit.mode && modeName(unit.mode, t, state.words.value),
    unit.key,
  ];

  return (
    <>
      <PageHeader t={t} state={state} subtitle={about.filter(Boolean).join(" · ")}>
        {unit.minimapIcon && (
          <a class="chip" href={`/${patch}/${unit.minimapIcon}`}>
            <img src={`/${patch}/${unit.minimapIcon}`} width={24} height={24} alt="" />
            {t("miniIcon")}
          </a>
        )}
        <a class="chip" href={fileOf(patch, "units")} title={t("file")}>
          JSON
        </a>
      </PageHeader>
      <div class="unit-page">
        <UnitStats unit={unit} t={t} state={state} />
        <div class="unit-page__side">
          <UnitMaps unit={unit} t={t} state={state} />
          {unit.model && <UnitModel t={t} unit={unit} patch={patch} />}
          <UnitChanges unit={unit} t={t} patch={patch} />
        </div>
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  UnitPage.displayName = "UnitPage";
}

type OfUnit = UnitPageProps & { unit: Unit };

/** where it stands, and its camps on the maps */
function UnitMaps({ unit, t, state: { patch, units } }: OfUnit) {
  const maps = units.maps.value;
  if (unit.maps.length === 0) {
    return null;
  }
  return (
    <section class="numbers-card">
      <h3>{t("maps")}</h3>
      <div class="unit-page__row">
        {unit.maps.map((id) => (
          <span key={id}>{maps[id] || id}</span>
        ))}
      </div>
      {unit.camps && (
        <div class="unit-page__row">
          {unit.camps.map((camp) => (
            <a
              key={camp.map + camp.id + camp.position.join()}
              class="chip"
              href={campLink(patch, camp)}
            >
              {maps[camp.map]} · {camp.position.map(Math.round).join(", ")}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

const display = (amount: number) =>
  amount.toLocaleString(window.CD.lang, { maximumFractionDigits: 3 });

function UnitStats({ unit, t, state: { picks, pickMode } }: OfUnit) {
  const variant = picks.value.mode in (unit.variants ?? {}) ? picks.value.mode : "";
  const stats = unit.variants?.[variant] ?? unit.stats;

  const names = Object.keys(stats).filter(
    (key) => !key.endsWith("PerLevel") || !(key.slice(0, -8) in stats),
  );

  return (
    <section class="numbers-card">
      <div class="unit-page__row">
        <h3>{t(unit.variants ? "numbers" : "baseStats")}</h3>
        {unit.variants && (
          <Choice label={t("mode")} value={variant} onPick={pickMode}>
            <option value="">{t("baseStats")}</option>
            {Object.keys(unit.variants).map((id) => (
              <option key={id} value={id}>
                {nameOfMode(t, id)}
              </option>
            ))}
          </Choice>
        )}
      </div>
      {names.length === 0 && <p>{t("notHere")}</p>}
      <dl class="unit-stats">
        {names.map((name) => {
          const stat = name.replace(/PerLevel$/, "");
          const label = statName(stat, t);
          const scale = /^(health|mana)Regen$/.test(stat) ? 5 : 1;
          const growth = stats[`${name}PerLevel`];

          return (
            <div key={name}>
              <dt>{stat === name ? label : t("perLevel", { stat: label })}</dt>
              <dd>
                {display(stats[name] * scale)}
                {name === "attackSpeedPerLevel" && "%"}
                {Boolean(growth) && (
                  <small>
                    {" "}
                    {t("perLevel", {
                      stat:
                        (growth > 0 ? "+" : "") +
                        display(growth * scale) +
                        (name === "attackSpeed" ? "%" : ""),
                    })}
                  </small>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
