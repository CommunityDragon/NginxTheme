// What is different about a champion's stats, an ability or a thing since the patch the visitor compares
// with.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { NumbersState } from "../state/numbers";
import { isSame, type Since } from "../state/since";
import { Differences } from "./Differences";

/** SincePart's props */
export interface SincePartProps {
  t: Translate;
  state: NumbersState;
  /** nothing shows without it */
  since?: Since;
}

/** the numbers before and after, and the text with what is new marked */
export const SincePart: FunctionComponent<SincePartProps> = ({ t, state, since }) => {
  if (!since) {
    return null;
  }
  return (
    <Frame t={t} state={state}>
      {isSame(since) && <p>{t("same")}</p>}
      {since.isNew && <p>{t("isNew")}</p>}
      <Differences t={t} since={since} lang={state.compared.value?.lang} />
    </Frame>
  );
};

if (import.meta.env.MODE === "development") {
  SincePart.displayName = "SincePart";
}

/** a champion's base stats, or that the older patch did not have the champion */
export function StatsSince({ t, state }: Omit<SincePartProps, "since">) {
  const compared = state.compared.value;
  if (state.sinceStatus.value === "failed") {
    return (
      <Frame t={t} state={state}>
        <p>{t("failed")}</p>
      </Frame>
    );
  }
  if (!compared) {
    return null;
  }
  const since: Since = { rows: compared.champion?.stats ?? [], isNew: !compared.isThere };
  return <SincePart t={t} state={state} since={since} />;
}

function Frame({
  t,
  state,
  children,
}: Omit<SincePartProps, "since"> & { children: ComponentChildren }) {
  return (
    <div class="since">
      <h4>{t("since", { patch: state.picks.value.since })}</h4>
      {children}
    </div>
  );
}
