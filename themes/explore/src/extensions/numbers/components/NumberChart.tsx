// One number of a champion or a thing through all patches: which one, at which rank, what it is now, and
// its line.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { heldAt } from "../state/chart";
import { monthOf, patchName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import type { Series } from "../state/series";
import { exact } from "../state/since";
import { STATS_STEPS } from "../state/steps";
import { Choice } from "./Choice";
import { nameOfNumber } from "./Differences";
import { RankTabs } from "./RankTabs";
import { StepLine } from "./StepLine";

/** NumberChart's props */
export interface NumberChartProps {
  t: Translate;
  state: NumbersState;
}

/** what stands for a value there is none of */
const NONE = "–";

/** as high while it loads and for a number that never changed */
export const NumberChart: FunctionComponent<NumberChartProps> = ({ t, state }) => {
  const { shown, rank, ranks, held, patches } = state.story;
  const series = shown.value;
  // something that is gone keeps the last value it had
  const last = held.value.at(-1)?.to ?? patches.value.length - 1;
  const valueAt = (index: number) => {
    const value = heldAt(held.value, index)?.value;
    return value === undefined ? NONE : `${exact(value)}${series?.unit ?? ""}`;
  };
  const patchAt = (index: number) => {
    const patch = patches.value[index];
    const time = state.times.value.get(patch);
    return [patchName(patch, t), time && monthOf(time)].filter(Boolean).join(" · ");
  };

  return (
    <section class="numbers-card number-chart">
      <NumberChoice t={t} state={state} />
      <div class="number-chart__facts">
        {series && last >= 0 && (
          <p class="number-chart__now">
            <b>{valueAt(last)}</b>
            <span>{patchName(patches.value[last], t)}</span>
          </p>
        )}
        {ranks.value > 1 && last >= 0 && (
          <RankTabs
            t={t}
            ranks={ranks.value}
            rank={rank.value}
            onPick={(one) => state.pickOfHistory({ rank: one === ranks.value ? 0 : one })}
          />
        )}
      </div>
      {last >= 0 ? (
        <Line t={t} state={state} valueAt={valueAt} patchAt={patchAt} />
      ) : (
        <div class="number-chart__none" />
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  NumberChart.displayName = "NumberChart";
}

/** "Q · Cooldown", "E · and deals … magic damage", "Health per level" */
function titleOf(series: Series, t: Translate) {
  const { part, owner, isForm } = series;
  const name = nameOfNumber(series, t);
  if (owner === undefined) {
    return name;
  }
  const key = part === "p" ? t("passive") : part.toUpperCase();
  return `${isForm ? owner : key} · ${name}`;
}

/** the numbers there are, by the ability they are of */
function NumberChoice({ t, state }: NumberChartProps) {
  const { series, shown } = state.story;
  const named = series.value.filter((one) => nameOfNumber(one, t) !== "");
  const owners = [...new Set(named.map(({ owner }) => owner))];
  return (
    <Choice
      label={t("number")}
      value={shown.value?.id ?? ""}
      onPick={(number) => state.pickOfHistory({ number, rank: 0 })}
    >
      {owners.map((owner) => {
        const own = named.filter((one) => one.owner === owner);
        const options = own.map((one) => (
          <option key={one.id} value={one.id}>
            {titleOf(one, t)}
          </option>
        ));
        const title = owner ?? (own[0].part === STATS_STEPS ? t("baseStats") : "");
        return title ? (
          <optgroup key={title} label={title}>
            {options}
          </optgroup>
        ) : (
          options
        );
      })}
    </Choice>
  );
}

type LineProps = NumberChartProps & {
  valueAt: (index: number) => string;
  patchAt: (index: number) => string;
};

/** the line, or that there is nothing to draw one of */
function Line({ t, state, valueAt, patchAt }: LineProps) {
  const { shown, held, patches } = state.story;
  const series = shown.value;
  const [oldest] = held.value;
  if (!series || !oldest) {
    return <p class="number-chart__none">{t("noNumbers")}</p>;
  }
  if (held.value.every(({ value }) => value === oldest.value)) {
    const patch = patches.value[oldest.from];
    return <p class="number-chart__none">{t("unchanged", { patch })}</p>;
  }

  return (
    <StepLine
      label={titleOf(series, t)}
      held={held.value}
      patches={patches.value}
      unit={series.unit}
      start={series.start && oldest.from > 0 ? t(`start_${series.start}`) : undefined}
      valueAt={valueAt}
      patchAt={patchAt}
    />
  );
}
