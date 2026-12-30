// The row over everything: champions, items, runes or augments, the patch, the one to compare with, the
// game mode where the page has no links for it, and on a phone a filter over the overview.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import type { Translate } from "../../../lib/dict";
import { TEST_SERVER } from "../../../lib/versions";
import { KINDS } from "../state/address";
import { locale } from "../state/files";
import { modeName, USUAL_MODE } from "../state/modes";
import { patchName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { zipsOf } from "../state/picture-zips";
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
        key === "" || kind === "units"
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
      <PictureMenu groups={zipsOf(t)} locale={locale} />
      <div class="numbers-choices">
        <PatchChoice t={t} state={state} />
        {kind !== "units" && key !== "" && <SinceChoice t={t} state={state} />}
        {kind !== "units" && !hasModeLinks && <ModeChoice t={t} state={state} />}
      </div>
    </KindBar>
  );
};

if (import.meta.env.MODE === "development") {
  TopBar.displayName = "TopBar";
}

/** as wide as "16.24", with nothing to see */
const NO_NUMBER = "\u2007\u2007\u2008\u2007\u2007";

/** the same page in another patch; as wide before the patches are known */
function PatchChoice({ t, state }: TopBarProps) {
  const shown = state.shown.value || NO_NUMBER;
  const versions = state.versions.value;
  return (
    <Choice label={t("patch")} value={shown} onPick={state.toPatch}>
      {(versions.length > 0 ? versions : [shown, TEST_SERVER]).map((version) => (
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

/** the modes that have numbers of their own, or things of their own; the history is of the usual one */
function ModeChoice({ t, state }: TopBarProps) {
  const modes = state.modes.value;
  const isFixed = state.picks.value.page === "history";
  if (modes.length < 2) {
    return null;
  }
  return (
    <Choice
      label={t("mode")}
      value={isFixed ? USUAL_MODE : state.mode.value}
      onPick={state.pickMode}
      isFixed={isFixed}
    >
      {modes.map((mode) => (
        <option key={mode} value={mode}>
          {modeName(mode, t, state.words.value)}
        </option>
      ))}
    </Choice>
  );
}
