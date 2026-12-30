// A list beside the stage with a filter over it.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";

/** SideList's props */
export interface SideListProps {
  t: Translate;
  /** what the filter is for */
  label: string;
  /** false while rows without names stand in for those of the list */
  isLoaded: boolean;
  /** the list; `fits` says whether a text has what was typed */
  children: (fits: (text: string) => boolean) => ComponentChildren[];
}

/** rows that stand in for the list until it is there */
const PLACEHOLDERS = Array.from({ length: 12 }, (_, index) => index);

/** the filter and what it leaves */
export const SideList: FunctionComponent<SideListProps> = ({ t, label, isLoaded, children }) => {
  const [filter, setFilter] = useState("");
  const rows = useRef<HTMLDivElement>(null);
  // the one in the address may be far down the list
  useEffect(() => {
    const row = rows.current?.querySelector<HTMLElement>(".is-current");
    if (rows.current && row) {
      rows.current.scrollTop = row.offsetTop - rows.current.clientHeight / 2;
    }
  }, [isLoaded]);

  const word = filter.trim().toLowerCase();
  const found = children((text) => text.toLowerCase().includes(word));
  return (
    <div class="map-list">
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={filter}
          placeholder={label}
          aria-label={label}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      <div class="map-list__rows" ref={rows}>
        {!isLoaded && PLACEHOLDERS.map((row) => <div key={row} class="map-list__row" />)}
        {word !== "" && isLoaded && found.length === 0 && <p class="hint">{t("noMatch")}</p>}
        {found}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SideList.displayName = "SideList";
}
