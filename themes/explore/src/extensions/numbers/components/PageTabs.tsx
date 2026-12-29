// The two pages there are of a champion, an item, a rune or an augment.
import type { FunctionComponent } from "preact";
import { InnerLink } from "../../../components/InnerLink";
import type { Translate } from "../../../lib/dict";
import { addressOf, type Page, picksFrom } from "../state/address";
import type { NumbersState } from "../state/numbers";

/** PageTabs' props */
export interface PageTabsProps {
  t: Translate;
  state: NumbersState;
}

const PAGES: { page: Page; title: string }[] = [
  { page: "", title: "numbers" },
  { page: "history", title: "history" },
];

/** its numbers, and what every patch did to them */
export const PageTabs: FunctionComponent<PageTabsProps> = ({ t, state }) => {
  const picks = state.picks.value;
  const build = picks.kind === "champions" ? state.build.value : undefined;
  return (
    <nav class="tabs page-tabs">
      {PAGES.map(({ page, title }) => (
        <InnerLink
          key={page}
          href={addressOf({ ...picksFrom(picks, { key: picks.key }), page }, build)}
          class={page === picks.page ? "on" : undefined}
          isCurrent={page === picks.page}
          onPick={() => state.pickPage(page)}
        >
          {t(title)}
        </InnerLink>
      ))}
    </nav>
  );
};

if (import.meta.env.MODE === "development") {
  PageTabs.displayName = "PageTabs";
}
