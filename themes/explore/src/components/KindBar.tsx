// The row over a view with several lists: which of them shows, and on a phone, where there is no side
// column, the filter. Its styles are in styles/number-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { Icon } from "./Icon";

/** KindBar's props */
export interface KindBarProps {
  kinds: { id: string; title: string }[];
  /** the list that shows */
  shown: string;
  onShow: (id: string) => void;
  /** none on the page of a single thing */
  filter?: { value: string; hint: string; onInput: (value: string) => void };
  /** what stands beside the lists */
  children?: ComponentChildren;
}

/** as high with or without something beside the lists */
export const KindBar: FunctionComponent<KindBarProps> = (props) => {
  const { kinds, shown, onShow, filter, children } = props;
  const row = useRef<HTMLDivElement>(null);
  // on a phone there can be more than fit
  useLayoutEffect(() => {
    const tab = row.current?.querySelector<HTMLElement>(".on");
    if (row.current && tab) {
      const middle = tab.offsetLeft - row.current.offsetLeft + tab.offsetWidth / 2;
      row.current.scrollLeft = middle - row.current.clientWidth / 2;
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
      {children}
      {filter && (
        <label class="view-frame__find numbers-bar__find">
          <Icon name="search" class="sm" />
          <input
            type="search"
            value={filter.value}
            placeholder={filter.hint}
            aria-label={filter.hint}
            onInput={(e) => filter.onInput(e.currentTarget.value)}
          />
        </label>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  KindBar.displayName = "KindBar";
}
