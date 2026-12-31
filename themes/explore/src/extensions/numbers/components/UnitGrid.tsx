import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { unitIcon } from "../../../lib/league-units";
import { wordFor } from "../../../lib/words";
import { textLang } from "../state/files";
import { pictureOf, wordOf } from "../state/lists";
import { modeName } from "../state/modes";
import type { NumbersState } from "../state/numbers";
import { matchesUnit } from "../state/units";
import { Choice } from "./Choice";
import { NothingFound } from "./NothingFound";
import { PageLink } from "./PageLink";
import { UnitDrawer } from "./UnitDrawer";

/** The filters stay in the grid behind the drawer. */
export interface UnitGridProps {
  t: Translate;
  state: NumbersState;
}

const PLACEHOLDERS = 32;

export const UnitGrid: FunctionComponent<UnitGridProps> = ({ t, state }) => {
  const { units, patch, status } = state;
  const { map, kind, kinds, maps } = units;
  const word = wordOf(state);
  const found = units.listed.value.filter((unit) => matchesUnit(unit, word));

  const selected = state.picks.value.key;
  const current = units.all.value.find((unit) => unit.id === selected);
  const waiting = status.value === "waiting" && units.all.value.length === 0;

  return (
    <section class="unit-grid">
      <div class="numbers-choices">
        <Choice
          label={t("all_units")}
          value={kind.value}
          onPick={(value) => {
            kind.value = value;
          }}
        >
          <option value="">{t("all_units")}</option>
          {kinds.value.map((id) => (
            <option key={id} value={id}>
              {wordFor(t, "unit", id)}
            </option>
          ))}
        </Choice>
        <Choice
          label={t("allMaps")}
          value={map.value}
          onPick={(value) => {
            map.value = value;
          }}
        >
          <option value="">{t("allMaps")}</option>
          {Object.entries(maps.value).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Choice>
      </div>
      {waiting && (
        <div class="unit-grid__tiles" role="status" aria-label={t("loading")} aria-busy="true">
          {Array.from({ length: PLACEHOLDERS }, (_, index) => (
            <div class="unit-tile" key={index}>
              <span class="unit-mark" />
            </div>
          ))}
        </div>
      )}
      {status.value === "failed" && (
        <p role="alert">
          {t("failed")}{" "}
          <button type="button" class="chip" onClick={state.again}>
            {t("again")}
          </button>
        </p>
      )}
      {status.value === "none" && (
        <p class="numbers-none">
          {t("notHere")}{" "}
          <a class="chip" href="/lol/latest/?view=numbers&show=units">
            {t("all_units")}
          </a>
        </p>
      )}
      {status.value === "done" && found.length === 0 && <NothingFound t={t} state={state} />}
      <div class="unit-grid__tiles" lang={textLang}>
        {found.map((unit) => {
          const icon = unitIcon(unit);
          const mapName = unit.maps.length === 1 && maps.value[unit.maps[0]];
          const detail = units.repeated.value.has(unit.name)
            ? mapName || unit.key
            : wordFor(t, "unit", unit.kind);
          return (
            <PageLink
              key={unit.id}
              class="unit-tile"
              state={state}
              to={{ kind: "units", key: unit.id }}
            >
              {icon ? (
                <img
                  src={pictureOf(patch, icon)}
                  alt=""
                  width={60}
                  height={60}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span class="unit-mark" aria-hidden="true">
                  {unit.name[0]}
                </span>
              )}
              <span>{unit.name}</span>
              <small>{unit.mode ? modeName(unit.mode, t, state.words.value) : detail}</small>
            </PageLink>
          );
        })}
      </div>
      {selected && !waiting && <UnitDrawer key={selected} t={t} state={state} unit={current} />}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  UnitGrid.displayName = "UnitGrid";
}
