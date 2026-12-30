import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { ShortLinksChip } from "../../../components/ShortLinksChip";
import type { Translate } from "../../../lib/dict";
import { type Unit, unitIcon } from "../../../lib/league-units";
import { spelledOut, wordFor } from "../../../lib/words";
import { MAX_LEVEL } from "../state/address";
import { fileOf } from "../state/files";
import { statName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { atLevel, campLink } from "../state/units";
import { Choice } from "./Choice";
import { UnitChanges } from "./UnitChanges";
import { UnitModel } from "./UnitModel";

/** One unit in the patch, or an address of a unit this patch lacks. */
export interface UnitDrawerProps {
  t: Translate;
  state: NumbersState;
  unit?: Unit;
}

export const UnitDrawer: FunctionComponent<UnitDrawerProps> = ({ t, state, unit }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const close = () => window.history.back();
  return (
    <dialog
      ref={dialog}
      class="unit-drawer"
      aria-label={unit?.name ?? t("units")}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      <div class="unit-drawer__inside">
        <header>
          {unit && unitIcon(unit) && (
            <img width={64} height={64} src={`/${state.patch}/${unitIcon(unit)}`} alt="" />
          )}
          <div>
            <h2>{unit?.name ?? t("units")}</h2>
            {unit && (
              <small>
                {[wordFor(t, "unit", unit.kind), unit.mode, unit.key].filter(Boolean).join(" · ")}
              </small>
            )}
          </div>
          <button type="button" class="chip" onClick={close}>
            {t("done")}
          </button>
        </header>
        {unit ? (
          <UnitDetails unit={unit} state={state} t={t} />
        ) : (
          <p>{t(state.status.value === "failed" ? "failed" : "notHere")}</p>
        )}
      </div>
    </dialog>
  );
};

function UnitDetails({ unit, state, t }: Required<UnitDrawerProps>) {
  const { patch } = state;
  const maps = state.units.maps.value;
  return (
    <>
      <div class="unit-drawer__actions">
        {unit.minimapIcon && (
          <a class="chip" href={`/${patch}/${unit.minimapIcon}`}>
            <img src={`/${patch}/${unit.minimapIcon}`} width={24} height={24} alt="" />
            {t("miniIcon")}
          </a>
        )}
        <ShortLinksChip version={patch} kind="unit" id={unit.id} />
        <a class="chip" href={fileOf(patch, "units")}>
          {t("file")}
        </a>
      </div>
      <UnitStats unit={unit} t={t} />
      {unit.maps.length > 0 && (
        <section>
          <h3>{t("maps")}</h3>
          <div class="unit-drawer__actions">
            {unit.maps.map((id) => (
              <span key={id}>{maps[id] || id}</span>
            ))}
          </div>
          {unit.camps && (
            <div class="unit-drawer__actions">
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
      )}
      {unit.model && <UnitModel t={t} unit={unit} patch={patch} />}
      <UnitChanges unit={unit} t={t} patch={patch} />
    </>
  );
}

const display = (amount: number) =>
  amount.toLocaleString(window.CD.lang, { maximumFractionDigits: 3 });

function UnitStats({ unit, t }: Pick<Required<UnitDrawerProps>, "unit" | "t">) {
  const [level, setLevel] = useState(1);
  const [variant, setVariant] = useState("");
  const stats = unit.variants?.[variant] ?? unit.stats;

  const names = Object.keys(stats).filter(
    (key) => !key.endsWith("PerLevel") || !(key.slice(0, -8) in stats),
  );

  const grows = names.some((name) => stats[`${name}PerLevel`]);
  return (
    <section>
      <div class="unit-drawer__actions">
        <h3>{t(unit.variants ? "numbers" : "baseStats")}</h3>
        {unit.variants && (
          <Choice label={t("mode")} value={variant} onPick={setVariant}>
            <option value="">{t("baseStats")}</option>
            {Object.keys(unit.variants).map((id) => (
              <option key={id} value={id}>
                {wordFor(t, "mode", id, spelledOut(id))}
              </option>
            ))}
          </Choice>
        )}
      </div>
      {grows && (
        <label class="unit-drawer__level">
          {t("level", { level })}
          <input
            type="range"
            min={1}
            max={MAX_LEVEL}
            value={level}
            onInput={(event) => setLevel(Number(event.currentTarget.value))}
          />
        </label>
      )}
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
                {display(atLevel(stats, name, level) * scale)}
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

if (import.meta.env.MODE === "development") {
  UnitDrawer.displayName = "UnitDrawer";
}
