// The row over everything: champions, items, runes or augments, the patch, the one to compare with, the
// game mode where the page has no links for it, and on a phone a filter over the overview.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import type { Translate } from "../../../lib/dict";
import { KINDS } from "../state/address";
import { modeName } from "../state/modes";
import { patchName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { Choice } from "./Choice";

/** TopBar's props */
export interface TopBarProps {
  t: Translate;
  state: NumbersState;
}

/** as high with or without a mode to choose */
export const TopBar: FunctionComponent<TopBarProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const { filter } = state;
  // a choice that comes with the numbers would push the page down on a phone
  const hasModeLinks = key !== "" && kind !== "champions";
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
      <div class="numbers-choices">
        <PatchChoice t={t} state={state} />
        {key !== "" && <SinceChoice t={t} state={state} />}
        {!hasModeLinks && <ModeChoice t={t} state={state} />}
      </div>
    </KindBar>
  );
};

if (import.meta.env.MODE === "development") {
  TopBar.displayName = "TopBar";
}

/** the same page in another patch; as wide before the patches are known */
function PatchChoice({ t, state }: TopBarProps) {
  return (
    <Choice label={t("patch")} value={state.shown.value} onPick={state.toPatch}>
      {state.versions.value.map((version) => (
        <option key={version} value={version}>
          {patchName(version, t)}
        </option>
      ))}
    </Choice>
  );
}

/** the older patch to compare with */
function SinceChoice({ t, state }: TopBarProps) {
  const { since } = state.picks.value;
  const before = state.before.value;
  // one of the address shows before the others are known
  const offered = since && !before.includes(since) ? [since, ...before] : before;
  return (
    <Choice label={t("compare")} value={since} onPick={state.pickSince}>
      <option value="">{t("compare")}</option>
      {offered.map((version) => (
        <option key={version} value={version}>
          {t("since", { patch: version })}
        </option>
      ))}
    </Choice>
  );
}

/** the modes that have numbers of their own, or things of their own */
function ModeChoice({ t, state }: TopBarProps) {
  const modes = state.modes.value;
  if (modes.length < 2) {
    return null;
  }
  return (
    <Choice label={t("mode")} value={state.mode.value} onPick={state.pickMode}>
      {modes.map((mode) => (
        <option key={mode} value={mode}>
          {modeName(mode, t)}
        </option>
      ))}
    </Choice>
  );
}
