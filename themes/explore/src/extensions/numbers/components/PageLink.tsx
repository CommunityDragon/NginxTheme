// A link to another champion, item, rune or augment, which this page shows itself: it opens in a new
// tab like any link, and without loading the page anew on a plain click.
import type { ComponentChildren, FunctionComponent } from "preact";
import { addressOf, type Picks } from "../state/address";
import type { NumbersState } from "../state/numbers";

/** PageLink's props */
export interface PageLinkProps {
  state: NumbersState;
  to: Partial<Picks>;
  class?: string;
  title?: string;
  lang?: string;
  /** it is what shows now */
  isCurrent?: boolean;
  children: ComponentChildren;
}

/** a link in the page's own mode */
export const PageLink: FunctionComponent<PageLinkProps> = (props) => {
  const { state, to, class: className, title, lang, isCurrent, children } = props;
  const { mode } = state.picks.value;
  return (
    <a
      class={className}
      href={addressOf({ mode, ...to })}
      title={title}
      lang={lang}
      aria-current={isCurrent ? "page" : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        if (!isCurrent) {
          state.pick(to);
        }
      }}
    >
      {children}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  PageLink.displayName = "PageLink";
}
