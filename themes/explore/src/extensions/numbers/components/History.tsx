// The patches that changed a champion's stats, an ability or a thing, the newest first.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { TEST_SERVER } from "../../../lib/versions";
import { patchName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import type { Step } from "../state/steps";
import { Differences } from "./Differences";

/** History's props */
export interface HistoryProps {
  t: Translate;
  state: NumbersState;
  /** an ability's name in the files, STATS_STEPS or THING_STEPS */
  of: string;
  /** where on its page in another patch it is: "ability-q" */
  anchor?: string;
}

/** closed until it is wanted; nothing for what has no history */
export const History: FunctionComponent<HistoryProps> = ({ t, state, of, anchor }) => {
  const { status, steps, loaded } = state.history;
  const own = steps.value?.get(of) ?? [];
  if (status.value === "none" || status.value === "failed") {
    return null;
  }
  return (
    <details class="fold">
      <summary>
        {t("history")} {own.length > 0 && <span class="num">{own.length}</span>}
      </summary>
      {status.value === "waiting" && <p>{t("loading")}</p>}
      {status.value === "done" && own.length === 0 && (
        <p>{t("unchanged", { patch: loaded.value?.first ?? "" })}</p>
      )}
      {own.length > 0 && (
        <ol class="history">
          {own.map((step) => (
            <Changed key={step.patch} t={t} state={state} step={step} anchor={anchor} />
          ))}
        </ol>
      )}
    </details>
  );
};

if (import.meta.env.MODE === "development") {
  History.displayName = "History";
}

type ChangedProps = Omit<HistoryProps, "of"> & { step: Step };

/** a patch and what it changed */
function Changed({ t, state, step, anchor }: ChangedProps) {
  const { patch, since } = step;
  const { pageIn, loaded } = state.history;
  const name = patchName(patch, t);
  return (
    <li>
      <h4>
        {patch === TEST_SERVER ? (
          name
        ) : (
          <a href={`${pageIn(patch)}${anchor ? `#${anchor}` : ""}`}>{name}</a>
        )}
      </h4>
      <div>
        {since.isNew && <p>{t("added")}</p>}
        {since.isGone && <p>{t("removed")}</p>}
        <Differences t={t} since={since} lang={loaded.value?.lang} isShort />
      </div>
    </li>
  );
}
