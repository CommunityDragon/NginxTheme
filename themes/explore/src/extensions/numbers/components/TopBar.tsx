// The row over everything: champions, items, runes or augments, the game mode, and on a phone a filter
// over the overview.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { KindBar } from "../../../components/KindBar";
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
  const { filter } = state;
  return (
    <KindBar
      kinds={KINDS.map((id) => ({ id, title: t(id) }))}
      shown={kind}
      onShow={(id) => state.pick({ kind: KINDS.find((one) => one === id) })}
      filter={
        key === ""
          ? {
              value: filter.value,
              hint: t(`find_${kind}`),
              onInput: (value) => {
                filter.value = value;
              },
            }
          : undefined
      }
    >
      <ModeSelect t={t} state={state} />
    </KindBar>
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
