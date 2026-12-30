// The kinds of things that have links, in the side column; on a narrow page they are a row over the lists.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { PATTERNS, START } from "../state/address";
import type { ShortLinksState } from "../state/short-links";
import { kindName } from "./words";

/** KindNav's props */
export interface KindNavProps {
  t: Translate;
  state: ShortLinksState;
}

const titleOf = (t: Translate, state: ShortLinksState, kind: string) => {
  switch (kind) {
    case START:
      return t("start");
    case PATTERNS:
      return t("patterns");
    default:
      return kindName(t, state.facts, kind);
  }
};

const pagesOf = ({ listNames }: ShortLinksState) => [START, ...listNames, PATTERNS];

/** how many there are stands beside a kind once its list is there */
export const KindNav: FunctionComponent<KindNavProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  return (
    <nav class="kind-nav" aria-label={t("kinds_label")}>
      {pagesOf(state).map((page) => (
        <PageLink
          key={page}
          state={state}
          to={{ kind: page, key: "" }}
          class={page === kind ? "side-list__item on" : "side-list__item"}
          isCurrent={page === kind && key === "" && !state.isFiltered.value}
        >
          <span class="side-list__text">{titleOf(t, state, page)}</span>
          <small class="num kind-nav__count">
            {state.lists.value.get(page)?.length.toLocaleString(window.CD.lang)}
          </small>
        </PageLink>
      ))}
    </nav>
  );
};

/** the same for a page without a side column */
export const KindRow: FunctionComponent<KindNavProps> = ({ t, state }) => (
  <div class="kind-row">
    <KindBar
      kinds={pagesOf(state).map((id) => ({ id, title: titleOf(t, state, id) }))}
      shown={state.picks.value.kind}
      onShow={(kind) => state.pick({ kind, key: "" })}
    />
  </div>
);

if (import.meta.env.MODE === "development") {
  KindNav.displayName = "KindNav";
  KindRow.displayName = "KindRow";
}
