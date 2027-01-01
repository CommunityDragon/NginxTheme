// All units of a patch: monsters, minions, turrets and what else stands on a map.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { unitIcon } from "../../../lib/league-units";
import { wordFor } from "../../../lib/words";
import { textLang } from "../state/files";
import { foundUnits, pictureOf } from "../state/lists";
import { modeName } from "../state/modes";
import type { NumbersState } from "../state/numbers";
import { FilterBar } from "./FilterBar";
import { NothingFound } from "./NothingFound";
import { PageLink } from "./PageLink";

/** UnitGrid's props */
export interface UnitGridProps {
  t: Translate;
  state: NumbersState;
}

const PLACEHOLDERS = 32;

/** the filters stand there before the units do */
export const UnitGrid: FunctionComponent<UnitGridProps> = ({ t, state }) => {
  const { units, patch, listStatus } = state;
  const { maps } = units;
  const found = foundUnits(state);
  const waiting = listStatus.value === "waiting" && units.all.value.length === 0;

  return (
    <section class="unit-grid">
      <FilterBar t={t} state={state} />
      {waiting && (
        <div class="unit-grid__tiles" role="status" aria-label={t("loading")} aria-busy="true">
          {Array.from({ length: PLACEHOLDERS }, (_, index) => (
            <div class="unit-tile" key={index}>
              <span class="unit-mark" />
            </div>
          ))}
        </div>
      )}
      {listStatus.value === "failed" && (
        <p role="alert">
          {t("failed")}{" "}
          <button type="button" class="chip" onClick={state.listAgain}>
            {t("again")}
          </button>
        </p>
      )}
      {listStatus.value === "none" && (
        <p class="numbers-none">
          {t("notHere")}{" "}
          <a class="chip" href="/lol/?view=numbers&show=units">
            {t("all_units")}
          </a>
        </p>
      )}
      {listStatus.value === "done" && found.length === 0 && <NothingFound t={t} state={state} />}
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
              from={state.list.value}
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
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  UnitGrid.displayName = "UnitGrid";
}
