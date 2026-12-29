// The row over everything: champions, items, runes or augments, the game mode, and on a phone, where
// there is no side column, a filter over the overview.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { KINDS } from "../state/address";
import { modeName } from "../state/modes";
import type { NumbersState } from "../state/numbers";

/** TopBar's props */
export interface TopBarProps {
  t: Translate;
  state: NumbersState;
}

/** as high with or without a mode to choose */
export const TopBar: FunctionComponent<TopBarProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const find = t(`find_${kind}`);
  return (
    <div class="numbers-bar">
      <div class="tabs numbers-bar__kinds" role="tablist">
        {KINDS.map((one) => (
          <button
            key={one}
            type="button"
            role="tab"
            aria-selected={one === kind}
            class={one === kind ? "on" : ""}
            onClick={() => state.pick({ kind: one })}
          >
            {t(one)}
          </button>
        ))}
      </div>
      <ModeSelect t={t} state={state} />
      {key === "" && (
        <label class="view-frame__find numbers-bar__find">
          <Icon name="search" class="sm" />
          <input
            type="search"
            value={state.filter.value}
            placeholder={find}
            aria-label={find}
            onInput={(e) => {
              state.filter.value = e.currentTarget.value;
            }}
          />
        </label>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  TopBar.displayName = "TopBar";
}

/** the modes that have numbers of their own, or things of their own */
function ModeSelect({ t, state }: TopBarProps) {
  const modes = state.modes.value;
  if (modes.length < 2) {
    return null;
  }
  return (
    <span class="chip numbers-bar__mode">
      <select
        aria-label={t("mode")}
        title={t("mode")}
        value={state.mode.value}
        onChange={(e) => state.pickMode(e.currentTarget.value)}
      >
        {modes.map((mode) => (
          <option key={mode} value={mode}>
            {modeName(mode, t)}
          </option>
        ))}
      </select>
      <Icon name="down" class="sm" />
    </span>
  );
}
