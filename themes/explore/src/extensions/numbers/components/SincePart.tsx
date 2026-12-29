// What is different about a champion's stats, an ability or an item since the patch the visitor compares
// with.
import type { ComponentChildren, FunctionComponent } from "preact";
import { BeforeAfter } from "../../../components/BeforeAfter";
import { TextDiff } from "../../../components/TextDiff";
import type { Translate } from "../../../lib/dict";
import { statName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { type Difference, isSame, type Since } from "../state/since";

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
  const { rows, text, other, isNew } = since;
  const lang = state.compared.value?.lang;
  return (
    <Frame t={t} state={state}>
      {isSame(since) && <p>{t("same")}</p>}
      {isNew && <p>{t("isNew")}</p>}
      <Rows t={t} rows={rows} />
      {text && <TextDiff from={text.from} to={text.to} lang={lang} />}
      {other && (
        <p>
          {t("before")} <b lang={lang}>{other.name}</b>
          <br />
          <span lang={lang}>{other.text}</span>
        </p>
      )}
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
  const stats = compared.champion?.stats ?? [];
  return (
    <Frame t={t} state={state}>
      {!compared.isThere && <p>{t("isNew")}</p>}
      {compared.isThere && stats.length === 0 && <p>{t("same")}</p>}
      <Rows t={t} rows={stats} />
    </Frame>
  );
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

const NONE = "–";

/** facts of an ability or item with a label of their own; the others are stats */
const FACTS = /^(?:cooldown|recharge|charges|range|cost|price)$/;

function labelOf({ what, isPerLevel }: Difference, t: Translate) {
  if (FACTS.test(what)) {
    return t(what === "price" ? "cost" : what);
  }
  return isPerLevel ? t("perLevel", { stat: statName(what, t) }) : statName(what, t);
}

/** a row for each number; those of stats nobody has a word for are left out */
function Rows({ t, rows }: { t: Translate; rows: Difference[] }) {
  const named = rows
    .map((row) => ({ ...row, label: labelOf(row, t) }))
    .filter(({ label }) => label !== "");
  if (named.length === 0) {
    return null;
  }
  return (
    <dl>
      {named.map(({ what, isPerLevel, label, from, to }) => (
        <BeforeAfter
          key={`${what}${isPerLevel ?? ""}`}
          label={label}
          from={from || NONE}
          to={to || NONE}
          arrow={t("to")}
        />
      ))}
    </dl>
  );
}
