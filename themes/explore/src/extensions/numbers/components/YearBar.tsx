// The years with patches that changed something, to jump to one: it stays in sight over the list.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { useYearInSight, yearId } from "../state/scrolling";
import type { Story } from "../state/story";

/** YearBar's props */
export interface YearBarProps {
  t: Translate;
  story: Story;
}

/** as high before the years are known */
export const YearBar: FunctionComponent<YearBarProps> = ({ t, story }) => {
  const listed = story.years.value.flatMap(({ year }) => year ?? []);
  const inSight = useYearInSight(listed);
  const bar = useRef<HTMLDivElement>(null);

  // on a phone the bar itself scrolls when there are many
  useEffect(() => {
    const { current: box } = bar;
    const now = box?.querySelector<HTMLElement>("[aria-current]");
    if (box && now) {
      box.scrollTo({ left: now.offsetLeft - (box.clientWidth - now.offsetWidth) / 2 });
    }
  }, [inSight]);

  return (
    <nav class="year-bar" aria-label={t("years")}>
      <div ref={bar} class="year-bar__years">
        {story.allYears.value.map((year) => (
          <button
            key={year}
            type="button"
            class="year-bar__year num"
            aria-current={year === inSight ? "true" : undefined}
            disabled={!listed.includes(year)}
            onClick={() => document.getElementById(yearId(year))?.scrollIntoView()}
          >
            {year}
          </button>
        ))}
      </div>
    </nav>
  );
};

if (import.meta.env.MODE === "development") {
  YearBar.displayName = "YearBar";
}
