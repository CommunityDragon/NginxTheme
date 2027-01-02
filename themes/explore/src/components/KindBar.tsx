// The one row over a view with lists: on the left which of them shows, on the right everything that is about that list:
// what finds and narrows (components/ListFilters), how it shows, its pictures. On a phone these are two rows. Its
// styles are in styles/number-views.css; the version is in the sheet's bar (components/VersionSelect).
import type { ComponentChildren, FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { toMiddle } from "../lib/scroll-row";

/** KindBar's props */
export interface KindBarProps {
  kinds: { id: string; title: ComponentChildren }[];
  /** the list that shows */
  shown: string;
  onShow: (id: string) => void;
  /** what is about the list that shows */
  children?: ComponentChildren;
}

/** as high with or without something beside the lists */
export const KindBar: FunctionComponent<KindBarProps> = ({ kinds, shown, onShow, children }) => {
  const row = useRef<HTMLDivElement>(null);
  // on a phone there can be more than fit
  useLayoutEffect(() => {
    const tab = row.current?.querySelector<HTMLElement>(".on");
    if (row.current && tab) {
      toMiddle(row.current, tab);
    }
  }, [shown]);
  return (
    <div class="numbers-bar">
      <div class="tabs numbers-bar__kinds" role="tablist" ref={row}>
        {kinds.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === shown}
            class={id === shown ? "on" : ""}
            onClick={() => onShow(id)}
          >
            {title}
          </button>
        ))}
      </div>
      <div class="numbers-bar__tools">{children}</div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  KindBar.displayName = "KindBar";
}
